const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema } = require('../validators/authValidator');
const config = require('../config/env');

const createAuthRouter = (options = {}) => {
  const router = express.Router();

  const maxAttempts = options.authRateLimitMax ?? (config.nodeEnv === 'test' ? 1000 : 20);

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: maxAttempts,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        success: false,
        message: 'Too many login attempts. Please try again later.',
      });
    },
  });

  router.post('/register', validate(registerSchema), authController.register);
  router.post('/login', loginLimiter, validate(loginSchema), authController.login);

  return router;
};

module.exports = createAuthRouter;
