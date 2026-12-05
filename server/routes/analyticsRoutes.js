const express = require('express');
const {
  getSummary,
  getMonthlyTrends,
  getCategoryBreakdown,
  getBudgetUtilization,
  getRecentTransactions,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validator');
const {
  analyticsQueryValidation,
  monthYearValidation,
  recentTransactionsValidation,
} = require('../middleware/financeValidator');

const router = express.Router();

router.use(protect);

router.get('/summary', analyticsQueryValidation, validate, getSummary);
router.get('/trends', analyticsQueryValidation, validate, getMonthlyTrends);
router.get('/categories', analyticsQueryValidation, validate, getCategoryBreakdown);
router.get('/budgets', monthYearValidation, validate, getBudgetUtilization);
router.get('/recent', recentTransactionsValidation, validate, getRecentTransactions);

module.exports = router;
