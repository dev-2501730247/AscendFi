const { createEmailService, getBrevoConfig } = require('../services/emailService');

const sampleAlert = {
  userId: 'user-id',
  budgetId: 'budget-id',
  threshold: 100,
  severity: 'limit',
  category: 'Food',
  month: 3,
  year: 2026,
  limit: 100000,
  actualSpending: 125000,
  percentageUtilization: 125,
  isExceeded: true,
  emailEligible: true,
};

const brevoEnv = {
  EMAIL_PROVIDER: 'brevo',
  BREVO_API_KEY: 'test-brevo-api-key',
  BREVO_SENDER_EMAIL: 'no-reply@example.com',
  BREVO_SENDER_NAME: 'AscendFi',
};

const sendSampleEmail = (service) =>
  service.sendBudgetLimitEmail({
    to: 'user@example.com',
    name: 'Test User',
    alert: sampleAlert,
  });

describe('Brevo email provider', () => {
  it('sends a formatted budget email through the Brevo HTTPS API', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true, status: 201 });
    const service = createEmailService({ env: brevoEnv, fetchImpl });

    expect(service.isConfigured).toBe(true);
    await expect(sendSampleEmail(service)).resolves.toEqual({ sent: true });

    expect(fetchImpl).toHaveBeenCalledTimes(1);

    const [url, options] = fetchImpl.mock.calls[0];
    expect(url).toEqual('https://api.brevo.com/v3/smtp/email');
    expect(options.method).toEqual('POST');
    expect(options.headers).toEqual({
      accept: 'application/json',
      'api-key': 'test-brevo-api-key',
      'content-type': 'application/json',
    });
    expect(options.signal).toBeDefined();

    const payload = JSON.parse(options.body);
    expect(payload.sender).toEqual({
      email: 'no-reply@example.com',
      name: 'AscendFi',
    });
    expect(payload.to).toEqual([{ email: 'user@example.com' }]);
    expect(payload.subject).toContain('Food');
    expect(payload.textContent).toContain('₹1,250.00');
    expect(payload.textContent).toContain('₹1,000.00');
    expect(payload.htmlContent).toContain('<strong>Food</strong>');
  });

  it('disables delivery when Brevo configuration is missing', async () => {
    const fetchImpl = jest.fn();
    const transportFactory = jest.fn();
    const service = createEmailService({
      env: { EMAIL_PROVIDER: 'brevo' },
      fetchImpl,
      transportFactory,
    });

    expect(getBrevoConfig({ EMAIL_PROVIDER: 'brevo' })).toBeNull();
    expect(service.isConfigured).toBe(false);
    expect(transportFactory).not.toHaveBeenCalled();
    await expect(sendSampleEmail(service)).resolves.toEqual({
      sent: false,
      reason: 'not-configured',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('returns a provider error when Brevo rejects the request', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: false, status: 500 });
    const service = createEmailService({ env: brevoEnv, fetchImpl });

    await expect(sendSampleEmail(service)).resolves.toEqual({
      sent: false,
      reason: 'provider-error',
    });
  });

  it('returns a provider error when the Brevo request fails', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('simulated network failure'));
    const service = createEmailService({ env: brevoEnv, fetchImpl });

    await expect(sendSampleEmail(service)).resolves.toEqual({
      sent: false,
      reason: 'provider-error',
    });
  });

  it('returns a timeout result when Brevo does not respond in time', async () => {
    const fetchImpl = jest.fn(() => new Promise(() => {}));
    const service = createEmailService({ env: brevoEnv, fetchImpl, timeoutMs: 20 });

    await expect(sendSampleEmail(service)).resolves.toEqual({
      sent: false,
      reason: 'timeout',
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
