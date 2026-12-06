const express = require('express');
const {
  createTransaction,
  getTransactions,
  exportTransactions,
  getTransaction,
  updateTransaction,
  deleteTransaction,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validator');
const {
  createTransactionValidation,
  mongoIdValidation,
  transactionQueryValidation,
  updateTransactionValidation,
} = require('../middleware/financeValidator');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .post(createTransactionValidation, validate, createTransaction)
  .get(transactionQueryValidation, validate, getTransactions);

router.get('/export', transactionQueryValidation, validate, exportTransactions);

router
  .route('/:id')
  .get(mongoIdValidation, validate, getTransaction)
  .put(updateTransactionValidation, validate, updateTransaction)
  .patch(updateTransactionValidation, validate, updateTransaction)
  .delete(mongoIdValidation, validate, deleteTransaction);

module.exports = router;
