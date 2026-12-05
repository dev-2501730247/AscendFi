const { createOAuthState, verifyOAuthState } = require('../utils/auth');

const createResponseMock = () => ({
  cookie: jest.fn(),
  clearCookie: jest.fn(),
});

describe('OAuth state handling', () => {
  it('should create a random state cookie and verify a matching callback state', () => {
    const res = createResponseMock();
    const state = createOAuthState(res);
    const secondState = createOAuthState(res);

    expect(state).toMatch(/^[a-f0-9]{64}$/);
    expect(secondState).not.toEqual(state);
    expect(res.cookie).toHaveBeenCalledWith(
      'oauth_state',
      state,
      expect.objectContaining({
        httpOnly: true,
        sameSite: 'lax',
        path: '/api/auth/github',
      })
    );

    const req = { cookies: { oauth_state: state }, query: { state } };
    expect(verifyOAuthState(req, res)).toBe(true);
    expect(res.clearCookie).toHaveBeenCalledWith(
      'oauth_state',
      expect.objectContaining({ path: '/api/auth/github' })
    );
  });

  it('should reject missing and mismatched state values and clear the cookie', () => {
    const res = createResponseMock();

    expect(verifyOAuthState({ cookies: {}, query: {} }, res)).toBe(false);
    expect(
      verifyOAuthState(
        { cookies: { oauth_state: 'a'.repeat(64) }, query: { state: 'b'.repeat(64) } },
        res
      )
    ).toBe(false);
    expect(
      verifyOAuthState(
        { cookies: { oauth_state: 'a'.repeat(64) }, query: { state: 'a'.repeat(63) } },
        res
      )
    ).toBe(false);
    expect(res.clearCookie).toHaveBeenCalledTimes(3);
  });
});
