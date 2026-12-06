const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('./models/User');
const { getAllowedOrigins } = require('./config/env');
const { AUTH_COOKIE } = require('./utils/auth');
const { BUDGET_ALERT_EVENT, budgetEvents } = require('./services/budgetEvents');

let io = null;
let budgetListener = null;

const userRoom = (userId) => `user:${userId}`;

const parseCookies = (cookieHeader = '') => {
  return cookieHeader.split(';').reduce((cookies, part) => {
    const separator = part.indexOf('=');

    if (separator === -1) {
      return cookies;
    }

    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    if (!name) {
      return cookies;
    }

    try {
      cookies[name] = decodeURIComponent(value);
    } catch (error) {
      cookies[name] = value;
    }

    return cookies;
  }, {});
};

const isAllowedOrigin = (origin) =>
  typeof origin === 'string' && getAllowedOrigins().includes(origin);

const isAllowedOriginOrAbsent = (origin) => !origin || isAllowedOrigin(origin);

const authenticateSocket = async (socket, next) => {
  try {
    const origin = socket.handshake.headers.origin;

    if (origin && !isAllowedOrigin(origin)) {
      return next(new Error('Unauthorized'));
    }

    const cookies = parseCookies(socket.handshake.headers.cookie);
    const token = cookies[AUTH_COOKIE];

    if (!token) {
      return next(new Error('Unauthorized'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });

    if (!decoded || typeof decoded !== 'object' || typeof decoded.id !== 'string') {
      return next(new Error('Unauthorized'));
    }

    const user = await User.findById(decoded.id).select('_id role');

    if (!user) {
      return next(new Error('Unauthorized'));
    }

    socket.data.userId = user._id.toString();
    socket.data.role = user.role;
    return next();
  } catch (error) {
    return next(new Error('Unauthorized'));
  }
};

const initializeSocket = (httpServer) => {
  io = new Server(httpServer, {
    allowRequest: (req, callback) => {
      callback(null, isAllowedOriginOrAbsent(req.headers.origin));
    },
    cors: {
      origin: getAllowedOrigins(),
      credentials: true,
    },
  });

  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    socket.join(userRoom(socket.data.userId));
  });

  if (budgetListener) {
    budgetEvents.off(BUDGET_ALERT_EVENT, budgetListener);
  }

  budgetListener = (alert) => {
    if (!io || !alert.userId) {
      return;
    }

    const notification = { ...alert };
    delete notification.userId;
    delete notification.emailEligible;

    io.to(userRoom(alert.userId)).emit(BUDGET_ALERT_EVENT, notification);
  };

  budgetEvents.on(BUDGET_ALERT_EVENT, budgetListener);

  return io;
};

const closeSocket = () => {
  if (budgetListener) {
    budgetEvents.off(BUDGET_ALERT_EVENT, budgetListener);
    budgetListener = null;
  }

  if (io) {
    io.close();
    io = null;
  }
};

module.exports = {
  authenticateSocket,
  closeSocket,
  initializeSocket,
  isAllowedOrigin,
  isAllowedOriginOrAbsent,
  parseCookies,
  userRoom,
};
