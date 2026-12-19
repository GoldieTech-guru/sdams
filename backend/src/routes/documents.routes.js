const express = require('express');
const ctrl = require('../controllers/document.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireRole = require('../middleware/requireRole');
const requireCsrf = require('../middleware/csrf');
const { uploadSingle } = require('../middleware/upload');
const { uploadLimiter } = require('../middleware/rateLimiters');
const { idParams } = require('../validators/common.validators');
const { uploadSchema, documentListQuery } = require('../validators/document.validators');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(documentListQuery, 'query'), ctrl.list);

// Sign-in, role, and CSRF are checked BEFORE the file body is read.
router.post(
  '/',
  requireRole('APPLICANT'),
  requireCsrf,
  uploadLimiter,
  uploadSingle('file'),
  validate(uploadSchema),
  ctrl.upload,
);

router.get('/:id', validate(idParams, 'params'), ctrl.getOne);
router.get('/:id/download', validate(idParams, 'params'), ctrl.download);

module.exports = router;
