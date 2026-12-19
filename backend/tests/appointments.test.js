const crypto = require('crypto');
const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const PASSWORD = 'Test-Passw0rd!2026';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const TYPE_PREFIX = `TEST ${stamp}`;

let passwordHash;
let admin;
let officer;
let type;
let userCounter = 0;
let typeCounter = 0;
let slotCounter = 0;

const hoursFromNow = (h) => new Date(Date.now() + h * HOUR);
// Far enough ahead to be bookable and outside the change cutoff, one hour apart.
const nextStart = () => hoursFromNow(48 + ++slotCounter);

async function makeUser(name, role = 'APPLICANT') {
  userCounter += 1;
  return prisma.user.create({
    data: {
      email: `appt-test-${name}-${userCounter}-${stamp}@example.com`,
      fullName: `Test ${name}`,
      role,
      passwordHash,
    },
  });
}

async function makeType(overrides = {}) {
  typeCounter += 1;
  return prisma.appointmentType.create({
    data: {
      title: `${TYPE_PREFIX} type ${typeCounter}`,
      description: 'test type',
      durationMinutes: 30,
      ...overrides,
    },
  });
}

function makeSlot(typeRecord, startsAt = nextStart(), overrides = {}) {
  return prisma.availabilitySlot.create({
    data: {
      appointmentTypeId: typeRecord.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + typeRecord.durationMinutes * 60 * 1000),
      ...overrides,
    },
  });
}

async function login(user) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
  return { agent, csrf: res.body.data.csrfToken };
}

const book = (who, slotId, extra = {}) =>
  who.agent
    .post('/api/appointments')
    .set('X-CSRF-Token', who.csrf)
    .send({ slotId, ...extra });

const post = (who, url, body = {}) => who.agent.post(url).set('X-CSRF-Token', who.csrf).send(body);

const patch = (who, url, body) => who.agent.patch(url).set('X-CSRF-Token', who.csrf).send(body);

beforeAll(async () => {
  passwordHash = await bcrypt.hash(PASSWORD, 4);
  admin = await makeUser('admin', 'ADMIN');
  officer = await makeUser('officer', 'VERIFICATION_OFFICER');
  type = await makeType();
});

afterAll(async () => {
  const types = await prisma.appointmentType.findMany({
    where: { title: { startsWith: TYPE_PREFIX } },
    select: { id: true },
  });
  const slots = await prisma.availabilitySlot.findMany({
    where: { appointmentTypeId: { in: types.map((t) => t.id) } },
    select: { id: true },
  });
  const appointments = await prisma.appointment.findMany({
    where: { slotId: { in: slots.map((s) => s.id) } },
    select: { id: true },
  });
  const appointmentIds = appointments.map((a) => a.id);

  await prisma.appointmentHistory.deleteMany({ where: { appointmentId: { in: appointmentIds } } });
  await prisma.appointment.deleteMany({ where: { id: { in: appointmentIds } } });
  await prisma.availabilitySlot.deleteMany({ where: { id: { in: slots.map((s) => s.id) } } });
  await prisma.appointmentType.deleteMany({ where: { id: { in: types.map((t) => t.id) } } });
  await prisma.user.deleteMany({
    where: { email: { startsWith: 'appt-test-', endsWith: `-${stamp}@example.com` } },
  });
  await prisma.$disconnect();
});

describe('appointment types', () => {
  it('lets only admins create and update types', async () => {
    const adminSession = await login(admin);
    const applicantSession = await login(await makeUser('applicant'));
    const body = {
      title: `${TYPE_PREFIX} api-created`,
      description: 'made via API',
      durationMinutes: 45,
    };

    const anonymous = await request(app).post('/api/appointment-types').send(body);
    const forbidden = await post(applicantSession, '/api/appointment-types', body);
    const created = await post(adminSession, '/api/appointment-types', body);

    expect(anonymous.statusCode).toBe(401);
    expect(forbidden.statusCode).toBe(403);
    expect(created.statusCode).toBe(201);
    expect(created.body.data.type.durationMinutes).toBe(45);

    const updated = await patch(
      adminSession,
      `/api/appointment-types/${created.body.data.type.id}`,
      {
        description: 'edited',
      },
    );
    const empty = await patch(
      adminSession,
      `/api/appointment-types/${created.body.data.type.id}`,
      {},
    );

    expect(updated.statusCode).toBe(200);
    expect(updated.body.data.type.description).toBe('edited');
    expect(empty.statusCode).toBe(400);
  });

  it('hides inactive types from applicants but not from admins who ask', async () => {
    const inactive = await makeType({ isActive: false });
    const applicantSession = await login(await makeUser('applicant'));
    const adminSession = await login(admin);

    const asApplicant = await applicantSession.agent.get('/api/appointment-types');
    const asAdmin = await adminSession.agent.get('/api/appointment-types?includeInactive=true');

    expect(asApplicant.body.data.types.map((t) => t.id)).not.toContain(inactive.id);
    expect(asAdmin.body.data.types.map((t) => t.id)).toContain(inactive.id);
  });
});

describe('slots', () => {
  it('shows applicants only slots they could actually book', async () => {
    const t = await makeType();
    const free = await makeSlot(t);
    const closed = await makeSlot(t, nextStart(), { isOpen: false });
    const soon = await makeSlot(t, new Date(Date.now() + 30 * 60 * 1000));
    const taken = await makeSlot(t);
    const other = await makeUser('applicant');
    await prisma.appointment.create({ data: { applicantId: other.id, slotId: taken.id } });

    const viewer = await login(await makeUser('applicant'));
    const res = await viewer.agent.get(`/api/slots?appointmentTypeId=${t.id}`);
    const ids = res.body.data.slots.map((s) => s.id);

    expect(res.statusCode).toBe(200);
    expect(ids).toContain(free.id);
    expect(ids).not.toContain(closed.id);
    expect(ids).not.toContain(soon.id);
    expect(ids).not.toContain(taken.id);
  });

  it('lets admins create a slot with the right end time, and refuses bad ones', async () => {
    const t = await makeType({ durationMinutes: 40 });
    const adminSession = await login(admin);
    const applicantSession = await login(await makeUser('applicant'));
    const startsAt = nextStart();

    const created = await post(adminSession, '/api/slots', {
      appointmentTypeId: t.id,
      startsAt: startsAt.toISOString(),
    });
    const duplicate = await post(adminSession, '/api/slots', {
      appointmentTypeId: t.id,
      startsAt: startsAt.toISOString(),
    });
    const past = await post(adminSession, '/api/slots', {
      appointmentTypeId: t.id,
      startsAt: hoursFromNow(-5).toISOString(),
    });
    const forbidden = await post(applicantSession, '/api/slots', {
      appointmentTypeId: t.id,
      startsAt: nextStart().toISOString(),
    });

    expect(created.statusCode).toBe(201);
    expect(new Date(created.body.data.slot.endsAt).getTime() - startsAt.getTime()).toBe(
      40 * 60 * 1000,
    );
    expect(duplicate.statusCode).toBe(409);
    expect(past.statusCode).toBe(400);
    expect(forbidden.statusCode).toBe(403);
  });

  it('generates slots in Lagos time and is safe to run twice', async () => {
    const t = await makeType();
    const adminSession = await login(admin);
    const body = {
      appointmentTypeId: t.id,
      fromDate: new Date(Date.now() + 40 * DAY).toISOString().slice(0, 10),
      toDate: new Date(Date.now() + 46 * DAY).toISOString().slice(0, 10),
      times: ['09:00', '10:30'],
    };

    const first = await post(adminSession, '/api/slots/generate', body);
    const second = await post(adminSession, '/api/slots/generate', body);

    expect(first.statusCode).toBe(201);
    expect(first.body.data.created).toBeGreaterThan(0);
    expect(second.body.data.created).toBe(0);
    expect(second.body.data.skipped).toBe(first.body.data.created);

    const slots = await prisma.availabilitySlot.findMany({ where: { appointmentTypeId: t.id } });
    const utcTimes = new Set(slots.map((s) => s.startsAt.toISOString().slice(11, 16)));
    // 09:00 and 10:30 in Lagos (UTC+1) are 08:00 and 09:30 UTC.
    expect([...utcTimes].sort()).toEqual(['08:00', '09:30']);
  });

  it('refuses to close a booked slot, and a closed slot cannot be booked', async () => {
    const t = await makeType();
    const slotA = await makeSlot(t);
    const slotB = await makeSlot(t);
    const adminSession = await login(admin);
    const applicantSession = await login(await makeUser('applicant'));

    await book(applicantSession, slotA.id);
    const closeBooked = await patch(adminSession, `/api/slots/${slotA.id}`, { isOpen: false });
    const closeFree = await patch(adminSession, `/api/slots/${slotB.id}`, { isOpen: false });
    const bookClosed = await book(applicantSession, slotB.id);
    const reopen = await patch(adminSession, `/api/slots/${slotB.id}`, { isOpen: true });
    const bookReopened = await book(applicantSession, slotB.id);

    expect(closeBooked.statusCode).toBe(409);
    expect(closeBooked.body.error.code).toBe('SLOT_HAS_BOOKING');
    expect(closeFree.statusCode).toBe(200);
    expect(bookClosed.body.error.code).toBe('SLOT_UNAVAILABLE');
    expect(reopen.statusCode).toBe(200);
    expect(bookReopened.statusCode).toBe(201);
  });
});

describe('booking', () => {
  it('books a slot and leaves history, a notification, and an audit entry', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);
    const slot = await makeSlot(type);

    const res = await book(who, slot.id, { notes: 'First visit' });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.appointment.status).toBe('BOOKED');
    expect(res.body.data.appointment.slot.id).toBe(slot.id);

    const id = res.body.data.appointment.id;
    const history = await prisma.appointmentHistory.findMany({ where: { appointmentId: id } });
    const notification = await prisma.notification.findFirst({
      where: { userId: user.id, type: 'APPOINTMENT_BOOKED' },
    });
    const audit = await prisma.auditLog.findFirst({
      where: { action: 'APPOINTMENT_BOOKED', targetId: id, actorId: user.id },
    });

    expect(history).toHaveLength(1);
    expect(history[0].action).toBe('BOOKED');
    expect(notification).not.toBeNull();
    expect(audit).not.toBeNull();
  });

  it('refuses a second booking of the same slot', async () => {
    const slot = await makeSlot(type);
    const first = await login(await makeUser('applicant'));
    const second = await login(await makeUser('applicant'));

    expect((await book(first, slot.id)).statusCode).toBe(201);
    const res = await book(second, slot.id);

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('SLOT_TAKEN');
  });

  it('lets exactly one of two simultaneous bookings of a slot win', async () => {
    const slot = await makeSlot(type);
    const a = await login(await makeUser('applicant'));
    const b = await login(await makeUser('applicant'));

    const results = await Promise.all([book(a, slot.id), book(b, slot.id)]);
    const statuses = results.map((r) => r.statusCode).sort();

    expect(statuses).toEqual([201, 409]);
    const active = await prisma.appointment.count({
      where: { slotId: slot.id, status: { in: ['BOOKED', 'CONFIRMED'] } },
    });
    expect(active).toBe(1);
  });

  it('refuses unavailable, too-soon, inactive-type, and unknown slots', async () => {
    const who = await login(await makeUser('applicant'));
    const closed = await makeSlot(type, nextStart(), { isOpen: false });
    const soon = await makeSlot(type, new Date(Date.now() + 20 * 60 * 1000));
    const inactiveType = await makeType({ isActive: false });
    const inInactive = await makeSlot(inactiveType);

    expect((await book(who, closed.id)).body.error.code).toBe('SLOT_UNAVAILABLE');
    expect((await book(who, soon.id)).body.error.code).toBe('SLOT_TOO_SOON');
    expect((await book(who, inInactive.id)).body.error.code).toBe('SLOT_UNAVAILABLE');
    expect((await book(who, crypto.randomUUID())).statusCode).toBe(404);
  });

  it('blocks staff and anonymous users from booking and requires a CSRF token', async () => {
    const slot = await makeSlot(type);
    const applicantSession = await login(await makeUser('applicant'));
    const officerSession = await login(officer);

    const anonymous = await request(app).post('/api/appointments').send({ slotId: slot.id });
    const asOfficer = await book(officerSession, slot.id);
    const noCsrf = await applicantSession.agent.post('/api/appointments').send({ slotId: slot.id });

    expect(anonymous.statusCode).toBe(401);
    expect(asOfficer.statusCode).toBe(403);
    expect(noCsrf.statusCode).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_INVALID');
  });

  it('refuses overlapping appointments for the same applicant', async () => {
    const who = await login(await makeUser('applicant'));
    const first = await makeSlot(type);
    const overlapping = await makeSlot(type, new Date(first.startsAt.getTime() + 10 * 60 * 1000));

    expect((await book(who, first.id)).statusCode).toBe(201);
    const res = await book(who, overlapping.id);

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('OVERLAPPING_APPOINTMENT');
  });

  it('caps the number of upcoming appointments per applicant', async () => {
    const who = await login(await makeUser('applicant'));
    const slots = [
      await makeSlot(type),
      await makeSlot(type),
      await makeSlot(type),
      await makeSlot(type),
    ];

    for (let i = 0; i < 3; i += 1) {
      expect((await book(who, slots[i].id)).statusCode).toBe(201);
    }
    const res = await book(who, slots[3].id);

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe('TOO_MANY_APPOINTMENTS');
  });

  it('serialises two simultaneous overlapping bookings by the same applicant', async () => {
    const who = await login(await makeUser('applicant'));
    const first = await makeSlot(type);
    const second = await makeSlot(type, new Date(first.startsAt.getTime() + 10 * 60 * 1000));

    const results = await Promise.all([book(who, first.id), book(who, second.id)]);
    const statuses = results.map((r) => r.statusCode).sort();
    const loser = results.find((r) => r.statusCode === 409);

    expect(statuses).toEqual([201, 409]);
    expect(loser.body.error.code).toBe('OVERLAPPING_APPOINTMENT');
  });
});

describe('viewing appointments', () => {
  it('shows applicants only their own, and staff everything', async () => {
    const ownerUser = await makeUser('owner');
    const strangerUser = await makeUser('stranger');
    const owner = await login(ownerUser);
    const stranger = await login(strangerUser);
    const staff = await login(officer);

    const created = await book(owner, (await makeSlot(type)).id);
    const id = created.body.data.appointment.id;

    const own = await owner.agent.get(`/api/appointments/${id}`);
    const foreign = await stranger.agent.get(`/api/appointments/${id}`);
    const asStaff = await staff.agent.get(`/api/appointments/${id}`);
    const strangerList = await stranger.agent.get('/api/appointments');

    expect(own.statusCode).toBe(200);
    expect(own.body.data.appointment.history).toHaveLength(1);
    expect(own.body.data.appointment.applicant).toBeUndefined();
    expect(foreign.statusCode).toBe(404);
    expect(asStaff.statusCode).toBe(200);
    expect(asStaff.body.data.appointment.applicant.id).toBe(ownerUser.id);
    expect(strangerList.body.data.appointments.map((a) => a.id)).not.toContain(id);
  });

  it('paginates the list', async () => {
    const who = await login(await makeUser('applicant'));
    await book(who, (await makeSlot(type)).id);
    await book(who, (await makeSlot(type)).id);

    const res = await who.agent.get('/api/appointments?pageSize=1&page=2');

    expect(res.statusCode).toBe(200);
    expect(res.body.data.appointments).toHaveLength(1);
    expect(res.body.meta).toEqual({ page: 2, pageSize: 1, total: 2 });
  });
});

describe('rescheduling and cancelling', () => {
  it('moves an appointment, frees the old slot, and records history', async () => {
    const who = await login(await makeUser('applicant'));
    const other = await login(await makeUser('applicant'));
    const oldSlot = await makeSlot(type);
    const newSlot = await makeSlot(type);

    const created = await book(who, oldSlot.id);
    const id = created.body.data.appointment.id;
    const moved = await post(who, `/api/appointments/${id}/reschedule`, { newSlotId: newSlot.id });

    expect(moved.statusCode).toBe(200);
    expect(moved.body.data.appointment.slot.id).toBe(newSlot.id);
    expect(moved.body.data.appointment.status).toBe('BOOKED');

    const history = await prisma.appointmentHistory.findMany({
      where: { appointmentId: id },
      orderBy: { createdAt: 'asc' },
    });
    expect(history.map((h) => h.action)).toEqual(['BOOKED', 'RESCHEDULED']);

    // The old slot is bookable by someone else straight away.
    expect((await book(other, oldSlot.id)).statusCode).toBe(201);
  });

  it('refuses invalid reschedules', async () => {
    const who = await login(await makeUser('applicant'));
    const stranger = await login(await makeUser('applicant'));
    const otherType = await makeType();
    const mine = await makeSlot(type);
    const takenSlot = await makeSlot(type);
    const differentType = await makeSlot(otherType);

    const id = (await book(who, mine.id)).body.data.appointment.id;
    await book(stranger, takenSlot.id);

    const taken = await post(who, `/api/appointments/${id}/reschedule`, {
      newSlotId: takenSlot.id,
    });
    const wrongType = await post(who, `/api/appointments/${id}/reschedule`, {
      newSlotId: differentType.id,
    });
    const same = await post(who, `/api/appointments/${id}/reschedule`, { newSlotId: mine.id });
    const notMine = await post(stranger, `/api/appointments/${id}/reschedule`, {
      newSlotId: (await makeSlot(type)).id,
    });

    expect(taken.body.error.code).toBe('SLOT_TAKEN');
    expect(wrongType.body.error.code).toBe('DIFFERENT_TYPE');
    expect(same.body.error.code).toBe('SAME_SLOT');
    expect(notMine.statusCode).toBe(404);
  });

  it('cancels, frees the slot, and refuses a second cancel', async () => {
    const who = await login(await makeUser('applicant'));
    const other = await login(await makeUser('applicant'));
    const slot = await makeSlot(type);

    const id = (await book(who, slot.id)).body.data.appointment.id;
    const cancelled = await post(who, `/api/appointments/${id}/cancel`, {
      reason: 'Plans changed',
    });
    const again = await post(who, `/api/appointments/${id}/cancel`);

    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.body.data.appointment.status).toBe('CANCELLED');
    expect(again.statusCode).toBe(409);
    expect((await book(other, slot.id)).statusCode).toBe(201);
  });

  it('refuses to change an appointment inside the cutoff window', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);
    // Starts in 2 hours: bookable in principle, but too close to cancel or move.
    const near = await makeSlot(type, hoursFromNow(2));
    const appointment = await prisma.appointment.create({
      data: { applicantId: user.id, slotId: near.id },
    });
    const far = await makeSlot(type);

    const cancel = await post(who, `/api/appointments/${appointment.id}/cancel`);
    const move = await post(who, `/api/appointments/${appointment.id}/reschedule`, {
      newSlotId: far.id,
    });

    expect(cancel.body.error.code).toBe('TOO_LATE_TO_CHANGE');
    expect(move.body.error.code).toBe('TOO_LATE_TO_CHANGE');
  });
});

describe('staff status changes', () => {
  it('confirms an appointment and notifies the applicant', async () => {
    const user = await makeUser('applicant');
    const who = await login(user);
    const staff = await login(officer);

    const id = (await book(who, (await makeSlot(type)).id)).body.data.appointment.id;
    const res = await patch(staff, `/api/appointments/${id}/status`, { status: 'CONFIRMED' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.appointment.status).toBe('CONFIRMED');
    const notification = await prisma.notification.findFirst({
      where: { userId: user.id, title: 'Appointment confirmed' },
    });
    expect(notification).not.toBeNull();
  });

  it('enforces the allowed transitions and the start-time rule', async () => {
    const who = await login(await makeUser('applicant'));
    const staff = await login(admin);

    const id = (await book(who, (await makeSlot(type)).id)).body.data.appointment.id;

    const skip = await patch(staff, `/api/appointments/${id}/status`, { status: 'COMPLETED' });
    await patch(staff, `/api/appointments/${id}/status`, { status: 'CONFIRMED' });
    const early = await patch(staff, `/api/appointments/${id}/status`, { status: 'COMPLETED' });

    expect(skip.body.error.code).toBe('INVALID_TRANSITION');
    expect(early.body.error.code).toBe('NOT_STARTED_YET');
  });

  it('completes an appointment that is in the past', async () => {
    const user = await makeUser('applicant');
    const staff = await login(officer);
    const past = await makeSlot(type, hoursFromNow(-3));
    const appointment = await prisma.appointment.create({
      data: { applicantId: user.id, slotId: past.id, status: 'CONFIRMED' },
    });

    const res = await patch(staff, `/api/appointments/${appointment.id}/status`, {
      status: 'COMPLETED',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.appointment.status).toBe('COMPLETED');
  });

  it('requires a reason to cancel and keeps applicants out', async () => {
    const who = await login(await makeUser('applicant'));
    const staff = await login(officer);
    const id = (await book(who, (await makeSlot(type)).id)).body.data.appointment.id;

    const noReason = await patch(staff, `/api/appointments/${id}/status`, { status: 'CANCELLED' });
    const withReason = await patch(staff, `/api/appointments/${id}/status`, {
      status: 'CANCELLED',
      note: 'Officer unavailable',
    });
    const byApplicant = await patch(who, `/api/appointments/${id}/status`, { status: 'CONFIRMED' });

    expect(noReason.statusCode).toBe(400);
    expect(withReason.statusCode).toBe(200);
    expect(withReason.body.data.appointment.cancellationReason).toBe('Officer unavailable');
    expect(byApplicant.statusCode).toBe(403);
  });
});
