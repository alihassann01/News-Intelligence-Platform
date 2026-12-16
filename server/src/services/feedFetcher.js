const RSSParser = require('rss-parser');
const feedTransport = require('./feedTransport');

const parser = new RSSParser({
  customFields: {
    item: ['content:encoded', 'description']
  }
});

const fetchFeed = async (feedUrl) => {
  const xml = await feedTransport.fetchRemoteFeed(feedUrl, 'application/rss+xml, application/atom+xml, application/xml, text/xml');
  const feed = await parser.parseString(xml);

  return feed.items.map((item) => ({
    title: item.title || 'Untitled',
    url: item.link,
    content: item['content:encoded'] || item.content || item.description || '',
    publishedDate: new Date(item.isoDate || item.pubDate || Date.now())
  }));
};

module.exports = { fetchFeed };
