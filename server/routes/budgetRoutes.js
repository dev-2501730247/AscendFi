const express = require('express');
const {
  createBudget,
  getBudgets,
  getBudget,
  updateBudget,
  deleteBudget,
} = require('../controllers/budgetController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validator');
const {
  budgetQueryValidation,
  createBudgetValidation,
  mongoIdValidation,
  updateBudgetValidation,
} = require('../middleware/financeValidator');

const router = express.Router();

router.use(protect);

router
  .route('/')
  .post(createBudgetValidation, validate, createBudget)
  .get(budgetQueryValidation, validate, getBudgets);

router
  .route('/:id')
  .get(mongoIdValidation, validate, getBudget)
  .put(updateBudgetValidation, validate, updateBudget)
  .patch(updateBudgetValidation, validate, updateBudget)
  .delete(mongoIdValidation, validate, deleteBudget);

module.exports = router;
