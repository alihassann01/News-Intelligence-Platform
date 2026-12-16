const ArticleVersion = require('../models/ArticleVersion');

const sourceDetails = (article) => ({
  name: article.source?.name,
  credibilityScore: article.source?.credibilityScore
});

function compareChronological(a, b) {
  return (a.occurredAt?.getTime() ?? 0) - (b.occurredAt?.getTime() ?? 0) ||
    a.articleId.localeCompare(b.articleId) || a.versionNumber - b.versionNumber;
}

async function buildStoryTimeline(story) {
  const versions = await ArticleVersion.aggregate([
    { $match: { article: { $in: story.articles.map((article) => article._id) } } },
    { $sort: { article: 1, number: 1 } },
    {
      $project: {
        article: 1, number: 1, title: 1, publishedDate: 1, createdAt: 1,
        excerpt: { $substrCP: [{ $ifNull: ['$content', ''] }, 0, 500] }
      }
    }
  ]);
  const versionsByArticle = new Map();
  for (const version of versions) {
    const id = String(version.article);
    const entries = versionsByArticle.get(id) ?? [];
    entries.push(version);
    versionsByArticle.set(id, entries);
  }

  return story.articles.flatMap((article) => {
    const shared = { articleId: article.id, url: article.url, source: sourceDetails(article) };
    const snapshots = versionsByArticle.get(article.id);
    if (!snapshots?.length) {
      return [{
        ...shared,
        id: 'article-' + article.id,
        kind: 'report',
        versionNumber: 1,
        title: article.title,
        publishedDate: article.publishedDate,
        occurredAt: article.publishedDate ?? article.createdAt ?? story.firstSeenAt,
        excerpt: article.content?.slice(0, 500) ?? ''
      }];
    }

    return snapshots.map((version, index) => {
      const previous = snapshots[index - 1];
      return {
        ...shared,
        id: String(version._id),
        kind: previous ? 'revision' : 'report',
        versionNumber: version.number,
        title: version.title,
        publishedDate: version.publishedDate,
        occurredAt: previous ? version.createdAt : (version.publishedDate ?? version.createdAt),
        excerpt: version.excerpt,
        ...(previous ? { previousEntryId: String(previous._id) } : {})
      };
    });
  }).sort(compareChronological);
}

module.exports = { buildStoryTimeline, sourceDetails };
