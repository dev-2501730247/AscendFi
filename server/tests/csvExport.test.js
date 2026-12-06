const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');
const { escapeCsvValue } = require('../utils/csv');

const createTransaction = (client, overrides = {}) =>
  client.post('/api/transactions', {
    type: 'expense',
    amount: 10000,
    category: 'Food',
    description: 'Test transaction',
    date: '2026-03-15',
    ...overrides,
  });

describe('CSV transaction export', () => {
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

    user = await registerUser({ name: 'CSV User', email: 'csv@example.com' });
    otherUser = await registerUser({ name: 'Other CSV User', email: 'csv-other@example.com' });
    client = api(user.cookie);
    otherClient = api(otherUser.cookie);
  });

  it('requires authentication', async () => {
    const res = await api().get('/api/transactions/export');
    expect(res.statusCode).toEqual(401);
  });

  it('exports only the current user transactions with filters and INR amounts', async () => {
    await createTransaction(client, {
      amount: 123450,
      category: 'Food',
      description: '=SUM(A1:A2)',
      date: '2026-03-15',
    });
    await createTransaction(client, {
      type: 'income',
      amount: 500000,
      category: 'Salary',
      description: 'March salary',
      date: '2026-03-01',
    });
    await createTransaction(client, {
      amount: 99900,
      category: 'Transport',
      description: 'Train pass',
      date: '2026-03-10',
    });
    await createTransaction(otherClient, {
      amount: 77700,
      category: 'Food',
      description: 'Other user private transaction',
      date: '2026-03-15',
    });

    const res = await client.get(
      '/api/transactions/export?type=expense&category=Food&startDate=2026-03-01&endDate=2026-03-31'
    );

    expect(res.statusCode).toEqual(200);
    expect(res.headers['content-type']).toMatch(/^text\/csv/);
    expect(res.headers['content-disposition']).toMatch(
      /^attachment; filename="ascendfi-transactions-\d{4}-\d{2}-\d{2}\.csv"$/
    );

    const lines = res.text.trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual('"Date","Description","Category","Type","Amount (INR)"');
    expect(lines[1]).toEqual(
      '"2026-03-15","\'=SUM(A1:A2)","Food","expense","1234.50"'
    );
    expect(res.text).not.toContain('March salary');
    expect(res.text).not.toContain('Other user private transaction');
  });

  it('rejects invalid export filters', async () => {
    const invalidRange = await client.get(
      '/api/transactions/export?startDate=2026-04-01&endDate=2026-03-01'
    );
    expect(invalidRange.statusCode).toEqual(400);

    const invalidType = await client.get('/api/transactions/export?type=transfer');
    expect(invalidType.statusCode).toEqual(400);
  });

  it('escapes spreadsheet formula prefixes and CSV quoting', () => {
    expect(escapeCsvValue('=SUM(A1:A2)')).toEqual('"\'=SUM(A1:A2)"');
    expect(escapeCsvValue('+CMD')).toEqual('"\'+CMD"');
    expect(escapeCsvValue('-2+3')).toEqual('"\'-2+3"');
    expect(escapeCsvValue('@SUM(A1)')).toEqual('"\'@SUM(A1)"');
    expect(escapeCsvValue('\t=1+1')).toEqual('"\'\t=1+1"');
    expect(escapeCsvValue('a "quoted" value')).toEqual('"a ""quoted"" value"');
  });
});
