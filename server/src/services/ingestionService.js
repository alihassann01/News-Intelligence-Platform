const Article = require('../models/Article');
const NewsSource = require('../models/NewsSource');
const { fetchFeed } = require('./feedFetcher');
const { groupArticle } = require('./storyGrouper');
const { NotFoundError, ExternalServiceError } = require('../utils/errors');

/**
 * Ingest all articles from a news source.
 * - Skips articles whose URL already exists in the database.
 * - Groups each new article into a Story.
 * Returns a summary { saved, skipped, errors }.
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

  const summary = { saved: 0, skipped: 0, errors: 0 };

  for (const item of items) {
    try {
      // Duplicate check by URL
      const exists = await Article.findOne({ url: item.url });
      if (exists) {
        summary.skipped++;
        continue;
      }

      const article = await Article.create({
        title: item.title,
        url: item.url,
        content: item.content,
        publishedDate: item.publishedDate,
        source: source._id
      });

      await groupArticle(article);
      summary.saved++;
    } catch (err) {
      // Don't fail the whole batch for one article
      summary.errors++;
    }
  }

  return summary;
};

module.exports = { ingestSource };
