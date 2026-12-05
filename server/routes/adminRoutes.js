const express = require('express');
const { getUsers, getStats } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validator');
const { adminUsersQueryValidation } = require('../middleware/financeValidator');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/users', adminUsersQueryValidation, validate, getUsers);
router.get('/stats', getStats);

module.exports = router;
