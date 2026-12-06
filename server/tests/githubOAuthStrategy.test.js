process.env.GITHUB_CLIENT_ID = 'test-client-id';
process.env.GITHUB_CLIENT_SECRET = 'test-client-secret';
process.env.GITHUB_CALLBACK_URL = 'http://localhost:5000/api/auth/github/callback';

const passport = require('../config/passport');
const User = require('../models/User');
const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');

const strategy = passport._strategies.github;

const createProfile = (overrides = {}) => ({
  id: 'github-user-1',
  displayName: 'Sample User',
  username: 'sample-user',
  emails: [
    {
      value: 'sample@example.com',
      primary: true,
      verified: true,
    },
  ],
  ...overrides,
});

const verifyProfile = (profile) =>
  new Promise((resolve) => {
    strategy._verify('test-access-token', 'test-refresh-token', profile, (error, user, info) => {
      resolve({ error, user, info });
    });
  });

describe('GitHub OAuth strategy', () => {
  beforeAll(async () => {
    await connectTestDatabase();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('configures the email scope on the strategy constructor', () => {
    expect(strategy).toBeDefined();
    expect(strategy._scope).toEqual(['user:email']);
    expect(strategy._allRawEmails).toBe(true);
  });

  it('retrieves verified emails from the GitHub emails endpoint', async () => {
    const getSpy = jest.spyOn(strategy._oauth2, 'get').mockImplementation((url, token, callback) => {
      if (new URL(url).pathname === '/user/emails') {
        return callback(
          null,
          JSON.stringify([
            {
              email: 'verified@example.com',
              primary: true,
              verified: true,
              visibility: 'private',
            },
          ]),
          {}
        );
      }

      return callback(
        null,
        JSON.stringify({
          id: 12345,
          login: 'sample-user',
          name: 'Sample User',
          email: null,
        }),
        {}
      );
    });

    const profile = await new Promise((resolve, reject) => {
      strategy.userProfile('test-access-token', (error, result) => {
        if (error) reject(error);
        else resolve(result);
      });
    });

    expect(getSpy.mock.calls.map(([url]) => new URL(url).pathname)).toEqual([
      '/user',
      '/user/emails',
    ]);
    expect(profile.emails).toEqual([
      {
        value: 'verified@example.com',
        primary: true,
        verified: true,
        visibility: 'private',
      },
    ]);
  });

  it('selects a verified email and creates a new OAuth user', async () => {
    const result = await verifyProfile(
      createProfile({
        id: 'github-new-user',
        emails: [
          { value: 'unverified@example.com', primary: true, verified: false },
          { value: 'verified@example.com', primary: false, verified: true },
        ],
      })
    );

    expect(result.error).toBeNull();
    expect(result.user).toBeDefined();
    expect(result.user.email).toEqual('verified@example.com');
    expect(result.user.githubId).toEqual('github-new-user');
  });

  it('rejects a profile without a verified email', async () => {
    const result = await verifyProfile(
      createProfile({
        id: 'github-no-verified-email',
        emails: [{ value: 'unverified@example.com', primary: true, verified: false }],
      })
    );

    expect(result.error).toBeNull();
    expect(result.user).toBeFalsy();
    expect(result.info.code).toEqual('github_verified_email_missing');
    await expect(User.countDocuments()).resolves.toEqual(0);
  });

  it('returns an existing linked GitHub user', async () => {
    const linkedUser = await User.create({
      name: 'Linked User',
      email: 'linked@example.com',
      githubId: 'github-linked-user',
    });

    const result = await verifyProfile(
      createProfile({
        id: 'github-linked-user',
        emails: [{ value: 'linked@example.com', primary: true, verified: true }],
      })
    );

    expect(result.error).toBeNull();
    expect(result.user).toBeDefined();
    expect(result.user._id.toString()).toEqual(linkedUser._id.toString());
    await expect(User.countDocuments()).resolves.toEqual(1);
  });

  it('rejects an existing unlinked account without linking it automatically', async () => {
    const existingUser = await User.create({
      name: 'Existing User',
      email: 'existing@example.com',
      password: 'existing-password-hash',
    });

    const result = await verifyProfile(
      createProfile({
        id: 'github-unlinked-user',
        emails: [{ value: 'existing@example.com', primary: true, verified: true }],
      })
    );

    expect(result.error).toBeNull();
    expect(result.user).toBeFalsy();
    expect(result.info.code).toEqual('github_existing_email_unlinked');
    expect(result.info.message).not.toMatch(/link github/i);

    const unchangedUser = await User.findById(existingUser._id).lean();
    expect(unchangedUser.githubId).toBeUndefined();
    await expect(User.countDocuments()).resolves.toEqual(1);
  });
});
