const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/appointment.service');

const book = asyncHandler(async (req, res) => {
  const appointment = await service.book({
    applicant: req.user,
    slotId: req.valid.body.slotId,
    notes: req.valid.body.notes,
    ip: req.ip,
  });
  res.status(201).json({ success: true, data: { appointment } });
});

const list = asyncHandler(async (req, res) => {
  const { appointments, meta } = await service.list({ user: req.user, query: req.valid.query });
  res.status(200).json({ success: true, data: { appointments }, meta });
});

const getOne = asyncHandler(async (req, res) => {
  const appointment = await service.getOne({ user: req.user, id: req.valid.params.id });
  res.status(200).json({ success: true, data: { appointment } });
});

const reschedule = asyncHandler(async (req, res) => {
  const appointment = await service.reschedule({
    actor: req.user,
    appointmentId: req.valid.params.id,
    newSlotId: req.valid.body.newSlotId,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { appointment } });
});

const cancel = asyncHandler(async (req, res) => {
  const appointment = await service.cancel({
    actor: req.user,
    appointmentId: req.valid.params.id,
    reason: req.valid.body.reason,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { appointment } });
});

const changeStatus = asyncHandler(async (req, res) => {
  const appointment = await service.changeStatus({
    actor: req.user,
    appointmentId: req.valid.params.id,
    status: req.valid.body.status,
    note: req.valid.body.note,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { appointment } });
});

module.exports = { book, list, getOne, reschedule, cancel, changeStatus };
