const express = require('express');
const ctrl = require('../controllers/admin.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const {
  userIdParams,
  userStatusBody,
  userListQuery,
  createUserSchema,
  auditQuery,
  reportQuery,
} = require('../validators/admin.validators');

const router = express.Router();

// Everything below is for signed-in admins only.
router.use(authenticate, requireRole('ADMIN'), requireCsrf);

router.get('/users', validate(userListQuery, 'query'), ctrl.listUsers);
router.post('/users', validate(createUserSchema), ctrl.createUser);
router.patch(
  '/users/:id/status',
  validate(userIdParams, 'params'),
  validate(userStatusBody),
  ctrl.setUserStatus,
);

router.get('/audit-logs', validate(auditQuery, 'query'), ctrl.auditLogs);
router.get('/audit-logs/actions', ctrl.auditActions);
router.get('/stats', ctrl.stats);
router.get('/reports/appointments.csv', validate(reportQuery, 'query'), ctrl.appointmentsReport);
router.get('/reports/documents.csv', validate(reportQuery, 'query'), ctrl.documentsReport);

module.exports = router;