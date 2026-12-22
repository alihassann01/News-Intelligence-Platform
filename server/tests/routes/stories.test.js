const request = require('supertest');
const feedTransport = require('../../src/services/feedTransport');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const Story = require('../../src/models/Story');
const Follow = require('../../src/models/Follow');
const Article = require('../../src/models/Article');
const NewsSource = require('../../src/models/NewsSource');
const Notification = require('../../src/models/Notification');
const { deliverNextEvent } = require('../../src/services/notificationOutbox');
const { scanStory, draftApprovedStory } = require('../../src/services/editorialWorker');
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
    it('lets guests browse stories and their claims while keeping editorial access authenticated', async () => {
      const story = await Story.findOne();
      const path = '/api/stories/' + story.id;
      const list = await request(app).get('/api/stories').expect(200);
      expect(list.body.stories.map(({ id }) => id)).toContain(story.id);
      const detail = await request(app).get(path).expect(200);
      expect(detail.body.story.articles).toHaveLength(1);
      expect(detail.body.story.impact).toBeUndefined();
      expect(detail.body.story.impactSuggestion).toBeUndefined();
      await request(app).get(path + '/claims').expect(200);
      await request(app).get(path).set('Authorization', 'Bearer invalid-token').expect(200);
      await request(app).get('/api/stories?sort=impact').expect(401);
      await request(app).get(path + '/explainer').expect(401);
      await request(app).put(path + '/impact').expect(401);
      await request(app).delete(path + '/impact').expect(401);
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

    it('ranks current story follows within a period and filters before pagination', async () => {
      const daysAgo = (days) => new Date(Date.now() - days * 86_400_000);
      const [popular, latest, stale] = await Story.create([
        { title: 'Popular safety', topic: 'public-safety', lastActivityAt: daysAgo(2) },
        { title: 'Latest safety', topic: 'public-safety', lastActivityAt: daysAgo(0.5) },
        { title: 'Older safety', topic: 'public-safety', lastActivityAt: daysAgo(60) }
      ]);
      const reader = await User.findOne({ role: 'Reader' });
      const admin = await User.findOne({ role: 'Admin' });
      await Follow.insertMany([
        { user: reader._id, kind: 'story', target: popular.id, createdAt: daysAgo(2) },
        { user: admin._id, kind: 'story', target: latest.id, createdAt: daysAgo(12) },
        { user: reader._id, kind: 'story', target: stale.id, createdAt: daysAgo(12) },
        { user: admin._id, kind: 'story', target: stale.id, createdAt: daysAgo(12) },
        { user: reader._id, kind: 'topic', target: 'public-safety', createdAt: daysAgo(1) }
      ]);
      const get = (period) => request(app).get('/api/stories').query({
        sort: 'followed', period, topic: 'public-safety', limit: 1
      }).set('Authorization', 'Bearer ' + readerToken).expect(200);
      const daily = await get('day');
      expect(daily.body.stories[0]).toMatchObject({ id: latest.id });
      expect(daily.body.pagination.totalItems).toBe(1);
      const weekly = await get('week');
      expect(weekly.body.stories[0]).toMatchObject({ id: popular.id, followerCount: 1 });
      expect(weekly.body.pagination).toMatchObject({ totalItems: 2, totalPages: 2 });
      expect((await get('month')).body.pagination.totalItems).toBe(2);
      const yearly = await get('year');
      expect(yearly.body.stories[0]).toMatchObject({ id: stale.id, followerCount: 2 });
      expect(yearly.body.pagination.totalItems).toBe(3);

    });

    it('ranks coverage by distinct publishers and rejects unsupported filters', async () => {
      const secondary = await NewsSource.create({ name: 'Second Desk', type: 'Manual' });
      const [single, multi] = await Story.create([{ title: 'One publisher' }, { title: 'Two publishers' }]);
      const rows = await Article.create([
        { title: 'One report', url: 'https://example.test/one', story: single.id, source: sourceId },
        { title: 'Two reports', url: 'https://example.test/two', story: single.id, source: sourceId },
        { title: 'Third report', url: 'https://example.test/three', story: single.id, source: sourceId },
        { title: 'Fourth report', url: 'https://example.test/four', story: multi.id, source: sourceId },
        { title: 'Fifth report', url: 'https://example.test/five', story: multi.id, source: secondary.id }
      ]);
      single.articles = rows.slice(0, 3).map(({ _id }) => _id);
      multi.articles = rows.slice(3).map(({ _id }) => _id);
      await Promise.all([single.save(), multi.save()]);
      const get = (params) => request(app).get('/api/stories').query(params)
        .set('Authorization', 'Bearer ' + readerToken);
      const covered = await get({ sort: 'covered' }).expect(200);
      expect(covered.body.stories[0]).toMatchObject({ id: multi.id, sourceCount: 2, articleCount: 2 });
      expect(covered.body.stories.find(({ id }) => id === single.id)).toMatchObject({ sourceCount: 1, articleCount: 3 });
      await get({ sort: 'random' }).expect(400);
      await get({ period: 'quarter' }).expect(400);
    });

    it('lists only qualifying evidence-backed impact assessments with topic and period filters', async () => {
      const [urgent, broad, routine, older] = await Story.create([
        { title: 'Incident A', topic: 'public-safety' },
        { title: 'Incident B', topic: 'politics' },
        { title: 'Incident C', topic: 'public-safety' },
        { title: 'Incident D', topic: 'public-safety', lastActivityAt: new Date(Date.now() - 9 * 86_400_000) }
      ]);
      const assessment = {
        consequence: 'severe', reach: 'limited', urgency: 'immediate',
        reason: 'The documented closure of essential services requires immediate action.',
        evidenceUrl: 'https://example.test/official-notice'
      };
      const put = (story, fields, token = adminToken) => request(app).put('/api/stories/' + story.id + '/impact')
        .set('Authorization', 'Bearer ' + token).send(fields);
      await put(urgent, assessment, readerToken).expect(403);
      await put(urgent, { ...assessment, evidenceUrl: 'file:///sample' }).expect(400);
      const created = await put(urgent, assessment).expect(200);
      expect(created.body.impact).toMatchObject({ qualifies: true, reason: assessment.reason });
      expect(created.body.impact.reviewer).toBeUndefined();
      await put(broad, { ...assessment, consequence: 'substantial', reach: 'widespread' }).expect(200);
      await put(older, assessment).expect(200);
      const nonCritical = await put(routine, { ...assessment, urgency: 'ongoing' }).expect(200);
      expect(nonCritical.body.impact.qualifies).toBe(false);

      const get = (query) => request(app).get('/api/stories').query({ sort: 'impact', ...query })
        .set('Authorization', 'Bearer ' + readerToken).expect(200);
      expect((await get({ period: 'week' })).body.stories).toEqual([]);
      const reviewer = await User.create({ name: 'Reviewer', email: 'hall@example.test', password: 'password123', role: 'Fact-Checker' });
      const authorization = 'Bearer ' + generateToken(reviewer._id, reviewer.role);
      const sections = Object.fromEntries(['summary', 'causes', 'timeline', 'impacts'].map(key =>
        [key, { text: 'Evidence for ' + key, url: assessment.evidenceUrl }]));
      for (const story of [urgent, broad, older]) {
        const path = '/api/stories/' + story.id + '/explainer';
        const saved = await request(app).put(path).set('Authorization', authorization).send({ sections }).expect(200);
        await request(app).post(path + '/publish').set('Authorization', authorization)
          .send({ version: saved.body.draft.version }).expect(200);
      }
      const weekly = await get({ period: 'week' });
      expect(weekly.body.stories.map(({ id }) => id)).toEqual([urgent.id, broad.id]);
      expect(weekly.body.pagination.totalItems).toBe(2);
      expect((await get({ period: 'month', topic: 'public-safety' })).body.stories.map(({ id }) => id))
        .toEqual([urgent.id, older.id]);
      expect((await Story.findById(older.id)).lastActivityAt.getTime()).toBe(older.lastActivityAt.getTime());
      const read = await request(app).get('/api/stories/' + routine.id).set('Authorization', 'Bearer ' + readerToken).expect(200);
      expect(read.body.story.impact).toBeUndefined();

      await request(app).delete('/api/stories/' + urgent.id + '/impact')
        .set('Authorization', 'Bearer ' + readerToken).expect(403);
      await request(app).delete('/api/stories/' + urgent.id + '/impact')
        .set('Authorization', 'Bearer ' + adminToken).expect(204);
      expect((await get({ period: 'week' })).body.stories.map(({ id }) => id)).toEqual([broad.id]);
    });

    it('previews cited impact only for admins without saving or approving', async () => {
      const story = await Story.findOne().lean();
      const path = '/api/stories/' + story._id + '/impact/preview';
      const preview = () => request(app).post(path).set('Authorization', 'Bearer ' + adminToken);
      const fields = { consequence: 'severe', reach: 'regional', urgency: 'immediate', reason: 'Power outage.' };
      const response = source => ({ ok: true, json: async () => ({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify({ ...fields, source }) }] } }]
      }) });
      const previous = process.env.GEMINI_API_KEY;
      process.env.GEMINI_API_KEY = 'mock-key';
      const provider = jest.spyOn(global, 'fetch').mockResolvedValue({ status: 429 })
        .mockResolvedValueOnce(response(1)).mockResolvedValueOnce(response(99));
      try {
        await request(app).post(path).expect(401);
        await request(app).post(path).set('Authorization', 'Bearer ' + readerToken).expect(403);
        expect(provider).not.toHaveBeenCalled();
        const { body } = await preview().expect(200);
        expect(body.draft).toEqual({ ...fields, evidenceUrl: 'https://example.com/article/1' });
        await preview().expect(502);
        await preview().expect(429);
        expect(await Story.findById(story._id).lean()).toEqual(story);
        await Article.deleteMany({ story: story._id });
        await preview().expect(400);
        await preview().expect(400);
        await preview().expect(429);
        expect(provider).toHaveBeenCalledTimes(3);
      } finally {
        provider.mockRestore();
        if (previous === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = previous;
      }
    });

    it('shortlists with Gemini, delivers role notifications, and waits for Fact-Check publication', async () => {
      const story = await Story.findOne();
      const reviewer = await User.create({ name: 'Reviewer', email: 'ai-hall@example.test', password: 'password123', role: 'Fact-Checker' });
      const admin = await User.findOne({ role: 'Admin' });
      const sections = Object.fromEntries(['summary', 'causes', 'timeline', 'impacts'].map(key =>
        [key, { text: 'Reviewed evidence for ' + key, source: 1 }]));
      const respond = (value) => ({
        ok: true, json: async () => ({
          candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(value) }] } }]
        })
      });
      const previousKey = process.env.GEMINI_API_KEY;
      process.env.GEMINI_API_KEY = 'mock-key';
      const fetch = jest.spyOn(global, 'fetch')
        .mockResolvedValueOnce(respond({ consequence: 'severe', reach: 'regional', urgency: 'immediate',
          reason: 'Essential services are disrupted.', source: 1 }))
        .mockResolvedValueOnce(respond(sections));
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      try {
        await scanStory(day);
        await draftApprovedStory(day);
        expect(fetch).toHaveBeenCalledTimes(1);
        await deliverNextEvent();
        const path = '/api/stories/' + story.id;
        const adminAuth = 'Bearer ' + adminToken;
        const readerAuth = 'Bearer ' + readerToken;
        const listing = () => request(app).get('/api/stories?sort=impact').set('Authorization', readerAuth).expect(200);
        const suggestion = (await request(app).get(path).set('Authorization', adminAuth).expect(200)).body.story.impactSuggestion;
        expect(suggestion.evidenceUrl).toBe('https://example.com/article/1');
        expect((await request(app).get(path).set('Authorization', readerAuth).expect(200)).body.story.impactSuggestion).toBeUndefined();
        await request(app).put(path + '/impact').set('Authorization', adminAuth).send(suggestion).expect(200);
        await deliverNextEvent();
        await draftApprovedStory(day);
        await deliverNextEvent();
        expect((await listing()).body.stories).toEqual([]);
        const notifications = await Notification.find().sort({ _id: 1 }).lean();
        expect(notifications.map(({ user, type }) => [String(user), type])).toEqual([
          [admin.id, 'IMPACT_SUGGESTED'], [reviewer.id, 'EXPLAINER_REQUESTED'], [reviewer.id, 'EXPLAINER_READY']
        ]);
        const reviewerAuth = 'Bearer ' + generateToken(reviewer._id, reviewer.role);
        const { body } = await request(app).get(path + '/explainer').set('Authorization', reviewerAuth).expect(200);
        expect(body.draft.sections.causes).toEqual({ text: sections.causes.text, url: suggestion.evidenceUrl });
        await request(app).post(path + '/explainer/publish').set('Authorization', reviewerAuth)
          .send({ version: body.draft.version }).expect(200);
        expect((await listing()).body.stories.map(({ id }) => id)).toEqual([story.id]);
      } finally {
        fetch.mockRestore();
        if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
        else process.env.GEMINI_API_KEY = previousKey;
      }
    });

    it('keeps an explainer draft private until a Fact-Checker publishes it', async () => {
      const story = await Story.findOne();
      const reviewer = await User.create({ name: 'Reviewer', email: 'explainer@example.test', password: 'password123', role: 'Fact-Checker' });
      const authorization = 'Bearer ' + generateToken(reviewer._id, reviewer.role);
      const path = '/api/stories/' + story.id + '/explainer';
      const sections = Object.fromEntries(['summary', 'causes', 'timeline', 'impacts'].map(key =>
        [key, { text: 'Evidence summary for ' + key, url: 'https://example.test/evidence' }]));
      await request(app).put(path).set('Authorization', 'Bearer ' + adminToken).send({ sections }).expect(403);
      const saved = await request(app).put(path).set('Authorization', authorization).send({ sections }).expect(200);
      const read = () => request(app).get(path).set('Authorization', 'Bearer ' + readerToken).expect(200);
      expect((await read()).body).toEqual({ published: null });
      await request(app).post(path + '/publish').set('Authorization', authorization).send({ version: 99 }).expect(409);
      await request(app).post(path + '/publish').set('Authorization', authorization).send({ version: saved.body.draft.version }).expect(200);
      expect((await read()).body.published.sections).toEqual(sections);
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
