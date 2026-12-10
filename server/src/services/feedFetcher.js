const RSSParser = require('rss-parser');

const parser = new RSSParser({
  timeout: 10000,
  customFields: {
    item: ['content:encoded', 'description']
  }
});

/**
 * Fetch and parse an RSS feed URL.
 * Returns an array of normalised article objects:
 *   { title, url, content, publishedDate }
 */
const fetchFeed = async (feedUrl) => {
  const feed = await parser.parseURL(feedUrl);

  return feed.items
    .filter((item) => item.link)
    .map((item) => ({
      title: (item.title || 'Untitled').trim(),
      url: item.link.trim(),
      content: item['content:encoded'] || item.content || item.description || '',
      publishedDate: item.pubDate ? new Date(item.pubDate) : new Date()
    }));
};

module.exports = { fetchFeed };
