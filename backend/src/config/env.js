const dotenv = require('dotenv');

dotenv.config({ quiet: true });

const config = {
  get port() {
    return Number(process.env.PORT) || 5000;
  },
  get nodeEnv() {
    return process.env.NODE_ENV || 'development';
  },
  get mongoUri() {
    return process.env.MONGODB_URI || '';
  },
  get clientUrl() {
    return process.env.CLIENT_URL || 'http://localhost:5173';
  },
  get jwtSecret() {
    return process.env.JWT_SECRET || '';
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || '1d';
  },
};

module.exports = config;
