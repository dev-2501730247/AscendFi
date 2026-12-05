const request = require('supertest');
const { app } = require('../server');
const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');

const createTransaction = (client, overrides = {}) =>
  client.post('/api/transactions', {
    type: 'expense',
    amount: 10000,
    category: 'Food',
    description: 'Test transaction',
    date: '2026-01-10',
    ...overrides,
  });

describe('Transaction Endpoints', () => {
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

    user = await registerUser({ name: 'Tx User', email: 'tx@example.com' });
    otherUser = await registerUser({ name: 'Other User', email: 'other@example.com' });
    client = api(user.cookie);
    otherClient = api(otherUser.cookie);
  });

  it('should require authentication', async () => {
    const res = await api().get('/api/transactions');
    expect(res.statusCode).toEqual(401);
  });

  it('should create a transaction in integer paise', async () => {
    const res = await createTransaction(client, {
      type: 'income',
      amount: 125050,
      category: 'Salary',
      description: 'January salary',
    });

    expect(res.statusCode).toEqual(201);
    expect(res.body.status).toEqual('success');
    expect(res.body.data).toMatchObject({
      userId: user.id,
      type: 'income',
      amount: 125050,
      category: 'Salary',
      description: 'January salary',
    });
    expect(res.body.data.date).toEqual('2026-01-10T00:00:00.000Z');
  });

  it('should ignore userId supplied by the client', async () => {
    const res = await createTransaction(client, { userId: otherUser.id });
    expect(res.statusCode).toEqual(201);
    expect(res.body.data.userId).toEqual(user.id);
  });

  it('should reject invalid transaction input', async () => {
    const invalidPayloads = [
      { amount: 0 },
      { amount: -100 },
      { amount: 12.5 },
      { amount: '1000' },
      { type: 'transfer' },
      { category: '' },
      { category: 'x'.repeat(51) },
      { description: 'x'.repeat(501) },
      { date: 'not-a-date' },
    ];

    for (const payload of invalidPayloads) {
      const res = await createTransaction(client, payload);
      expect(res.statusCode).toEqual(400);
      expect(res.body.status).toEqual('error');
    }

    const missingType = await client.post('/api/transactions', {
      amount: 10000,
      category: 'Food',
    });
    expect(missingType.statusCode).toEqual(400);
  });

  it('should filter, sort and paginate transactions', async () => {
    await createTransaction(client, {
      type: 'income',
      amount: 500000,
      category: 'Salary',
      date: '2026-01-05',
    });
    await createTransaction(client, {
      amount: 100000,
      category: 'Food',
      date: '2026-01-10',
    });
    await createTransaction(client, {
      amount: 50000,
      category: 'Transport',
      date: '2026-01-12',
    });
    await createTransaction(client, {
      amount: 20000,
      category: 'Food',
      date: '2026-02-02',
    });

    const expenses = await client.get('/api/transactions?type=expense');
    expect(expenses.statusCode).toEqual(200);
    expect(expenses.body.data).toHaveLength(3);
    expect(expenses.body.pagination.total).toEqual(3);
    expect(expenses.body.data.every((item) => item.type === 'expense')).toBe(true);

    const januaryFood = await client.get(
      '/api/transactions?category=Food&startDate=2026-01-01&endDate=2026-01-31'
    );
    expect(januaryFood.statusCode).toEqual(200);
    expect(januaryFood.body.data).toHaveLength(1);
    expect(januaryFood.body.data[0].amount).toEqual(100000);

    const page = await client.get(
      '/api/transactions?startDate=2026-01-01&endDate=2026-01-31&page=1&limit=2&sortBy=amount&sortOrder=asc'
    );
    expect(page.statusCode).toEqual(200);
    expect(page.body.data.map((item) => item.amount)).toEqual([50000, 100000]);
    expect(page.body.pagination).toEqual({ page: 1, limit: 2, total: 3, pages: 2 });

    const inclusiveEndDate = await client.get(
      '/api/transactions?type=expense&endDate=2026-01-12'
    );
    expect(inclusiveEndDate.statusCode).toEqual(200);
    expect(inclusiveEndDate.body.data).toHaveLength(2);
  });

  it('should reject invalid transaction query parameters', async () => {
    const invalidRange = await client.get(
      '/api/transactions?startDate=2026-02-01&endDate=2026-01-01'
    );
    expect(invalidRange.statusCode).toEqual(400);

    const invalidSort = await client.get('/api/transactions?sortBy=userId');
    expect(invalidSort.statusCode).toEqual(400);

    const invalidType = await client.get('/api/transactions?type=transfer');
    expect(invalidType.statusCode).toEqual(400);
  });

  it('should update a transaction', async () => {
    const created = await createTransaction(client);
    const id = created.body.data._id;

    const updated = await client.patch(`/api/transactions/${id}`, {
      type: 'income',
      amount: 200000,
      category: 'Housing',
      date: '2026-03-15',
    });

    expect(updated.statusCode).toEqual(200);
    expect(updated.body.data).toMatchObject({
      _id: id,
      type: 'income',
      amount: 200000,
      category: 'Housing',
    });
    expect(updated.body.data.date).toEqual('2026-03-15T00:00:00.000Z');

    const emptyUpdate = await client.put(`/api/transactions/${id}`, {});
    expect(emptyUpdate.statusCode).toEqual(400);

    const invalidDate = await client.patch(`/api/transactions/${id}`, { date: 'invalid' });
    expect(invalidDate.statusCode).toEqual(400);
  });

  it('should not allow access to another user transaction', async () => {
    const created = await createTransaction(client);
    const id = created.body.data._id;

    const otherGet = await otherClient.get(`/api/transactions/${id}`);
    expect(otherGet.statusCode).toEqual(404);

    const otherUpdate = await otherClient.patch(`/api/transactions/${id}`, { amount: 999999 });
    expect(otherUpdate.statusCode).toEqual(404);

    const otherDelete = await otherClient.delete(`/api/transactions/${id}`);
    expect(otherDelete.statusCode).toEqual(404);

    const ownerGet = await client.get(`/api/transactions/${id}`);
    expect(ownerGet.statusCode).toEqual(200);
    expect(ownerGet.body.data.amount).toEqual(10000);
  });

  it('should return 400 for an invalid id and 404 for a missing transaction', async () => {
    const invalidId = await client.get('/api/transactions/not-an-id');
    expect(invalidId.statusCode).toEqual(400);

    const missing = await client.get('/api/transactions/000000000000000000000000');
    expect(missing.statusCode).toEqual(404);
  });

  it('should delete a transaction', async () => {
    const created = await createTransaction(client);
    const id = created.body.data._id;

    const deleted = await client.delete(`/api/transactions/${id}`);
    expect(deleted.statusCode).toEqual(200);

    const missing = await client.get(`/api/transactions/${id}`);
    expect(missing.statusCode).toEqual(404);
  });

  it('should reject unsafe requests without an allowed origin', async () => {
    const res = await request(app)
      .post('/api/transactions')
      .set('Cookie', user.cookie)
      .send({ type: 'expense', amount: 10000, category: 'Food' });

    expect(res.statusCode).toEqual(403);
  });
});
