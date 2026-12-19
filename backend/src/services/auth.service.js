const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { hashPassword, verifyPassword, getDummyHash } = require('../utils/password');
const { createSession } = require('../utils/session');
const { PUBLIC_USER_SELECT } = require('../utils/publicUser');
const { recordAudit } = require('./audit.service');

async function register({ fullName, email, password }, ctx) {
  const passwordHash = await hashPassword(password);

  try {
    // The role is fixed here. Nothing from the request can choose it.
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { fullName, email, passwordHash, role: 'APPLICANT' },
        select: PUBLIC_USER_SELECT,
      });
      await recordAudit(
        {
          actorId: user.id,
          action: 'USER_REGISTERED',
          targetType: 'USER',
          targetId: user.id,
          ipAddress: ctx.ip,
        },
        tx,
      );
      return user;
    });
  } catch (err) {
    // The database's unique constraint is the real guard (safe even if two
    // identical sign-ups arrive at the same moment).
    if (err.code === 'P2002') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw err;
  }
}

async function login({ email, password }, ctx) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Always do one bcrypt comparison, even for unknown emails.
  const passwordOk = await verifyPassword(
    password,
    user ? user.passwordHash : await getDummyHash(),
  );

  if (!user || !passwordOk) {
    await recordAudit({
      action: 'LOGIN_FAILED',
      targetType: user ? 'USER' : null,
      targetId: user ? user.id : null,
      metadata: { reason: user ? 'BAD_PASSWORD' : 'UNKNOWN_EMAIL' },
      ipAddress: ctx.ip,
    });
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  if (!user.isActive) {
    await recordAudit({
      action: 'LOGIN_BLOCKED',
      targetType: 'USER',
      targetId: user.id,
      metadata: { reason: 'ACCOUNT_DEACTIVATED' },
      ipAddress: ctx.ip,
    });
    throw new AppError(
      403,
      'ACCOUNT_DISABLED',
      'This account has been deactivated. Please contact support.',
    );
  }

  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await recordAudit({
    actorId: user.id,
    action: 'LOGIN_SUCCESS',
    targetType: 'USER',
    targetId: user.id,
    ipAddress: ctx.ip,
  });

  const { token, csrf } = createSession(user.id);
  return {
    user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role },
    token,
    csrf,
  };
}

async function logout(user, ctx) {
  await recordAudit({
    actorId: user.id,
    action: 'LOGOUT',
    targetType: 'USER',
    targetId: user.id,
    ipAddress: ctx.ip,
  });
}

module.exports = { register, login, logout };
