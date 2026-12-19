require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// DEVELOPMENT ONLY. Change or remove these accounts before any public deployment.
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Demo-Passw0rd!2026';
const BCRYPT_ROUNDS = 12;

const DEMO_USERS = [
  { key: 'admin', email: 'admin@example.com', fullName: 'Demo Admin', role: 'ADMIN' },
  {
    key: 'officer',
    email: 'officer@example.com',
    fullName: 'Demo Verification Officer',
    role: 'VERIFICATION_OFFICER',
  },
  {
    key: 'applicant1',
    email: 'applicant1@example.com',
    fullName: 'Demo Applicant One',
    role: 'APPLICANT',
  },
  {
    key: 'applicant2',
    email: 'applicant2@example.com',
    fullName: 'Demo Applicant Two',
    role: 'APPLICANT',
  },
];

const DEMO_TYPES = [
  {
    title: 'Document Verification Interview',
    description: 'A 30-minute session to go over your submitted documents. (Demo data)',
    durationMinutes: 30,
  },
  {
    title: 'Orientation Session',
    description: 'A 45-minute introduction to the process and requirements. (Demo data)',
    durationMinutes: 45,
  },
  {
    title: 'Resubmission Review',
    description: 'A 20-minute follow-up after correcting a document. (Demo data)',
    durationMinutes: 20,
  },
];

// Display timezone is Africa/Lagos (UTC+1, no daylight saving). We store UTC.
const LAGOS_HOURS = [9, 10, 11, 13, 14, 15];
const DAYS_AHEAD = 14;

async function seedUsers() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS);
  const users = {};
  for (const u of DEMO_USERS) {
    users[u.key] = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { email: u.email, fullName: u.fullName, role: u.role, passwordHash },
    });
  }
  return users;
}

async function seedTypes() {
  const types = [];
  for (const t of DEMO_TYPES) {
    let type = await prisma.appointmentType.findFirst({ where: { title: t.title } });
    if (!type) type = await prisma.appointmentType.create({ data: t });
    types.push(type);
  }
  return types;
}

async function seedSlots(types) {
  const now = new Date();
  const rows = [];

  for (const type of types) {
    for (let offset = 1; offset <= DAYS_AHEAD; offset += 1) {
      const day = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset),
      );
      const weekday = day.getUTCDay();
      if (weekday === 0 || weekday === 6) continue; // skip weekends

      for (const hour of LAGOS_HOURS) {
        // Lagos is UTC+1, so subtract one hour to get UTC.
        const startsAt = new Date(
          Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), hour - 1),
        );
        const endsAt = new Date(startsAt.getTime() + type.durationMinutes * 60 * 1000);
        rows.push({ appointmentTypeId: type.id, startsAt, endsAt });
      }
    }
  }

  const result = await prisma.availabilitySlot.createMany({ data: rows, skipDuplicates: true });
  return result.count;
}

async function seedSampleAppointment(users, types) {
  const existing = await prisma.appointment.count({ where: { applicantId: users.applicant1.id } });
  if (existing > 0) return false;

  const slot = await prisma.availabilitySlot.findFirst({
    where: { appointmentTypeId: types[0].id, startsAt: { gt: new Date() } },
    orderBy: { startsAt: 'asc' },
  });
  if (!slot) return false;

  await prisma.$transaction([
    prisma.appointment.create({
      data: {
        applicantId: users.applicant1.id,
        slotId: slot.id,
        history: {
          create: {
            actorId: users.applicant1.id,
            action: 'BOOKED',
            toStatus: 'BOOKED',
            toSlotId: slot.id,
            note: 'Demo booking created by seed script',
          },
        },
      },
    }),
    prisma.notification.create({
      data: {
        userId: users.applicant1.id,
        type: 'APPOINTMENT_BOOKED',
        title: 'Appointment booked',
        message: 'Your demo appointment has been booked.',
        linkPath: '/appointments',
      },
    }),
  ]);
  return true;
}

async function seedAuditEntry() {
  const existing = await prisma.auditLog.count({ where: { action: 'SEED_DEMO_DATA' } });
  if (existing > 0) return;
  await prisma.auditLog.create({
    data: {
      action: 'SEED_DEMO_DATA',
      targetType: 'SYSTEM',
      metadata: { note: 'Fictional demo data created by the seed script' },
    },
  });
}

async function main() {
  const users = await seedUsers();
  const types = await seedTypes();
  const newSlots = await seedSlots(types);
  const bookedSample = await seedSampleAppointment(users, types);
  await seedAuditEntry();

  console.log('\nSeed complete (all data is fictional demo data).');
  console.log(`  Users: ${DEMO_USERS.length}`);
  console.log(`  Appointment types: ${types.length}`);
  console.log(`  New slots created: ${newSlots}`);
  console.log(`  Sample appointment created: ${bookedSample ? 'yes' : 'already existed'}`);
  console.log('\nDevelopment-only demo logins:');
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(21)} ${u.email}`);
  console.log('  Password: the value of SEED_DEMO_PASSWORD in backend/.env');
  console.log('  Change or remove these accounts before any public deployment.\n');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
