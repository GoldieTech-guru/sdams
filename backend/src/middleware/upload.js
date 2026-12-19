const multer = require('multer');
const AppError = require('../utils/AppError');
const rules = require('../config/rules');

// Files are held in memory (5 MB at most) so we can inspect the bytes
// BEFORE anything is written to disk.
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: rules.MAX_UPLOAD_BYTES,
    files: 1,
    fields: 10,
    fieldSize: 1024,
    parts: 12,
  },
});

function uploadSingle(fieldName = 'file') {
  const handler = uploader.single(fieldName);

  return (req, res, next) => {
    handler(req, res, (err) => {
      if (!err) {
        // multer gives a bare object; copy it so validation behaves normally.
        req.body = { ...req.body };
        return next();
      }

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          const mb = rules.MAX_UPLOAD_BYTES / (1024 * 1024);
          return next(
            new AppError(
              413,
              'FILE_TOO_LARGE',
              `The file is too large. The maximum size is ${mb} MB.`,
            ),
          );
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(
            new AppError(
              400,
              'UNEXPECTED_FILE',
              `Send exactly one file, in the "${fieldName}" field.`,
            ),
          );
        }
      }
      return next(
        new AppError(400, 'UPLOAD_ERROR', 'The upload could not be read. Please try again.'),
      );
    });
  };
}

module.exports = { uploadSingle };
