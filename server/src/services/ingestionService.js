const Article = require('../models/Article');
const Claim = require('../models/Claim');
const Story = require('../models/Story');
const NewsSource = require('../models/NewsSource');
const { fetchFeed } = require('./feedFetcher');
const { groupArticle } = require('./storyGrouper');
const { extractClaims } = require('./claimExtractor');
const { findConflicts } = require('./conflictDetector');
const { NotFoundError, ExternalServiceError } = require('../utils/errors');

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
  if (!source.url) throw new ExternalServiceError('Source has no URL to fetch');

  let items;
  try {
    items = await fetchFeed(source.url);
  } catch (err) {
    throw new ExternalServiceError(`Failed to fetch feed: ${err.message}`);
  }

  const summary = { saved: 0, skipped: 0, errors: 0, claimsExtracted: 0 };

  for (const item of items) {
    try {
      const exists = await Article.findOne({ url: item.url });
      if (exists) { summary.skipped++; continue; }

      const article = await Article.create({
        title: item.title,
        url: item.url,
        content: item.content,
        publishedDate: item.publishedDate,
        source: source._id
      });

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
      // Log the error so it's visible during debugging, but don't fail the whole batch
      console.error(`[ingestSource] Failed to process article "${item.url}":`, err.message);
      summary.errors++;
    }
  }

  return summary;
};

module.exports = { ingestSource };
