const request = require('supertest');
process.env.CORS_ORIGINS = 'http://localhost:5173';
const app = require('../../src/app');
const jwt = require('jsonwebtoken');
const generateToken = require('../../src/utils/generateToken');

describe('Health check', () => {
  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.timestamp).toBeDefined();
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
  });
});

describe('API request boundaries', () => {
  it('allows only configured browser origins', async () => {
    const local = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    const other = await request(app).get('/api/health').set('Origin', 'https://other.example');
    expect(local.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('reports malformed and oversized JSON without returning parser internals', async () => {
    const malformed = await request(app).post('/api/auth/signup').type('json').send('{"name":');
    expect(malformed.status).toBe(400);
    expect(malformed.body).toEqual({ error: 'ValidationError', message: 'Malformed JSON request body' });

    const oversized = await request(app).post('/api/auth/signup').send({ name: 'x'.repeat(110000) });
    expect(oversized.status).toBe(413);
    expect(oversized.body.error).toBe('PayloadTooLargeError');
  });

  it('issues two-hour tokens by default', () => {
    const previous = process.env.JWT_EXPIRES_IN;
    try {
      delete process.env.JWT_EXPIRES_IN;
      const token = jwt.decode(generateToken('000000000000000000000001', 'Reader'));
      expect(token.exp - token.iat).toBe(7200);
    } finally {
      if (previous === undefined) delete process.env.JWT_EXPIRES_IN;
      else process.env.JWT_EXPIRES_IN = previous;
    }
  });

  it('shares the IP limit across login and signup and leaves health available', async () => {
    for (let i = 0; i < 20; i++) {
      const res = await request(app).post(i % 2 ? '/api/auth/signup' : '/api/auth/login').send({});
      expect(res.status).toBe(400);
    }
    const limited = await request(app).post('/api/auth/login').send({});
    expect(limited.status).toBe(429);
    expect(limited.body.error).toBe('RateLimitError');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect((await request(app).get('/api/health')).status).toBe(200);
  });
});
