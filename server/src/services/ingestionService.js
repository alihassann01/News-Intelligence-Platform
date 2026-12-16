const mongoose = require('mongoose');
const Article = require('../models/Article');
const ArticleVersion = require('../models/ArticleVersion');
const Claim = require('../models/Claim');
const Story = require('../models/Story');
const NewsSource = require('../models/NewsSource');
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
  await Promise.all([Article.init(), ArticleVersion.init(), Claim.init(), Story.init(), prepareStoryAssignment()]);
}

async function saveArticle(source, token, input) {
  try {
    return await mongoose.connection.transaction(async (session) => {
      await renewSourceLease(source._id, token, session);
      return persistArticle(source, input, session);
    });
  } catch (err) {
    // Concurrent sources can encounter the same canonical URL. The first source owns it.
    if (err.code === 11000 && (err.keyPattern?.url || err.keyPattern?.canonicalUrl)) {
      const winner = await findArticle(input.url);
      if (winner && !winner.source.equals(source._id)) return null;
    }
    throw err;
  }
}

async function processArticles(source, token, items, { stopOnError = false } = {}) {
  const summary = { saved: 0, skipped: 0, errors: 0, claimsExtracted: 0 };
  for (const item of items) {
    try {
      const input = normalizeArticle(item, { allowEmptyContent: source.type === 'RSS' });
      const claimsExtracted = await saveArticle(source, token, input);
      if (claimsExtracted === null) {
        summary.skipped++;
      } else {
        summary.saved++;
        summary.claimsExtracted += claimsExtracted;
      }
    } catch (err) {
      if (stopOnError || err instanceof ConflictError) throw err;
      console.error('Could not process a feed article', { sourceId: source.id, error: err.name });
      summary.errors++;
    }
  }
  return summary;
}

const ingestSource = async (sourceId) => {
  const source = await getSource(sourceId);
  if (!source.isActive) throw new ExternalServiceError('Source is inactive');
  const adapter = getSourceAdapter(source.type);
  if (!adapter || source.type === 'Manual') throw new ValidationError('Use article import for manual sources');
  if (!source.url) throw new ExternalServiceError('Source has no URL to fetch');

  await prepareStorage();
  return withSourceLease(source._id, async (token) => {
    let items;
    try {
      items = await adapter.fetchArticles(source);
    } catch {
      throw new ExternalServiceError('Failed to load feed');
    }
    return processArticles(source, token, items);
  });
};

const importArticle = async (sourceId, input) => {
  const source = await getSource(sourceId);
  if (!source.isActive || source.type !== 'Manual') {
    throw new ValidationError('Article import requires an active Manual source');
  }

  const adapter = getSourceAdapter(source.type);
  const items = await adapter.fetchArticles(source, input);
  await prepareStorage();
  return withSourceLease(source._id, (token) => processArticles(source, token, items, { stopOnError: true }));
};

module.exports = { ingestSource, importArticle };
