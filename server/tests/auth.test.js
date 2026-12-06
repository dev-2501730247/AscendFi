const os = require('os');
const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { app } = require('../server');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/authMiddleware');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/ascendfi_test';
const ALLOWED_ORIGIN = 'http://localhost:5173';
const VALID_PASSWORD = 'password123';

const post = (path) => request(app).post(path).set('Origin', ALLOWED_ORIGIN);
const get = (path) => request(app).get(path);

const assertTestDatabase = () => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(`Refusing destructive test operation with NODE_ENV=${process.env.NODE_ENV}`);
  }

  if (mongoose.connection.readyState !== 1) {
    throw new Error('Refusing destructive test operation without an active database connection');
  }

  if (mongoose.connection.name !== 'ascendfi_test') {
    throw new Error(`Refusing destructive test operation against database "${mongoose.connection.name}"`);
  }
};

describe('Auth Endpoints', () => {
  beforeAll(async () => {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Authentication tests must run with NODE_ENV=test');
    }

    await mongoose.connect(TEST_DB_URI, {
      serverSelectionTimeoutMS: 5000,
      runtimeAdapters: { os },
    });
    assertTestDatabase();
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      assertTestDatabase();
      await User.deleteMany({});
    }

    await mongoose.disconnect();
  }, 30000);

  beforeEach(async () => {
    assertTestDatabase();
    await User.deleteMany({});
  });

  it('should register a new user successfully', async () => {
    const res = await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('email', 'test@example.com');
    expect(res.body).not.toHaveProperty('password');
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('should prevent registration with duplicate email', async () => {
    await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    const res = await post('/api/auth/register').send({
      name: 'Test User 2',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    expect(res.statusCode).toEqual(400);
    expect(res.body.message).toEqual('User already exists');
  });

  it('should prevent user from assigning admin role during registration', async () => {
    const res = await post('/api/auth/register').send({
      name: 'Hacker User',
      email: 'hacker@example.com',
      password: VALID_PASSWORD,
      role: 'admin',
    });

    expect(res.statusCode).toEqual(201);
    expect(res.body.role).toEqual('user');
  });

  it('should login an existing user and set JWT cookie', async () => {
    await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    const res = await post('/api/auth/login').send({
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    expect(res.statusCode).toEqual(200);
    expect(res.headers['set-cookie']).toBeDefined();
  });

  it('should reject login with wrong password', async () => {
    await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    const res = await post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrongpassword',
    });

    expect(res.statusCode).toEqual(401);
  });

  it('should reject password login for an OAuth-only user', async () => {
    await User.create({
      name: 'OAuth User',
      email: 'oauth@example.com',
      githubId: 'github-user-1',
    });

    const res = await post('/api/auth/login').send({
      email: 'oauth@example.com',
      password: VALID_PASSWORD,
    });

    expect(res.statusCode).toEqual(401);
    expect(res.body.message).toEqual('Invalid credentials');
  });

  it('should logout user and clear cookie', async () => {
    const regRes = await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    const res = await post('/api/auth/logout').set('Cookie', regRes.headers['set-cookie']);

    expect(res.statusCode).toEqual(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^jwt=;/);
  });

  it('should return consistent user fields from register, login and me', async () => {
    const credentials = {
      name: 'Consistent User',
      email: 'consistent@example.com',
      password: VALID_PASSWORD,
    };
    const registerRes = await post('/api/auth/register').send(credentials);
    const loginRes = await post('/api/auth/login').send({
      email: credentials.email,
      password: credentials.password,
    });
    const meRes = await get('/api/auth/me').set('Cookie', registerRes.headers['set-cookie']);
    const expectedKeys = ['createdAt', 'email', 'id', 'name', 'role'];

    expect(registerRes.statusCode).toEqual(201);
    expect(loginRes.statusCode).toEqual(200);
    expect(meRes.statusCode).toEqual(200);

    [registerRes, loginRes, meRes].forEach((response) => {
      expect(Object.keys(response.body).sort()).toEqual(expectedKeys);
      expect(response.body).toMatchObject({
        name: credentials.name,
        email: credentials.email,
        role: 'user',
      });
      expect(response.body.id).toMatch(/^[a-f0-9]{24}$/);
      expect(response.body).not.toHaveProperty('_id');
      expect(response.body).not.toHaveProperty('password');
      expect(response.body).not.toHaveProperty('githubId');
    });

    expect(loginRes.body.id).toEqual(registerRes.body.id);
    expect(meRes.body.id).toEqual(registerRes.body.id);
    expect(loginRes.body.createdAt).toEqual(registerRes.body.createdAt);
    expect(meRes.body.createdAt).toEqual(registerRes.body.createdAt);
  });

  it('should fetch current user profile when authenticated', async () => {
    const regRes = await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    const res = await get('/api/auth/me').set('Cookie', regRes.headers['set-cookie']);

    expect(res.statusCode).toEqual(200);
    expect(res.body.email).toEqual('test@example.com');
    expect(res.body).not.toHaveProperty('password');
  });

  it('should reject unauthenticated profile access', async () => {
    const res = await get('/api/auth/me');
    expect(res.statusCode).toEqual(401);
  });

  it('should reject profile access for a deleted user', async () => {
    const regRes = await post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: VALID_PASSWORD,
    });

    assertTestDatabase();
    await User.deleteOne({ email: 'test@example.com' });

    const res = await get('/api/auth/me').set('Cookie', regRes.headers['set-cookie']);
    expect(res.statusCode).toEqual(401);
  });

  it('should not expose password values in validation errors', async () => {
    const invalidPassword = 'p'.repeat(7);
    const res = await post('/api/auth/register').send({
      name: 'Validation User',
      email: 'validation@example.com',
      password: invalidPassword,
    });

    expect(res.statusCode).toEqual(400);
    expect(JSON.stringify(res.body)).not.toContain(invalidPassword);
    expect(res.body.errors.every((error) => !Object.prototype.hasOwnProperty.call(error, 'value'))).toBe(
      true
    );
  });

  it('should accept an 8-character password and enforce the 72-byte maximum', async () => {
    const maxBytePassword = 'a'.repeat(72);
    const validRes = await post('/api/auth/register').send({
      name: 'Byte Limit User',
      email: 'bytes@example.com',
      password: maxBytePassword,
    });
    expect(validRes.statusCode).toEqual(201);

    const tooLongRes = await post('/api/auth/register').send({
      name: 'Byte Limit User 2',
      email: 'bytes2@example.com',
      password: 'a'.repeat(73),
    });
    expect(tooLongRes.statusCode).toEqual(400);

    const multibyteRes = await post('/api/auth/register').send({
      name: 'Byte Limit User 3',
      email: 'bytes3@example.com',
      password: '\u00e9'.repeat(40),
    });
    expect(multibyteRes.statusCode).toEqual(400);
  });

  it('should reject unsafe requests without an allowed origin', async () => {
    const missingOrigin = await request(app).post('/api/auth/logout');
    expect(missingOrigin.statusCode).toEqual(403);

    const badOrigin = await request(app)
      .post('/api/auth/logout')
      .set('Origin', 'https://evil.example');
    expect(badOrigin.statusCode).toEqual(403);

    const allowedOrigin = await post('/api/auth/logout');
    expect(allowedOrigin.statusCode).toEqual(200);
  });

  it('should disable GitHub OAuth when credentials are absent', async () => {
    const startRes = await get('/api/auth/github');
    expect(startRes.statusCode).toEqual(503);

    const callbackRes = await get('/api/auth/github/callback?code=test&state=test');
    expect(callbackRes.statusCode).toEqual(503);
  });

  it('should use the current database role for authorization', async () => {
    const user = await User.create({
      name: 'Role User',
      email: 'role@example.com',
      role: 'admin',
    });

    const token = jwt.sign(
      { id: user._id.toString(), role: 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );

    assertTestDatabase();
    await User.updateOne({ _id: user._id }, { role: 'user' });

    const req = { cookies: { jwt: token } };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    await protect(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(req.user.role).toEqual('user');

    const denyNext = jest.fn();
    authorize('admin')(req, res, denyNext);

    expect(denyNext).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(403);
  });
});
