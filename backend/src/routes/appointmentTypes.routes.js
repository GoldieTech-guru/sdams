const express = require('express');
const ctrl = require('../controllers/appointmentType.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const { idParams } = require('../validators/common.validators');
const {
  createTypeSchema,
  updateTypeSchema,
  typeListQuery,
} = require('../validators/appointmentType.validators');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(typeListQuery, 'query'), ctrl.list);
router.post('/', requireRole('ADMIN'), requireCsrf, validate(createTypeSchema), ctrl.create);
router.patch(
  '/:id',
  requireRole('ADMIN'),
  requireCsrf,
  validate(idParams, 'params'),
  validate(updateTypeSchema),
  ctrl.update,
);

module.exports = router;
