const AppError = require('../utils/AppError');

// Use after authenticate: requireRole('ADMIN') or requireRole('ADMIN', 'VERIFICATION_OFFICER')
function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'You do not have permission to do this.'));
    }
    return next();
  };
}

module.exports = requireRole;
