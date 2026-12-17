const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const Story = require('../../src/models/Story');
const Article = require('../../src/models/Article');
const ArticleVersion = require('../../src/models/ArticleVersion');
const ClaimObservation = require('../../src/models/ClaimObservation');
const { readEvidence } = require('../../src/services/storyEvidence');
const Claim = require('../../src/models/Claim');
const NewsSource = require('../../src/models/NewsSource');
const User = require('../../src/models/User');
const generateToken = require('../../src/utils/generateToken');
const OutboxEvent = require('../../src/models/OutboxEvent');
const { importArticle } = require('../../src/services/ingestionService');
const { flagClaim } = require('../../src/services/claimFlagging');

let adminToken;
let readerToken;
let factCheckerToken;
let storyId;
let claimId;
let valueId;

const setup = async () => {
  const source = await NewsSource.create({
    name: 'Test Feed', originGroup: 'Independent Desk', type: 'RSS', url: 'https://example.com/rss', credibilityScore: 0.8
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
    text: 'Riverside officials confirmed 26 households evacuated on 2025-01-10.',
    story: story._id,
    articles: [article._id]
  });
  claimId = claim._id.toString();
  const version = await ArticleVersion.create({
    article: article.id, number: 1, fingerprint: 'test', title: article.title, publishedDate: new Date('2025-01-10')
  });
  await ClaimObservation.create({
    claim: claimId, story: storyId, article: article.id, articleVersion: version.id, source: source.id,
    excerptKey: claim.text, excerpt: claim.text, origin: 'body', entity: 'Riverside officials',
    measurements: [{ raw: '26 households', value: '26', unit: 'households' }], referenceDates: ['2025-01-10']
  });
  const { groups } = await readEvidence(storyId);
  valueId = groups[0].values[0].id;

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
  beforeAll(() => connect({ replicaSet: true }), 300000);
  afterAll(disconnect, 30000);
  beforeEach(async () => { await clear(); await setup(); });

  describe('GET /api/stories/:id/claims', () => {
    it('returns story claims to guests', async () => {
      const res = await request(app).get('/api/stories/' + storyId + '/claims').expect(200);
      expect(res.body.claims.length).toBeGreaterThan(0);
    });

    it('returns claims for a signed-in Reader', async () => {
      const res = await request(app).get(`/api/stories/${storyId}/claims`)
        .set('Authorization', 'Bearer ' + readerToken);

      expect(res.status).toBe(200);
      expect(res.body.claims).toHaveLength(1);
      expect(res.body.claims[0].text).toBe('Riverside officials confirmed 26 households evacuated on 2025-01-10.');
      expect(res.body.claims[0].verdict).toBe('Unverified');
    });

    it('shows new conflicting reports on both story pages without moving either verdict', async () => {
      const rival = await NewsSource.create({
        name: 'Riverside Chronicle', type: 'Manual', originGroup: 'Independent Regional News'
      });
      const getClaims = (id) => request(app).get('/api/stories/' + id + '/claims')
        .set('Authorization', 'Bearer ' + readerToken).expect(200);
      const publish = (id, selectedValue, verdict) => request(app).post('/api/claims/' + id + '/verdict')
        .set('Authorization', 'Bearer ' + factCheckerToken)
        .send({ valueId: selectedValue, verdict, note: 'Checked original records', evidenceUrl: 'https://example.test/report', expectedVersion: 0 })
        .expect(200);
      const ingest = (headline, value, origin, date = '2025-01-10T02:00:00Z') =>
        importArticle(origin.id, {
          title: headline,
          url: 'https://example.test/' + headline.toLowerCase().replaceAll(' ', '-'),
          content: 'Riverside officials confirmed ' + value + ' households evacuated on 2025-01-10.',
          publishedDate: date
        });

      await publish(claimId, valueId, 'Disputed');
      expect((await getClaims(storyId)).body.relatedComparisons).toEqual([]);
      await ingest('Local Riverside Flood Evacuation', 31, rival);
      const otherStory = await Story.findOne({ title: 'Local Riverside Flood Evacuation' });
      expect(otherStory.id).not.toBe(storyId);
      const otherClaim = await Claim.findOne({ story: otherStory.id, text: /31 households/ });
      const otherValue = (await getClaims(otherStory.id)).body.groups.find(({ unit }) => unit === 'households').values[0];
      await publish(otherClaim.id, otherValue.id, 'Verified');

      const sharedOrigin = await NewsSource.create({
        name: 'Regional Wire Copy', type: 'Manual', originGroup: 'Independent Desk'
      });
      await ingest('Emergency Shelter Briefing', 38, sharedOrigin);
      await ingest('Recovery Assessment Report', 42, rival, '2025-01-18T02:00:00Z');

      const [first, second] = await Promise.all([getClaims(storyId), getClaims(otherStory.id)]);
      expect(first.body.relatedComparisons).toHaveLength(1);
      const [comparison] = first.body.relatedComparisons;
      expect(comparison.local.value).toMatchObject({ value: '26', history: [{ decision: 'Disputed' }] });
      expect(comparison.related.value).toMatchObject({ value: '31', history: [{ decision: 'Verified' }] });
      expect(second.body.relatedComparisons).toHaveLength(2);
      const reciprocal = second.body.relatedComparisons.find(({ id }) => id === comparison.id);
      expect(reciprocal.local.storyId).toBe(otherStory.id);
      expect(reciprocal.related.storyId).toBe(storyId);
      expect(first.body.comparisons).toEqual([]);
      expect(await Article.countDocuments({ story: otherStory.id })).toBe(1);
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

    it('enforces the UTC quota across concurrent flags on different claims', async () => {
      const targets = await Claim.create(Array.from({ length: 6 }, (_, index) => ({ text: 'Claim ' + index, story: storyId })));
      const results = await Promise.all(targets.map((target) => request(app)
        .post('/api/claims/' + target.id + '/flag').set('Authorization', 'Bearer ' + readerToken)
        .send({ reason: 'Check original report' })));
      expect(results.map(({ status }) => status).sort()).toEqual([200, 200, 200, 200, 200, 429]);
    });

    it('opens a new quota at UTC midnight while keeping prior flags unique', async () => {
      const user = await User.findOne({ role: 'Reader' });
      const targets = await Claim.create(Array.from({ length: 6 }, (_, index) => ({ text: 'UTC claim ' + index, story: storyId })));
      const before = new Date('2026-12-16T23:59:59.999Z');
      const after = new Date('2026-12-17T00:00:00.000Z');
      for (const claim of targets.slice(0, 5)) {
        await flagClaim(claim.id, user._id, 'Check original report', before);
      }
      await expect(flagClaim(targets[5].id, user._id, 'Check original report', before)).rejects.toThrow('Daily flag limit');
      await expect(flagClaim(targets[5].id, user._id, 'Check original report', after)).resolves.toBe(1);
      await expect(flagClaim(targets[0].id, user._id, 'Check original report', after)).rejects.toThrow('already flagged');
    });

    it('rejects concurrent repeated flags without counting them twice', async () => {
      const flag = () => request(app).post('/api/claims/' + claimId + '/flag')
        .set('Authorization', 'Bearer ' + readerToken).send({ reason: 'Check original report' });
      const responses = await Promise.all([flag(), flag()]);
      expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
      expect((await Claim.findById(claimId)).flagCount).toBe(1);
    });
  });

  describe('POST /api/claims/:id/verdict', () => {
    it('lets a Fact-Checker set a verdict', async () => {
      const res = await request(app)
        .post(`/api/claims/${claimId}/verdict`)
        .set('Authorization', `Bearer ${factCheckerToken}`)
        .send({ verdict: 'Verified', valueId, note: 'Verified by official source', evidenceUrl: 'https://example.test/report', expectedVersion: 0 });

      expect(res.status).toBe(200);
      expect(res.body.review.decision).toBe('Verified');
      expect(res.body.review.reviewer.id).toBeDefined();
      expect(await OutboxEvent.countDocuments({ type: 'CLAIM_VERDICT', story: storyId })).toBe(1);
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
        .send({ verdict: 'Verified', valueId, note: 'Reviewed original report', evidenceUrl: 'https://example.test/report', expectedVersion: 0 });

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
        .send({ verdict: 'Verified', valueId, note: 'Reviewed original report', evidenceUrl: 'https://example.test/report', expectedVersion: 0 });

      expect(res.status).toBe(401);
    });

    it('returns 404 for unknown claim', async () => {
      const res = await request(app)
        .post('/api/claims/000000000000000000000000/verdict')
        .set('Authorization', `Bearer ${factCheckerToken}`)
        .send({ verdict: 'Verified', valueId, note: 'Reviewed original report', evidenceUrl: 'https://example.test/report', expectedVersion: 0 });

      expect(res.status).toBe(404);
    });
  });
  it('keeps verdict history and rejects stale reviewers', async () => {
    const publish = (verdict, expectedVersion) => request(app)
      .post('/api/claims/' + claimId + '/verdict').set('Authorization', 'Bearer ' + factCheckerToken)
      .send({ valueId, verdict, expectedVersion, note: 'Evaluate the source report.', evidenceUrl: 'https://example.test/report' });
    expect((await publish('Disputed', 0)).status).toBe(200);
    expect((await publish('Verified', 0)).status).toBe(409);
    expect((await publish('Debunked', 1)).status).toBe(200);
    const res = await request(app).get('/api/stories/' + storyId + '/claims')
      .set('Authorization', 'Bearer ' + readerToken);
    const value = res.body.groups[0].values[0];
    expect(value.score).toMatchObject({ effective: 0 });
    expect(value.history.map(({ decision }) => decision)).toEqual(['Debunked', 'Disputed']);
  });

  it('queues flags for Fact-Checkers and refuses a Reader', async () => {
    await request(app).post('/api/claims/' + claimId + '/flag')
      .set('Authorization', 'Bearer ' + readerToken).send({ reason: 'Check this source' });
    const queue = await request(app).get('/api/claim-review/queue').set('Authorization', 'Bearer ' + factCheckerToken);
    expect(queue.body.items[0]).toMatchObject({ type: 'flag', claimId, reason: 'Check this source' });
    const denied = await request(app).get('/api/claim-review/queue').set('Authorization', 'Bearer ' + readerToken);
    expect(denied.status).toBe(403);
  });

  it('paginates older flags before newer flags across stories', async () => {
    const reader = await User.findOne({ role: 'Reader' });
    const otherStory = await Story.create({ title: 'Another story', firstSeenAt: new Date() });
    const targets = await Claim.create(Array.from({ length: 21 }, (_, index) => ({
      text: 'Review item ' + index,
      story: index % 2 ? storyId : otherStory._id,
      flagCount: 1,
      flags: [{ user: reader._id, reason: 'Review the evidence', flaggedAt: new Date(Date.UTC(2025, 0, index + 1)) }]
    })));
    const queue = (page) => request(app).get('/api/claim-review/queue').query({ page })
      .set('Authorization', 'Bearer ' + factCheckerToken);
    const first = await queue(1);
    expect(first.body.pagination).toEqual({ currentPage: 1, totalPages: 2, totalItems: 21 });
    expect(first.body.items.map(({ id }) => id)).toEqual(targets.slice(0, 20).map(({ id }) => id));
    const second = await queue(2);
    expect(second.body.items.map(({ id }) => id)).toEqual([targets[20].id]);
  });

  it('removes a rejected candidate from the queue and rejects stale decisions', async () => {
    const rival = await NewsSource.create({
      name: 'Harbor newsroom', type: 'Manual', originGroup: 'Harbor origin'
    });
    const first = await ClaimObservation.findOne({ claim: claimId }).lean();
    const { _id, ...fields } = first;
    await ClaimObservation.create({
      ...fields, source: rival.id,
      excerpt: 'Riverside officials confirmed 31 households evacuated on 2025-01-10.',
      excerptKey: 'rival observation', measurements: [{ raw: '31 households', value: '31', unit: 'households' }]
    });
    const auth = 'Bearer ' + factCheckerToken;
    const before = await request(app).get('/api/claim-review/queue').set('Authorization', auth);
    const comparison = before.body.items.find((item) => item.type === 'comparison');
    expect(comparison).toBeDefined();
    const decide = () => request(app).post('/api/claim-review/comparisons/' + comparison.id).set('Authorization', auth)
      .send({ storyId, decision: 'Rejected', note: 'The source used a different reporting basis.', expectedVersion: 0 });
    const decisions = await Promise.all([decide(), decide()]);
    expect(decisions.map(({ status }) => status).sort()).toEqual([200, 409]);
    const after = await request(app).get('/api/claim-review/queue').set('Authorization', auth);
    expect(after.body.items).toEqual([]);
    const publicEvidence = await request(app).get('/api/stories/' + storyId + '/claims').set('Authorization', 'Bearer ' + readerToken);
    expect(publicEvidence.body.comparisons[0].history[0].decision).toBe('Rejected');
    expect(await OutboxEvent.countDocuments({ type: 'CLAIM_CONFLICT', story: storyId })).toBe(1);
  });

});
