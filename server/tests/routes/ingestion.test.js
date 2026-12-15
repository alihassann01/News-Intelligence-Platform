const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const NewsSource = require('../../src/models/NewsSource');
const Article = require('../../src/models/Article');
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

beforeAll(connect, 300000);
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
