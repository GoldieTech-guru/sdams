
async function lockUser(tx, userId) {
  await tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;
}

async function lockAppointment(tx, id, applicantId = null) {
  const rows = applicantId
    ? await tx.$queryRaw`SELECT "id" FROM "appointments" WHERE "id" = ${id} AND "applicantId" = ${applicantId} FOR UPDATE`
    : await tx.$queryRaw`SELECT "id" FROM "appointments" WHERE "id" = ${id} FOR UPDATE`;

  if (rows.length === 0) {
    throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');
  }
}

async function lockDocument(tx, id) {
  const rows = await tx.$queryRaw`SELECT "id" FROM "documents" WHERE "id" = ${id} FOR UPDATE`;
  if (rows.length === 0) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
  }
}

async function lockSlots(tx, slotIds) {
  const ids = [...new Set(slotIds)].sort();
  for (const id of ids) {
    const rows =
      await tx.$queryRaw`SELECT "id" FROM "availability_slots" WHERE "id" = ${id} FOR UPDATE`;
    if (rows.length === 0) {
      throw new AppError(404, 'SLOT_NOT_FOUND', 'That time slot does not exist.');
    }
  }
}

module.exports = { lockUser, lockAppointment, lockDocument, lockSlots };
