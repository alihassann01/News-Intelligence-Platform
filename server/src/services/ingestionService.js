const mongoose = require('mongoose');
const Article = require('../models/Article');
const ArticleVersion = require('../models/ArticleVersion');
const Claim = require('../models/Claim');
const ClaimObservation = require('../models/ClaimObservation');
const Story = require('../models/Story');
const OutboxEvent = require('../models/OutboxEvent');
const NewsSource = require('../models/NewsSource');
const IngestionRun = require('../models/IngestionRun');
const { withIngestionRun, recordArticleResult } = require('./ingestionRuns');
const { getSourceAdapter } = require('./sourceAdapters');
const normalizeArticle = require('./articleInput');
const { prepareStoryAssignment } = require('./storyGrouper');
const { findArticle, persistArticle } = require('./articlePersistence');
const { withSourceLease, renewSourceLease } = require('./ingestionLease');
const {
  NotFoundError, ExternalServiceError, ValidationError, ConflictError, ServiceUnavailableError
} = require('../utils/errors');

async function getSource(sourceId) {
  const source = await NewsSource.findById(sourceId);
  if (!source) throw new NotFoundError('Source not found');
  return source;
}

async function prepareStorage() {
  const hello = await mongoose.connection.db.command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') {
    throw new ServiceUnavailableError('Article ingestion requires a MongoDB replica set or sharded cluster');
  }
  // Ensure collections and uniqueness indexes exist before the first transaction.
  await Promise.all([Article.init(), ArticleVersion.init(), Claim.init(), ClaimObservation.init(), Story.init(), OutboxEvent.init(), IngestionRun.init(), prepareStoryAssignment()]);
}

async function saveArticle(source, token, input, runId) {
  try {
    return await mongoose.connection.transaction(async (session) => {
      await renewSourceLease(source._id, token, session);
      const claimsExtracted = await persistArticle(source, input, session);
      await recordArticleResult(runId, claimsExtracted === null ? { skipped: 1 } : { saved: 1, claimsExtracted }, session);
    });
  } catch (err) {
    // Concurrent sources can encounter the same canonical URL. The first source owns it.
    if (err.code === 11000 && (err.keyPattern?.url || err.keyPattern?.canonicalUrl)) {
      const winner = await findArticle(input.url);
      if (winner && !winner.source.equals(source._id)) {
        await recordArticleResult(runId, { skipped: 1 });
        return;
      }
    }
    throw err;
  }
}

async function processArticles(source, token, items, runId, { stopOnError = false } = {}) {
  for (const item of items) {
    try {
      const input = normalizeArticle(item, { allowEmptyContent: source.type === 'RSS' });
      await saveArticle(source, token, input, runId);
    } catch (err) {
      if (err instanceof ConflictError) throw err;
      await recordArticleResult(runId, { errors: 1 });
      if (stopOnError) throw err;
      console.error('Could not process a feed article', { sourceId: source.id, runId: String(runId), error: err.name });
    }
  }
}

const ingestSource = async (sourceId, { trigger = 'admin', requestId } = {}) => {
  const source = await getSource(sourceId);
  if (!source.isActive) throw new ExternalServiceError('Source is inactive');
  const adapter = getSourceAdapter(source.type);
  if (!adapter || source.type === 'Manual') throw new ValidationError('Use article import for manual sources');
  if (!source.url) throw new ExternalServiceError('Source has no URL to fetch');

  await prepareStorage();
  return withSourceLease(source._id, (token) =>
    withIngestionRun(source, token, { trigger, requestId }, async (runId) => {
      let items;
      try {
        items = await adapter.fetchArticles(source);
      } catch {
        throw new ExternalServiceError('Failed to load feed');
      }
      await processArticles(source, token, items, runId);
    })
  );
};

const importArticle = async (sourceId, input, { requestId } = {}) => {
  const source = await getSource(sourceId);
  if (!source.isActive || source.type !== 'Manual') {
    throw new ValidationError('Article import requires an active Manual source');
  }

  const adapter = getSourceAdapter(source.type);
  const items = await adapter.fetchArticles(source, input);
  await prepareStorage();
  return withSourceLease(source._id, (token) =>
    withIngestionRun(source, token, { trigger: 'manual-import', requestId }, (runId) =>
      processArticles(source, token, items, runId, { stopOnError: true })
    )
  );
};

module.exports = { ingestSource, importArticle };
