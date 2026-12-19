const express = require('express');
const ctrl = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireCsrf = require('../middleware/csrf');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiters');
const { registerSchema, loginSchema } = require('../validators/auth.validators');

const router = express.Router();

router.post('/register', registerLimiter, validate(registerSchema), ctrl.register);
router.post('/login', loginLimiter, validate(loginSchema), ctrl.login);
router.post('/logout', authenticate, requireCsrf, ctrl.logout);
router.get('/me', authenticate, ctrl.me);

module.exports = router;
