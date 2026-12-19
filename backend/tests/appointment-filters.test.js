const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const stamp = Date.now();
const HOUR = 60 * 60 * 1000;
const PASSWORD = 'Test-Passw0rd!2026';
const TYPE_TITLE = `TEST ${stamp} filters`;

let user;
let type;
let agent;

async function addAppointment(hoursAhead, status) {
  const startsAt = new Date(Date.now() + hoursAhead * HOUR);
  const slot = await prisma.availabilitySlot.create({
    data: { appointmentTypeId: type.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * 60000) },
  });
  return prisma.appointment.create({ data: { applicantId: user.id, slotId: slot.id, status } });
}

beforeAll(async () => {
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  user = await prisma.user.create({
    data: { email: `filter-test-${stamp}@example.com`, fullName: 'Filter Tester', passwordHash },
  });
  type = await prisma.appointmentType.create({
    data: { title: TYPE_TITLE, description: 'test', durationMinutes: 30 },
  });
  agent = request.agent(app);
  await agent.post('/api/auth/login').send({ email: user.email, password: PASSWORD });
});

afterAll(async () => {
  await prisma.appointment.deleteMany({ where: { applicantId: user.id } });
  await prisma.availabilitySlot.deleteMany({ where: { appointmentTypeId: type.id } });
  await prisma.appointmentType.delete({ where: { id: type.id } });
  await prisma.user.delete({ where: { id: user.id } });
  await prisma.$disconnect();
});

describe('appointment list filters', () => {
  it('supports "active" and "order"', async () => {
    const first = await addAppointment(48, 'BOOKED');
    const cancelled = await addAppointment(49, 'CANCELLED');
    const third = await addAppointment(50, 'CONFIRMED');
    const ids = (res) => res.body.data.appointments.map((a) => a.id);

    const active = await agent.get('/api/appointments?active=true&upcoming=true');
    const newestFirst = await agent.get('/api/appointments?order=desc');
    const explicit = await agent.get('/api/appointments?status=CANCELLED&active=true');

    expect(ids(active)).toEqual([first.id, third.id]);
    expect(ids(newestFirst)).toEqual([third.id, cancelled.id, first.id]);
    expect(ids(explicit)).toEqual([cancelled.id]);
  });
});