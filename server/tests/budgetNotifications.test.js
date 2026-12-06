const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');
const BudgetAlert = require('../models/BudgetAlert');
const { BUDGET_ALERT_EVENT, budgetEvents } = require('../services/budgetEvents');

const createBudget = (client, overrides = {}) =>
  client.post('/api/budgets', {
    category: 'Food',
    limit: 100000,
    month: 3,
    year: 2026,
    ...overrides,
  });

const createTransaction = (client, overrides = {}) =>
  client.post('/api/transactions', {
    type: 'expense',
    amount: 10000,
    category: 'Food',
    date: '2026-03-15',
    ...overrides,
  });

const storedThresholds = async (budgetId) => {
  const alerts = await BudgetAlert.find({ budgetId }).select('threshold').lean();
  return alerts.map((alert) => alert.threshold).sort((a, b) => a - b);
};

describe('Budget notifications', () => {
  let user;
  let otherUser;
  let client;
  let otherClient;
  let alerts;
  const onAlert = (alert) => alerts.push(alert);

  beforeAll(async () => {
    await connectTestDatabase();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await resetTestDatabase();

    user = await registerUser({ name: 'Alert User', email: 'alerts@example.com' });
    otherUser = await registerUser({ name: 'Other Alert User', email: 'alerts-other@example.com' });
    client = api(user.cookie);
    otherClient = api(otherUser.cookie);
    alerts = [];
    budgetEvents.on(BUDGET_ALERT_EVENT, onAlert);
  });

  afterEach(() => {
    budgetEvents.off(BUDGET_ALERT_EVENT, onAlert);
  });

  it('notifies at 80% and suppresses duplicates within the warning range', async () => {
    const budget = await createBudget(client);

    expect(budget.statusCode).toEqual(201);

    await createTransaction(client, { amount: 50000 });
    expect(alerts).toHaveLength(0);

    await createTransaction(client, { amount: 30000 });
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      userId: user.id,
      budgetId: budget.body.data._id,
      category: 'Food',
      month: 3,
      year: 2026,
      threshold: 80,
      severity: 'warning',
      type: 'budget-warning',
      percentageUtilization: 80,
      isExceeded: false,
      overspent: 0,
      emailEligible: false,
    });
    expect(alerts[0].message).toContain('80%');

    await createTransaction(client, { amount: 15000 });
    expect(alerts).toHaveLength(1);
    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([80]);
  });

  it('notifies at exactly 100% and re-arms after a budget limit increase', async () => {
    const budget = await createBudget(client);
    const budgetId = budget.body.data._id;

    await createTransaction(client, { amount: 100000 });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      threshold: 100,
      severity: 'limit',
      type: 'budget-limit',
      percentageUtilization: 100,
      isExceeded: false,
      overspent: 0,
      emailEligible: true,
    });
    expect(alerts[0].message).toContain('100%');

    await client.patch(`/api/budgets/${budgetId}`, { limit: 150000 });
    expect(alerts).toHaveLength(1);
    await expect(storedThresholds(budgetId)).resolves.toEqual([]);

    await client.patch(`/api/budgets/${budgetId}`, { limit: 100000 });
    expect(alerts).toHaveLength(2);
    expect(alerts[1]).toMatchObject({
      threshold: 100,
      severity: 'limit',
      emailEligible: true,
    });
    await expect(storedThresholds(budgetId)).resolves.toEqual([100]);
  });

  it('notifies once when spending exceeds 100% and includes the overspent amount', async () => {
    const budget = await createBudget(client);

    await createTransaction(client, { amount: 100000 });
    expect(alerts).toHaveLength(1);

    await createTransaction(client, { amount: 10001 });
    expect(alerts).toHaveLength(2);
    expect(alerts[1]).toMatchObject({
      threshold: 101,
      severity: 'over',
      type: 'budget-over',
      isExceeded: true,
      overspent: 10001,
      emailEligible: false,
    });
    expect(alerts[1].message).toContain('over');
    expect(alerts[1].message).toContain('₹100.01');

    await createTransaction(client, { amount: 5000 });
    expect(alerts).toHaveLength(2);
    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([100, 101]);
  });

  it('sends only the over-budget alert when spending jumps directly above 100%', async () => {
    const budget = await createBudget(client);

    await createTransaction(client, { amount: 150000 });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      threshold: 101,
      severity: 'over',
      type: 'budget-over',
      percentageUtilization: 150,
      overspent: 50000,
      emailEligible: true,
    });
    expect(alerts[0].message).toContain('₹500.00');
    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([101]);
  });

  it('re-arms thresholds after spending decreases and notifies again on re-crossing', async () => {
    const budget = await createBudget(client);
    const transaction = await createTransaction(client, { amount: 85000 });
    const transactionId = transaction.body.data._id;

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ threshold: 80, severity: 'warning' });

    await client.patch(`/api/transactions/${transactionId}`, { amount: 50000 });
    expect(alerts).toHaveLength(1);

    await client.patch(`/api/transactions/${transactionId}`, { amount: 85000 });
    expect(alerts).toHaveLength(2);
    expect(alerts[1]).toMatchObject({ threshold: 80, severity: 'warning' });

    await client.patch(`/api/transactions/${transactionId}`, { amount: 100000 });
    expect(alerts).toHaveLength(3);
    expect(alerts[2]).toMatchObject({ threshold: 100, severity: 'limit' });

    await client.patch(`/api/transactions/${transactionId}`, { amount: 90000 });
    expect(alerts).toHaveLength(3);

    await client.patch(`/api/transactions/${transactionId}`, { amount: 100000 });
    expect(alerts).toHaveLength(4);
    expect(alerts[3]).toMatchObject({ threshold: 100, severity: 'limit' });

    await client.patch(`/api/transactions/${transactionId}`, { amount: 110000 });
    expect(alerts).toHaveLength(5);
    expect(alerts[4]).toMatchObject({ threshold: 101, severity: 'over' });

    await client.patch(`/api/transactions/${transactionId}`, { amount: 105000 });
    expect(alerts).toHaveLength(5);

    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([80, 100, 101]);
  });

  it('re-arms thresholds when transactions are deleted and notifies on a new crossing', async () => {
    const budget = await createBudget(client);
    const first = await createTransaction(client, { amount: 85000 });
    const second = await createTransaction(client, { amount: 15000 });
    const third = await createTransaction(client, { amount: 10000 });

    expect(alerts.map((alert) => alert.threshold)).toEqual([80, 100, 101]);

    await client.delete(`/api/transactions/${third.body.data._id}`);
    expect(alerts).toHaveLength(3);

    await client.delete(`/api/transactions/${second.body.data._id}`);
    expect(alerts).toHaveLength(3);

    await client.delete(`/api/transactions/${first.body.data._id}`);
    expect(alerts).toHaveLength(3);
    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([]);

    await createTransaction(client, { amount: 80000 });
    expect(alerts).toHaveLength(4);
    expect(alerts[3]).toMatchObject({ threshold: 80, severity: 'warning' });
    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([80]);
  });

  it('recalculates after budget limit changes and re-arms higher severities', async () => {
    const budget = await createBudget(client);
    const budgetId = budget.body.data._id;

    await createTransaction(client, { amount: 70000 });
    expect(alerts).toHaveLength(0);

    const lowered = await client.patch(`/api/budgets/${budgetId}`, { limit: 80000 });
    expect(lowered.statusCode).toEqual(200);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      threshold: 80,
      limit: 80000,
      percentageUtilization: 87.5,
    });

    await client.patch(`/api/budgets/${budgetId}`, { limit: 200000 });
    expect(alerts).toHaveLength(1);
    await expect(storedThresholds(budgetId)).resolves.toEqual([]);

    await client.patch(`/api/budgets/${budgetId}`, { limit: 60000 });
    expect(alerts).toHaveLength(2);
    expect(alerts[1]).toMatchObject({
      threshold: 101,
      severity: 'over',
      limit: 60000,
      overspent: 10000,
    });

    await client.patch(`/api/budgets/${budgetId}`, { limit: 50000 });
    expect(alerts).toHaveLength(2);

    await client.patch(`/api/budgets/${budgetId}`, { limit: 70000 });
    expect(alerts).toHaveLength(2);
    await expect(storedThresholds(budgetId)).resolves.toEqual([100]);

    await client.patch(`/api/budgets/${budgetId}`, { limit: 60000 });
    expect(alerts).toHaveLength(3);
    expect(alerts[2]).toMatchObject({ threshold: 101, severity: 'over' });
  });

  it('uses integer paise comparisons at the 80% boundary', async () => {
    const budget = await createBudget(client, { limit: 3333 });
    const transaction = await createTransaction(client, { amount: 2666 });

    expect(alerts).toHaveLength(0);

    await client.patch(`/api/transactions/${transaction.body.data._id}`, { amount: 2667 });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({ threshold: 80, severity: 'warning' });
    await expect(storedThresholds(budget.body.data._id)).resolves.toEqual([80]);
  });

  it('handles existing legacy alert records without duplicate notifications', async () => {
    const budget = await createBudget(client);
    const budgetId = budget.body.data._id;

    await BudgetAlert.create({ userId: user.id, budgetId, threshold: 80 });
    await BudgetAlert.create({ userId: user.id, budgetId, threshold: 100 });

    await createTransaction(client, { amount: 110000 });

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      threshold: 101,
      severity: 'over',
      emailEligible: false,
    });
    await expect(storedThresholds(budgetId)).resolves.toEqual([80, 100, 101]);
  });

  it('does not evaluate another user transactions against this user budget', async () => {
    await createBudget(client);

    await createTransaction(otherClient, { amount: 90000 });
    expect(alerts).toHaveLength(0);

    await createTransaction(client, { amount: 80000 });

    expect(alerts).toHaveLength(1);
    expect(alerts[0].userId).toEqual(user.id);
    expect(alerts[0].threshold).toEqual(80);
  });

  it('recalculates when a transaction is moved into the budget scope', async () => {
    await createBudget(client);
    const transaction = await createTransaction(client, {
      amount: 85000,
      category: 'Transport',
    });

    expect(alerts).toHaveLength(0);

    const updated = await client.patch(`/api/transactions/${transaction.body.data._id}`, {
      category: 'Food',
    });

    expect(updated.statusCode).toEqual(200);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      threshold: 80,
      category: 'Food',
      percentageUtilization: 85,
    });
  });

  it('evaluates existing spending when a budget is created', async () => {
    await createTransaction(client, { amount: 90000 });
    expect(alerts).toHaveLength(0);

    await createBudget(client);

    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      threshold: 80,
      percentageUtilization: 90,
    });
  });
});
