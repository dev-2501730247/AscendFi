const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');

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

describe('Budget Endpoints', () => {
  let user;
  let otherUser;
  let client;
  let otherClient;

  beforeAll(async () => {
    await connectTestDatabase();
  }, 30000);

  afterAll(async () => {
    await disconnectTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await resetTestDatabase();

    user = await registerUser({ name: 'Budget User', email: 'budget@example.com' });
    otherUser = await registerUser({ name: 'Other User', email: 'budget-other@example.com' });
    client = api(user.cookie);
    otherClient = api(otherUser.cookie);
  });

  it('should require authentication', async () => {
    const res = await api().get('/api/budgets');
    expect(res.statusCode).toEqual(401);
  });

  it('should create a budget with utilization fields', async () => {
    const res = await createBudget(client);

    expect(res.statusCode).toEqual(201);
    expect(res.body.data).toMatchObject({
      userId: user.id,
      category: 'Food',
      limit: 100000,
      month: 3,
      year: 2026,
      actualSpending: 0,
      remaining: 100000,
      percentageUtilization: 0,
      isExceeded: false,
    });
  });

  it('should calculate spending, remaining and utilization for the exact month and category', async () => {
    const budget = await createBudget(client);
    const budgetId = budget.body.data._id;

    await createTransaction(client, {
      amount: 125000,
      category: 'Food',
      date: '2026-03-15',
    });
    await createTransaction(client, {
      amount: 50000,
      category: 'Food',
      date: '2026-04-01',
    });
    await createTransaction(client, {
      amount: 30000,
      category: 'Transport',
      date: '2026-03-10',
    });
    await createTransaction(client, {
      type: 'income',
      amount: 500000,
      category: 'Food',
      date: '2026-03-20',
    });

    const res = await client.get(`/api/budgets/${budgetId}`);

    expect(res.statusCode).toEqual(200);
    expect(res.body.data).toMatchObject({
      actualSpending: 125000,
      remaining: -25000,
      percentageUtilization: 125,
      isExceeded: true,
    });
  });

  it('should reject invalid budget input', async () => {
    const invalidPayloads = [
      { limit: 0 },
      { limit: -100 },
      { limit: 12.5 },
      { limit: '1000' },
      { category: '' },
      { category: 'x'.repeat(51) },
      { month: 0 },
      { month: 13 },
      { year: 1999 },
      { year: 2101 },
    ];

    for (const payload of invalidPayloads) {
      const res = await createBudget(client, payload);
      expect(res.statusCode).toEqual(400);
    }

    const missingMonth = await client.post('/api/budgets', {
      category: 'Food',
      limit: 100000,
      year: 2026,
    });
    expect(missingMonth.statusCode).toEqual(400);
  });

  it('should reject duplicate budgets for the same user, category, month and year', async () => {
    const first = await createBudget(client);
    expect(first.statusCode).toEqual(201);

    const duplicate = await createBudget(client);
    expect(duplicate.statusCode).toEqual(409);
  });

  it('should filter, sort and paginate budgets', async () => {
    await createBudget(client, { category: 'Food', month: 3, year: 2026 });
    await createBudget(client, { category: 'Transport', month: 3, year: 2026 });
    await createBudget(client, { category: 'Housing', month: 4, year: 2026 });

    const march = await client.get('/api/budgets?month=3&year=2026');
    expect(march.statusCode).toEqual(200);
    expect(march.body.data).toHaveLength(2);
    expect(march.body.pagination.total).toEqual(2);
    expect(march.body.data.map((item) => item.category)).toEqual(['Food', 'Transport']);

    const food = await client.get('/api/budgets?category=Food');
    expect(food.statusCode).toEqual(200);
    expect(food.body.data).toHaveLength(1);

    const page = await client.get('/api/budgets?page=1&limit=2');
    expect(page.statusCode).toEqual(200);
    expect(page.body.data).toHaveLength(2);
    expect(page.body.pagination).toEqual({ page: 1, limit: 2, total: 3, pages: 2 });

    const monthWithoutYear = await client.get('/api/budgets?month=3');
    expect(monthWithoutYear.statusCode).toEqual(400);
  });

  it('should update a budget and recalculate utilization', async () => {
    const food = await createBudget(client);
    const transport = await createBudget(client, { category: 'Transport' });
    const transportId = transport.body.data._id;

    await createTransaction(client, {
      amount: 150000,
      category: 'Transport',
      date: '2026-03-08',
    });

    const duplicateUpdate = await client.patch(`/api/budgets/${transportId}`, {
      category: 'Food',
    });
    expect(duplicateUpdate.statusCode).toEqual(409);

    const limitUpdate = await client.patch(`/api/budgets/${transportId}`, { limit: 200000 });
    expect(limitUpdate.statusCode).toEqual(200);
    expect(limitUpdate.body.data).toMatchObject({
      limit: 200000,
      actualSpending: 150000,
      remaining: 50000,
      percentageUtilization: 75,
      isExceeded: false,
    });

    const categoryUpdate = await client.patch(`/api/budgets/${transportId}`, {
      category: 'Housing',
    });
    expect(categoryUpdate.statusCode).toEqual(200);
    expect(categoryUpdate.body.data.category).toEqual('Housing');

    const emptyUpdate = await client.patch(`/api/budgets/${transportId}`, {});
    expect(emptyUpdate.statusCode).toEqual(400);

    const foodAfterMove = await client.get(`/api/budgets/${food.body.data._id}`);
    expect(foodAfterMove.statusCode).toEqual(200);
  });

  it('should not allow access to another user budget', async () => {
    const created = await createBudget(client);
    const id = created.body.data._id;

    const otherGet = await otherClient.get(`/api/budgets/${id}`);
    expect(otherGet.statusCode).toEqual(404);

    const otherUpdate = await otherClient.patch(`/api/budgets/${id}`, { limit: 999999 });
    expect(otherUpdate.statusCode).toEqual(404);

    const otherDelete = await otherClient.delete(`/api/budgets/${id}`);
    expect(otherDelete.statusCode).toEqual(404);

    const ownerGet = await client.get(`/api/budgets/${id}`);
    expect(ownerGet.statusCode).toEqual(200);
  });

  it('should return 400 for an invalid id and 404 for a missing budget', async () => {
    const invalidId = await client.get('/api/budgets/not-an-id');
    expect(invalidId.statusCode).toEqual(400);

    const missing = await client.get('/api/budgets/000000000000000000000000');
    expect(missing.statusCode).toEqual(404);
  });

  it('should delete a budget', async () => {
    const created = await createBudget(client);
    const id = created.body.data._id;

    const deleted = await client.delete(`/api/budgets/${id}`);
    expect(deleted.statusCode).toEqual(200);

    const missing = await client.get(`/api/budgets/${id}`);
    expect(missing.statusCode).toEqual(404);
  });
});
