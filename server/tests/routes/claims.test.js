const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const Story = require('../../src/models/Story');
const Article = require('../../src/models/Article');
const Claim = require('../../src/models/Claim');
const NewsSource = require('../../src/models/NewsSource');
const User = require('../../src/models/User');
const generateToken = require('../../src/utils/generateToken');

let adminToken;
let readerToken;
let factCheckerToken;
let storyId;
let claimId;

const setup = async () => {
  const source = await NewsSource.create({
    name: 'Test Feed', type: 'RSS', url: 'https://example.com/rss', credibilityScore: 0.8
  });

  const story = await Story.create({ title: 'Climate Summit Agreement', firstSeenAt: new Date() });
  storyId = story._id.toString();

  const article = await Article.create({
    title: 'Climate Summit Agreement Reached',
    url: 'https://example.com/1',
    source: source._id,
    story: story._id,
    publishedDate: new Date()
  });

  const claim = await Claim.create({
    text: 'World leaders agreed to cut emissions by 50% by 2030.',
    story: story._id,
    articles: [article._id]
  });
  claimId = claim._id.toString();

  story.articles.push(article._id);
  story.claimCount = 1;
  await story.save();

  const admin = await User.create({ name: 'Admin', email: 'admin@t.com', password: 'pass123', role: 'Admin' });
  const reader = await User.create({ name: 'Reader', email: 'reader@t.com', password: 'pass123', role: 'Reader' });
  const fc = await User.create({ name: 'FC', email: 'fc@t.com', password: 'pass123', role: 'Fact-Checker' });

  adminToken = generateToken(admin._id, 'Admin');
  readerToken = generateToken(reader._id, 'Reader');
  factCheckerToken = generateToken(fc._id, 'Fact-Checker');
};

describe('Claims routes', () => {
  beforeAll(connect, 300000);
  afterAll(disconnect, 30000);
  beforeEach(async () => { await clear(); await setup(); });

  describe('GET /api/stories/:id/claims', () => {
    it('requires authentication to read story claims', async () => {
      const res = await request(app).get('/api/stories/' + storyId + '/claims');
      expect(res.status).toBe(401);
    });

    it('returns claims for a signed-in Reader', async () => {
      const res = await request(app).get(`/api/stories/${storyId}/claims`)
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.claims).toHaveLength(1);
      expect(res.body.claims[0].text).toBe('World leaders agreed to cut emissions by 50% by 2030.');
      expect(res.body.claims[0].verdict).toBe('Unverified');
    });

    it('returns 404 for unknown story', async () => {
      const res = await request(app).get('/api/stories/000000000000000000000000/claims')
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NotFoundError');
    });

    it('returns empty array when story has no claims', async () => {
      const empty = await Story.create({ title: 'Empty Story', firstSeenAt: new Date() });
      const res = await request(app).get(`/api/stories/${empty._id}/claims`)
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.claims).toHaveLength(0);
    });
  });

  describe('POST /api/claims/:id/flag', () => {
    it('lets an authenticated user flag a claim', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/flag`)
        .set('Authorization', `Bearer ${readerToken}`)
        .send({ reason: 'This seems inaccurate' });

      expect(res.status).toBe(200);
      expect(res.body.flagCount).toBe(1);
      expect(res.body.message).toMatch(/flagged/i);
    });

    it('rejects unauthenticated flag attempts', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/flag`)
        .send({ reason: 'No token' });

      expect(res.status).toBe(401);
    });

    it('rejects flag without a reason', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/flag`)
        .set('Authorization', `Bearer ${readerToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('ValidationError');
    });

    it('returns 404 for unknown claim', async () => {
      const res = await request(app)
        .post('/api/claims/000000000000000000000000/flag')
        .set('Authorization', `Bearer ${readerToken}`)
        .send({ reason: 'test' });

      expect(res.status).toBe(404);
    });

    it('enforces the 5-flag daily limit', async () => {
      const reader = await User.findOne({ email: 'reader@t.com' });

      await Claim.findByIdAndUpdate(claimId, {
        flagCount: 5,
        flags: Array.from({ length: 5 }, () => ({
          user: reader._id,
          reason: 'test',
          flaggedAt: new Date()
        }))
      });

      const res = await request(app)
        .post(`/api/claims/${claimId}/flag`)
        .set('Authorization', `Bearer ${readerToken}`)
        .send({ reason: 'sixth flag' });

      expect(res.status).toBe(429);
      expect(res.body.error).toBe('RateLimitError');
    });
  });

  describe('POST /api/claims/:id/verdict', () => {
    it('lets a Fact-Checker set a verdict', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/verdict`)
        .set('Authorization', `Bearer ${factCheckerToken}`)
        .send({ verdict: 'True', notes: 'Verified by official source' });

      expect(res.status).toBe(200);
      expect(res.body.claim.verdict).toBe('True');
      expect(res.body.claim.verdictBy).toBeDefined();
    });

    it('blocks an Admin from setting a verdict', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/verdict`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ verdict: 'False' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ForbiddenError');
      expect((await Claim.findById(claimId)).verdict).toBeUndefined();
    });

    it('blocks a Reader from setting a verdict', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/verdict`)
        .set('Authorization', `Bearer ${readerToken}`)
        .send({ verdict: 'True' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ForbiddenError');
    });

    it('rejects an invalid verdict value', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/verdict`)
        .set('Authorization', `Bearer ${factCheckerToken}`)
        .send({ verdict: 'Maybe' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('ValidationError');
    });

    it('rejects unauthenticated verdict attempts', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/verdict`)
        .send({ verdict: 'True' });

      expect(res.status).toBe(401);
    });

    it('returns 404 for unknown claim', async () => {
      const res = await request(app)
        .post('/api/claims/000000000000000000000000/verdict')
        .set('Authorization', `Bearer ${factCheckerToken}`)
        .send({ verdict: 'True' });

      expect(res.status).toBe(404);
    });
  });
});
