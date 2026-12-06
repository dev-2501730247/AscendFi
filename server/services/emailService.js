const nodemailer = require('nodemailer');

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

const createEmailService = ({
  env = process.env,
  transportFactory = nodemailer.createTransport,
} = {}) => {
  const config = getSmtpConfig(env);
  const transport = config ? transportFactory(config) : null;

  return {
    isConfigured: Boolean(transport),

    async sendBudgetLimitEmail({ to, name, alert }) {
      if (!transport) {
        return { sent: false, reason: 'not-configured' };
      }

      if (!to) {
        return { sent: false, reason: 'missing-recipient' };
      }

      const monthName = MONTH_NAMES[alert.month - 1] || alert.month;
      const recipientName = name || 'there';
      const categoryLabel = String(alert.category).replace(/[\r\n]+/g, ' ').trim();
      const subject = `AscendFi budget limit reached: ${categoryLabel}`;
      const summary = [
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

      await transport.sendMail({
        from: config.from,
        to,
        subject,
        text: summary,
        html,
      });

      return { sent: true };
    },
  };
};

const emailService = createEmailService();

module.exports = { createEmailService, emailService, getSmtpConfig };
