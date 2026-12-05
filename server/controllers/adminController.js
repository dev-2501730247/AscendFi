const User = require('../models/User');
const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const { getPagination } = require('../utils/finance');

exports.getUsers = async (req, res) => {
  const filter = {};

  if (req.query.role) {
    filter.role = req.query.role;
  }

  const { page, limit, skip } = getPagination(req.query);

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('name email role createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return res.status(200).json({
    status: 'success',
    data: users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })),
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
};

exports.getStats = async (req, res) => {
  const [totalUsers, totalTransactions, totalBudgets, totals] = await Promise.all([
    User.countDocuments({}),
    Transaction.countDocuments({}),
    Budget.countDocuments({}),
    Transaction.aggregate([
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const incomeRow = totals.find((row) => row._id === 'income');
  const expenseRow = totals.find((row) => row._id === 'expense');
  const totalIncome = incomeRow ? incomeRow.total : 0;
  const totalExpenses = expenseRow ? expenseRow.total : 0;

  return res.status(200).json({
    status: 'success',
    data: {
      totalUsers,
      totalTransactions,
      totalBudgets,
      totalIncome,
      totalExpenses,
      netBalance: totalIncome - totalExpenses,
      generatedAt: new Date().toISOString(),
    },
  });
};
