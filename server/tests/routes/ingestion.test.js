const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const NewsSource = require('../../src/models/NewsSource');
const IngestionRun = require('../../src/models/IngestionRun');
const { runScheduledIngestion } = require('../../src/services/ingestionScheduler');
const Article = require('../../src/models/Article');
const ArticleVersion = require('../../src/models/ArticleVersion');
const Claim = require('../../src/models/Claim');
const ClaimObservation = require('../../src/models/ClaimObservation');
const Story = require('../../src/models/Story');
const User = require('../../src/models/User');
const generateToken = require('../../src/utils/generateToken');
const feedTransport = require('../../src/services/feedTransport');

const article = {
  title: 'City council confirms 26 homes restored',
  url: 'https://example.com/council/restoration',
  content: 'The city council confirmed 26 homes were restored.',
  publishedDate: '2025-01-10T09:00:00Z'
};
let apiSource;
let manualSource;
let adminToken;
let factCheckerToken;

const pullFeed = () => request(app)
  .post('/api/sources/' + apiSource.id + '/ingest')
  .set('Authorization', 'Bearer ' + adminToken);

const submitManual = (token, values = {}) => request(app)
  .post('/api/articles/import')
  .set('Authorization', 'Bearer ' + token)
  .send({ sourceId: manualSource.id, ...article, ...values });

beforeAll(() => connect({ replicaSet: true }), 300000);
afterAll(disconnect, 30000);
afterEach(() => jest.restoreAllMocks());
beforeEach(async () => {
  await clear();
  apiSource = await NewsSource.create({ name: 'City API', type: 'API', url: 'https://example.com/feed.json' });
  manualSource = await NewsSource.create({ name: 'City Desk', type: 'Manual' });
  const admin = await User.create({ name: 'Admin', email: 'admin@t.com', password: 'Password123', role: 'Admin' });
  const reviewer = await User.create({ name: 'Reviewer', email: 'reviewer@t.com', password: 'Password123', role: 'Fact-Checker' });
  adminToken = generateToken(admin.id, admin.role);
  factCheckerToken = generateToken(reviewer.id, reviewer.role);
});

describe('JSON source ingestion', () => {
  it('saves valid articles, reports invalid entries, and skips repeat URLs', async () => {
    const payload = { articles: [{ ...article, url: '' }, article] };
    const fetchFeed = jest.spyOn(feedTransport, 'fetchRemoteFeed').mockResolvedValue(JSON.stringify(payload));
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});

    const first = await pullFeed();
    const repeat = await pullFeed();

    expect(first.status).toBe(200);
    expect(first.body.summary).toMatchObject({ saved: 1, skipped: 0, errors: 1 });
    expect(repeat.body.summary).toMatchObject({ saved: 0, skipped: 1, errors: 1 });
    expect(fetchFeed).toHaveBeenCalledWith(apiSource.url, 'application/json');
    expect(log).toHaveBeenCalledWith('Could not process a feed article', expect.objectContaining({ error: 'ValidationError' }));
    expect(await Article.countDocuments({ source: apiSource.id })).toBe(1);
  });

  it.each(['not json', '{"items":[]}'])('reports an unsupported JSON feed as an upstream error', async (response) => {
    jest.spyOn(feedTransport, 'fetchRemoteFeed').mockResolvedValue(response);
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const res = await pullFeed();
    expect(res.status).toBe(502);
    expect(res.body.error).toBe('ExternalServiceError');
    expect(await Article.countDocuments()).toBe(0);
  });
});

describe('Manual import', () => {
  it('lists only active manual sources and only exposes their name and ID', async () => {
    await NewsSource.create({ name: 'Inactive desk', type: 'Manual', isActive: false });
    const reader = await User.create({ name: 'Reader', email: 'reader@t.com', password: 'Password123', role: 'Reader' });
    const listSources = (token) => request(app).get('/api/articles/import-sources')
      .set('Authorization', 'Bearer ' + token);

    const allowed = await Promise.all([listSources(adminToken), listSources(factCheckerToken)]);
    for (const res of allowed) {
      expect(res.status).toBe(200);
      expect(res.body.sources).toEqual([{ id: manualSource.id, name: manualSource.name }]);
    }
    expect((await listSources(generateToken(reader.id, reader.role))).status).toBe(403);
    expect((await request(app).get('/api/articles/import-sources')).status).toBe(401);
  });

  it('lets a Fact-Checker import and an Admin safely repeat the import without a network request', async () => {
    const fetchFeed = jest.spyOn(feedTransport, 'fetchRemoteFeed');
    const created = await submitManual(factCheckerToken);
    const duplicate = await submitManual(adminToken);

    expect(created.status).toBe(201);
    expect(created.body.summary).toMatchObject({ saved: 1, errors: 0 });
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.summary).toMatchObject({ saved: 0, skipped: 1 });
    const stored = await Article.findOne({ url: article.url });
    expect(stored.source.toString()).toBe(manualSource.id);
    expect(stored.story).toBeDefined();
    expect(await Article.countDocuments()).toBe(1);
    expect(fetchFeed).not.toHaveBeenCalled();
  });

  it('rejects missing and unprivileged sessions', async () => {
    const reader = await User.create({ name: 'Reader', email: 'reader@t.com', password: 'Password123', role: 'Reader' });
    const guest = await request(app).post('/api/articles/import').send(article);
    const unprivileged = await submitManual(generateToken(reader.id, reader.role));

    expect(guest.status).toBe(401);
    expect(unprivileged.status).toBe(403);
    expect(await Article.countDocuments()).toBe(0);
  });

  it.each([
    { sourceId: 'invalid-id' },
    { title: ' ' },
    { content: ' ' },
    { publishedDate: '2025-01-10' },
    { publishedDate: '2025-02-30T09:00:00Z' },
    { publishedDate: '2200-01-01T00:00:00Z' }
  ])('rejects invalid article input %j', async (values) => {
    const res = await submitManual(adminToken, values);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('ValidationError');
    expect(await Article.countDocuments()).toBe(0);
  });

  it('requires the selected source to be active and Manual', async () => {
    const wrongType = await submitManual(adminToken, { sourceId: apiSource.id });
    await NewsSource.findByIdAndUpdate(manualSource.id, { isActive: false });
    const inactive = await submitManual(adminToken);

    expect(wrongType.status).toBe(400);
    expect(inactive.status).toBe(400);
    expect(await Article.countDocuments()).toBe(0);
  });
});

describe('Ingestion recovery and article versions', () => {
  it('rolls back an interrupted article and saves it on retry', async () => {
    jest.spyOn(feedTransport, 'fetchRemoteFeed').mockResolvedValue(JSON.stringify({ articles: [article] }));
    jest.spyOn(Claim.prototype, 'save').mockRejectedValueOnce(new Error('Interrupted claim write'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const first = await pullFeed();
    expect(first.body.summary).toEqual({ saved: 0, skipped: 0, errors: 1, claimsExtracted: 0 });
    expect(await Article.countDocuments()).toBe(0);
    expect(await ArticleVersion.countDocuments()).toBe(0);
    expect(await Story.countDocuments()).toBe(0);
    expect(await Claim.countDocuments()).toBe(0);
    expect(await ClaimObservation.countDocuments()).toBe(0);

    const retry = await pullFeed();
    expect(retry.body.summary).toMatchObject({ saved: 1, skipped: 0, errors: 0 });
    expect(await Article.countDocuments()).toBe(1);
    expect(await ArticleVersion.countDocuments()).toBe(1);
    const saved = await Article.findOne({ url: article.url });
    const story = await Story.findById(saved.story);
    expect(story.articles.map(String)).toEqual([saved.id]);
    expect(story.claimCount).toBe(await Claim.countDocuments({ story: story.id }));
    expect(story.claimCount).toBeGreaterThan(0);
    expect((await Claim.findOne({ story: story.id })).articleVersion).toBeDefined();
  });

  it('preserves revisions and ignores older feed copies and URL fragments', async () => {
    const first = await submitManual(adminToken, { url: article.url + '#initial' });
    expect(first.status).toBe(201);
    const unchanged = await submitManual(adminToken, {
      url: article.url,
      content: article.content.replaceAll(' ', '  '),
      publishedDate: '2025-01-10T10:00:00Z'
    });
    expect(unchanged.body.summary.skipped).toBe(1);

    const revisedTitle = 'City council confirms 31 homes restored';
    const revision = await submitManual(adminToken, { title: revisedTitle, content: 'Officials confirmed 31 homes were restored.' });
    expect(revision.status).toBe(201);
    const replay = await submitManual(adminToken, { url: article.url + '#replayed' });
    expect(replay.body.summary.skipped).toBe(1);

    const saved = await Article.findOne({ canonicalUrl: article.url });
    expect(saved.revisionNumber).toBe(2);
    expect(saved.title).toBe(revisedTitle);
    expect(await Article.countDocuments()).toBe(1);
    const versions = await ArticleVersion.find({ article: saved.id }).sort('number');
    expect(versions.map(({ title }) => title)).toEqual([article.title, revisedTitle]);
    expect(new Set(versions.map(({ fingerprint }) => fingerprint)).size).toBe(2);
    const story = await Story.findById(saved.story);
    expect(story.articles.map(String)).toEqual([saved.id]);
    expect(story.claimCount).toBe(await Claim.countDocuments({ story: story.id }));
  });

  it('finishes a legacy article that already has a reverse story link', async () => {
    const stored = await Article.create({ ...article, source: manualSource.id });
    const legacyStory = await Story.create({ title: article.title, articles: [stored.id] });

    const res = await submitManual(adminToken);
    expect(res.status).toBe(201);
    expect((await Article.findById(stored.id)).story.toString()).toBe(legacyStory.id);
    const story = await Story.findById(legacyStory.id);
    expect(story.articles.map(String)).toEqual([stored.id]);
    expect(story.claimCount).toBeGreaterThan(0);
    expect(await Story.countDocuments()).toBe(1);
    expect(await ArticleVersion.countDocuments({ article: stored.id })).toBe(1);
  });

  it('rejects overlapping pulls and allows the first worker to finish', async () => {
    let signalStarted;
    let releaseFeed;
    const started = new Promise((resolve) => { signalStarted = resolve; });
    const feed = new Promise((resolve) => { releaseFeed = resolve; });
    const fetch = jest.spyOn(feedTransport, 'fetchRemoteFeed').mockImplementation(() => {
      signalStarted();
      return feed;
    });

    const first = pullFeed().then((response) => response);
    try {
      await started;
      const second = await pullFeed();
      expect(second.status).toBe(409);
    } finally {
      releaseFeed(JSON.stringify({ articles: [article] }));
      expect((await first).status).toBe(200);
    }

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await Article.countDocuments()).toBe(1);
  });

  it('does not duplicate articles when different sources concurrently deliver one canonical URL', async () => {
    const another = await NewsSource.create({ name: 'Other desk', type: 'Manual' });
    const [a, b] = await Promise.all([
      submitManual(adminToken, { url: article.url + '#morning' }),
      submitManual(adminToken, { sourceId: another.id, url: article.url + '#afternoon' })
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(await Article.countDocuments({ canonicalUrl: article.url })).toBe(1);
    expect(await ArticleVersion.countDocuments()).toBe(1);
    expect(await Story.countDocuments()).toBe(1);
  });

  it('reclaims an expired source lease and clears it after processing', async () => {
    await NewsSource.updateOne(
      { _id: apiSource.id },
      { $set: { ingestionLease: { token: 'old-worker', expiresAt: new Date(0) } } }
    );
    jest.spyOn(feedTransport, 'fetchRemoteFeed').mockResolvedValue(JSON.stringify({ articles: [article] }));

    const res = await pullFeed();
    expect(res.status).toBe(200);
    expect(res.body.summary.saved).toBe(1);
    const source = await NewsSource.findById(apiSource.id).lean();
    expect(source.ingestionLease).toBeUndefined();
  });
});

describe('Story clustering and timeline', () => {
  const publishedDate = '2025-01-10T09:00:00Z';
  const importTitled = (title, fields = {}) => submitManual(adminToken, { title, publishedDate, ...fields });
  const linkedStory = async (url = article.url) => {
    const row = await Article.findOne({ url });
    return String(row.story);
  };

  it.each([
    ['2025-01-07T09:00:00Z', true],
    ['2025-01-13T09:00:00Z', true],
    ['2025-01-07T08:59:59.999Z', false],
    ['2025-01-13T09:00:00.001Z', false]
  ])('enforces the inclusive publication window against %s', async (date, expected) => {
    const candidate = await Story.create({ title: 'alpha bravo echo', latestPublishedAt: date });
    const res = await importTitled('alpha bravo charlie delta');
    expect(res.status).toBe(201);
    expect((await linkedStory()) === candidate.id).toBe(expected);
  });

  it('selects the best score, then latest publication, then stable ID', async () => {
    await Story.create({ title: 'alpha bravo echo', latestPublishedAt: '2025-01-11T09:00:00Z' });
    await Story.create({ title: 'alpha bravo charlie delta', latestPublishedAt: '2025-01-09T09:00:00Z' });
    const winner = await Story.create({
      _id: '000000000000000000000001',
      title: 'alpha bravo charlie delta', latestPublishedAt: publishedDate
    });
    await Story.create({
      _id: '000000000000000000000002',
      title: 'alpha bravo charlie delta', latestPublishedAt: publishedDate
    });

    expect((await importTitled('alpha bravo charlie delta')).status).toBe(201);
    expect(await linkedStory()).toBe(winner.id);
    const stored = await Article.findOne({ url: article.url });
    expect(stored.storyMatch.score).toBe(1);
    expect(stored.storyMatch.terms).toEqual(['alpha', 'bravo', 'charlie', 'delta']);
  });

  it('uses the latest article date for a legacy story and never moves it backwards', async () => {
    const legacyArticle = await Article.create({
      ...article, url: 'https://example.com/reports/original',
      source: manualSource.id, publishedDate: '2025-01-11T09:00:00Z'
    });
    const legacyStory = await Story.create({ title: article.title, articles: [legacyArticle.id] });

    expect((await submitManual(adminToken)).status).toBe(201);
    expect(await linkedStory()).toBe(legacyStory.id);
    expect((await Story.findById(legacyStory.id)).latestPublishedAt.toISOString())
      .toBe('2025-01-11T09:00:00.000Z');
  });

  it('does not group low-scoring or empty titles', async () => {
    const weak = await Story.create({ title: 'alpha bravo echo', latestPublishedAt: publishedDate });
    const empty = await Story.create({ title: 'the and for', latestPublishedAt: publishedDate });
    const secondUrl = article.url + '/empty-terms';
    expect((await importTitled('alpha bravo charlie delta extra another')).status).toBe(201);
    expect((await importTitled('the and for', { url: secondUrl })).status).toBe(201);

    expect(await linkedStory()).not.toBe(weak.id);
    expect(await linkedStory(secondUrl)).not.toBe(empty.id);
  });

  it('groups separate articles from concurrent sources into the same story', async () => {
    const secondSource = await NewsSource.create({ name: 'Second desk', type: 'Manual' });
    const secondUrl = article.url + '/independent';
    const [first, second] = await Promise.all([
      submitManual(adminToken),
      submitManual(adminToken, { sourceId: secondSource.id, url: secondUrl })
    ]);
    expect([first.status, second.status]).toEqual([201, 201]);
    expect(await Story.countDocuments()).toBe(1);
    expect(await linkedStory()).toBe(await linkedStory(secondUrl));
  });

  it('returns older reports and linked original/revised snapshots in chronological order', async () => {
    const identicalTitle = 'City council confirms 26 homes restored';
    const olderUrl = article.url + '/previous-report';
    expect((await importTitled(identicalTitle)).status).toBe(201);
    expect((await importTitled(identicalTitle, { url: olderUrl, publishedDate: '2025-01-09T09:00:00Z' })).status).toBe(201);
    expect((await importTitled(identicalTitle, { content: 'The city council confirmed 31 homes were restored.' })).status).toBe(201);

    const res = await request(app).get('/api/stories/' + await linkedStory())
      .set('Authorization', 'Bearer ' + adminToken);
    expect(res.status).toBe(200);
    const entries = res.body.story.timeline;
    expect(entries.map(({ kind }) => kind)).toEqual(['report', 'report', 'revision']);
    expect(entries[0].url).toBe(olderUrl);
    expect(entries[1].excerpt).toContain('26 homes');
    expect(entries[2].excerpt).toContain('31 homes');
    expect(entries[2].previousEntryId).toBe(entries[1].id);
    expect(entries[2].source.name).toBe(manualSource.name);
    expect(entries.map(({ occurredAt }) => occurredAt)).toEqual(entries.map(({ occurredAt }) => occurredAt).sort());
  });
});

describe('Operations history', () => {
  const listRuns = () => request(app).get('/api/ingestion-runs')
    .set('Authorization', 'Bearer ' + adminToken);

  it('records scheduled successes, partial runs and unavailable feeds without stopping the cycle', async () => {
    await NewsSource.create({
      _id: '000000000000000000000001',
      name: 'Unavailable source', type: 'RSS', url: 'https://example.test/unavailable.xml'
    });
    await NewsSource.create({ name: 'City RSS', type: 'RSS', url: 'https://example.test/city.xml' });
    await NewsSource.create({
      name: 'Disabled source', type: 'API', url: 'https://example.test/disabled.json', isActive: false
    });
    const fetchFeed = jest.spyOn(feedTransport, 'fetchRemoteFeed').mockImplementation(async (url) => {
      if (url.endsWith('unavailable.xml')) throw new Error('SENSITIVE UPSTREAM DETAIL');
      if (url.endsWith('city.xml')) {
        return '<rss version="2.0"><channel><title>City</title><item><title>Harbor storm report</title><link>https://example.test/harbor</link></item></channel></rss>';
      }
      return JSON.stringify({ articles: [{ ...article, url: '' }, article] });
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await runScheduledIngestion();
    expect(fetchFeed.mock.calls.map(([url]) => url)).toEqual([
      'https://example.test/unavailable.xml', apiSource.url, 'https://example.test/city.xml'
    ]);

    const response = await listRuns();
    expect(response.status).toBe(200);
    const statuses = Object.fromEntries(response.body.runs.map(({ sourceName, status }) => [sourceName, status]));
    expect(statuses).toEqual({ 'Unavailable source': 'failed', 'City API': 'partial', 'City RSS': 'completed' });
    expect(response.body.runs.find(({ sourceName }) => sourceName === 'City API').summary)
      .toMatchObject({ saved: 1, errors: 1 });
    expect(response.body.runs.every(({ trigger, requestId }) => trigger === 'scheduled' && requestId)).toBe(true);
    expect(JSON.stringify(response.body)).not.toMatch(/SENSITIVE UPSTREAM DETAIL|leaseToken|unavailable[.]xml/);
  });

  it('preserves counters for an interrupted run and exposes an active run before completion', async () => {
    const prior = await IngestionRun.create({
      source: apiSource.id, sourceName: apiSource.name, trigger: 'scheduled', requestId: 'fixture-previous',
      leaseToken: 'old-worker', summary: { saved: 2 }
    });
    const interrupted = (await listRuns()).body.runs[0];
    expect(interrupted).toMatchObject({ status: 'interrupted', summary: { saved: 2 } });

    let releaseFeed;
    let signalStarted;
    const started = new Promise((resolve) => { signalStarted = resolve; });
    const feed = new Promise((resolve) => { releaseFeed = resolve; });
    jest.spyOn(feedTransport, 'fetchRemoteFeed').mockImplementation(() => {
      signalStarted();
      return feed;
    });
    const pulling = pullFeed().then((res) => res);
    try {
      await started;
      const { runs } = (await listRuns()).body;
      expect(runs.find(({ trigger }) => trigger === 'admin')).toMatchObject({ status: 'running' });
      expect((await IngestionRun.findById(prior.id)).status).toBe('interrupted');
    } finally {
      releaseFeed(JSON.stringify({ articles: [article] }));
      expect((await pulling).status).toBe(200);
    }
    const { runs } = (await listRuns()).body;
    expect(runs.find(({ trigger }) => trigger === 'admin')).toMatchObject({ status: 'completed', summary: { saved: 1 } });
  });

  it('limits history to Admins and correlates sanitized security and run events with request IDs', async () => {
    const denied = await request(app).get('/api/ingestion-runs')
      .set('Authorization', 'Bearer ' + factCheckerToken);
    expect(denied.status).toBe(403);

    const login = await request(app).post('/api/auth/login')
      .send({ email: 'admin@t.com', password: 'private-test-password' });
    expect(login.status).toBe(401);

    const security = await request(app).get('/api/security-events').set('Authorization', 'Bearer ' + adminToken);
    expect(security.status).toBe(200);
    expect(security.body.events).toEqual(expect.arrayContaining([
      expect.objectContaining({ requestId: denied.headers['x-request-id'], type: 'access-denied' }),
      expect.objectContaining({ requestId: login.headers['x-request-id'], type: 'failed-login' })
    ]));
    expect(JSON.stringify(security.body)).not.toMatch(/private-test-password|admin@t.com/);
    expect((await request(app).get('/api/security-events')).status).toBe(401);

    const submitted = await submitManual(factCheckerToken);
    expect(submitted.status).toBe(201);
    const { runs } = (await listRuns()).body;
    expect(runs[0]).toMatchObject({
      status: 'completed', trigger: 'manual-import', requestId: submitted.headers['x-request-id']
    });
    expect((await request(app).get('/api/ingestion-runs?page=0').set('Authorization', 'Bearer ' + adminToken)).status).toBe(400);
  });
});

describe('Claim observation provenance', () => {
  it('preserves the same claim across revisions with separate version observations', async () => {
    const title = 'City officials confirm 26 households were helped';
    const content = 'City officials confirmed 26 households qualified on 2025-01-10.';
    const input = { title, content };
    expect((await submitManual(factCheckerToken, input)).status).toBe(201);
    expect((await submitManual(factCheckerToken, { ...input, content: content + ' The office opened early.' })).status).toBe(201);
    const repeat = await submitManual(factCheckerToken, input);
    expect(repeat.body.summary.skipped).toBe(1);

    const saved = await Article.findOne({ canonicalUrl: article.url });
    const response = await request(app).get('/api/stories/' + saved.story + '/claims')
      .set('Authorization', 'Bearer ' + adminToken);
    expect(response.status).toBe(200);
    const claim = response.body.claims.find((item) => item.text === content);
    expect(claim.observations).toHaveLength(2);
    expect(new Set(claim.observations.map((observation) => observation.articleVersionId)).size).toBe(2);
    expect(claim.observations[0]).toMatchObject({
      articleId: saved.id, excerpt: content, origin: 'body',
      source: { id: manualSource.id, name: manualSource.name },
      measurements: [{ value: '26', unit: 'households' }],
      referenceDates: ['2025-01-10']
    });
  });
});
