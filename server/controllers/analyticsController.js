const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { attachBudgetMetrics } = require('../services/budgetService');
const {
  buildDateMatch,
  getMonthRange,
  resolveDateRange,
  roundToTwo,
  toObjectId,
} = require('../utils/finance');

const buildAnalyticsMatch = (userId, range) => ({
  userId: toObjectId(userId),
  ...buildDateMatch(range),
});

exports.getSummary = async (req, res) => {
  const range = resolveDateRange(req.query);

  if (range.error) {
    return res.status(400).json({ status: 'error', message: range.error });
  }

  const rows = await Transaction.aggregate([
    { $match: buildAnalyticsMatch(req.user.id, range) },
    {
      $group: {
        _id: '$type',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
  ]);

  const incomeRow = rows.find((row) => row._id === 'income');
  const expenseRow = rows.find((row) => row._id === 'expense');
  const totalIncome = incomeRow ? incomeRow.total : 0;
  const totalExpenses = expenseRow ? expenseRow.total : 0;
  const transactionCount = rows.reduce((sum, row) => sum + row.count, 0);

  return res.status(200).json({
    status: 'success',
    data: {
      totalIncome,
      totalExpenses,
      netBalance: totalIncome - totalExpenses,
      transactionCount,
      startDate: range.start || null,
      endDate: range.end || null,
    },
  });
};

exports.getMonthlyTrends = async (req, res) => {
  let range = resolveDateRange(req.query);

  if (range.error) {
    return res.status(400).json({ status: 'error', message: range.error });
  }

  const hasFilter =
    req.query.startDate !== undefined ||
    req.query.endDate !== undefined ||
    req.query.month !== undefined ||
    req.query.year !== undefined;

  if (!hasFilter) {
    const currentYear = new Date().getUTCFullYear();
    range = resolveDateRange({ year: currentYear });
  }

  const rows = await Transaction.aggregate([
    { $match: buildAnalyticsMatch(req.user.id, range) },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          type: '$type',
        },
        total: { $sum: '$amount' },
      },
    },
    { $sort: { '_id.year': 1, '_id.month': 1 } },
  ]);

  const monthly = new Map();

  rows.forEach((row) => {
    const key = `${row._id.year}-${row._id.month}`;
    const current = monthly.get(key) || {
      year: row._id.year,
      month: row._id.month,
      income: 0,
      expenses: 0,
    };

    if (row._id.type === 'income') {
      current.income = row.total;
    } else if (row._id.type === 'expense') {
      current.expenses = row.total;
    }

    monthly.set(key, current);
  });

  const trends = [...monthly.values()]
    .map((item) => ({
      ...item,
      netBalance: item.income - item.expenses,
    }))
    .sort((a, b) => a.year - b.year || a.month - b.month);

  return res.status(200).json({
    status: 'success',
    data: {
      trends,
      startDate: range.start || null,
      endDate: range.end || null,
    },
  });
};

exports.getCategoryBreakdown = async (req, res) => {
  const range = resolveDateRange(req.query);

  if (range.error) {
    return res.status(400).json({ status: 'error', message: range.error });
  }

  const rows = await Transaction.aggregate([
    {
      $match: {
        ...buildAnalyticsMatch(req.user.id, range),
        type: 'expense',
      },
    },
    {
      $group: {
        _id: '$category',
        total: { $sum: '$amount' },
        count: { $sum: 1 },
      },
    },
    { $sort: { total: -1, _id: 1 } },
  ]);

  const totalExpenses = rows.reduce((sum, row) => sum + row.total, 0);
  const categories = rows.map((row) => ({
    category: row._id,
    total: row.total,
    transactionCount: row.count,
    percentage: totalExpenses > 0 ? roundToTwo((row.total / totalExpenses) * 100) : 0,
  }));

  return res.status(200).json({
    status: 'success',
    data: {
      totalExpenses,
      categories,
      startDate: range.start || null,
      endDate: range.end || null,
    },
  });
};

exports.getBudgetUtilization = async (req, res) => {
  const now = new Date();
  const month = req.query.month !== undefined ? Number(req.query.month) : now.getUTCMonth() + 1;
  const year = req.query.year !== undefined ? Number(req.query.year) : now.getUTCFullYear();

  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year)) {
    return res.status(400).json({ status: 'error', message: 'Invalid month or year' });
  }

  const budgets = await Budget.find({
    userId: req.user.id,
    month,
    year,
  })
    .sort({ category: 1 })
    .lean();

  const budgetsWithMetrics = await attachBudgetMetrics(req.user.id, budgets);
  const totalBudget = budgetsWithMetrics.reduce((sum, budget) => sum + budget.limit, 0);
  const totalSpent = budgetsWithMetrics.reduce((sum, budget) => sum + budget.actualSpending, 0);
  const totalRemaining = totalBudget - totalSpent;
  const overallPercentage = totalBudget > 0 ? roundToTwo((totalSpent / totalBudget) * 100) : 0;

  const range = getMonthRange(month, year);

  return res.status(200).json({
    status: 'success',
    data: {
      month,
      year,
      startDate: range.start,
      endDate: range.end,
      budgets: budgetsWithMetrics,
      totals: {
        totalBudget,
        totalSpent,
        totalRemaining,
        overallPercentage,
      },
    },
  });
};

exports.getRecentTransactions = async (req, res) => {
  const limit = req.query.limit !== undefined ? Number(req.query.limit) : 5;

  const transactions = await Transaction.find({ userId: req.user.id })
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();

  return res.status(200).json({ status: 'success', data: transactions });
};
