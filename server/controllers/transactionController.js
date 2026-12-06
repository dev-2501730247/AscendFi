const Transaction = require('../models/Transaction');
const { evaluateBudgetsForTransactionsSafely } = require('../services/budgetAlertService');
const { buildTransactionsCsv } = require('../utils/csv');
const {
  buildDateMatch,
  getPagination,
  parseDateInput,
  resolveDateRange,
} = require('../utils/finance');

const buildTransactionDate = (value) => parseDateInput(value);

const buildTransactionFilter = (userId, query) => {
  const { start, end, error } = resolveDateRange({
    startDate: query.startDate,
    endDate: query.endDate,
  });

  if (error) {
    return { error };
  }

  const filter = { userId };

  if (query.type) {
    filter.type = query.type;
  }

  if (query.category) {
    filter.category = query.category;
  }

  Object.assign(filter, buildDateMatch({ start, end }));

  return { filter };
};

const getTransactionSort = (query) => {
  const sortBy = query.sortBy || 'date';
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;

  return { [sortBy]: sortOrder, _id: sortOrder };
};

exports.createTransaction = async (req, res) => {
  const { type, amount, category, description, date } = req.body;
  const transactionData = {
    userId: req.user.id,
    type,
    amount,
    category,
    description: description || '',
  };

  if (date !== undefined) {
    const parsedDate = buildTransactionDate(date);

    if (!parsedDate) {
      return res.status(400).json({ status: 'error', message: 'Invalid transaction date' });
    }

    transactionData.date = parsedDate;
  }

  const transaction = await Transaction.create(transactionData);
  await evaluateBudgetsForTransactionsSafely(req.user.id, [transaction]);
  return res.status(201).json({ status: 'success', data: transaction });
};

exports.getTransactions = async (req, res) => {
  const { filter, error } = buildTransactionFilter(req.user.id, req.query);

  if (error) {
    return res.status(400).json({ status: 'error', message: error });
  }

  const { page, limit, skip } = getPagination(req.query);
  const sort = getTransactionSort(req.query);

  const [transactions, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Transaction.countDocuments(filter),
  ]);

  return res.status(200).json({
    status: 'success',
    data: transactions,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
};

exports.exportTransactions = async (req, res) => {
  const { filter, error } = buildTransactionFilter(req.user.id, req.query);

  if (error) {
    return res.status(400).json({ status: 'error', message: error });
  }

  const transactions = await Transaction.find(filter).sort(getTransactionSort(req.query)).lean();
  const csv = buildTransactionsCsv(transactions);
  const filename = `ascendfi-transactions-${new Date().toISOString().slice(0, 10)}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csv);
};

exports.getTransaction = async (req, res) => {
  const transaction = await Transaction.findOne({
    _id: req.params.id,
    userId: req.user.id,
  }).lean();

  if (!transaction) {
    return res.status(404).json({ status: 'error', message: 'Transaction not found' });
  }

  return res.status(200).json({ status: 'success', data: transaction });
};

exports.updateTransaction = async (req, res) => {
  const updates = {};

  ['type', 'amount', 'category', 'description'].forEach((field) => {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  });

  if (req.body.date !== undefined) {
    const parsedDate = buildTransactionDate(req.body.date);

    if (!parsedDate) {
      return res.status(400).json({ status: 'error', message: 'Invalid transaction date' });
    }

    updates.date = parsedDate;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ status: 'error', message: 'No fields to update' });
  }

  const previous = await Transaction.findOne({
    _id: req.params.id,
    userId: req.user.id,
  }).lean();

  if (!previous) {
    return res.status(404).json({ status: 'error', message: 'Transaction not found' });
  }

  const transaction = await Transaction.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    updates,
    { returnDocument: 'after', runValidators: true }
  );

  if (!transaction) {
    return res.status(404).json({ status: 'error', message: 'Transaction not found' });
  }

  await evaluateBudgetsForTransactionsSafely(req.user.id, [previous, transaction]);
  return res.status(200).json({ status: 'success', data: transaction });
};

exports.deleteTransaction = async (req, res) => {
  const transaction = await Transaction.findOneAndDelete({
    _id: req.params.id,
    userId: req.user.id,
  });

  if (!transaction) {
    return res.status(404).json({ status: 'error', message: 'Transaction not found' });
  }

  await evaluateBudgetsForTransactionsSafely(req.user.id, [transaction]);
  return res.status(200).json({ status: 'success', message: 'Transaction deleted' });
};
