const asyncHandler = require('../utils/asyncHandler');
const adminService = require('../services/admin.service');
const insights = require('../services/insights.service');

const listUsers = asyncHandler(async (req, res) => {
  const { users, meta } = await adminService.listUsers(req.valid.query);
  res.status(200).json({ success: true, data: { users }, meta });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await adminService.createUser({ data: req.valid.body, actor: req.user, ip: req.ip });
  res.status(201).json({ success: true, data: { user } });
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

const auditLogs = asyncHandler(async (req, res) => {
  const { logs, meta } = await insights.listAuditLogs(req.valid.query);
  res.status(200).json({ success: true, data: { logs }, meta });
});

const auditActions = asyncHandler(async (_req, res) => {
  const actions = await insights.listAuditActions();
  res.status(200).json({ success: true, data: { actions } });
});

const stats = asyncHandler(async (_req, res) => {
  const data = await insights.stats();
  res.status(200).json({ success: true, data: { stats: data } });
});

function sendCsv(res, { csv, filename }) {
  res.attachment(filename);

  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"`
  );

  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(csv);
}

const appointmentsReport = asyncHandler(async (req, res) => {
  sendCsv(res, await insights.appointmentsReport({ query: req.valid.query, actor: req.user, ip: req.ip }));
});

const documentsReport = asyncHandler(async (req, res) => {
  sendCsv(res, await insights.documentsReport({ query: req.valid.query, actor: req.user, ip: req.ip }));
});

module.exports = {
  listUsers,
  createUser,
  setUserStatus,
  auditLogs,
  auditActions,
  stats,
  appointmentsReport,
  documentsReport,
};