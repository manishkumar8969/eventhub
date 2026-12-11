const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const { connectTestDB, clearTestDB, closeTestDB } = require('../helpers/db');
const app = require('../../src/app');
const { createApp } = require('../../src/app');
const User = require('../../src/models/User');
const { authenticate, requireAdmin } = require('../../src/middleware/auth');
const errorHandler = require('../../src/middleware/errorHandler');
const ROLES = require('../../src/constants/roles');

const buildProtectedProbeApp = () => {
  const probeApp = express();
  probeApp.use(express.json());
  probeApp.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ success: true, user: req.user });
  });
  probeApp.get('/admin-only', authenticate, requireAdmin, (req, res) => {
    res.status(200).json({ success: true, user: req.user });
  });
  probeApp.use(errorHandler);
  return probeApp;
};

describe('Authentication & Authorization API', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  describe('POST /api/auth/register', () => {
    it('registers a user, hashes password, ignores injected role, and returns token', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Priya Nair',
        email: 'Priya.Nair@Example.com',
        password: 'Password123!',
        role: 'admin',
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Priya Nair',
        email: 'priya.nair@example.com',
        role: ROLES.USER,
      });
      expect(res.body.user.passwordHash).toBeUndefined();

      const stored = await User.findById(res.body.user.id).select('+passwordHash');
      expect(stored).not.toBeNull();
      expect(stored.role).toBe(ROLES.USER);
      expect(stored.passwordHash).not.toBe('Password123!');
      expect(stored.passwordHash.startsWith('$2')).toBe(true);
    });

    it('rejects duplicate normalized email with 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'First User',
        email: 'duplicate@example.com',
        password: 'Password123!',
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Second User',
        email: '  DUPLICATE@example.com ',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 with field errors for invalid registration input', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'A',
        email: 'invalid-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        password: 'Password123!',
      });
    });

    it('logs in with valid credentials and normalized email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: '  ROHAN@Example.com ',
        password: 'Password123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toEqual(expect.any(String));
      expect(res.body.user).toEqual({
        id: expect.any(String),
        name: 'Rohan Mehta',
        email: 'rohan@example.com',
        role: ROLES.USER,
      });
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'rohan@example.com',
        password: 'WrongPassword123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects unknown email with 401', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('enforces login rate limiting with 429 after repeated requests', async () => {
      const limitedApp = createApp({ authRateLimitMax: 2 });

      await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'rohan@example.com', password: 'WrongPassword1' });
      await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'rohan@example.com', password: 'WrongPassword2' });
      const thirdRes = await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: 'rohan@example.com', password: 'WrongPassword3' });

      expect(thirdRes.status).toBe(429);
      expect(thirdRes.body.success).toBe(false);
    });
  });

  describe('JWT authentication & admin authorization middleware', () => {
    it('rejects missing, malformed, and expired tokens with 401', async () => {
      const probeApp = buildProtectedProbeApp();

      const missingRes = await request(probeApp).get('/protected');
      expect(missingRes.status).toBe(401);

      const malformedRes = await request(probeApp)
        .get('/protected')
        .set('Authorization', 'Bearer not-a-valid-jwt');
      expect(malformedRes.status).toBe(401);

      const expiredToken = jwt.sign(
        { sub: '507f1f77bcf86cd799439011', role: ROLES.USER },
        process.env.JWT_SECRET,
        { algorithm: 'HS256', expiresIn: '-1s' }
      );
      const expiredRes = await request(probeApp)
        .get('/protected')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(expiredRes.status).toBe(401);
    });

    it('rejects token if user was deleted from database', async () => {
      const probeApp = buildProtectedProbeApp();
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Temp User',
        email: 'temp@example.com',
        password: 'Password123!',
      });

      await User.findByIdAndDelete(registerRes.body.user.id);

      const res = await request(probeApp)
        .get('/protected')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(401);
    });

    it('blocks standard user from admin route with 403 and allows live admin user', async () => {
      const probeApp = buildProtectedProbeApp();
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Standard User',
        email: 'member@example.com',
        password: 'Password123!',
      });

      const userForbiddenRes = await request(probeApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${registerRes.body.token}`);
      expect(userForbiddenRes.status).toBe(403);

      await User.findByIdAndUpdate(registerRes.body.user.id, { role: ROLES.ADMIN });

      const adminAllowedRes = await request(probeApp)
        .get('/admin-only')
        .set('Authorization', `Bearer ${registerRes.body.token}`);
      expect(adminAllowedRes.status).toBe(200);
      expect(adminAllowedRes.body.user.role).toBe(ROLES.ADMIN);
    });
  });
});
