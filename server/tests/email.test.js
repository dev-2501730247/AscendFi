const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');
const { createEmailService, getSmtpConfig } = require('../services/emailService');
const { registerBudgetEmailListener } = require('../services/emailNotifier');
const { BUDGET_ALERT_EVENT, budgetEvents } = require('../services/budgetEvents');

const sampleAlert = {
  userId: 'user-id',
  budgetId: 'budget-id',
  threshold: 100,
  severity: 'limit',
  category: '<b>Food</b>',
  month: 3,
  year: 2026,
  limit: 100000,
  actualSpending: 125000,
  percentageUtilization: 125,
  isExceeded: true,
  emailEligible: true,
};

const waitFor = async (predicate, timeout = 3000) => {
  const startedAt = Date.now();

  while (Date.now() - startedAt < timeout) {
    if (predicate()) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  throw new Error('Timed out waiting for condition');
};

describe('Email notifications', () => {
  it('disables email delivery when SMTP is not configured', async () => {
    const service = createEmailService({ env: {} });

    expect(getSmtpConfig({})).toBeNull();
    expect(service.isConfigured).toBe(false);
    await expect(
      service.sendBudgetLimitEmail({ to: 'user@example.com', name: 'User', alert: sampleAlert })
    ).resolves.toEqual({ sent: false, reason: 'not-configured' });
  });

  it('disables email delivery when only one SMTP credential is present', () => {
    const service = createEmailService({
      env: { SMTP_HOST: 'smtp.example.com', SMTP_USER: 'mailer', SMTP_FROM: 'no-reply@example.com' },
    });

    expect(service.isConfigured).toBe(false);
  });

  it('sends a formatted budget email through configured SMTP', async () => {
    const sendMail = jest.fn().mockResolvedValue({ messageId: 'test-message' });
    const transportFactory = jest.fn(() => ({ sendMail }));
    const service = createEmailService({
      env: {
        SMTP_HOST: 'smtp.example.com',
        SMTP_PORT: '465',
        SMTP_SECURE: 'true',
        SMTP_USER: 'mailer',
        SMTP_PASS: 'test-password',
        SMTP_FROM: 'AscendFi <no-reply@example.com>',
      },
      transportFactory,
    });

    expect(service.isConfigured).toBe(true);
    await expect(
      service.sendBudgetLimitEmail({
        to: 'user@example.com',
        name: 'Test User',
        alert: sampleAlert,
      })
    ).resolves.toEqual({ sent: true });

    expect(transportFactory).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      from: 'AscendFi <no-reply@example.com>',
      auth: { user: 'mailer', pass: 'test-password' },
    });

    const message = sendMail.mock.calls[0][0];
    expect(message).toMatchObject({
      from: 'AscendFi <no-reply@example.com>',
      to: 'user@example.com',
    });
    expect(message.subject).toContain('Food');
    expect(message.text).toContain('₹1,250.00');
    expect(message.text).toContain('₹1,000.00');
    expect(message.html).toContain('&lt;b&gt;Food&lt;/b&gt;');
    expect(message.html).not.toContain('<b>Food</b>');
  });

  describe('budget email listener', () => {
    let cleanup = null;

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
      if (cleanup) {
        cleanup();
        cleanup = null;
      }
      budgetEvents.removeAllListeners(BUDGET_ALERT_EVENT);
    });

    it('emails once at the limit and not again when spending is exceeded', async () => {
      const user = await registerUser({ name: 'Mail User', email: 'mail@example.com' });
      const client = api(user.cookie);
      const sendBudgetLimitEmail = jest.fn().mockResolvedValue({ sent: true });

      cleanup = registerBudgetEmailListener({
        service: {
          isConfigured: true,
          sendBudgetLimitEmail,
        },
      });

      await client.post('/api/budgets', {
        category: 'Food',
        limit: 100000,
        month: 3,
        year: 2026,
      });
      await client.post('/api/transactions', {
        type: 'expense',
        amount: 80000,
        category: 'Food',
        date: '2026-03-15',
      });

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(sendBudgetLimitEmail).not.toHaveBeenCalled();

      await client.post('/api/transactions', {
        type: 'expense',
        amount: 20000,
        category: 'Food',
        date: '2026-03-16',
      });

      await waitFor(() => sendBudgetLimitEmail.mock.calls.length === 1);

      expect(sendBudgetLimitEmail).toHaveBeenCalledWith({
        to: user.email,
        name: user.name,
        alert: expect.objectContaining({
          threshold: 100,
          severity: 'limit',
          category: 'Food',
          limit: 100000,
          actualSpending: 100000,
          emailEligible: true,
        }),
      });

      await client.post('/api/transactions', {
        type: 'expense',
        amount: 10000,
        category: 'Food',
        date: '2026-03-17',
      });

      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(sendBudgetLimitEmail).toHaveBeenCalledTimes(1);
    });

    it('emails once when spending jumps directly above the limit', async () => {
      const user = await registerUser({ name: 'Jump Mail User', email: 'jump-mail@example.com' });
      const client = api(user.cookie);
      const sendBudgetLimitEmail = jest.fn().mockResolvedValue({ sent: true });

      cleanup = registerBudgetEmailListener({
        service: {
          isConfigured: true,
          sendBudgetLimitEmail,
        },
      });

      await client.post('/api/budgets', {
        category: 'Food',
        limit: 100000,
        month: 3,
        year: 2026,
      });
      await client.post('/api/transactions', {
        type: 'expense',
        amount: 150000,
        category: 'Food',
        date: '2026-03-15',
      });

      await waitFor(() => sendBudgetLimitEmail.mock.calls.length === 1);

      expect(sendBudgetLimitEmail).toHaveBeenCalledWith({
        to: user.email,
        name: user.name,
        alert: expect.objectContaining({
          threshold: 101,
          severity: 'over',
          overspent: 50000,
          emailEligible: true,
        }),
      });
    });
  });
});
