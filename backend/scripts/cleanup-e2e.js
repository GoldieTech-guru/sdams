// Removes data created by the end-to-end browser tests:
// users whose email starts with "e2e-", appointment types whose title starts with "E2E ",
// and everything attached to them (documents, files on disk, appointments, slots).
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const storage = require('../src/services/storage.service');

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: 'e2e-', endsWith: '@example.com' } },
    select: { id: true },
  });
  const userIds = users.map((u) => u.id);

  const types = await prisma.appointmentType.findMany({
    where: { title: { startsWith: 'E2E ' } },
    select: { id: true },
  });
  const typeIds = types.map((t) => t.id);

  const documents = await prisma.document.findMany({
    where: { applicantId: { in: userIds } },
    select: { id: true, storageKey: true },
  });
  const documentIds = documents.map((d) => d.id);
  for (const d of documents) await storage.deleteFile(d.storageKey);
  await prisma.documentReview.deleteMany({ where: { documentId: { in: documentIds } } });
  await prisma.document.deleteMany({ where: { id: { in: documentIds } } });

  const appointments = await prisma.appointment.findMany({
    where: { OR: [{ applicantId: { in: userIds } }, { slot: { appointmentTypeId: { in: typeIds } } }] },
    select: { id: true },
  });
  const appointmentIds = appointments.map((a) => a.id);
  await prisma.appointmentHistory.deleteMany({ where: { appointmentId: { in: appointmentIds } } });
  await prisma.appointment.deleteMany({ where: { id: { in: appointmentIds } } });

  await prisma.availabilitySlot.deleteMany({ where: { appointmentTypeId: { in: typeIds } } });
  await prisma.appointmentType.deleteMany({ where: { id: { in: typeIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });

  console.log(
    `E2E cleanup: ${userIds.length} users, ${typeIds.length} types, ` +
      `${appointmentIds.length} appointments, ${documentIds.length} documents removed.`,
  );
}

main()
  .catch((err) => {
    console.error('E2E cleanup failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());