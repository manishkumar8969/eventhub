const request = require('supertest');
const app = require('../../src/app');

describe('Health Check & Core App Foundation', () => {
  it('GET /api/health returns 200 with expected status payload and security headers', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'success',
      message: 'EventHub API is running',
    });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 404 JSON error for unknown routes', async () => {
    const res = await request(app).get('/api/non-existent-route');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: 'Route not found',
    });
  });
});
