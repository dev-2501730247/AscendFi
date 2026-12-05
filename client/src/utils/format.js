const currencyFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const compactFormatter = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const monthFormatter = new Intl.DateTimeFormat('en-IN', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

const toSafeNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

export const formatCurrency = (paise) => currencyFormatter.format(toSafeNumber(paise) / 100);

export const formatSignedCurrency = (paise, type) => {
  const sign = type === 'income' ? '+' : '−';
  return `${sign}${formatCurrency(Math.abs(toSafeNumber(paise)))}`;
};

export const formatCompactCurrency = (paise) => {
  const rupees = toSafeNumber(paise) / 100;
  return `₹${compactFormatter.format(rupees)}`;
};

export const formatPercent = (value, maximumFractionDigits = 1) =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits,
  }).format(toSafeNumber(value));

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date);
};

export const formatMonth = (year, month) => {
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1));
  if (Number.isNaN(date.getTime())) return '—';
  return monthFormatter.format(date);
};

export const formatMonthShort = (month) => {
  const date = new Date(Date.UTC(2026, Number(month) - 1, 1));
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'UTC' }).format(date);
};

export const formatDateInput = (value) => {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

export const todayInputValue = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

export const getCurrentPeriod = () => {
  const now = new Date();
  return { month: now.getMonth() + 1, year: now.getFullYear() };
};

export const paiseToRupeeInput = (paise) => {
  const rupees = toSafeNumber(paise) / 100;
  return Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
};

export const rupeesToPaise = (value) => {
  const normalized = String(value ?? '').trim().replace(/,/g, '');

  if (!normalized) {
    return { error: 'Enter an amount.' };
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { error: 'Enter a valid amount with up to 2 decimal places.' };
  }

  const rupees = Number(normalized);
  const paise = Math.round(rupees * 100);

  if (!Number.isFinite(rupees) || rupees <= 0) {
    return { error: 'Amount must be greater than zero.' };
  }

  if (!Number.isSafeInteger(paise)) {
    return { error: 'Amount is too large.' };
  }

  return { paise, error: null };
};

export const getInitials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'A';

export const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

export const savingsRate = (income, expenses) => {
  if (!income || income <= 0) return 0;
  return ((income - expenses) / income) * 100;
};
