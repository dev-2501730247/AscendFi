const passport = require('passport');
const GitHubStrategy = require('passport-github2').Strategy;
const User = require('../models/User');

const clientID = (process.env.GITHUB_CLIENT_ID || '').trim();
const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
const callbackURL = process.env.GITHUB_CALLBACK_URL || 'http://localhost:5000/api/auth/github/callback';
const isGithubConfigured = Boolean(clientID && clientSecret);

if (isGithubConfigured) {
  passport.use(
    new GitHubStrategy(
      {
        clientID,
        clientSecret,
        callbackURL,
        allRawEmails: true,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const verifiedEmail = (profile.emails || []).find(
            (email) => email && email.verified === true && email.primary === true
          ) || (profile.emails || []).find((email) => email && email.verified === true);

          if (!verifiedEmail || !verifiedEmail.value) {
            return done(null, false, { message: 'GitHub account must have a verified email address' });
          }

          const email = verifiedEmail.value.toLowerCase();
          const existingGithubUser = await User.findOne({ githubId: profile.id });

          if (existingGithubUser) {
            return done(null, existingGithubUser);
          }

          const existingEmailUser = await User.findOne({ email });

          if (existingEmailUser) {
            return done(null, false, {
              message: 'An account with this email already exists. Sign in with your password and link GitHub.',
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
            return done(null, false, {
              message: 'An account with this email or GitHub ID already exists.',
            });
          }

          return done(error);
        }
      }
    )
  );
}

passport.isGithubConfigured = isGithubConfigured;

module.exports = passport;
