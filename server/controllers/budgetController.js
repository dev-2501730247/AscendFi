const Budget = require('../models/Budget');
const { attachBudgetMetrics } = require('../services/budgetService');
const {
  evaluateBudgetsSafely,
  resetBudgetAlerts,
} = require('../services/budgetAlertService');
const { getPagination } = require('../utils/finance');

const duplicateBudgetMessage = 'A budget already exists for this category, month and year';

exports.createBudget = async (req, res) => {
  const { category, limit, month, year } = req.body;

  const existing = await Budget.findOne({
    userId: req.user.id,
    category,
    month,
    year,
  });

  if (existing) {
    return res.status(409).json({ status: 'error', message: duplicateBudgetMessage });
  }

  let budget;

  try {
    budget = await Budget.create({
      userId: req.user.id,
      category,
      limit,
      month,
      year,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ status: 'error', message: duplicateBudgetMessage });
    }

    throw error;
  }

  const [budgetWithMetrics] = await attachBudgetMetrics(req.user.id, [budget]);
  await evaluateBudgetsSafely(req.user.id, [budget]);
  return res.status(201).json({ status: 'success', data: budgetWithMetrics });
};

exports.getBudgets = async (req, res) => {
  if (req.query.month !== undefined && req.query.year === undefined) {
    return res.status(400).json({ status: 'error', message: 'Year is required when filtering by month' });
  }

  const filter = { userId: req.user.id };

  if (req.query.category) {
    filter.category = req.query.category;
  }

  if (req.query.month !== undefined) {
    filter.month = req.query.month;
  }

  if (req.query.year !== undefined) {
    filter.year = req.query.year;
  }

  const { page, limit, skip } = getPagination(req.query);

  const [budgets, total] = await Promise.all([
    Budget.find(filter)
      .sort({ year: -1, month: -1, category: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Budget.countDocuments(filter),
  ]);

  const budgetsWithMetrics = await attachBudgetMetrics(req.user.id, budgets);

  return res.status(200).json({
    status: 'success',
    data: budgetsWithMetrics,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
};

exports.getBudget = async (req, res) => {
  const budget = await Budget.findOne({
    _id: req.params.id,
    userId: req.user.id,
  }).lean();

  if (!budget) {
    return res.status(404).json({ status: 'error', message: 'Budget not found' });
  }

  const [budgetWithMetrics] = await attachBudgetMetrics(req.user.id, [budget]);
  return res.status(200).json({ status: 'success', data: budgetWithMetrics });
};

exports.updateBudget = async (req, res) => {
  const budget = await Budget.findOne({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!budget) {
    return res.status(404).json({ status: 'error', message: 'Budget not found' });
  }

  const updates = {};

  ['category', 'limit', 'month', 'year'].forEach((field) => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  const nextCategory = updates.category !== undefined ? updates.category : budget.category;
  const nextMonth = updates.month !== undefined ? updates.month : budget.month;
  const nextYear = updates.year !== undefined ? updates.year : budget.year;
  const scopeChanged =
    nextCategory !== budget.category ||
    nextMonth !== budget.month ||
    nextYear !== budget.year;

  const duplicate = await Budget.exists({
    _id: { $ne: budget._id },
    userId: req.user.id,
    category: nextCategory,
    month: nextMonth,
    year: nextYear,
  });

  if (duplicate) {
    return res.status(409).json({ status: 'error', message: duplicateBudgetMessage });
  }

  Object.assign(budget, updates);

  try {
    await budget.save();
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ status: 'error', message: duplicateBudgetMessage });
    }

    throw error;
  }

  if (scopeChanged) {
    try {
      await resetBudgetAlerts(budget._id);
    } catch (error) {
      if (process.env.NODE_ENV !== 'test') {
        console.error(`Budget alert reset failed: ${error.message}`);
      }
    }
  }

  const [budgetWithMetrics] = await attachBudgetMetrics(req.user.id, [budget]);
  await evaluateBudgetsSafely(req.user.id, [budget]);
  return res.status(200).json({ status: 'success', data: budgetWithMetrics });
};

exports.deleteBudget = async (req, res) => {
  const budget = await Budget.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!budget) {
    return res.status(404).json({ status: 'error', message: 'Budget not found' });
  }

  try {
    await resetBudgetAlerts(budget._id);
  } catch (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.error(`Budget alert cleanup failed: ${error.message}`);
    }
  }

  return res.status(200).json({ status: 'success', message: 'Budget deleted' });
};
