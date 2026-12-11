const jwt = require('jsonwebtoken');
const config = require('../config/env');

const getRequiredSecret = () => {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET environment variable is required');
  }
  return config.jwtSecret;
};

const signToken = (user) => {
  return jwt.sign(
    {
      sub: String(user._id || user.id),
      role: user.role,
    },
    getRequiredSecret(),
    {
      algorithm: 'HS256',
      expiresIn: config.jwtExpiresIn,
    }
  );
};

const verifyToken = (token) => {
  return jwt.verify(token, getRequiredSecret(), {
    algorithms: ['HS256'],
  });
};

module.exports = {
  signToken,
  verifyToken,
};
