const { body, query, param } = require('express-validator');
const { MAX_YEAR, MIN_YEAR } = require('../utils/finance');

const isPositiveSafeInteger = (value) => Number.isSafeInteger(value) && value > 0;

const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer').toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
];

const monthYearValidation = [
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12').toInt(),
  query('year')
    .optional()
    .isInt({ min: MIN_YEAR, max: MAX_YEAR })
    .withMessage(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}`)
    .toInt(),
];

const dateRangeValidation = [
  query('startDate').optional().isISO8601().withMessage('Invalid startDate'),
  query('endDate').optional().isISO8601().withMessage('Invalid endDate'),
  ...monthYearValidation,
];

const mongoIdValidation = [param('id').isMongoId().withMessage('Invalid id')];

const createTransactionValidation = [
  body('type').exists().withMessage('Transaction type is required').bail().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('amount')
    .exists()
    .withMessage('Amount is required')
    .bail()
    .custom(isPositiveSafeInteger)
    .withMessage('Amount must be a positive integer in paise'),
  body('category')
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isLength({ max: 50 })
    .withMessage('Category must not exceed 50 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),
  body('date').optional().isISO8601().withMessage('Invalid transaction date'),
];

const updateTransactionValidation = [
  body('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  body('amount')
    .optional()
    .custom(isPositiveSafeInteger)
    .withMessage('Amount must be a positive integer in paise'),
  body('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isLength({ max: 50 })
    .withMessage('Category must not exceed 50 characters'),
  body('description')
    .optional()
    .isString()
    .withMessage('Description must be a string')
    .bail()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),
  body('date').optional().isISO8601().withMessage('Invalid transaction date'),
];

const transactionQueryValidation = [
  query('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
  query('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Category must not exceed 50 characters'),
  query('startDate').optional().isISO8601().withMessage('Invalid startDate'),
  query('endDate').optional().isISO8601().withMessage('Invalid endDate'),
  query('sortBy')
    .optional()
    .isIn(['date', 'amount', 'createdAt', 'category', 'type'])
    .withMessage('Invalid sort field'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc'),
  ...paginationValidation,
];

const createBudgetValidation = [
  body('category')
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isLength({ max: 50 })
    .withMessage('Category must not exceed 50 characters'),
  body('limit')
    .exists()
    .withMessage('Budget limit is required')
    .bail()
    .custom(isPositiveSafeInteger)
    .withMessage('Budget limit must be a positive integer in paise'),
  body('month').exists().withMessage('Month is required').bail().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12').toInt(),
  body('year')
    .exists()
    .withMessage('Year is required')
    .bail()
    .isInt({ min: MIN_YEAR, max: MAX_YEAR })
    .withMessage(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}`)
    .toInt(),
];

const updateBudgetValidation = [
  body('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isLength({ max: 50 })
    .withMessage('Category must not exceed 50 characters'),
  body('limit')
    .optional()
    .custom(isPositiveSafeInteger)
    .withMessage('Budget limit must be a positive integer in paise'),
  body('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12').toInt(),
  body('year')
    .optional()
    .isInt({ min: MIN_YEAR, max: MAX_YEAR })
    .withMessage(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}`)
    .toInt(),
];

const budgetQueryValidation = [
  query('category')
    .optional()
    .isString()
    .withMessage('Category must be a string')
    .bail()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Category must not exceed 50 characters'),
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be between 1 and 12').toInt(),
  query('year')
    .optional()
    .isInt({ min: MIN_YEAR, max: MAX_YEAR })
    .withMessage(`Year must be between ${MIN_YEAR} and ${MAX_YEAR}`)
    .toInt(),
  ...paginationValidation,
];

const analyticsQueryValidation = [...dateRangeValidation];

const recentTransactionsValidation = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('Limit must be between 1 and 20')
    .toInt(),
];

const adminUsersQueryValidation = [
  query('role').optional().isIn(['user', 'admin']).withMessage('Role must be user or admin'),
  ...paginationValidation,
];

module.exports = {
  adminUsersQueryValidation,
  analyticsQueryValidation,
  budgetQueryValidation,
  createBudgetValidation,
  createTransactionValidation,
  dateRangeValidation,
  mongoIdValidation,
  monthYearValidation,
  paginationValidation,
  recentTransactionsValidation,
  transactionQueryValidation,
  updateBudgetValidation,
  updateTransactionValidation,
};
