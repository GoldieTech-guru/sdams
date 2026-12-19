const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const rules = require('../config/rules');
const { addMinutes, lagosToUtc } = require('../utils/time');
const { lockSlots } = require('../lib/locks');
const { recordAudit } = require('./audit.service');

const DAY = 24 * 60 * 60 * 1000;
const ACTIVE = rules.ACTIVE_STATUSES;

async function listSlots({ user, query }) {
  const staff = user.role !== 'APPLICANT';
  const now = new Date();

  const from = query.from || now;
  let to = query.to || new Date(from.getTime() + 30 * DAY);
  const latest = new Date(from.getTime() + 62 * DAY);
  if (to > latest) to = latest;

  // Applicants can only see what they could actually book.
  const earliest = staff
    ? from
    : new Date(Math.max(from.getTime(), now.getTime() + rules.BOOKING_LEAD_MINUTES * 60 * 1000));

  const where = {
    startsAt: { gte: earliest, lt: to },
    ...(query.appointmentTypeId ? { appointmentTypeId: query.appointmentTypeId } : {}),
    ...(staff
      ? {}
      : {
          isOpen: true,
          appointmentType: { isActive: true },
          appointments: { none: { status: { in: ACTIVE } } },
        }),
  };

  const rows = await prisma.availabilitySlot.findMany({
    where,
    orderBy: { startsAt: 'asc' },
    take: 500,
    select: {
      id: true,
      appointmentTypeId: true,
      startsAt: true,
      endsAt: true,
      isOpen: true,
      appointmentType: { select: { title: true } },
      appointments: { where: { status: { in: ACTIVE } }, select: { id: true } },
    },
  });

  return rows.map((s) => ({
    id: s.id,
    appointmentTypeId: s.appointmentTypeId,
    typeTitle: s.appointmentType.title,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    isOpen: s.isOpen,
    isAvailable: s.isOpen && s.appointments.length === 0,
    ...(staff ? { isBooked: s.appointments.length > 0 } : {}),
  }));
}

async function getActiveType(tx, appointmentTypeId) {
  const type = await tx.appointmentType.findUnique({ where: { id: appointmentTypeId } });
  if (!type) throw new AppError(404, 'TYPE_NOT_FOUND', 'Appointment type not found.');
  if (!type.isActive) {
    throw new AppError(409, 'TYPE_INACTIVE', 'This appointment type is not active.');
  }
  return type;
}

async function createSlot({ appointmentTypeId, startsAt, actor, ip }) {
  if (startsAt <= new Date()) {
    throw new AppError(400, 'SLOT_IN_PAST', 'A slot must start in the future.');
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const type = await getActiveType(tx, appointmentTypeId);
      const slot = await tx.availabilitySlot.create({
        data: {
          appointmentTypeId,
          startsAt,
          endsAt: addMinutes(startsAt, type.durationMinutes),
        },
      });
      await recordAudit(
        {
          actorId: actor.id,
          action: 'SLOT_CREATED',
          targetType: 'SLOT',
          targetId: slot.id,
          ipAddress: ip,
        },
        tx,
      );
      return slot;
    });
  } catch (err) {
    if (err.code === 'P2002') {
      throw new AppError(409, 'SLOT_EXISTS', 'A slot already exists at that time for this type.');
    }
    throw err;
  }
}

function* eachDate(fromDate, toDate) {
  const end = new Date(`${toDate}T00:00:00Z`);
  for (let d = new Date(`${fromDate}T00:00:00Z`); d <= end; d = new Date(d.getTime() + DAY)) {
    yield d.toISOString().slice(0, 10);
  }
}

async function generateSlots({
  appointmentTypeId,
  fromDate,
  toDate,
  times,
  weekdaysOnly,
  actor,
  ip,
}) {
  return prisma.$transaction(async (tx) => {
    const type = await getActiveType(tx, appointmentTypeId);
    const now = new Date();
    const uniqueTimes = [...new Set(times)];
    const rows = [];

    for (const dateStr of eachDate(fromDate, toDate)) {
      const weekday = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
      if (weekdaysOnly && (weekday === 0 || weekday === 6)) continue;

      for (const time of uniqueTimes) {
        const startsAt = lagosToUtc(dateStr, time);
        if (startsAt <= now) continue;
        rows.push({
          appointmentTypeId,
          startsAt,
          endsAt: addMinutes(startsAt, type.durationMinutes),
        });
      }
    }

    if (rows.length === 0) {
      throw new AppError(400, 'NO_SLOTS', 'No future slots match those dates and times.');
    }

    // skipDuplicates makes this safe to run again for the same dates.
    const result = await tx.availabilitySlot.createMany({ data: rows, skipDuplicates: true });

    await recordAudit(
      {
        actorId: actor.id,
        action: 'SLOTS_GENERATED',
        targetType: 'APPOINTMENT_TYPE',
        targetId: appointmentTypeId,
        metadata: {
          fromDate,
          toDate,
          times: uniqueTimes,
          created: result.count,
          requested: rows.length,
        },
        ipAddress: ip,
      },
      tx,
    );

    return { created: result.count, skipped: rows.length - result.count };
  });
}

async function setSlotOpen({ slotId, isOpen, actor, ip }) {
  return prisma.$transaction(async (tx) => {
    // Same lock the booking code takes, so closing and booking can't interleave.
    await lockSlots(tx, [slotId]);

    if (!isOpen) {
      const booked = await tx.appointment.findFirst({
        where: { slotId, status: { in: ACTIVE } },
        select: { id: true },
      });
      if (booked) {
        throw new AppError(
          409,
          'SLOT_HAS_BOOKING',
          'This slot has an active appointment. Cancel or move the appointment first.',
        );
      }
    }

    const slot = await tx.availabilitySlot.update({ where: { id: slotId }, data: { isOpen } });
    await recordAudit(
      {
        actorId: actor.id,
        action: isOpen ? 'SLOT_OPENED' : 'SLOT_CLOSED',
        targetType: 'SLOT',
        targetId: slotId,
        ipAddress: ip,
      },
      tx,
    );
    return slot;
  });
}

module.exports = { listSlots, createSlot, generateSlots, setSlotOpen };
