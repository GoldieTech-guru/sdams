const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { hashPassword } = require('../utils/password');
const { recordAudit } = require('./audit.service');

const USER_LIST_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
};

async function listUsers(query) {
  const where = {};
  if (query.role) where.role = query.role;
  if (query.isActive !== undefined) where.isActive = query.isActive;
  if (query.q) {
    where.OR = [
      { fullName: { contains: query.q, mode: 'insensitive' } },
      { email: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: USER_LIST_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return { users, meta: { page: query.page, pageSize: query.pageSize, total } };
}

// Staff accounts are created by an admin. Applicants register themselves.
async function createUser({ data, actor, ip }) {
  const passwordHash = await hashPassword(data.password);

  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { fullName: data.fullName, email: data.email, role: data.role, passwordHash },
        select: USER_LIST_SELECT,
      });
      await recordAudit(
        {
          actorId: actor.id,
          action: 'USER_CREATED_BY_ADMIN',
          targetType: 'USER',
          targetId: user.id,
          metadata: { role: data.role },
          ipAddress: ip,
        },
        tx,
      );
      return user;
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
    }
    throw err;
  }
}

async function setUserActive({ targetId, isActive, actor, ip }) {
  if (targetId === actor.id) {
    throw new AppError(400, 'CANNOT_MODIFY_SELF', 'You cannot change your own account status.');
  }

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true, isActive: true },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

    const updated = await tx.user.update({
      where: { id: targetId },
      data: { isActive },
      select: USER_LIST_SELECT,
    });

    await recordAudit(
      {
        actorId: actor.id,
        action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        targetType: 'USER',
        targetId,
        metadata: { previousIsActive: target.isActive },
        ipAddress: ip,
      },
      tx,
    );

    return updated;
  });
}

module.exports = { listUsers, createUser, setUserActive };