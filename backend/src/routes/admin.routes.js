const express = require('express');
const ctrl = require('../controllers/admin.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const { userIdParams, userStatusBody } = require('../validators/admin.validators');

const router = express.Router();

// Everything below is for signed-in admins only.
router.use(authenticate, requireRole('ADMIN'), requireCsrf);

router.get('/users', ctrl.listUsers);
router.patch(
  '/users/:id/status',
  validate(userIdParams, 'params'),
  validate(userStatusBody),
  ctrl.setUserStatus,
);

module.exports = router;
