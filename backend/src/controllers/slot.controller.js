const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/slot.service');

const list = asyncHandler(async (req, res) => {
  const slots = await service.listSlots({ user: req.user, query: req.valid.query });
  res.status(200).json({ success: true, data: { slots } });
});

const create = asyncHandler(async (req, res) => {
  const slot = await service.createSlot({ ...req.valid.body, actor: req.user, ip: req.ip });
  res.status(201).json({ success: true, data: { slot } });
});

const generate = asyncHandler(async (req, res) => {
  const result = await service.generateSlots({ ...req.valid.body, actor: req.user, ip: req.ip });
  res.status(201).json({ success: true, data: result });
});

const setOpen = asyncHandler(async (req, res) => {
  const slot = await service.setSlotOpen({
    slotId: req.valid.params.id,
    isOpen: req.valid.body.isOpen,
    actor: req.user,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { slot } });
});

module.exports = { list, create, generate, setOpen };
