const request = require('supertest');
const { app } = require('../../server');
const User = require('../../models/User');
const { assertTestDatabase } = require('./testDb');

const ALLOWED_ORIGIN = 'http://localhost:5173';
const DEFAULT_PASSWORD = 'password123';

const withCookie = (req, cookie) => (cookie ? req.set('Cookie', cookie) : req);

const api = (cookie) => ({
  get: (path) => withCookie(request(app).get(path), cookie),
  post: (path, body = {}) =>
    withCookie(request(app).post(path).set('Origin', ALLOWED_ORIGIN), cookie).send(body),
  put: (path, body = {}) =>
    withCookie(request(app).put(path).set('Origin', ALLOWED_ORIGIN), cookie).send(body),
  patch: (path, body = {}) =>
    withCookie(request(app).patch(path).set('Origin', ALLOWED_ORIGIN), cookie).send(body),
  delete: (path) =>
    withCookie(request(app).delete(path).set('Origin', ALLOWED_ORIGIN), cookie),
});

const registerUser = async ({
  name = 'Test User',
  email,
  password = DEFAULT_PASSWORD,
  role = 'user',
} = {}) => {
  const res = await request(app)
    .post('/api/auth/register')
    .set('Origin', ALLOWED_ORIGIN)
    .send({ name, email, password });

  if (res.statusCode !== 201) {
    throw new Error(`Failed to register test user ${email}: ${JSON.stringify(res.body)}`);
  }

  if (role === 'admin') {
    assertTestDatabase();
    await User.updateOne({ email }, { role: 'admin' });
  }

  return {
    id: res.body.id,
    name: res.body.name,
    email: res.body.email,
    cookie: res.headers['set-cookie'],
  };
};

module.exports = {
  ALLOWED_ORIGIN,
  DEFAULT_PASSWORD,
  api,
  registerUser,
};
