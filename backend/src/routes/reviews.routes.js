const express = require('express');
const ctrl = require('../controllers/review.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const { idParams } = require('../validators/common.validators');
const { queueQuery, decisionSchema, assignSchema } = require('../validators/review.validators');

const router = express.Router();

// Everything here is for staff.
router.use(authenticate, requireRole('ADMIN', 'VERIFICATION_OFFICER'));

router.get('/queue', validate(queueQuery, 'query'), ctrl.queue);

router.post('/documents/:id/claim', requireCsrf, validate(idParams, 'params'), ctrl.claim);
router.post('/documents/:id/release', requireCsrf, validate(idParams, 'params'), ctrl.release);
router.post(
  '/documents/:id/assign',
  requireRole('ADMIN'),
  requireCsrf,
  validate(idParams, 'params'),
  validate(assignSchema),
  ctrl.assign,
);
router.post(
  '/documents/:id/decision',
  requireCsrf,
  validate(idParams, 'params'),
  validate(decisionSchema),
  ctrl.decide,
);

module.exports = router;
