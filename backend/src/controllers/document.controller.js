const { pipeline } = require('stream/promises');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { extensionFor } = require('../utils/fileType');
const service = require('../services/document.service');
const storage = require('../services/storage.service');

const upload = asyncHandler(async (req, res) => {
  const document = await service.upload({
    applicant: req.user,
    file: req.file,
    category: req.valid.body.category,
    appointmentId: req.valid.body.appointmentId,
    replacesId: req.valid.body.replacesId,
    ip: req.ip,
  });
  res.status(201).json({ success: true, data: { document } });
});

const list = asyncHandler(async (req, res) => {
  const { documents, meta } = await service.list({ user: req.user, query: req.valid.query });
  res.status(200).json({ success: true, data: { documents }, meta });
});

const getOne = asyncHandler(async (req, res) => {
  const document = await service.getOne({ user: req.user, id: req.valid.params.id });
  res.status(200).json({ success: true, data: { document } });
});

const download = asyncHandler(async (req, res) => {
  const document = await service.getForDownload({
    user: req.user,
    id: req.valid.params.id,
    ip: req.ip,
  });

  let stats;
  try {
    stats = await storage.statFile(document.storageKey);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new AppError(500, 'FILE_MISSING', 'The stored file could not be found.');
    }
    throw err;
  }

  res.status(200);
  res.attachment(service.downloadNameFor(document, extensionFor)); // always a download, never inline
  res.setHeader('Content-Type', document.contentType); // the type WE detected
  res.setHeader('Content-Length', String(stats.size));
  res.setHeader('Cache-Control', 'private, no-store');

  try {
    await pipeline(storage.openReadStream(document.storageKey), res);
  } catch (err) {
    // The user closed the tab mid-download. Nothing to do.
    if (err.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw err;
  }
});

module.exports = { upload, list, getOne, download };
