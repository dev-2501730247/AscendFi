const os = require('os');
const mongoose = require('mongoose');
const User = require('../../models/User');
const Transaction = require('../../models/Transaction');
const Budget = require('../../models/Budget');
const BudgetAlert = require('../../models/BudgetAlert');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/ascendfi_test';

const assertTestDatabase = () => {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error(`Refusing destructive test operation with NODE_ENV=${process.env.NODE_ENV}`);
  }

  if (mongoose.connection.readyState !== 1) {
    throw new Error('Refusing destructive test operation without an active database connection');
  }

  if (mongoose.connection.name !== 'ascendfi_test') {
    throw new Error(
      `Refusing destructive test operation against database "${mongoose.connection.name}"`
    );
  }
};

const connectTestDatabase = async () => {
  await mongoose.connect(TEST_DB_URI, {
    serverSelectionTimeoutMS: 5000,
    runtimeAdapters: { os },
  });

  assertTestDatabase();
  await Promise.all([User.init(), Transaction.init(), Budget.init(), BudgetAlert.init()]);
};

const resetTestDatabase = async () => {
  assertTestDatabase();
  await BudgetAlert.deleteMany({});
  await Transaction.deleteMany({});
  await Budget.deleteMany({});
  await User.deleteMany({});
};

const disconnectTestDatabase = async () => {
  if (mongoose.connection.readyState === 1) {
    await resetTestDatabase();
  }

  await mongoose.disconnect();
};

module.exports = {
  TEST_DB_URI,
  assertTestDatabase,
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
};
