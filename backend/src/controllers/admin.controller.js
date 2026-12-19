const asyncHandler = require('../utils/asyncHandler');
const adminService = require('../services/admin.service');

const listUsers = asyncHandler(async (_req, res) => {
  const users = await adminService.listUsers();
  res.status(200).json({ success: true, data: { users } });
});

const setUserStatus = asyncHandler(async (req, res) => {
  const user = await adminService.setUserActive({
    targetId: req.valid.params.id,
    isActive: req.valid.body.isActive,
    actor: req.user,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { user } });
});

module.exports = { listUsers, setUserStatus };
