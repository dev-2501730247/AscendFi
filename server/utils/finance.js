const mongoose = require('mongoose');

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const parseDateInput = (value, endOfDay = false) => {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00.000Z` : value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  if (dateOnly && endOfDay) {
    date.setUTCHours(23, 59, 59, 999);
  }

  return date;
};

const getMonthRange = (month, year) => ({
  start: new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0)),
  end: new Date(Date.UTC(year, month, 0, 23, 59, 59, 999)),
});

const getYearRange = (year) => ({
  start: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)),
  end: new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999)),
});

const resolveDateRange = (query = {}) => {
  const start = parseDateInput(query.startDate);
  const end = parseDateInput(query.endDate, true);

  if (query.startDate && !start) {
    return { error: 'Invalid startDate' };
  }

  if (query.endDate && !end) {
    return { error: 'Invalid endDate' };
  }

  if (start && end && start > end) {
    return { error: 'startDate must be before endDate' };
  }

  if (start || end) {
    return { start, end };
  }

  let year = query.year !== undefined ? Number(query.year) : null;
  let month = query.month !== undefined ? Number(query.month) : null;

  if (month !== null && year === null) {
    year = new Date().getUTCFullYear();
  }

  if (year !== null && month !== null) {
    return getMonthRange(month, year);
  }

  if (year !== null) {
    return getYearRange(year);
  }

  return {};
};

const buildDateMatch = (range) => {
  const dateMatch = {};

  if (range.start) {
    dateMatch.$gte = range.start;
  }

  if (range.end) {
    dateMatch.$lte = range.end;
  }

  return Object.keys(dateMatch).length > 0 ? { date: dateMatch } : {};
};

const getPagination = (query = {}) => {
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Math.min(Number(query.limit), 100) : 20;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

const roundToTwo = (value) => Math.round(value * 100) / 100;

module.exports = {
  MAX_YEAR,
  MIN_YEAR,
  buildDateMatch,
  getMonthRange,
  getPagination,
  getYearRange,
  parseDateInput,
  resolveDateRange,
  roundToTwo,
  toObjectId,
};
