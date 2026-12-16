const request = require('supertest');
const feedTransport = require('../../src/services/feedTransport');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const Story = require('../../src/models/Story');
const Article = require('../../src/models/Article');
const NewsSource = require('../../src/models/NewsSource');
const User = require('../../src/models/User');
const generateToken = require('../../src/utils/generateToken');

let adminToken;
let readerToken;
let sourceId;

const seedData = async () => {
  const admin = await User.create({
    name: 'Admin', email: 'admin@test.com', password: 'password123', role: 'Admin'
  });
  adminToken = generateToken(admin._id, 'Admin');
  const reader = await User.create({
    name: 'Reader', email: 'reader@test.com', password: 'password123', role: 'Reader'
  });
  readerToken = generateToken(reader._id, 'Reader');

  const source = await NewsSource.create({
    name: 'Test Feed', type: 'RSS', url: 'https://example.com/rss', credibilityScore: 0.8
  });
  sourceId = source._id.toString();

  const story = await Story.create({ title: 'Climate Summit Agreement Reached', firstSeenAt: new Date() });

  const article = await Article.create({
    title: 'Climate Summit Agreement Reached',
    url: 'https://example.com/article/1',
    source: source._id,
    story: story._id,
    publishedDate: new Date()
  });

  story.articles.push(article._id);
  await story.save();
};

describe('Story routes', () => {
  beforeAll(() => connect({ replicaSet: true }), 300000);
  afterAll(disconnect, 30000);
  beforeEach(async () => { await clear(); await seedData(); });

  describe('GET /api/stories', () => {
    it('requires authentication for the story list and story detail', async () => {
      const list = await request(app).get('/api/stories');
      const detail = await request(app).get('/api/stories/000000000000000000000000');
      expect([list.status, detail.status]).toEqual([401, 401]);
    });

    it('validates parameters for authenticated readers', async () => {
      const browse = request(app).get('/api/stories').set('Authorization', 'Bearer ' + readerToken);
      expect((await browse.query({ limit: 51 })).status).toBe(400);
      const longSearch = await request(app).get('/api/stories')
        .set('Authorization', 'Bearer ' + readerToken).query({ search: 'a'.repeat(101) });
      const invalidId = await request(app).get('/api/stories/invalid-id')
        .set('Authorization', 'Bearer ' + readerToken);
      expect([longSearch.status, invalidId.status]).toEqual([400, 400]);
    });

    it('returns a paginated list of stories', async () => {
      const res = await request(app).get('/api/stories')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.stories).toHaveLength(1);
      expect(res.body.stories[0].title).toBe('Climate Summit Agreement Reached');
      expect(res.body.stories[0].articleCount).toBe(1);
      expect(res.body.pagination.totalItems).toBe(1);
      expect(res.body.pagination.currentPage).toBe(1);
    });

    it('filters by search query', async () => {
      await Story.create({ title: 'Stock Market Crash 2026', firstSeenAt: new Date() });

      const res = await request(app).get('/api/stories?search=climate')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.stories).toHaveLength(1);
      expect(res.body.stories[0].title).toMatch(/Climate/i);
    });

    it('treats punctuation in searches as literal text', async () => {
      await Story.create({ title: 'Climate report (draft)', firstSeenAt: new Date() });
      await Story.create({ title: 'Climate report draft', firstSeenAt: new Date() });
      const res = await request(app).get('/api/stories').query({ search: '(draft)' })
        .set('Authorization', 'Bearer ' + readerToken);
      expect(res.status).toBe(200);
      expect(res.body.stories.map((story) => story.title)).toEqual(['Climate report (draft)']);
    });

    it('orders matching topics by activity and treats missing topics as general', async () => {
      await Story.create({
        title: 'Older safety story', topic: 'public-safety', firstSeenAt: new Date('2025-01-01'),
        lastActivityAt: new Date('2025-01-20')
      });
      await Story.create({
        title: 'Newer safety story', topic: 'public-safety', firstSeenAt: new Date('2025-01-10'),
        lastActivityAt: new Date('2025-01-11')
      });
      const browse = (topic) => request(app).get('/api/stories').query({ topic })
        .set('Authorization', 'Bearer ' + readerToken);
      const safety = await browse('public-safety');
      const general = await browse('general');
      expect(safety.body.stories.map(({ title }) => title)).toEqual(['Older safety story', 'Newer safety story']);
      expect(safety.body.topics).toContainEqual({ id: 'public-safety', label: 'Public safety' });
      expect(general.body.stories.map(({ topic }) => topic)).toEqual(['general']);
      expect((await browse('made-up-topic')).status).toBe(400);
    });

    it('respects page and limit params', async () => {
      for (let i = 0; i < 5; i++) {
        await Story.create({ title: `Extra Story ${i}`, firstSeenAt: new Date() });
      }

      const res = await request(app).get('/api/stories?page=2&limit=3')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.stories).toHaveLength(3);
      expect(res.body.pagination.currentPage).toBe(2);
    });

    it('returns empty list when no stories match search', async () => {
      const res = await request(app).get('/api/stories?search=xyznothing')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.stories).toHaveLength(0);
      expect(res.body.pagination.totalItems).toBe(0);
    });
  });

  describe('GET /api/stories/:id', () => {
    it('returns a story with populated articles', async () => {
      const story = await Story.findOne();
      const res = await request(app).get(`/api/stories/${story._id}`)
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.story.title).toBe('Climate Summit Agreement Reached');
      expect(res.body.story.articles).toHaveLength(1);
      expect(res.body.story.articles[0].url).toBe('https://example.com/article/1');
      expect(res.body.story.articles[0].source.name).toBe('Test Feed');
      expect(res.body.story.timeline).toEqual([expect.objectContaining({
        articleId: res.body.story.articles[0].id, kind: 'report', versionNumber: 1
      })]);
    });

    it('returns 404 for unknown id', async () => {
      const res = await request(app).get('/api/stories/000000000000000000000000')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NotFoundError');
    });
  });

  describe('POST /api/sources/:id/ingest', () => {
    afterEach(() => jest.restoreAllMocks());

    it('processes an RSS fixture through the source adapter and skips it on repeat', async () => {
      const fixture = [
        '<rss version="2.0"><channel><title>Test Feed</title><item>',
        '<title>Riverside officials confirm 25 evacuations</title>',
        '<link>https://example.com/articles/riverside-update</link>',
        '<description>Riverside officials confirmed 25 evacuations.</description>',
        '<pubDate>Tue, 15 Dec 2026 09:45:00 GMT</pubDate>',
        '</item></channel></rss>'
      ].join('');
      const fetchFeed = jest.spyOn(feedTransport, 'fetchRemoteFeed').mockResolvedValue(fixture);

      const ingest = () => request(app)
        .post('/api/sources/' + sourceId + '/ingest')
        .set('Authorization', 'Bearer ' + adminToken);

      const first = await ingest();
      const repeat = await ingest();

      expect(first.status).toBe(200);
      expect(first.body.summary).toMatchObject({ saved: 1, skipped: 0, errors: 0 });
      expect(repeat.status).toBe(200);
      expect(repeat.body.summary).toMatchObject({ saved: 0, skipped: 1, errors: 0 });
      expect(fetchFeed).toHaveBeenCalledWith('https://example.com/rss', expect.stringContaining('application/rss+xml'));

      const articles = await Article.find({ url: 'https://example.com/articles/riverside-update' });
      expect(articles).toHaveLength(1);
      expect(articles[0].content).toContain('25 evacuations');
      expect(articles[0].publishedDate.toISOString()).toBe('2026-12-15T09:45:00.000Z');
      expect(await Story.exists({ _id: articles[0].story, articles: articles[0]._id })).not.toBeNull();
    });

    it('rejects pulling a Manual source before fetching', async () => {
      await NewsSource.findByIdAndUpdate(sourceId, { type: 'Manual' });
      const fetchFeed = jest.spyOn(feedTransport, 'fetchRemoteFeed');

      const res = await request(app)
        .post('/api/sources/' + sourceId + '/ingest')
        .set('Authorization', 'Bearer ' + adminToken);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('ValidationError');
      expect(fetchFeed).not.toHaveBeenCalled();
    });

    it('requires Admin authentication', async () => {
      const res = await request(app).post(`/api/sources/${sourceId}/ingest`);
      expect(res.status).toBe(401);
    });

    it('returns 404 for unknown source', async () => {
      const res = await request(app)
        .post('/api/sources/000000000000000000000000/ingest')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NotFoundError');
    });

    it('returns 502 for inactive source', async () => {
      await NewsSource.findByIdAndUpdate(sourceId, { isActive: false });

      const res = await request(app)
        .post(`/api/sources/${sourceId}/ingest`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(502);
      expect(res.body.error).toBe('ExternalServiceError');
    });
  });
});
