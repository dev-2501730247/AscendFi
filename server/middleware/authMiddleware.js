const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  const token = req.cookies && req.cookies.jwt;

  if (!token) {
    return res.status(401).json({ status: 'error', message: 'Not authorized, no token' });
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    return res.status(401).json({ status: 'error', message: 'Not authorized, token failed' });
  }

  if (!decoded || typeof decoded !== 'object' || typeof decoded.id !== 'string') {
    return res.status(401).json({ status: 'error', message: 'Not authorized, token failed' });
  }

  try {
    const user = await User.findById(decoded.id).select('role');

    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Not authorized, user not found' });
    }

    req.user = { id: user._id.toString(), role: user.role };
    return next();
  } catch (error) {
    return next(error);
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ status: 'error', message: 'User role not authorized' });
    }
    next();
  };
};

module.exports = { protect, authorize };
