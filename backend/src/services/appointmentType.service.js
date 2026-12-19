const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { recordAudit } = require('./audit.service');

const TYPE_SELECT = {
  id: true,
  title: true,
  description: true,
  durationMinutes: true,
  isActive: true,
};

async function listTypes({ user, includeInactive }) {
  const showAll = user.role === 'ADMIN' && includeInactive;
  return prisma.appointmentType.findMany({
    where: showAll ? {} : { isActive: true },
    orderBy: { title: 'asc' },
    select: TYPE_SELECT,
  });
}

async function createType({ data, actor, ip }) {
  return prisma.$transaction(async (tx) => {
    const type = await tx.appointmentType.create({ data, select: TYPE_SELECT });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'APPOINTMENT_TYPE_CREATED',
        targetType: 'APPOINTMENT_TYPE',
        targetId: type.id,
        ipAddress: ip,
      },
      tx,
    );
    return type;
  });
}

// Changing durationMinutes only affects slots created afterwards.
async function updateType({ id, data, actor, ip }) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.appointmentType.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new AppError(404, 'TYPE_NOT_FOUND', 'Appointment type not found.');

    const type = await tx.appointmentType.update({ where: { id }, data, select: TYPE_SELECT });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'APPOINTMENT_TYPE_UPDATED',
        targetType: 'APPOINTMENT_TYPE',
        targetId: id,
        metadata: { changedFields: Object.keys(data) },
        ipAddress: ip,
      },
      tx,
    );
    return type;
  });
}

module.exports = { listTypes, createType, updateType };
