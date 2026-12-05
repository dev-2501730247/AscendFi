process.env.GITHUB_CLIENT_ID = 'test-client-id';
process.env.GITHUB_CLIENT_SECRET = 'test-client-secret';
process.env.GITHUB_CALLBACK_URL = 'http://localhost:5000/api/auth/github/callback';

const request = require('supertest');
const { app } = require('../server');

describe('GitHub OAuth route state checks', () => {
  it('should set a state cookie and include state in the authorization redirect', async () => {
    const res = await request(app).get('/api/auth/github');
    const location = new URL(res.headers.location);
    const state = location.searchParams.get('state');

    expect(res.statusCode).toEqual(302);
    expect(location.origin).toEqual('https://github.com');
    expect(state).toMatch(/^[a-f0-9]{64}$/);
    expect(res.headers['set-cookie'][0]).toMatch(/^oauth_state=/);
  });

  it('should reject a callback with a mismatched state before authentication', async () => {
    const startRes = await request(app).get('/api/auth/github');
    const state = new URL(startRes.headers.location).searchParams.get('state');

    const res = await request(app)
      .get('/api/auth/github/callback?code=fake-code&state=wrong-state')
      .set('Cookie', `oauth_state=${state}`);

    expect(res.statusCode).toEqual(403);
    expect(res.body.message).toEqual('Invalid or missing OAuth state');
    expect(res.headers['set-cookie'][0]).toMatch(/^oauth_state=;/);
  });

  it('should reject a callback without a state cookie', async () => {
    const res = await request(app).get('/api/auth/github/callback?code=fake-code&state=fake-state');

    expect(res.statusCode).toEqual(403);
    expect(res.body.message).toEqual('Invalid or missing OAuth state');
  });
});
