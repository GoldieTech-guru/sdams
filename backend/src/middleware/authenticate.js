const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { COOKIE_NAME, verifySession } = require('../utils/session');
const { PUBLIC_USER_SELECT } = require('../utils/publicUser');

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  }

  let payload;
  try {
    payload = verifySession(token);
  } catch {
    throw new AppError(
      401,
      'SESSION_INVALID',
      'Your session is invalid or has expired. Please sign in again.',
    );
  }

  // Always re-check the database: deactivation and role changes apply immediately.
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { ...PUBLIC_USER_SELECT, isActive: true },
  });

  if (!user || !user.isActive) {
    throw new AppError(
      401,
      'SESSION_INVALID',
      'Your session is invalid or has expired. Please sign in again.',
    );
  }

  req.user = { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
  req.csrfToken = payload.csrf;
  return next();
});

module.exports = authenticate;
