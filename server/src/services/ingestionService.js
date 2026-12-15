const Article = require('../models/Article');
const Claim = require('../models/Claim');
const Story = require('../models/Story');
const NewsSource = require('../models/NewsSource');
const { getSourceAdapter } = require('./sourceAdapters');
const normalizeArticle = require('./articleInput');
const { groupArticle } = require('./storyGrouper');
const { extractClaims } = require('./claimExtractor');
const { findConflicts } = require('./conflictDetector');
const { NotFoundError, ExternalServiceError, ValidationError } = require('../utils/errors');

/**
 * Ingest all articles from a news source.
 * - Skips articles whose URL already exists in the database.
 * - Groups each new article into a Story.
 * - Extracts claims from each new article and links conflicts.
 * Returns a summary { saved, skipped, errors, claimsExtracted }.
 */
const ingestSource = async (sourceId) => {
  const source = await NewsSource.findById(sourceId);
  if (!source) throw new NotFoundError('Source not found');
  if (!source.isActive) throw new ExternalServiceError('Source is inactive');
  const adapter = getSourceAdapter(source.type);
  if (!adapter || source.type === 'Manual') throw new ValidationError('Use article import for manual sources');
  if (!source.url) throw new ExternalServiceError('Source has no URL to fetch');

  let items;
  try {
    items = await adapter.fetchArticles(source);
  } catch {
    throw new ExternalServiceError('Failed to load feed');
  }
  return processArticles(source, items);
};

const processArticles = async (source, items, { stopOnError = false } = {}) => {
  const summary = { saved: 0, skipped: 0, errors: 0, claimsExtracted: 0 };

  for (const item of items) {
    try {
      const input = normalizeArticle(item, { allowEmptyContent: source.type === 'RSS' });
      const exists = await Article.exists({ url: input.url });
      if (exists) { summary.skipped++; continue; }

      const article = await Article.create({ ...input, source: source._id });

      const story = await groupArticle(article);

      // Extract claims and wire conflicts
      const claimTexts = extractClaims(article);
      const existingClaims = await Claim.find({ story: story._id });

      for (const text of claimTexts) {
        const conflictIds = findConflicts(text, existingClaims);

        const newClaim = await Claim.create({
          text,
          story: story._id,
          articles: [article._id],
          conflicts: conflictIds
        });

        // Back-link existing conflicting claims to this new one
        if (conflictIds.length > 0) {
          await Claim.updateMany(
            { _id: { $in: conflictIds } },
            { $addToSet: { conflicts: newClaim._id } }
          );
        }

        existingClaims.push(newClaim);
        summary.claimsExtracted++;
      }

      // Keep story claimCount in sync
      await Story.findByIdAndUpdate(story._id, { claimCount: existingClaims.length });

      summary.saved++;
    } catch (err) {
      if (stopOnError) throw err;
      console.error('Could not process a feed article', { sourceId: source.id, error: err.name });
      summary.errors++;
    }
  }

  return summary;
};

const importArticle = async (sourceId, input) => {
  const source = await NewsSource.findById(sourceId);
  if (!source) throw new NotFoundError('Source not found');
  if (!source.isActive || source.type !== 'Manual') {
    throw new ValidationError('Article import requires an active Manual source');
  }

  const adapter = getSourceAdapter(source.type);
  const items = await adapter.fetchArticles(source, input);
  return processArticles(source, items, { stopOnError: true });
};

module.exports = { ingestSource, importArticle };
