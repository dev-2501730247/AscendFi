const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const connectDB = require('./config/db');

// Load environment variables
dotenv.config();

const { getAllowedOrigins, validateEnv } = require('./config/env');

validateEnv();

const app = express();
const clientDistPath = path.resolve(__dirname, '../client/dist');

const trustProxy = (process.env.TRUST_PROXY || '').trim().toLowerCase();
if (trustProxy === 'true') {
  app.set('trust proxy', 1);
} else if (trustProxy === 'false') {
  app.set('trust proxy', false);
} else if (/^\d+$/.test(trustProxy)) {
  app.set('trust proxy', Number(trustProxy));
} else if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security and standard middleware
app.use(helmet());
app.use(
  cors({
    origin: getAllowedOrigins(),
    credentials: true,
  })
);
app.use(cookieParser());
app.use(
  morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', {
    skip: (req) => req.originalUrl.startsWith('/api/auth/github/callback'),
  })
);
app.use(require('./middleware/csrfProtection').csrfProtection);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const authRoutes = require('./routes/authRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const budgetRoutes = require('./routes/budgetRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const adminRoutes = require('./routes/adminRoutes');
const passport = require('./config/passport');
const { initializeSocket } = require('./socket');
const { registerBudgetEmailListener } = require('./services/emailNotifier');

// Auth Routes
app.use(passport.initialize());
app.use('/api/auth', authRoutes);

// Finance Routes
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/admin', adminRoutes);

// Health-Check Endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'AscendFi API is up and running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// API 404 Handler
app.use('/api', (req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'API route not found',
  });
});

// Serve the compiled React app in production.
if (process.env.NODE_ENV === 'production') {
  const clientIndexPath = path.join(clientDistPath, 'index.html');

  app.use(express.static(clientDistPath));
  app.get(/.*/, (req, res, next) => {
    if (req.path.startsWith('/socket.io') || !req.accepts('html') || path.extname(req.path)) {
      return next();
    }

    return res.sendFile(clientIndexPath, (error) => {
      if (error) {
        next(error);
      }
    });
  });
}

// Non-API 404 Handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found',
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  if (process.env.NODE_ENV !== 'test') {
    console.error(err.stack || err);
  }

  let status = err.status || 500;
  let message = err.message || 'Internal Server Error';

  if (err.name === 'ValidationError') {
    status = 400;
    message = 'Validation failed';
  } else if (err.code === 11000) {
    status = 400;
    message = 'Resource already exists';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid identifier';
  }

  if (status >= 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal Server Error';
  }

  res.status(status).json({
    status: 'error',
    message,
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  registerBudgetEmailListener();

  const httpServer = http.createServer(app);
  initializeSocket(httpServer);

  return httpServer.listen(PORT, () => {
    console.log(`AscendFi Server running on port ${PORT}`);
  });
};

if (require.main === module) {
  startServer().catch((error) => {
    console.error(`Failed to start AscendFi server: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { app, startServer };
