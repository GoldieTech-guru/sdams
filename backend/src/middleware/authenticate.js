const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { COOKIE_NAME, verifySession } = require('../utils/session');
const { PUBLIC_USER_SELECT } = require('../utils/publicUser');

const sessionInvalid = () =>
  new AppError(401, 'SESSION_INVALID', 'Your session is invalid or has expired. Please sign in again.');

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  }

  let payload;
  try {
    payload = verifySession(token);
  } catch {
    throw sessionInvalid();
  }

  // Always re-check the database: deactivation, role changes, and password changes apply immediately.
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { ...PUBLIC_USER_SELECT, isActive: true, passwordChangedAt: true },
  });

  if (!user || !user.isActive) throw sessionInvalid();

  // Sessions created before the last password change are no longer valid.
  const createdAt = typeof payload.at === 'number' ? payload.at : 0;
  if (user.passwordChangedAt && createdAt < user.passwordChangedAt.getTime()) {
    throw sessionInvalid();
  }

  req.user = { id: user.id, email: user.email, fullName: user.fullName, role: user.role };
  req.csrfToken = payload.csrf;
  return next();
});

module.exports = authenticate;