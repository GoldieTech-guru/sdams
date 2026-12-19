const config = require('../config/env');
const AppError = require('../utils/AppError');

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Browsers always send Origin on cross-site state-changing requests.
// If it is present and is not our frontend, refuse the request.
function originCheck(req, _res, next) {
  if (!UNSAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  if (origin && origin !== config.frontendOrigin) {
    return next(new AppError(403, 'ORIGIN_NOT_ALLOWED', 'Request origin is not allowed.'));
  }
  return next();
}

module.exports = originCheck;
