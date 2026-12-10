const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const User = require('../../src/models/User');
const generateToken = require('../../src/utils/generateToken');

const admin = {
  name: 'Admin User',
  email: 'admin@example.com',
  password: 'password123',
  role: 'Admin'
};

const reader = {
  name: 'Reader User',
  email: 'reader@example.com',
  password: 'password123',
  role: 'Reader'
};

let adminToken;
let readerToken;

const validSource = {
  name: 'BBC News',
  type: 'RSS',
  url: 'https://feeds.bbci.co.uk/news/rss.xml',
  credibilityScore: 0.95
};

describe('News source routes', () => {
  beforeAll(connect, 300000);
  afterAll(disconnect, 30000);
  beforeEach(async () => {
    await clear();

    const adminDoc = await User.create(admin);
    await User.create(reader);
    adminToken = generateToken(adminDoc._id, 'Admin');

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: reader.email, password: reader.password });
    readerToken = login.body.token;
  });

  describe('POST /api/sources', () => {
    it('lets an Admin create a source', async () => {
      const res = await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validSource);

      expect(res.status).toBe(201);
      expect(res.body.source.name).toBe('BBC News');
      expect(res.body.source.isActive).toBe(true);
    });

    it('rejects a Reader', async () => {
      const res = await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${readerToken}`)
        .send(validSource);

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ForbiddenError');
    });

    it('rejects unauthenticated requests', async () => {
      const res = await request(app).post('/api/sources').send(validSource);

      expect(res.status).toBe(401);
    });

    it('rejects RSS without a URL', async () => {
      const res = await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'No URL Feed', type: 'RSS' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('ValidationError');
    });

    it('rejects an out-of-range credibility score', async () => {
      const res = await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validSource, credibilityScore: 1.5 });

      expect(res.status).toBe(400);
    });

    it('rejects a duplicate name', async () => {
      await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validSource);

      const res = await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ ...validSource, url: 'https://other.example.com/rss' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('DuplicateKeyError');
    });
  });

  describe('GET /api/sources', () => {
    it('returns sources for an Admin', async () => {
      await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validSource);

      const res = await request(app)
        .get('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.sources).toHaveLength(1);
      expect(res.body.sources[0].name).toBe('BBC News');
    });

    it('rejects a Reader', async () => {
      const res = await request(app)
        .get('/api/sources')
        .set('Authorization', `Bearer ${readerToken}`);

      expect(res.status).toBe(403);
    });

    it('rejects unauthenticated requests', async () => {
      const res = await request(app).get('/api/sources');

      expect(res.status).toBe(401);
    });
  });

  describe('PATCH /api/sources/:id', () => {
    it('toggles a source active state', async () => {
      const created = await request(app)
        .post('/api/sources')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validSource);

      const res = await request(app)
        .patch(`/api/sources/${created.body.source.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false });

      expect(res.status).toBe(200);
      expect(res.body.source.isActive).toBe(false);
    });

    it('returns 404 for unknown source', async () => {
      const res = await request(app)
        .patch('/api/sources/000000000000000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NotFoundError');
    });

    it('rejects a non-boolean isActive', async () => {
      const res = await request(app)
        .patch('/api/sources/000000000000000000000000')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: 'yes' });

      expect(res.status).toBe(400);
    });
  });
});
