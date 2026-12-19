const config = require('../config/env');

function notFound(req, res) {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: `Route not found: ${req.method} ${req.originalUrl}` },
  });
}

// Express recognises error handlers by their four arguments, so _next must stay.
function errorHandler(err, _req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON.' },
    });
  }

  const status = err.status || 500;
  const isServerError = status >= 500;

  if (isServerError && config.nodeEnv !== 'test') {
    console.error(err);
  }

  const error = {
    code: err.code || (isServerError ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    // Never leak internal details for server errors.
    message: isServerError ? 'Something went wrong on our side.' : err.message,
  };
  if (!isServerError && err.details) error.details = err.details;

  return res.status(status).json({ success: false, error });
}

module.exports = { notFound, errorHandler };
