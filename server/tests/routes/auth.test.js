const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const User = require('../../src/models/User');
const generateToken = require('../../src/utils/generateToken');

const readerUser = {
  name: 'Test Reader',
  email: 'reader@example.com',
  password: 'Password123',
  role: 'Reader'
};

const adminUser = {
  name: 'Test Admin',
  email: 'admin@example.com',
  password: 'password123',
  role: 'Admin'
};

describe('Auth routes', () => {
  beforeAll(connect, 300000);
  afterAll(disconnect, 30000);
  beforeEach(clear);

  describe('POST /api/auth/signup', () => {
    it('creates a user and returns a token', async () => {
      const res = await request(app).post('/api/auth/signup').send(readerUser);

      expect(res.status).toBe(201);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe(readerUser.email);
      expect(res.body.user.role).toBe('Reader');
      expect(res.body.user.password).toBeUndefined();
    });

    it('hashes the stored password', async () => {
      await request(app).post('/api/auth/signup').send(readerUser);

      const user = await User.findOne({ email: readerUser.email }).select('+password');
      expect(user.password).not.toBe(readerUser.password);
      expect(user.password.startsWith('$2')).toBe(true);
    });

    it('rejects missing fields', async () => {
      const res = await request(app).post('/api/auth/signup').send({ email: 'x@example.com' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('ValidationError');
    });

    it('rejects duplicate email', async () => {
      await request(app).post('/api/auth/signup').send(readerUser);
      const res = await request(app).post('/api/auth/signup').send(readerUser);

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('DuplicateKeyError');
    });

    it('rejects self-assigned Admin role', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ ...readerUser, role: 'Admin' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ForbiddenError');
    });

    it('rejects Fact-Checker self-signup without creating an account', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ ...readerUser, role: 'Fact-Checker' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ForbiddenError');
      expect(await User.exists({ email: readerUser.email })).toBeNull();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/signup').send(readerUser);
    });

    it('logs in with valid credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: readerUser.email, password: readerUser.password });

      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.user.email).toBe(readerUser.email);
      expect(res.body.user.password).toBeUndefined();
    });

    it('rejects wrong password', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: readerUser.email, password: 'wrongpass' });

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UnauthorizedError');
    });

    it('rejects unknown email', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nobody@example.com', password: 'password123' });

      expect(res.status).toBe(401);
    });

    it('rejects missing fields', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: 'x@example.com' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns the authenticated user', async () => {
      const signup = await request(app).post('/api/auth/signup').send(readerUser);
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${signup.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe(readerUser.email);
    });

    it('rejects missing token', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.error).toBe('UnauthorizedError');
    });

    it('rejects invalid token', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer not-a-real-token');

      expect(res.status).toBe(401);
    });
  });

  describe('PUT /api/auth/users/:id/role', () => {
    let adminToken;
    let targetId;

    beforeEach(async () => {
      // Create an admin directly (bypassing the signup restriction)
      const admin = await User.create(adminUser);
      adminToken = generateToken(admin._id, admin.role);

      const reader = await User.create(readerUser);
      targetId = reader._id.toString();
    });

    it('lets only Admins look up another account by exact email', async () => {
      const lookup = (token, email) => request(app).get('/api/auth/users/lookup')
        .query({ email }).set('Authorization', 'Bearer ' + token);
      const response = await lookup(adminToken, readerUser.email.toUpperCase());
      expect(response.status).toBe(200);
      expect(response.body.user).toMatchObject({ id: targetId, role: 'Reader' });
      expect(response.body.user.password).toBeUndefined();
      expect((await lookup(generateToken(targetId, 'Reader'), readerUser.email)).status).toBe(403);
      expect((await lookup(adminToken, 'missing@example.test')).status).toBe(404);
      expect((await lookup(adminToken, 'invalid')).status).toBe(400);
    });

    it('lets an Admin change another user role', async () => {
      const res = await request(app)
        .put(`/api/auth/users/${targetId}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'Fact-Checker' });

      expect(res.status).toBe(200);
      expect(res.body.user.role).toBe('Fact-Checker');
    });

    it('blocks non-admin users', async () => {
      const signup = await request(app)
        .post('/api/auth/signup')
        .send({ ...readerUser, email: 'plainreader@example.com' });
      const res = await request(app)
        .put(`/api/auth/users/${targetId}/role`)
        .set('Authorization', `Bearer ${signup.body.token}`)
        .send({ role: 'Admin' });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('ForbiddenError');
    });

    it('blocks an Admin changing their own role', async () => {
      const admin = await User.findOne({ email: adminUser.email });
      const res = await request(app)
        .put(`/api/auth/users/${admin._id}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'Reader' });

      expect(res.status).toBe(403);
    });

    it('rejects an invalid role value', async () => {
      const res = await request(app)
        .put(`/api/auth/users/${targetId}/role`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'Superuser' });

      expect(res.status).toBe(400);
    });

    it('returns 404 for unknown user', async () => {
      const res = await request(app)
        .put('/api/auth/users/000000000000000000000000/role')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'Reader' });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('NotFoundError');
    });
  });
});
