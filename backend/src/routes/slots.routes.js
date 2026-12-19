const express = require('express');
const ctrl = require('../controllers/slot.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const { idParams } = require('../validators/common.validators');
const {
  slotListQuery,
  createSlotSchema,
  generateSlotsSchema,
  slotOpenSchema,
} = require('../validators/slot.validators');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(slotListQuery, 'query'), ctrl.list);
router.post('/', requireRole('ADMIN'), requireCsrf, validate(createSlotSchema), ctrl.create);
router.post(
  '/generate',
  requireRole('ADMIN'),
  requireCsrf,
  validate(generateSlotsSchema),
  ctrl.generate,
);
router.patch(
  '/:id',
  requireRole('ADMIN'),
  requireCsrf,
  validate(idParams, 'params'),
  validate(slotOpenSchema),
  ctrl.setOpen,
);

module.exports = router;
