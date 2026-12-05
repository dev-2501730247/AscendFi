const { getAllowedOrigins, normalizeOrigin } = require('../config/env');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const csrfProtection = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const requestSource = req.get('origin') || req.get('referer');
  const requestOrigin = requestSource ? normalizeOrigin(requestSource) : null;

  if (!requestOrigin || !getAllowedOrigins().includes(requestOrigin)) {
    return res.status(403).json({
      status: 'error',
      message: 'Request origin is not allowed',
    });
  }

  return next();
};

module.exports = { csrfProtection };
