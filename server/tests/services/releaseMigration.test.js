const { createHash } = require('node:crypto');
const { connect, disconnect, clear } = require('../db');
const { migrateLegacyBatch } = require('../../src/services/releaseMigration');
const { importArticle } = require('../../src/services/ingestionService');
const { findArticle } = require('../../src/services/articlePersistence');
const Article = require('../../src/models/Article');
const ArticleVersion = require('../../src/models/ArticleVersion');
const Story = require('../../src/models/Story');
const Claim = require('../../src/models/Claim');
const ClaimObservation = require('../../src/models/ClaimObservation');
const NewsSource = require('../../src/models/NewsSource');
const User = require('../../src/models/User');
const OutboxEvent = require('../../src/models/OutboxEvent');

let source;
const day = new Date('2025-01-10T08:00:00Z');
const statement = 'Riverside officials confirmed 26 households evacuated on 2025-01-10.';

const makeArticle = (url, fields) => Article.create({
  title: 'Riverside flood evacuation', content: statement, url, publishedDate: day,
  source: source._id, createdAt: day, ...fields
});

beforeAll(() => connect({ replicaSet: true }), 300000);
afterAll(disconnect, 30000);
beforeEach(async () => {
  await clear();
  source = await NewsSource.create({ name: 'Northbank', type: 'Manual', originGroup: 'Northbank', credibilityScore: 0.8 });
});

test('dry-run and resumable replay preserve identities, historical dates, source ratings, and old verdicts', async () => {
  const user = await User.create({ name: 'Reviewer', email: 'reviewer@example.test', password: 'migrate123', role: 'Fact-Checker' });
  const original = await makeArticle('https://example.test/report#feed');
  const story = await Story.create({ title: original.title, articles: [original._id], firstSeenAt: day, lastActivityAt: day });
  const claim = await Claim.create({ text: statement, story: story._id, articles: [original._id], verdict: 'True', verdictBy: user._id });
  const versioned = await makeArticle('https://example.test/other', {
    story: story._id, canonicalUrl: 'https://example.test/other', revisionNumber: 1
  });
  const fingerprint = createHash('sha256').update(JSON.stringify([versioned.title, statement])).digest('hex');
  await ArticleVersion.create({ article: versioned._id, number: 1, fingerprint, title: versioned.title, content: statement, createdAt: day });

  const replay = await importArticle(source.id, { title: versioned.title, url: versioned.url, content: statement, publishedDate: day });
  expect(replay).toMatchObject({ skipped: 1, saved: 0 });
  expect(await ClaimObservation.countDocuments({ article: versioned._id })).toBe(0);

  expect(await findArticle('https://example.test/report')).toBeNull();
  const dry = await migrateLegacyBatch({ limit: 1 });
  expect(dry).toMatchObject({ mode: 'dry-run', candidates: 2, selected: 1, migrated: 0, blockers: [], counts: { legacyVerdicts: 1 } });
  expect(await ClaimObservation.countDocuments()).toBe(0);
  const first = await migrateLegacyBatch({ apply: true, limit: 1 });
  expect(first).toMatchObject({ migrated: 1, nextAfter: original.id });
  const next = await migrateLegacyBatch({ apply: true, limit: 1, after: first.nextAfter });
  expect(next).toMatchObject({ migrated: 1, nextAfter: versioned.id });
  expect(await migrateLegacyBatch()).toMatchObject({ blockers: [], candidates: 0, counts: { storyClaimCountsOutOfSync: 0 } });
  expect((await findArticle('https://example.test/report')).id).toBe(original.id);
  expect(await Claim.findById(claim.id).lean()).toMatchObject({ verdict: 'True', verdictBy: user._id });
  const updatedStory = await Story.findById(story.id).lean();
  expect(updatedStory.articles).toEqual([original._id, versioned._id]);
  expect(updatedStory.lastActivityAt).toEqual(day);
  expect(await ClaimObservation.countDocuments({ claim: claim._id })).toBeGreaterThan(0);
  expect(await ClaimObservation.countDocuments({ article: versioned._id })).toBeGreaterThan(0);
  expect(await ArticleVersion.countDocuments()).toBe(2);
  expect(await OutboxEvent.countDocuments()).toBe(0);
  expect((await NewsSource.findById(source.id)).credibilityScore).toBe(0.8);
});

test('report ambiguous URL aliases and incompatible ratings without editing records', async () => {
  await makeArticle('https://example.test/news#a');
  await makeArticle('https://example.test/news#b');
  await NewsSource.collection.updateOne({ _id: source._id }, { $set: { credibilityScore: 80 } });
  expect(await migrateLegacyBatch({ apply: true })).toMatchObject({
    blockers: ['sourceRatingsInvalid', 'canonicalCollisions'],
    candidates: 2, migrated: 0
  });
  expect(await Article.countDocuments({ canonicalUrl: { $exists: true } })).toBe(0);
});

test('blocks a legacy claim whose article belongs to another story', async () => {
  const first = await Story.create({ title: 'First' });
  const second = await Story.create({ title: 'Second' });
  const article = await makeArticle('https://example.test/news', { story: first._id });
  await Claim.create({ text: statement, story: second._id, articles: [article._id] });
  expect(await migrateLegacyBatch({ apply: true })).toMatchObject({ blockers: ['invalidClaimLinks'], migrated: 0 });
});
