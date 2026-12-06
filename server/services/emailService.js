const nodemailer = require('nodemailer');

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const DEFAULT_BREVO_TIMEOUT_MS = 10000;

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatInr = (paise) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(paise) / 100);

const getSmtpConfig = (env = process.env) => {
  const host = (env.SMTP_HOST || '').trim();
  const user = (env.SMTP_USER || '').trim();
  const pass = env.SMTP_PASS || '';
  const from = (env.SMTP_FROM || '').trim() || user;

  if (!host || !from) {
    return null;
  }

  if (Boolean(user) !== Boolean(pass)) {
    return null;
  }

  const port = Number(env.SMTP_PORT || 587);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }

  return {
    host,
    port,
    secure: env.SMTP_SECURE === 'true',
    from,
    auth: user && pass ? { user, pass } : undefined,
  };
};

const getBrevoConfig = (env = process.env) => {
  const apiKey = (env.BREVO_API_KEY || '').trim();
  const senderEmail = (env.BREVO_SENDER_EMAIL || '').trim();
  const senderName =
    (env.BREVO_SENDER_NAME || 'AscendFi').replace(/[\r\n]+/g, ' ').trim() || 'AscendFi';

  if (!apiKey || !senderEmail) {
    return null;
  }

  return { apiKey, senderEmail, senderName };
};

const buildBudgetLimitMessage = ({ name, alert }) => {
  const monthName = MONTH_NAMES[alert.month - 1] || alert.month;
  const recipientName = name || 'there';
  const categoryLabel = String(alert.category).replace(/[\r\n]+/g, ' ').trim();
  const subject = `AscendFi budget limit reached: ${categoryLabel}`;
  const text = [
    `Hello ${recipientName},`,
    '',
    `Your ${categoryLabel} spending has reached your ${monthName} ${alert.year} budget limit.`,
    '',
    `Budget limit: ${formatInr(alert.limit)}`,
    `Spent: ${formatInr(alert.actualSpending)}`,
    `Utilization: ${Math.round(alert.percentageUtilization)}%`,
    '',
    'Open AscendFi to review your transactions and budget.',
  ].join('\n');

  const html = `
        <p>Hello ${escapeHtml(recipientName)},</p>
        <p>Your <strong>${escapeHtml(categoryLabel)}</strong> spending has reached your ${escapeHtml(
          `${monthName} ${alert.year}`
        )} budget limit.</p>
        <ul>
          <li>Budget limit: ${escapeHtml(formatInr(alert.limit))}</li>
          <li>Spent: ${escapeHtml(formatInr(alert.actualSpending))}</li>
          <li>Utilization: ${Math.round(alert.percentageUtilization)}%</li>
        </ul>
        <p>Open AscendFi to review your transactions and budget.</p>
      `;

  return { subject, text, html };
};

const sendBrevoEmail = async ({ fetchImpl, config, timeoutMs, to, message }) => {
  const controller = new AbortController();
  let timeoutId;
  const timeout = new Promise((resolve, reject) => {
    timeoutId = setTimeout(() => {
      controller.abort();
      const error = new Error('Brevo request timed out');
      error.name = 'BrevoTimeoutError';
      reject(error);
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetchImpl(BREVO_API_URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': config.apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: {
            email: config.senderEmail,
            name: config.senderName,
          },
          to: [{ email: to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
        }),
        signal: controller.signal,
      }),
      timeout,
    ]);

    if (!response || !response.ok) {
      return { sent: false, reason: 'provider-error' };
    }

    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      reason: error && error.name === 'BrevoTimeoutError' ? 'timeout' : 'provider-error',
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

const createEmailService = ({
  env = process.env,
  transportFactory = nodemailer.createTransport,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_BREVO_TIMEOUT_MS,
} = {}) => {
  const provider = (env.EMAIL_PROVIDER || 'smtp').trim().toLowerCase() || 'smtp';
  const brevoConfig = provider === 'brevo' ? getBrevoConfig(env) : null;
  const smtpConfig = provider === 'brevo' ? null : getSmtpConfig(env);
  const transport = smtpConfig ? transportFactory(smtpConfig) : null;
  const brevoReady = Boolean(brevoConfig && typeof fetchImpl === 'function');
  const requestTimeoutMs =
    Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_BREVO_TIMEOUT_MS;

  return {
    isConfigured: Boolean(transport || brevoReady),

    async sendBudgetLimitEmail({ to, name, alert }) {
      if (!transport && !brevoReady) {
        return { sent: false, reason: 'not-configured' };
      }

      if (!to) {
        return { sent: false, reason: 'missing-recipient' };
      }

      const message = buildBudgetLimitMessage({ name, alert });

      if (brevoReady) {
        return sendBrevoEmail({
          fetchImpl,
          config: brevoConfig,
          timeoutMs: requestTimeoutMs,
          to,
          message,
        });
      }

      await transport.sendMail({
        from: smtpConfig.from,
        to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });

      return { sent: true };
    },
  };
};

const emailService = createEmailService();

module.exports = { createEmailService, emailService, getBrevoConfig, getSmtpConfig };
