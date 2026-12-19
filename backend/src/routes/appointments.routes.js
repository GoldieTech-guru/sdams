const express = require('express');
const ctrl = require('../controllers/appointment.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const { idParams } = require('../validators/common.validators');
const {
  bookSchema,
  rescheduleSchema,
  cancelSchema,
  statusSchema,
  appointmentListQuery,
} = require('../validators/appointment.validators');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(appointmentListQuery, 'query'), ctrl.list);
router.post('/', requireRole('APPLICANT'), requireCsrf, validate(bookSchema), ctrl.book);
router.get('/:id', validate(idParams, 'params'), ctrl.getOne);
router.post(
  '/:id/reschedule',
  requireRole('APPLICANT'),
  requireCsrf,
  validate(idParams, 'params'),
  validate(rescheduleSchema),
  ctrl.reschedule,
);
router.post(
  '/:id/cancel',
  requireRole('APPLICANT'),
  requireCsrf,
  validate(idParams, 'params'),
  validate(cancelSchema),
  ctrl.cancel,
);
router.patch(
  '/:id/status',
  requireRole('ADMIN', 'VERIFICATION_OFFICER'),
  requireCsrf,
  validate(idParams, 'params'),
  validate(statusSchema),
  ctrl.changeStatus,
);

module.exports = router;
