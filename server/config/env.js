const DEFAULT_FRONTEND_URL = 'http://localhost:5173';
const VALID_SAME_SITE = ['strict', 'lax', 'none'];

const normalizeOrigin = (value) => {
  try {
    return new URL(value).origin;
  } catch (error) {
    return null;
  }
};

const getFrontendUrl = () => (process.env.FRONTEND_URL || DEFAULT_FRONTEND_URL).replace(/\/+$/, '');

const getAllowedOrigins = () => {
  const origins = new Set();
  const frontendOrigin = normalizeOrigin(getFrontendUrl());

  if (frontendOrigin) {
    origins.add(frontendOrigin);
  }

  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .forEach((origin) => {
      const normalized = normalizeOrigin(origin);
      if (normalized) {
        origins.add(normalized);
      }
    });

  return [...origins];
};

const isCookieSecure = () => {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return process.env.NODE_ENV === 'production';
};

const validateEnv = () => {
  const errors = [];
  const nodeEnv = process.env.NODE_ENV || 'development';
  const jwtSecret = process.env.JWT_SECRET || '';
  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
  const frontendOrigin = normalizeOrigin(getFrontendUrl());
  const githubClientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const githubClientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();

  if (!jwtSecret.trim() || jwtSecret.trim().length < 32) {
    errors.push('JWT_SECRET must contain at least 32 characters');
  }

  if (!frontendOrigin) {
    errors.push('FRONTEND_URL must be a valid absolute URL');
  }

  if (nodeEnv === 'production' && !process.env.FRONTEND_URL) {
    errors.push('FRONTEND_URL is required in production');
  }

  if (nodeEnv === 'production' && !process.env.MONGODB_URI) {
    errors.push('MONGODB_URI is required in production');
  }

  if (!VALID_SAME_SITE.includes(sameSite)) {
    errors.push('COOKIE_SAME_SITE must be one of: strict, lax, none');
  }

  if (process.env.COOKIE_SECURE && !['true', 'false'].includes(process.env.COOKIE_SECURE)) {
    errors.push('COOKIE_SECURE must be true or false');
  }

  if (sameSite === 'none' && !isCookieSecure()) {
    errors.push('COOKIE_SAME_SITE=none requires a secure cookie');
  }

  if (nodeEnv === 'production' && !isCookieSecure()) {
    errors.push('COOKIE_SECURE must be true in production');
  }

  if (Boolean(githubClientId) !== Boolean(githubClientSecret)) {
    errors.push('GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET must be configured together');
  }

  if (githubClientId && nodeEnv === 'production' && !process.env.GITHUB_CALLBACK_URL) {
    errors.push('GITHUB_CALLBACK_URL is required in production when GitHub OAuth is enabled');
  }

  if (process.env.GITHUB_CALLBACK_URL && !normalizeOrigin(process.env.GITHUB_CALLBACK_URL)) {
    errors.push('GITHUB_CALLBACK_URL must be a valid absolute URL');
  }

  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .forEach((origin) => {
      if (!normalizeOrigin(origin)) {
        errors.push(`ALLOWED_ORIGINS contains an invalid URL: ${origin}`);
      }
    });

  if (errors.length > 0) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join('\n- ')}`);
  }
};

module.exports = {
  getAllowedOrigins,
  getFrontendUrl,
  isCookieSecure,
  normalizeOrigin,
  validateEnv,
};
