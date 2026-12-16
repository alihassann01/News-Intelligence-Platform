const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const IngestionRun = require('../models/IngestionRun');
const { ConflictError, ExternalServiceError, ValidationError } = require('../utils/errors');
const { renewSourceLease } = require('./ingestionLease');

function failureCode(error) {
  if (error instanceof ConflictError) return 'SourceUnavailable';
  if (error instanceof ExternalServiceError) return 'FeedUnavailable';
  if (error instanceof ValidationError) return 'InvalidArticle';
  return 'InternalServerError';
}

async function recordArticleResult(runId, increments, session) {
  const counters = Object.fromEntries(Object.entries(increments).map(([key, value]) => ['summary.' + key, value]));
  await IngestionRun.updateOne({ _id: runId, status: 'running' }, { $inc: counters }, { session });
}

async function finishRun(runId, errorCode) {
  const { summary } = await IngestionRun.findById(runId).select('summary').lean();
  const hasErrors = Boolean(errorCode || summary.errors);
  const status = hasErrors ? (summary.saved || summary.skipped ? 'partial' : 'failed') : 'completed';
  await IngestionRun.updateOne({ _id: runId, status: 'running' }, {
    $set: { status, finishedAt: new Date(), errorCode: errorCode ?? (hasErrors ? 'ArticleProcessingError' : null) }
  });
  return summary;
}

async function withIngestionRun(source, token, { trigger, requestId = randomUUID() }, action) {
  const runId = await mongoose.connection.transaction(async (session) => {
    await renewSourceLease(source._id, token, session);
    await IngestionRun.updateMany({ source: source._id, status: 'running' }, {
      $set: { status: 'interrupted', finishedAt: new Date(), errorCode: 'LeaseExpired' }
    }, { session });
    const run = await new IngestionRun({
      source: source._id, sourceName: source.name, leaseToken: token, trigger, requestId
    }).save({ session });
    return run._id;
  });

  try {
    await action(runId);
  } catch (error) {
    try {
      await finishRun(runId, failureCode(error));
    } catch {
      console.error('Could not finalize ingestion run', { requestId });
    }
    throw error;
  }

  return finishRun(runId);
}

function serializeRun(run) {
  const lease = run.source?.ingestionLease;
  const interrupted = run.status === 'running' &&
    (!lease?.expiresAt || lease.token !== run.leaseToken || lease.expiresAt <= new Date());
  return {
    id: String(run._id),
    sourceName: run.sourceName,
    trigger: run.trigger,
    requestId: run.requestId,
    status: interrupted ? 'interrupted' : run.status,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    errorCode: interrupted ? 'LeaseExpired' : run.errorCode,
    summary: run.summary
  };
}

module.exports = { withIngestionRun, recordArticleResult, serializeRun };
