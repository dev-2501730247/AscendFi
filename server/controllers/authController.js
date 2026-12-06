const User = require('../models/User');
const bcrypt = require('bcryptjs');
const { clearAuthCookie, generateToken } = require('../utils/auth');

const toAuthUser = (user) => {
  const source = user.toObject ? user.toObject() : user;

  return {
    id: String(source._id || source.id),
    name: source.name,
    email: source.email,
    role: source.role,
    createdAt: source.createdAt,
  };
};

exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.toLowerCase();
  const userExists = await User.findOne({ email: normalizedEmail });

  if (userExists) {
    return res.status(400).json({ status: 'error', message: 'User already exists' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  let user;

  try {
    user = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: 'user',
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ status: 'error', message: 'User already exists' });
    }

    throw error;
  }

  generateToken(res, user._id, user.role);
  return res.status(201).json(toAuthUser(user));
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  if (!user || !user.password) {
    return res.status(401).json({ status: 'error', message: 'Invalid credentials' });
  }

  const passwordMatches = await bcrypt.compare(password, user.password);

  if (!passwordMatches) {
    return res.status(401).json({ status: 'error', message: 'Invalid credentials' });
  }

  generateToken(res, user._id, user.role);
  return res.status(200).json(toAuthUser(user));
};

exports.logout = (req, res) => {
  clearAuthCookie(res);
  res.status(200).json({ status: 'success', message: 'Logged out' });
};

exports.me = async (req, res) => {
  const user = await User.findById(req.user.id).select('name email role createdAt');

  if (!user) {
    return res.status(401).json({ status: 'error', message: 'Not authorized, user not found' });
  }

  return res.status(200).json(toAuthUser(user));
};
