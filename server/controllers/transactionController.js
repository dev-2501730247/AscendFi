const Transaction = require('../models/Transaction');
const {
  buildDateMatch,
  getPagination,
  parseDateInput,
  resolveDateRange,
} = require('../utils/finance');

const buildTransactionDate = (value) => parseDateInput(value);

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
  return res.status(201).json({ status: 'success', data: transaction });
};

exports.getTransactions = async (req, res) => {
  const { start, end, error } = resolveDateRange({
    startDate: req.query.startDate,
    endDate: req.query.endDate,
  });

  if (error) {
    return res.status(400).json({ status: 'error', message: error });
  }

  const filter = { userId: req.user.id };

  if (req.query.type) {
    filter.type = req.query.type;
  }

  if (req.query.category) {
    filter.category = req.query.category;
  }

  Object.assign(filter, buildDateMatch({ start, end }));

  const { page, limit, skip } = getPagination(req.query);
  const sortBy = req.query.sortBy || 'date';
  const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortBy]: sortOrder, _id: sortOrder };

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

  const transaction = await Transaction.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.id },
    updates,
    { returnDocument: 'after', runValidators: true }
  );

  if (!transaction) {
    return res.status(404).json({ status: 'error', message: 'Transaction not found' });
  }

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

  return res.status(200).json({ status: 'success', message: 'Transaction deleted' });
};
