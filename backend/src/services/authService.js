const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ROLES = require('../constants/roles');
const AppError = require('../utils/AppError');
const { signToken } = require('../utils/jwt');

const SALT_ROUNDS = 10;

const formatUser = (userDoc) => ({
  id: String(userDoc._id),
  name: userDoc.name,
  email: userDoc.email,
  role: userDoc.role,
});

const registerUser = async ({ name, email, password }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError('Email is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  try {
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: ROLES.USER,
    });

    const token = signToken(user);
    return {
      user: formatUser(user),
      token,
    };
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError('Email is already registered', 409);
    }
    throw err;
  }
};

const loginUser = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken(user);
  return {
    user: formatUser(user),
    token,
  };
};

module.exports = {
  registerUser,
  loginUser,
  formatUser,
};
