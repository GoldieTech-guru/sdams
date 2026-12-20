const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { hashPassword, verifyPassword, getDummyHash } = require('../utils/password');
const { createSession } = require('../utils/session');
const { PUBLIC_USER_SELECT } = require('../utils/publicUser');
const { recordAudit } = require('./audit.service');

// Shown only after the password was correct, so it reveals nothing to someone guessing.
const WRONG_PORTAL_MESSAGES = {
  applicant: 'This is a staff account. Please use the staff sign in page.',
  staff: 'This page is for staff accounts. Please use the applicant sign in page.',
};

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
        { actorId: user.id, action: 'USER_REGISTERED', targetType: 'USER', targetId: user.id, ipAddress: ctx.ip },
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

// "portal" says which sign-in page was used. When it is given, staff accounts may only use
// the staff page and applicants only the applicant page. Without it there is no restriction,
// which keeps scripts and tests simple. Roles are enforced on every request either way.
async function login({ email, password, portal }, ctx) {
  const user = await prisma.user.findUnique({ where: { email } });

  // Always do one bcrypt comparison, even for unknown emails.
  const passwordOk = await verifyPassword(password, user ? user.passwordHash : await getDummyHash());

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
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated. Please contact support.');
  }

  if (portal) {
    const isStaffAccount = user.role !== 'APPLICANT';
    if ((portal === 'staff') !== isStaffAccount) {
      await recordAudit({
        action: 'LOGIN_BLOCKED',
        targetType: 'USER',
        targetId: user.id,
        metadata: { reason: 'WRONG_PORTAL', portal },
        ipAddress: ctx.ip,
      });
      throw new AppError(403, 'WRONG_PORTAL', WRONG_PORTAL_MESSAGES[portal]);
    }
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

async function changePassword({ userId, currentPassword, newPassword }, ctx) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const currentIsRight = await verifyPassword(currentPassword, user.passwordHash);

  if (!currentIsRight) {
    await recordAudit({
      actorId: userId,
      action: 'PASSWORD_CHANGE_FAILED',
      targetType: 'USER',
      targetId: userId,
      ipAddress: ctx.ip,
    });
    throw new AppError(400, 'INVALID_CURRENT_PASSWORD', 'Your current password is not correct.');
  }
  if (currentPassword === newPassword) {
    throw new AppError(400, 'PASSWORD_UNCHANGED', 'Choose a new password that is different from your current one.');
  }

  const passwordHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, passwordChangedAt: new Date() },
    });
    await recordAudit(
      { actorId: userId, action: 'PASSWORD_CHANGED', targetType: 'USER', targetId: userId, ipAddress: ctx.ip },
      tx,
    );
  });

  // A fresh session for this device. Every older session is now rejected.
  return createSession(userId);
}

module.exports = { register, login, logout, changePassword };