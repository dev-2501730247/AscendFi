const rateLimit = require('express-rate-limit');

const createAuthLimiter = (options = {}) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: {
      status: 'error',
      message: 'Too many authentication attempts, please try again after 15 minutes',
    },
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    ...options,
  });

const authLimiter = createAuthLimiter();

module.exports = { authLimiter, createAuthLimiter };
