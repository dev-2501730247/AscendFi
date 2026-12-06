const passport = require('passport');
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

const clientID = (process.env.GITHUB_CLIENT_ID || '').trim();
const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
const callbackURL = process.env.GITHUB_CALLBACK_URL || 'http://localhost:5000/api/auth/github/callback';
const isGithubConfigured = Boolean(clientID && clientSecret);

const GITHUB_REASON = Object.freeze({
  VERIFIED_EMAIL_MISSING: 'github_verified_email_missing',
  EXISTING_EMAIL_UNLINKED: 'github_existing_email_unlinked',
  ACCOUNT_CONFLICT: 'github_account_conflict',
  VERIFY_FAILED: 'github_verify_failed',
});

const getVerifiedEmail = (profile) => {
  const emails = Array.isArray(profile && profile.emails) ? profile.emails : [];

  return (
    emails.find((email) => email && email.verified === true && email.primary === true) ||
    emails.find((email) => email && email.verified === true)
  );
};

const logGithubDiagnostic = (reason, profile) => {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const emails = Array.isArray(profile && profile.emails) ? profile.emails : [];
  const verifiedEmails = emails.filter((email) => email && email.verified === true);

  console.info('[oauth] github diagnostic', {
    reason,
    emailCount: emails.length,
    verifiedEmailCount: verifiedEmails.length,
    hasPrimaryVerifiedEmail: verifiedEmails.some(
      (email) => email.primary === true && Boolean(email.value)
    ),
  });
};

if (isGithubConfigured) {
  passport.use(
    new GitHubStrategy(
      {
        clientID,
        clientSecret,
        callbackURL,
        scope: ['user:email'],
        allRawEmails: true,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const verifiedEmail = getVerifiedEmail(profile);

          if (!verifiedEmail || !verifiedEmail.value) {
            logGithubDiagnostic(GITHUB_REASON.VERIFIED_EMAIL_MISSING, profile);
            return done(null, false, {
              code: GITHUB_REASON.VERIFIED_EMAIL_MISSING,
              message: 'GitHub account must have a verified email address',
            });
          }

          const email = verifiedEmail.value.toLowerCase();
          const existingGithubUser = await User.findOne({ githubId: profile.id });

          if (existingGithubUser) {
            return done(null, existingGithubUser);
          }

          const existingEmailUser = await User.findOne({ email });

          if (existingEmailUser) {
            logGithubDiagnostic(GITHUB_REASON.EXISTING_EMAIL_UNLINKED, profile);
            return done(null, false, {
              code: GITHUB_REASON.EXISTING_EMAIL_UNLINKED,
              message: 'An account with this email already exists. Sign in with your email and password instead.',
            });
          }

          const user = await User.create({
            name: profile.displayName || profile.username || 'GitHub User',
            email,
            githubId: profile.id,
            role: 'user',
          });

          return done(null, user);
        } catch (error) {
          if (error.code === 11000) {
            logGithubDiagnostic(GITHUB_REASON.ACCOUNT_CONFLICT, profile);
            return done(null, false, {
              code: GITHUB_REASON.ACCOUNT_CONFLICT,
              message: 'An account with this email or GitHub ID already exists.',
            });
          }

          logGithubDiagnostic(GITHUB_REASON.VERIFY_FAILED, profile);
          return done(error);
        }
      }
    )
  );
}

passport.isGithubConfigured = isGithubConfigured;

module.exports = passport;
