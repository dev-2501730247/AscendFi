const express = require('express');
const request = require('supertest');
const { createAuthLimiter } = require('../middleware/rateLimiter');

const app = express();

app.post(
  '/login',
  createAuthLimiter({
    windowMs: 60 * 1000,
    limit: 2,
    skip: () => false,
  }),
  (req, res) => res.status(200).json({ status: 'success' })
);

describe('Auth rate limiter', () => {
  it('should return 429 after the configured limit is reached', async () => {
    const first = await request(app).post('/login');
    const second = await request(app).post('/login');
    const third = await request(app).post('/login');

    expect(first.statusCode).toEqual(200);
    expect(second.statusCode).toEqual(200);
    expect(third.statusCode).toEqual(429);
    expect(third.body.message).toEqual(
      'Too many authentication attempts, please try again after 15 minutes'
    );
  });
});
