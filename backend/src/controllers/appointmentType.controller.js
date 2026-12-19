const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/appointmentType.service');

const list = asyncHandler(async (req, res) => {
  const types = await service.listTypes({
    user: req.user,
    includeInactive: req.valid.query.includeInactive,
  });
  res.status(200).json({ success: true, data: { types } });
});

const create = asyncHandler(async (req, res) => {
  const type = await service.createType({ data: req.valid.body, actor: req.user, ip: req.ip });
  res.status(201).json({ success: true, data: { type } });
});

const update = asyncHandler(async (req, res) => {
  const type = await service.updateType({
    id: req.valid.params.id,
    data: req.valid.body,
    actor: req.user,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { type } });
});

module.exports = { list, create, update };
