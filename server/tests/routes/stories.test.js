const request = require('supertest');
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
  beforeAll(connect, 300000);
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
    });

    it('returns 404 for unknown id', async () => {
      const res = await request(app).get('/api/stories/000000000000000000000000')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NotFoundError');
    });
  });

  describe('POST /api/sources/:id/ingest', () => {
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
