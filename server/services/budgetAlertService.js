const Budget = require('../models/Budget');
const BudgetAlert = require('../models/BudgetAlert');
const { attachBudgetMetrics } = require('./budgetService');
const { BUDGET_ALERT_EVENT, budgetEvents } = require('./budgetEvents');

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

const WARNING_THRESHOLD = 80;
const LIMIT_THRESHOLD = 100;
const OVER_THRESHOLD = 101;

const formatInr = (paise) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100);

const getReachedThreshold = (budget) => {
  const { actualSpending, limit } = budget;

  if (actualSpending > limit) return OVER_THRESHOLD;
  if (actualSpending === limit) return LIMIT_THRESHOLD;
  if (actualSpending * 100 >= limit * WARNING_THRESHOLD) return WARNING_THRESHOLD;
  return null;
};

const getSeverity = (threshold) => {
  if (threshold === OVER_THRESHOLD) return 'over';
  if (threshold === LIMIT_THRESHOLD) return 'limit';
  return 'warning';
};

const buildAlertMessage = (budget, threshold) => {
  const monthName = MONTH_NAMES[budget.month - 1] || budget.month;

  if (threshold === OVER_THRESHOLD) {
    const overspent = budget.actualSpending - budget.limit;
    const percentage = Math.round(budget.percentageUtilization);
    return `${budget.category} spending is over your ${monthName} ${budget.year} budget by ${formatInr(overspent)} (${percentage}%).`;
  }

  if (threshold === LIMIT_THRESHOLD) {
    return `${budget.category} spending has reached your ${monthName} ${budget.year} budget limit (100%).`;
  }

  const percentage = Math.floor(budget.percentageUtilization);
  return `${budget.category} spending has reached ${percentage}% of your ${monthName} ${budget.year} budget.`;
};

const getBudgetConditions = (transactions) => {
  const conditions = new Map();

  transactions.forEach((transaction) => {
    if (!transaction || transaction.type !== 'expense' || !transaction.date) {
      return;
    }

    const date = new Date(transaction.date);

    if (Number.isNaN(date.getTime())) {
      return;
    }

    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    const key = `${year}:${month}:${transaction.category}`;

    if (!conditions.has(key)) {
      conditions.set(key, {
        year,
        month,
        category: transaction.category,
      });
    }
  });

  return [...conditions.values()];
};

const createAlertRecord = async ({ userId, budgetId, threshold }) => {
  try {
    await BudgetAlert.create({ userId, budgetId, threshold });
    return true;
  } catch (error) {
    if (error.code === 11000) {
      return false;
    }

    throw error;
  }
};

const buildAlert = (userId, budget, threshold, previousThreshold) => {
  const overspent = Math.max(budget.actualSpending - budget.limit, 0);
  const severity = getSeverity(threshold);

  return {
    userId: String(userId),
    budgetId: String(budget._id),
    type: `budget-${severity}`,
    severity,
    threshold,
    category: budget.category,
    month: budget.month,
    year: budget.year,
    limit: budget.limit,
    actualSpending: budget.actualSpending,
    remaining: budget.remaining,
    overspent,
    percentageUtilization: budget.percentageUtilization,
    isExceeded: budget.isExceeded,
    emailEligible:
      threshold >= LIMIT_THRESHOLD &&
      (previousThreshold === null || previousThreshold < LIMIT_THRESHOLD),
    message: buildAlertMessage(budget, threshold),
  };
};

const evaluateBudgets = async (userId, budgets) => {
  if (!Array.isArray(budgets) || budgets.length === 0) {
    return [];
  }

  const budgetsWithMetrics = await attachBudgetMetrics(userId, budgets);
  const emittedAlerts = [];

  for (const budget of budgetsWithMetrics) {
    const existingAlerts = await BudgetAlert.find({ budgetId: budget._id })
      .select('threshold')
      .lean();
    const existingThresholds = new Set(existingAlerts.map((alert) => alert.threshold));
    const previousThreshold = existingAlerts.reduce(
      (highest, alert) =>
        highest === null || alert.threshold > highest ? alert.threshold : highest,
      null
    );
    const threshold = getReachedThreshold(budget);

    if (threshold === null) {
      if (existingAlerts.length > 0) {
        await BudgetAlert.deleteMany({ budgetId: budget._id });
      }
      continue;
    }

    if (threshold === previousThreshold) {
      continue;
    }

    if (previousThreshold !== null && threshold < previousThreshold) {
      await BudgetAlert.deleteMany({
        budgetId: budget._id,
        threshold: { $gt: threshold },
      });

      if (!existingThresholds.has(threshold)) {
        await createAlertRecord({ userId, budgetId: budget._id, threshold });
      }

      continue;
    }

    const created = await createAlertRecord({
      userId,
      budgetId: budget._id,
      threshold,
    });

    if (!created) {
      continue;
    }

    const alert = buildAlert(userId, budget, threshold, previousThreshold);
    budgetEvents.emit(BUDGET_ALERT_EVENT, alert);
    emittedAlerts.push(alert);
  }

  return emittedAlerts;
};

const evaluateBudgetsForTransactions = async (userId, transactions) => {
  const conditions = getBudgetConditions(transactions);

  if (conditions.length === 0) {
    return [];
  }

  const budgets = await Budget.find({
    userId,
    $or: conditions,
  }).lean();

  return evaluateBudgets(userId, budgets);
};

const resetBudgetAlerts = async (budgetId) => {
  await BudgetAlert.deleteMany({ budgetId });
};

const reportEvaluationError = (error) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error(`Budget alert evaluation failed: ${error.message}`);
  }
};

const evaluateBudgetsSafely = async (userId, budgets) => {
  try {
    return await evaluateBudgets(userId, budgets);
  } catch (error) {
    reportEvaluationError(error);
    return [];
  }
};

const evaluateBudgetsForTransactionsSafely = async (userId, transactions) => {
  try {
    return await evaluateBudgetsForTransactions(userId, transactions);
  } catch (error) {
    reportEvaluationError(error);
    return [];
  }
};

module.exports = {
  evaluateBudgets,
  evaluateBudgetsForTransactions,
  evaluateBudgetsForTransactionsSafely,
  evaluateBudgetsSafely,
  resetBudgetAlerts,
};
