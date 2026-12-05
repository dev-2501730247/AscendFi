const Transaction = require('../models/Transaction');
const Budget = require('../models/Budget');
const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');

const seedAnalyticsData = async (user, otherUser) => {
  await Transaction.create([
    {
      userId: user.id,
      type: 'income',
      amount: 500000,
      category: 'Salary',
      date: new Date('2026-01-05T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'expense',
      amount: 100000,
      category: 'Food',
      date: new Date('2026-01-10T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'expense',
      amount: 50000,
      category: 'Transport',
      date: new Date('2026-01-20T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'income',
      amount: 600000,
      category: 'Salary',
      date: new Date('2026-02-05T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'expense',
      amount: 200000,
      category: 'Food',
      date: new Date('2026-02-10T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'expense',
      amount: 40000,
      category: 'Utilities',
      date: new Date('2026-02-28T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'expense',
      amount: 30000,
      category: 'Food',
      date: new Date('2025-12-31T00:00:00.000Z'),
    },
    {
      userId: user.id,
      type: 'expense',
      amount: 70000,
      category: 'Housing',
      date: new Date('2026-03-01T00:00:00.000Z'),
    },
    {
      userId: otherUser.id,
      type: 'income',
      amount: 999999,
      category: 'Salary',
      date: new Date('2026-01-05T00:00:00.000Z'),
    },
  ]);

  await Budget.create([
    {
      userId: user.id,
      category: 'Food',
      limit: 150000,
      month: 1,
      year: 2026,
    },
    {
      userId: user.id,
      category: 'Transport',
      limit: 40000,
      month: 1,
      year: 2026,
    },
    {
      userId: user.id,
      category: 'Food',
      limit: 100000,
      month: 2,
      year: 2026,
    },
  ]);
};

describe('Analytics and Admin Endpoints', () => {
  let user;
  let otherUser;
  let client;

  beforeAll(async () => {
    await connectTestDatabase();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await resetTestDatabase();

    user = await registerUser({ name: 'Analytics User', email: 'analytics@example.com' });
    otherUser = await registerUser({ name: 'Other User', email: 'analytics-other@example.com' });
    client = api(user.cookie);
  });

  it('should require authentication for analytics endpoints', async () => {
    const summary = await api().get('/api/analytics/summary');
    expect(summary.statusCode).toEqual(401);

    const budgets = await api().get('/api/analytics/budgets');
    expect(budgets.statusCode).toEqual(401);
  });

  it('should return an income and expense summary with optional date filters', async () => {
    await seedAnalyticsData(user, otherUser);

    const allTime = await client.get('/api/analytics/summary');
    expect(allTime.statusCode).toEqual(200);
    expect(allTime.body.data).toMatchObject({
      totalIncome: 1100000,
      totalExpenses: 490000,
      netBalance: 610000,
      transactionCount: 8,
    });

    const january = await client.get('/api/analytics/summary?month=1&year=2026');
    expect(january.statusCode).toEqual(200);
    expect(january.body.data).toMatchObject({
      totalIncome: 500000,
      totalExpenses: 150000,
      netBalance: 350000,
      transactionCount: 3,
    });

    const february = await client.get(
      '/api/analytics/summary?startDate=2026-02-01&endDate=2026-02-28'
    );
    expect(february.statusCode).toEqual(200);
    expect(february.body.data).toMatchObject({
      totalIncome: 600000,
      totalExpenses: 240000,
      netBalance: 360000,
      transactionCount: 3,
    });
  });

  it('should return monthly trends in chronological order', async () => {
    await seedAnalyticsData(user, otherUser);

    const res = await client.get('/api/analytics/trends?year=2026');

    expect(res.statusCode).toEqual(200);
    expect(res.body.data.trends).toEqual([
      { year: 2026, month: 1, income: 500000, expenses: 150000, netBalance: 350000 },
      { year: 2026, month: 2, income: 600000, expenses: 240000, netBalance: 360000 },
      { year: 2026, month: 3, income: 0, expenses: 70000, netBalance: -70000 },
    ]);
  });

  it('should return an expense category breakdown with percentages', async () => {
    await seedAnalyticsData(user, otherUser);

    const allTime = await client.get('/api/analytics/categories');
    expect(allTime.statusCode).toEqual(200);
    expect(allTime.body.data.totalExpenses).toEqual(490000);
    expect(allTime.body.data.categories).toEqual([
      { category: 'Food', total: 330000, transactionCount: 3, percentage: 67.35 },
      { category: 'Housing', total: 70000, transactionCount: 1, percentage: 14.29 },
      { category: 'Transport', total: 50000, transactionCount: 1, percentage: 10.2 },
      { category: 'Utilities', total: 40000, transactionCount: 1, percentage: 8.16 },
    ]);

    const currentYear = await client.get('/api/analytics/categories?year=2026');
    expect(currentYear.statusCode).toEqual(200);
    expect(currentYear.body.data.totalExpenses).toEqual(460000);
    expect(currentYear.body.data.categories.map((item) => item.category)).toEqual([
      'Food',
      'Housing',
      'Transport',
      'Utilities',
    ]);
  });

  it('should return budget utilization for the requested month', async () => {
    await seedAnalyticsData(user, otherUser);

    const january = await client.get('/api/analytics/budgets?month=1&year=2026');
    expect(january.statusCode).toEqual(200);
    expect(january.body.data.month).toEqual(1);
    expect(january.body.data.year).toEqual(2026);
    expect(january.body.data.budgets).toEqual([
      expect.objectContaining({
        category: 'Food',
        limit: 150000,
        actualSpending: 100000,
        remaining: 50000,
        percentageUtilization: 66.67,
        isExceeded: false,
      }),
      expect.objectContaining({
        category: 'Transport',
        limit: 40000,
        actualSpending: 50000,
        remaining: -10000,
        percentageUtilization: 125,
        isExceeded: true,
      }),
    ]);
    expect(january.body.data.totals).toEqual({
      totalBudget: 190000,
      totalSpent: 150000,
      totalRemaining: 40000,
      overallPercentage: 78.95,
    });

    const february = await client.get('/api/analytics/budgets?month=2&year=2026');
    expect(february.statusCode).toEqual(200);
    expect(february.body.data.budgets[0]).toMatchObject({
      category: 'Food',
      limit: 100000,
      actualSpending: 200000,
      remaining: -100000,
      percentageUtilization: 200,
      isExceeded: true,
    });
    expect(february.body.data.totals).toEqual({
      totalBudget: 100000,
      totalSpent: 200000,
      totalRemaining: -100000,
      overallPercentage: 200,
    });
  });

  it('should return recent transactions in date order', async () => {
    await seedAnalyticsData(user, otherUser);

    const res = await client.get('/api/analytics/recent?limit=3');

    expect(res.statusCode).toEqual(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data.map((item) => item.category)).toEqual([
      'Housing',
      'Utilities',
      'Food',
    ]);
  });

  it('should reject invalid analytics query parameters', async () => {
    const invalidRange = await client.get(
      '/api/analytics/summary?startDate=2026-03-01&endDate=2026-01-01'
    );
    expect(invalidRange.statusCode).toEqual(400);

    const invalidMonth = await client.get('/api/analytics/budgets?month=13&year=2026');
    expect(invalidMonth.statusCode).toEqual(400);

    const invalidRecentLimit = await client.get('/api/analytics/recent?limit=100');
    expect(invalidRecentLimit.statusCode).toEqual(400);
  });

  it('should block admin endpoints for regular users and unauthenticated requests', async () => {
    const unauthenticated = await api().get('/api/admin/users');
    expect(unauthenticated.statusCode).toEqual(401);

    const regularUser = await client.get('/api/admin/users');
    expect(regularUser.statusCode).toEqual(403);

    const regularStats = await client.get('/api/admin/stats');
    expect(regularStats.statusCode).toEqual(403);
  });

  it('should list users with safe fields for admins', async () => {
    const admin = await registerUser({
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    });
    const adminClient = api(admin.cookie);

    const res = await adminClient.get('/api/admin/users?page=1&limit=2');
    expect(res.statusCode).toEqual(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination).toEqual({ page: 1, limit: 2, total: 3, pages: 2 });

    res.body.data.forEach((item) => {
      expect(Object.keys(item).sort()).toEqual(['createdAt', 'email', 'id', 'name', 'role']);
      expect(item).not.toHaveProperty('password');
      expect(item).not.toHaveProperty('githubId');
    });

    const admins = await adminClient.get('/api/admin/users?role=admin');
    expect(admins.statusCode).toEqual(200);
    expect(admins.body.pagination.total).toEqual(1);
    expect(admins.body.data[0].email).toEqual('admin@example.com');

    const invalidRole = await adminClient.get('/api/admin/users?role=superadmin');
    expect(invalidRole.statusCode).toEqual(400);
  });

  it('should return aggregate admin statistics without per-user financial details', async () => {
    await Transaction.create([
      {
        userId: user.id,
        type: 'income',
        amount: 100000,
        category: 'Salary',
        date: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        userId: user.id,
        type: 'expense',
        amount: 40000,
        category: 'Food',
        date: new Date('2026-01-02T00:00:00.000Z'),
      },
      {
        userId: otherUser.id,
        type: 'expense',
        amount: 20000,
        category: 'Food',
        date: new Date('2026-01-03T00:00:00.000Z'),
      },
    ]);
    await Budget.create({
      userId: user.id,
      category: 'Food',
      limit: 100000,
      month: 1,
      year: 2026,
    });

    const admin = await registerUser({
      name: 'Admin User',
      email: 'admin@example.com',
      role: 'admin',
    });
    const adminClient = api(admin.cookie);

    const res = await adminClient.get('/api/admin/stats');

    expect(res.statusCode).toEqual(200);
    expect(res.body.data).toMatchObject({
      totalUsers: 3,
      totalTransactions: 3,
      totalBudgets: 1,
      totalIncome: 100000,
      totalExpenses: 60000,
      netBalance: 40000,
    });
    expect(res.body.data).not.toHaveProperty('users');
    expect(res.body.data).not.toHaveProperty('transactions');
  });
});
