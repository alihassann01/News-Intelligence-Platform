const NewsSource = require('../models/NewsSource');
const { ingestSource } = require('./ingestionService');
const { ConflictError } = require('../utils/errors');

async function runScheduledIngestion(signal) {
  const sources = await NewsSource.find({ isActive: true, type: { $in: ['RSS', 'API'] } })
    .sort({ _id: 1 }).select('_id').lean();

  for (const { _id } of sources) {
    if (signal?.aborted) break;
    try {
      await ingestSource(_id, { trigger: 'scheduled' });
    } catch (error) {
      // A competing worker or an operator changing the source can claim this feed first.
      if (!(error instanceof ConflictError)) {
        console.error('Scheduled ingestion failed for source', { sourceId: String(_id), error: error.name });
      }
    }
  }
}

function startIngestionScheduler({ enabled, intervalMs }, run = runScheduledIngestion) {
  if (!enabled) return async () => {};

  const controller = new AbortController();
  let timer;
  let running;
  const scheduleNext = () => {
    timer = setTimeout(() => {
      running = Promise.resolve().then(() => run(controller.signal))
        .catch((error) => console.error('Ingestion scheduler failed', { error: error.name }))
        .finally(() => {
          if (!controller.signal.aborted) scheduleNext();
        });
    }, intervalMs);
    timer.unref();
  };

  scheduleNext();
  return async () => {
    controller.abort();
    clearTimeout(timer);
    await running;
  };
}

module.exports = { runScheduledIngestion, startIngestionScheduler };
