const prisma = require('../src/lib/prisma');

describe('database constraints', () => {
  const stamp = Date.now();
  let type;
  let userA;
  let userB;
  const slotIds = [];

  async function makeSlot(offsetHours) {
    const startsAt = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() + 30 * 60 * 1000);
    const slot = await prisma.availabilitySlot.create({
      data: { appointmentTypeId: type.id, startsAt, endsAt },
    });
    slotIds.push(slot.id);
    return slot;
  }

  beforeAll(async () => {
    type = await prisma.appointmentType.create({
      data: { title: `TEST type ${stamp}`, description: 'test', durationMinutes: 30 },
    });
    userA = await prisma.user.create({
      data: {
        email: `test-a-${stamp}@example.com`,
        passwordHash: 'not-a-real-hash',
        fullName: 'Test A',
      },
    });
    userB = await prisma.user.create({
      data: {
        email: `test-b-${stamp}@example.com`,
        passwordHash: 'not-a-real-hash',
        fullName: 'Test B',
      },
    });
  });

  afterAll(async () => {
    await prisma.appointment.deleteMany({ where: { slotId: { in: slotIds } } });
    await prisma.availabilitySlot.deleteMany({ where: { id: { in: slotIds } } });
    await prisma.appointmentType.delete({ where: { id: type.id } });
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } });
    await prisma.$disconnect();
  });

  it('rejects a second active booking for the same slot', async () => {
    const slot = await makeSlot(100);
    await prisma.appointment.create({ data: { applicantId: userA.id, slotId: slot.id } });

    await expect(
      prisma.appointment.create({ data: { applicantId: userB.id, slotId: slot.id } }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('allows the slot to be booked again after a cancellation', async () => {
    const slot = await makeSlot(101);
    const first = await prisma.appointment.create({
      data: { applicantId: userA.id, slotId: slot.id },
    });
    await prisma.appointment.update({ where: { id: first.id }, data: { status: 'CANCELLED' } });

    const second = await prisma.appointment.create({
      data: { applicantId: userB.id, slotId: slot.id },
    });
    expect(second.status).toBe('BOOKED');
  });

  it('lets exactly one of two simultaneous bookings succeed', async () => {
    const slot = await makeSlot(102);

    const results = await Promise.allSettled([
      prisma.appointment.create({ data: { applicantId: userA.id, slotId: slot.id } }),
      prisma.appointment.create({ data: { applicantId: userB.id, slotId: slot.id } }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });

  it('rejects a slot that ends before it starts', async () => {
    const startsAt = new Date(Date.now() + 200 * 60 * 60 * 1000);
    const endsAt = new Date(startsAt.getTime() - 60 * 1000);

    await expect(
      prisma.availabilitySlot.create({
        data: { appointmentTypeId: type.id, startsAt, endsAt },
      }),
    ).rejects.toBeDefined();
  });
});
