const http = require('http');
const { io: createSocketClient } = require('socket.io-client');
const { app } = require('../server');
const {
  connectTestDatabase,
  disconnectTestDatabase,
  resetTestDatabase,
} = require('./helpers/testDb');
const { api, registerUser } = require('./helpers/testApi');
const { closeSocket, initializeSocket } = require('../socket');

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
    amount: 80000,
    category: 'Food',
    date: '2026-03-15',
    ...overrides,
  });

const ALLOWED_ORIGIN = 'http://localhost:5173';

let socketPort = null;

const connectClient = (
  cookie,
  origin = ALLOWED_ORIGIN,
  { transports = ['websocket'] } = {}
) => {
  const headers = {};

  if (cookie) {
    headers.Cookie = cookie;
  }

  if (origin) {
    headers.Origin = origin;
  }

  return new Promise((resolve, reject) => {
    const socket = createSocketClient(`http://127.0.0.1:${socketPort}`, {
      extraHeaders: headers,
      reconnection: false,
      transports,
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('Socket connection timed out'));
    }, 5000);

    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });

    socket.once('connect_error', (error) => {
      clearTimeout(timer);
      socket.close();
      reject(error);
    });
  });
};

const waitForAlert = (socket, timeout = 5000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('budget:alert', handleAlert);
      reject(new Error('Timed out waiting for budget alert'));
    }, timeout);

    const handleAlert = (alert) => {
      clearTimeout(timer);
      socket.off('budget:alert', handleAlert);
      resolve(alert);
    };

    socket.on('budget:alert', handleAlert);
  });

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

describe('Socket budget notifications', () => {
  let httpServer;
  const sockets = [];

  beforeAll(async () => {
    await connectTestDatabase();
    httpServer = http.createServer(app);
    initializeSocket(httpServer);
    await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
    socketPort = httpServer.address().port;
  }, 30000);

  afterAll(async () => {
    sockets.forEach((socket) => socket.close());
    closeSocket();
    await new Promise((resolve) => {
      if (!httpServer.listening) {
        resolve();
        return;
      }
      httpServer.close(() => resolve());
    });
    await disconnectTestDatabase();
  }, 30000);

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterEach(() => {
    while (sockets.length > 0) {
      sockets.pop().close();
    }
  });

  it('rejects socket connections without a valid JWT cookie', async () => {
    await expect(connectClient()).rejects.toThrow('Unauthorized');
  });

  it('rejects handshakes from a disallowed origin', async () => {
    const user = await registerUser({ name: 'Origin User', email: 'origin@example.com' });
    const cookie = user.cookie.join('; ');

    await expect(connectClient(cookie, 'https://evil.example')).rejects.toThrow();
  });

  it('connects browser-style polling clients that omit Origin and delivers alerts', async () => {
    const user = await registerUser({ name: 'Polling User', email: 'polling@example.com' });
    const client = api(user.cookie);
    const socket = await connectClient(user.cookie.join('; '), null, {
      transports: ['polling', 'websocket'],
    });
    sockets.push(socket);

    await createBudget(client);
    const alertPromise = waitForAlert(socket);
    const response = await createTransaction(client);

    expect(response.statusCode).toEqual(201);
    await expect(alertPromise).resolves.toMatchObject({
      threshold: 80,
      category: 'Food',
      percentageUtilization: 80,
    });
  });

  it('delivers a budget alert only to the authenticated owner', async () => {
    const user = await registerUser({ name: 'Socket User', email: 'socket@example.com' });
    const otherUser = await registerUser({
      name: 'Other Socket User',
      email: 'socket-other@example.com',
    });
    const client = api(user.cookie);
    const otherClient = api(otherUser.cookie);

    const userSocket = await connectClient(user.cookie.join('; '));
    const otherSocket = await connectClient(otherUser.cookie.join('; '));
    sockets.push(userSocket, otherSocket);

    await createBudget(client);
    await createBudget(otherClient);

    const userAlertPromise = waitForAlert(userSocket);
    let otherAlert = null;
    otherSocket.on('budget:alert', (alert) => {
      otherAlert = alert;
    });

    const response = await createTransaction(client);
    expect(response.statusCode).toEqual(201);

    const alert = await userAlertPromise;

    expect(alert).toMatchObject({
      threshold: 80,
      category: 'Food',
      percentageUtilization: 80,
    });
    expect(alert.userId).toBeUndefined();
    expect(alert.emailEligible).toBeUndefined();

    await wait(150);
    expect(otherAlert).toBeNull();
  });
});
