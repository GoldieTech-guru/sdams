const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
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

async function listUsers() {
  // Simple cap for now; proper pagination comes with the admin screens.
  return prisma.user.findMany({
    select: USER_LIST_SELECT,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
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

module.exports = { listUsers, setUserActive };
