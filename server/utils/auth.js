const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { isCookieSecure } = require('../config/env');

const AUTH_COOKIE = 'jwt';
const OAUTH_STATE_COOKIE = 'oauth_state';
const AUTH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const OAUTH_STATE_MAX_AGE = 10 * 60 * 1000;

const getSameSite = () => (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();

const getAuthCookieOptions = () => ({
  httpOnly: true,
  secure: isCookieSecure(),
  sameSite: getSameSite(),
  path: '/',
  maxAge: AUTH_COOKIE_MAX_AGE,
});

const getAuthCookieClearOptions = () => ({
  httpOnly: true,
  secure: isCookieSecure(),
  sameSite: getSameSite(),
  path: '/',
});

const getOAuthStateCookieOptions = () => ({
  httpOnly: true,
  secure: isCookieSecure(),
  sameSite: 'lax',
  path: '/api/auth/github',
  maxAge: OAUTH_STATE_MAX_AGE,
});

const getOAuthStateClearOptions = () => ({
  httpOnly: true,
  secure: isCookieSecure(),
  sameSite: 'lax',
  path: '/api/auth/github',
});

const generateToken = (res, userId, role) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  const token = jwt.sign({ id: String(userId), role }, process.env.JWT_SECRET, {
    expiresIn: '30d',
    algorithm: 'HS256',
  });

  res.cookie(AUTH_COOKIE, token, getAuthCookieOptions());
  return token;
};

const clearAuthCookie = (res) => {
  res.clearCookie(AUTH_COOKIE, getAuthCookieClearOptions());
};

const createOAuthState = (res) => {
  const state = crypto.randomBytes(32).toString('hex');
  res.cookie(OAUTH_STATE_COOKIE, state, getOAuthStateCookieOptions());
  return state;
};

const verifyOAuthState = (req, res) => {
  const expectedState = req.cookies && req.cookies[OAUTH_STATE_COOKIE];
  const providedState = req.query && req.query.state;

  res.clearCookie(OAUTH_STATE_COOKIE, getOAuthStateClearOptions());

  if (typeof expectedState !== 'string' || typeof providedState !== 'string') {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedState);
  const providedBuffer = Buffer.from(providedState);

  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
};

module.exports = {
  AUTH_COOKIE,
  OAUTH_STATE_COOKIE,
  clearAuthCookie,
  createOAuthState,
  generateToken,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
  getOAuthStateClearOptions,
  getOAuthStateCookieOptions,
  verifyOAuthState,
};
