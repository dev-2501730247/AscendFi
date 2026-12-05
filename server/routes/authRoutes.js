const express = require('express');
const { register, login, logout, me } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate, registerValidation, loginValidation } = require('../middleware/validator');
const { authLimiter } = require('../middleware/rateLimiter');
const { getFrontendUrl } = require('../config/env');
const { createOAuthState, generateToken, verifyOAuthState } = require('../utils/auth');
const passport = require('../config/passport');

const router = express.Router();

const requireGithubOAuth = (req, res, next) => {
  if (!passport.isGithubConfigured) {
    return res.status(503).json({
      status: 'error',
      message: 'GitHub OAuth is not configured',
    });
  }

  return next();
};

router.post('/register', authLimiter, registerValidation, validate, register);
router.post('/login', authLimiter, loginValidation, validate, login);
router.post('/logout', logout);
router.get('/me', protect, me);

router.get('/github', requireGithubOAuth, (req, res, next) => {
  const state = createOAuthState(res);
  passport.authenticate('github', { scope: ['user:email'], state })(req, res, next);
});

router.get(
  '/github/callback',
  requireGithubOAuth,
  (req, res, next) => {
    if (!verifyOAuthState(req, res)) {
      return res.status(403).json({
        status: 'error',
        message: 'Invalid or missing OAuth state',
      });
    }

    return passport.authenticate('github', {
      session: false,
      failureRedirect: `${getFrontendUrl()}/login?error=oauth_failed`,
    })(req, res, next);
  },
  (req, res) => {
    const { _id, role } = req.user;
    generateToken(res, _id, role);
    res.redirect(`${getFrontendUrl()}/dashboard`);
  }
);

module.exports = router;
