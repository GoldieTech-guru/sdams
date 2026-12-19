const asyncHandler = require('../utils/asyncHandler');
const service = require('../services/review.service');

const queue = asyncHandler(async (req, res) => {
  const { documents, meta } = await service.queue({ user: req.user, query: req.valid.query });
  res.status(200).json({ success: true, data: { documents }, meta });
});

const claim = asyncHandler(async (req, res) => {
  const document = await service.claim({
    actor: req.user,
    documentId: req.valid.params.id,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { document } });
});

const release = asyncHandler(async (req, res) => {
  const document = await service.release({
    actor: req.user,
    documentId: req.valid.params.id,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { document } });
});

const assign = asyncHandler(async (req, res) => {
  const document = await service.assign({
    actor: req.user,
    documentId: req.valid.params.id,
    officerId: req.valid.body.officerId,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { document } });
});

const decide = asyncHandler(async (req, res) => {
  const document = await service.decide({
    actor: req.user,
    documentId: req.valid.params.id,
    decision: req.valid.body.decision,
    note: req.valid.body.note,
    ip: req.ip,
  });
  res.status(200).json({ success: true, data: { document } });
});

module.exports = { queue, claim, release, assign, decide };
