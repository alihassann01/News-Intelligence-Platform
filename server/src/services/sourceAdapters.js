const { fetchFeed } = require('./feedFetcher');
const feedTransport = require('./feedTransport');

class SourceAdapter {
  // Return articles with title, url, content, and publishedDate.
  async fetchArticles() {
    throw new Error('Source adapters must implement fetchArticles');
  }
}

class RssSourceAdapter extends SourceAdapter {
  async fetchArticles(source) {
    return fetchFeed(source.url);
  }
}

class JsonSourceAdapter extends SourceAdapter {
  async fetchArticles(source) {
    const feed = JSON.parse(await feedTransport.fetchRemoteFeed(source.url, 'application/json'));
    if (!Array.isArray(feed?.articles)) throw new Error('JSON feed must contain an articles array');
    return feed.articles;
  }
}

class ManualSourceAdapter extends SourceAdapter {
  async fetchArticles(source, input) {
    return [input];
  }
}

const adapters = new Map([
  ['RSS', new RssSourceAdapter()],
  ['API', new JsonSourceAdapter()],
  ['Manual', new ManualSourceAdapter()]
]);

const getSourceAdapter = (type) => adapters.get(type);

module.exports = { SourceAdapter, getSourceAdapter };
