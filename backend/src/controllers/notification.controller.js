const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/notification.service');

const list = asyncHandler(async (req, res) => {
  const { notifications, meta } = await service.list({
    userId: req.user.id,
    query: req.valid.query,
  });
  res.status(200).json({ success: true, data: { notifications }, meta });
});

const unreadCount = asyncHandler(async (req, res) => {
  const count = await service.unreadCount(req.user.id);
  res.status(200).json({ success: true, data: { unreadCount: count } });
});

const markRead = asyncHandler(async (req, res) => {
  const notification = await service.markRead({ userId: req.user.id, id: req.valid.params.id });
  res.status(200).json({ success: true, data: { notification } });
});

const markAllRead = asyncHandler(async (req, res) => {
  const updated = await service.markAllRead(req.user.id);
  res.status(200).json({ success: true, data: { updated } });
});

module.exports = { list, unreadCount, markRead, markAllRead };
