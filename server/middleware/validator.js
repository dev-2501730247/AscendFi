const { body, validationResult } = require('express-validator');

const PASSWORD_MAX_BYTES = 72;

const isWithinPasswordByteLimit = (value) =>
  typeof value === 'string' && Buffer.byteLength(value, 'utf8') <= PASSWORD_MAX_BYTES;

const hasMinimumPasswordCharacters = (value) =>
  typeof value === 'string' && Array.from(value).length >= 8;

const validate = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 'error',
      errors: errors.array().map(({ path, msg }) => ({ path, msg })),
    });
  }

  next();
};

const registerValidation = [
  body('name')
    .isString()
    .withMessage('Name must be a string')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name must not exceed 100 characters'),
  body('email')
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Invalid email')
    .customSanitizer((value) => value.toLowerCase()),
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .custom(hasMinimumPasswordCharacters)
    .withMessage('Password must be at least 8 characters')
    .bail()
    .custom(isWithinPasswordByteLimit)
    .withMessage('Password must not exceed 72 UTF-8 bytes'),
];

const loginValidation = [
  body('email')
    .isString()
    .withMessage('Email must be a string')
    .bail()
    .trim()
    .isEmail()
    .withMessage('Invalid email')
    .customSanitizer((value) => value.toLowerCase()),
  body('password')
    .isString()
    .withMessage('Password must be a string')
    .bail()
    .notEmpty()
    .withMessage('Password is required')
    .bail()
    .custom(isWithinPasswordByteLimit)
    .withMessage('Invalid credentials'),
];

module.exports = { validate, registerValidation, loginValidation };
