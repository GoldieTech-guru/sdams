const { rateLimit } = require('express-rate-limit');const config = require('../config/env');

function createLimiter({ windowMs, limit, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skipSuccessfulRequests,
    skip: () => config.nodeEnv === 'test', // automated tests make many requests
    handler: (_req, res) => {
      res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message } });
    },
  });
}

// Only failed attempts count towards the login and password limits.
const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
});

const passwordLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Too many password attempts. Please wait 15 minutes and try again.',
});

const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: 'Too many sign-up attempts. Please try again later.',
});

const uploadLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  message: 'Too many uploads. Please try again later.',
});

module.exports = { loginLimiter, passwordLimiter, registerLimiter, uploadLimiter };