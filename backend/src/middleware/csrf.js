const crypto = require('crypto');
const AppError = require('../utils/AppError');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

// Use after authenticate. State-changing requests must carry the CSRF secret
// from the user's session in the X-CSRF-Token header.
function requireCsrf(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const header = req.get('x-csrf-token');
  if (!header || !req.csrfToken || !safeEqual(header, req.csrfToken)) {
    return next(new AppError(403, 'CSRF_INVALID', 'Missing or invalid CSRF token.'));
  }
  return next();
}

module.exports = requireCsrf;
