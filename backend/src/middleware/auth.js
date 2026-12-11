const mongoose = require('mongoose');
const User = require('../models/User');
const ROLES = require('../constants/roles');
const AppError = require('../utils/AppError');
const { verifyToken } = require('../utils/jwt');

const authenticate = async (req, _res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication token is required', 401));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Authentication token is required', 401));
    }

    const decoded = verifyToken(token);
    if (!decoded || !decoded.sub || !mongoose.Types.ObjectId.isValid(decoded.sub)) {
      return next(new AppError('Invalid authentication token', 401));
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return next(new AppError('Authenticated user no longer exists', 401));
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    return next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired authentication token', 401));
    }
    return next(err);
  }
};

const requireAdmin = (req, _res, next) => {
  if (!req.user || req.user.role !== ROLES.ADMIN) {
    return next(new AppError('Admin access required', 403));
  }
  return next();
};

module.exports = {
  authenticate,
  requireAdmin,
};
