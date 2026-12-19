const express = require('express');
const ctrl = require('../controllers/notification.controller');
const validate = require('../middleware/validate');
const authenticate = require('../middleware/authenticate');
const requireCsrf = require('../middleware/csrf');
const { idParams } = require('../validators/common.validators');
const { notificationListQuery } = require('../validators/notification.validators');

const router = express.Router();

router.use(authenticate);

router.get('/', validate(notificationListQuery, 'query'), ctrl.list);
router.get('/unread-count', ctrl.unreadCount);
router.post('/read-all', requireCsrf, ctrl.markAllRead);
router.post('/:id/read', requireCsrf, validate(idParams, 'params'), ctrl.markRead);

module.exports = router;
