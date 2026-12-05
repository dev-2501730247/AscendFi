const Transaction = require('../models/Transaction');
const { getMonthRange, roundToTwo, toObjectId } = require('../utils/finance');

const spendingKey = (year, month, category) => `${year}:${month}:${category}`;

const toPlainObject = (budget) => (budget.toObject ? budget.toObject() : { ...budget });

const attachBudgetMetrics = async (userId, budgets) => {
  const plainBudgets = budgets.map(toPlainObject);

  if (plainBudgets.length === 0) {
    return [];
  }

  const ranges = plainBudgets.map((budget) => getMonthRange(budget.month, budget.year));
  const start = new Date(Math.min(...ranges.map((range) => range.start.getTime())));
  const end = new Date(Math.max(...ranges.map((range) => range.end.getTime())));

  const spendingRows = await Transaction.aggregate([
    {
      $match: {
        userId: toObjectId(userId),
        type: 'expense',
        date: { $gte: start, $lte: end },
      },
    },
    {
      $group: {
        _id: {
          year: { $year: '$date' },
          month: { $month: '$date' },
          category: '$category',
        },
        total: { $sum: '$amount' },
      },
    },
  ]);

  const spendingByKey = new Map(
    spendingRows.map((row) => [
      spendingKey(row._id.year, row._id.month, row._id.category),
      row.total,
    ])
  );

  return plainBudgets.map((budget) => {
    const actualSpending = spendingByKey.get(
      spendingKey(budget.year, budget.month, budget.category)
    ) || 0;
    const remaining = budget.limit - actualSpending;
    const percentageUtilization =
      budget.limit > 0 ? roundToTwo((actualSpending / budget.limit) * 100) : 0;

    return {
      ...budget,
      actualSpending,
      remaining,
      percentageUtilization,
      isExceeded: actualSpending > budget.limit,
    };
  });
};

module.exports = { attachBudgetMetrics };
