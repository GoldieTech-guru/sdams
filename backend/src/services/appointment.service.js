const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const rules = require('../config/rules');
const { formatLagos } = require('../utils/time');
const { appointmentSelect } = require('../utils/appointmentSelect');
const { lockUser, lockAppointment, lockSlots } = require('../lib/locks');
const { recordAudit } = require('./audit.service');

const ACTIVE = rules.ACTIVE_STATUSES;
const HOUR = 60 * 60 * 1000;

const STATUS_TRANSITIONS = {
  BOOKED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'NO_SHOW', 'CANCELLED'],
  COMPLETED: [],
  NO_SHOW: [],
  CANCELLED: [],
};

const isStaff = (user) => user.role !== 'APPLICANT';

function notify(tx, userId, type, title, message) {
  return tx.notification.create({
    data: { userId, type, title, message, linkPath: '/appointments' },
  });
}

// The unique index is the last line of defence; turn its error into a friendly one.
function translateConflict(err) {
  if (err.code === 'P2002') {
    return new AppError(
      409,
      'SLOT_TAKEN',
      'Sorry, that time slot was just taken. Please choose another.',
    );
  }
  return err;
}

function assertBeforeCutoff(startsAt) {
  if (startsAt.getTime() - Date.now() < rules.CHANGE_CUTOFF_HOURS * HOUR) {
    throw new AppError(
      409,
      'TOO_LATE_TO_CHANGE',
      `Appointments can only be changed or cancelled at least ${rules.CHANGE_CUTOFF_HOURS} hours before they start. Please contact support.`,
    );
  }
}

// Call only AFTER locking the slot, so what we read is current.
async function loadBookableSlot(tx, slotId, requiredTypeId = null) {
  const slot = await tx.availabilitySlot.findUnique({
    where: { id: slotId },
    include: { appointmentType: true },
  });
  if (!slot) throw new AppError(404, 'SLOT_NOT_FOUND', 'That time slot does not exist.');

  if (!slot.isOpen || !slot.appointmentType.isActive) {
    throw new AppError(409, 'SLOT_UNAVAILABLE', 'This time slot is not available.');
  }
  if (slot.startsAt.getTime() < Date.now() + rules.BOOKING_LEAD_MINUTES * 60 * 1000) {
    throw new AppError(
      409,
      'SLOT_TOO_SOON',
      `Appointments must be booked at least ${rules.BOOKING_LEAD_MINUTES} minutes in advance.`,
    );
  }
  if (requiredTypeId && slot.appointmentTypeId !== requiredTypeId) {
    throw new AppError(
      400,
      'DIFFERENT_TYPE',
      'You can only reschedule to a slot of the same appointment type.',
    );
  }

  const taken = await tx.appointment.findFirst({
    where: { slotId, status: { in: ACTIVE } },
    select: { id: true },
  });
  if (taken) {
    throw new AppError(
      409,
      'SLOT_TAKEN',
      'Sorry, that time slot was just taken. Please choose another.',
    );
  }

  return slot;
}

// Call only AFTER locking the applicant's user row.
async function assertApplicantCanHold(tx, applicantId, slot, excludeAppointmentId = null) {
  const upcoming = await tx.appointment.findMany({
    where: {
      applicantId,
      status: { in: ACTIVE },
      slot: { endsAt: { gt: new Date() } },
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
    },
    select: { slot: { select: { startsAt: true, endsAt: true } } },
  });

  if (!excludeAppointmentId && upcoming.length >= rules.MAX_ACTIVE_APPOINTMENTS) {
    throw new AppError(
      409,
      'TOO_MANY_APPOINTMENTS',
      `You can have at most ${rules.MAX_ACTIVE_APPOINTMENTS} upcoming appointments at a time.`,
    );
  }

  const overlaps = upcoming.some(
    (a) => a.slot.startsAt < slot.endsAt && slot.startsAt < a.slot.endsAt,
  );
  if (overlaps) {
    throw new AppError(
      409,
      'OVERLAPPING_APPOINTMENT',
      'You already have an appointment that overlaps with this time.',
    );
  }
}

async function book({ applicant, slotId, notes, ip }) {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockUser(tx, applicant.id);
      await lockSlots(tx, [slotId]);
      const slot = await loadBookableSlot(tx, slotId);
      await assertApplicantCanHold(tx, applicant.id, slot);

      const appointment = await tx.appointment.create({
        data: {
          applicantId: applicant.id,
          slotId,
          notes: notes || null,
          history: {
            create: {
              actorId: applicant.id,
              action: 'BOOKED',
              toStatus: 'BOOKED',
              toSlotId: slotId,
            },
          },
        },
        select: appointmentSelect(),
      });

      await notify(
        tx,
        applicant.id,
        'APPOINTMENT_BOOKED',
        'Appointment booked',
        `Your ${slot.appointmentType.title} is booked for ${formatLagos(slot.startsAt)}.`,
      );
      await recordAudit(
        {
          actorId: applicant.id,
          action: 'APPOINTMENT_BOOKED',
          targetType: 'APPOINTMENT',
          targetId: appointment.id,
          metadata: { slotId },
          ipAddress: ip,
        },
        tx,
      );
      return appointment;
    });
  } catch (err) {
    throw translateConflict(err);
  }
}

async function reschedule({ actor, appointmentId, newSlotId, ip }) {
  try {
    return await prisma.$transaction(async (tx) => {
      await lockUser(tx, actor.id);
      await lockAppointment(tx, appointmentId, actor.id);

      const current = await tx.appointment.findUnique({
        where: { id: appointmentId },
        include: { slot: true },
      });

      if (!ACTIVE.includes(current.status)) {
        throw new AppError(409, 'NOT_CHANGEABLE', 'This appointment can no longer be changed.');
      }
      assertBeforeCutoff(current.slot.startsAt);
      if (newSlotId === current.slotId) {
        throw new AppError(400, 'SAME_SLOT', 'That is already your appointment time.');
      }

      await lockSlots(tx, [current.slotId, newSlotId]);
      const newSlot = await loadBookableSlot(tx, newSlotId, current.slot.appointmentTypeId);
      await assertApplicantCanHold(tx, actor.id, newSlot, current.id);

      const updated = await tx.appointment.update({
        where: { id: current.id },
        data: {
          slotId: newSlotId,
          status: 'BOOKED',
          history: {
            create: {
              actorId: actor.id,
              action: 'RESCHEDULED',
              fromStatus: current.status,
              toStatus: 'BOOKED',
              fromSlotId: current.slotId,
              toSlotId: newSlotId,
            },
          },
        },
        select: appointmentSelect(),
      });

      await notify(
        tx,
        actor.id,
        'APPOINTMENT_RESCHEDULED',
        'Appointment rescheduled',
        `Your ${newSlot.appointmentType.title} has been moved to ${formatLagos(newSlot.startsAt)}.`,
      );
      await recordAudit(
        {
          actorId: actor.id,
          action: 'APPOINTMENT_RESCHEDULED',
          targetType: 'APPOINTMENT',
          targetId: current.id,
          metadata: { fromSlotId: current.slotId, toSlotId: newSlotId },
          ipAddress: ip,
        },
        tx,
      );
      return updated;
    });
  } catch (err) {
    throw translateConflict(err);
  }
}

async function cancel({ actor, appointmentId, reason, ip }) {
  return prisma.$transaction(async (tx) => {
    await lockUser(tx, actor.id);
    await lockAppointment(tx, appointmentId, actor.id);

    const current = await tx.appointment.findUnique({
      where: { id: appointmentId },
      include: { slot: { include: { appointmentType: true } } },
    });

    if (!ACTIVE.includes(current.status)) {
      throw new AppError(409, 'NOT_CHANGEABLE', 'This appointment can no longer be changed.');
    }
    assertBeforeCutoff(current.slot.startsAt);

    const updated = await tx.appointment.update({
      where: { id: current.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancellationReason: reason || null,
        history: {
          create: {
            actorId: actor.id,
            action: 'CANCELLED',
            fromStatus: current.status,
            toStatus: 'CANCELLED',
            fromSlotId: current.slotId,
            note: reason || null,
          },
        },
      },
      select: appointmentSelect(),
    });

    await notify(
      tx,
      actor.id,
      'APPOINTMENT_CANCELLED',
      'Appointment cancelled',
      `Your ${current.slot.appointmentType.title} on ${formatLagos(current.slot.startsAt)} was cancelled.`,
    );
    await recordAudit(
      {
        actorId: actor.id,
        action: 'APPOINTMENT_CANCELLED',
        targetType: 'APPOINTMENT',
        targetId: current.id,
        metadata: { slotId: current.slotId },
        ipAddress: ip,
      },
      tx,
    );
    return updated;
  });
}

async function changeStatus({ actor, appointmentId, status, note, ip }) {
  return prisma.$transaction(async (tx) => {
    await lockAppointment(tx, appointmentId);

    const current = await tx.appointment.findUnique({
      where: { id: appointmentId },
      include: { slot: { include: { appointmentType: true } } },
    });

    if (!STATUS_TRANSITIONS[current.status].includes(status)) {
      throw new AppError(
        409,
        'INVALID_TRANSITION',
        `An appointment that is ${current.status} cannot be changed to ${status}.`,
      );
    }
    if ((status === 'COMPLETED' || status === 'NO_SHOW') && current.slot.startsAt > new Date()) {
      throw new AppError(
        409,
        'NOT_STARTED_YET',
        'An appointment cannot be marked completed or no-show before it starts.',
      );
    }

    const cancelling = status === 'CANCELLED';
    const updated = await tx.appointment.update({
      where: { id: appointmentId },
      data: {
        status,
        ...(cancelling ? { cancelledAt: new Date(), cancellationReason: note } : {}),
        history: {
          create: {
            actorId: actor.id,
            action: cancelling ? 'CANCELLED' : 'STATUS_CHANGED',
            fromStatus: current.status,
            toStatus: status,
            fromSlotId: cancelling ? current.slotId : null,
            note: note || null,
          },
        },
      },
      select: appointmentSelect({ withApplicant: true }),
    });

    const title = current.slot.appointmentType.title;
    const when = formatLagos(current.slot.startsAt);
    const notices = {
      CONFIRMED: [
        'SYSTEM',
        'Appointment confirmed',
        `Your ${title} on ${when} has been confirmed.`,
      ],
      COMPLETED: [
        'SYSTEM',
        'Appointment completed',
        `Your ${title} on ${when} was marked as completed.`,
      ],
      NO_SHOW: ['SYSTEM', 'Appointment missed', `Your ${title} on ${when} was marked as missed.`],
      CANCELLED: [
        'APPOINTMENT_CANCELLED',
        'Appointment cancelled',
        `Your ${title} on ${when} was cancelled by our staff. Reason: ${note}`,
      ],
    };
    const [type, heading, message] = notices[status];
    await notify(tx, current.applicantId, type, heading, message);

    await recordAudit(
      {
        actorId: actor.id,
        action: 'APPOINTMENT_STATUS_CHANGED',
        targetType: 'APPOINTMENT',
        targetId: appointmentId,
        metadata: { from: current.status, to: status },
        ipAddress: ip,
      },
      tx,
    );
    return updated;
  });
}

async function list({ user, query }) {
  const where = {};
  if (!isStaff(user)) where.applicantId = user.id;
  else if (query.applicantId) where.applicantId = query.applicantId;

 if (query.status) {
  where.status = query.status;
} else if (query.active === true) {
  where.status = { in: ACTIVE };
}

if (query.upcoming === true) {
  where.slot = { endsAt: { gt: new Date() } };
}

if (query.upcoming === false) {
  where.slot = { endsAt: { lte: new Date() } };
}

  const [total, appointments] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      select: appointmentSelect({ withApplicant: isStaff(user) }),
      orderBy: [
        { slot: { startsAt: query.order || (query.upcoming === false ? 'desc' : 'asc') } },
        { id: 'asc' },
      ],      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return { appointments, meta: { page: query.page, pageSize: query.pageSize, total } };
}

async function getOne({ user, id }) {
  const appointment = await prisma.appointment.findFirst({
    // Applicants can only ever find their own. Anything else is simply "not found".
    where: isStaff(user) ? { id } : { id, applicantId: user.id },
    select: {
      ...appointmentSelect({ withApplicant: isStaff(user) }),
      history: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          action: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          createdAt: true,
          actor: { select: { role: true } },
        },
      },
    },
  });

  if (!appointment) throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');

  return {
    ...appointment,
    history: appointment.history.map((h) => ({
      id: h.id,
      action: h.action,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      note: h.note,
      createdAt: h.createdAt,
      actorRole: h.actor ? h.actor.role : null,
    })),
  };
}

module.exports = { book, reschedule, cancel, changeStatus, list, getOne };
