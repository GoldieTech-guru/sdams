const crypto = require('crypto');
const path = require('path');
const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const rules = require('../config/rules');
const { detectFileType } = require('../utils/fileType');
const { sanitizeFileName } = require('../utils/fileName');
const { lockUser } = require('../lib/locks');
const storage = require('./storage.service');
const { documentSelect, presentDocument } = require('../utils/documentSelect');
const { recordAudit } = require('./audit.service');

const isStaff = (user) => user.role !== 'APPLICANT';
const REPLACEABLE = ['REJECTED', 'NEEDS_CORRECTION'];

async function getOne({ user, id }) {
  const staff = isStaff(user);
  const document = await prisma.document.findFirst({
    // Applicants can only ever find their own. Anything else is simply "not found".
    where: staff ? { id } : { id, applicantId: user.id },
    select: documentSelect({ withApplicant: staff, withReviews: true }),
  });
  if (!document) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
  return presentDocument(document, { staff });
}

async function upload({ applicant, file, category, appointmentId, replacesId, ip }) {
  if (!file) throw new AppError(400, 'FILE_REQUIRED', 'Choose a file to upload.');
  if (file.size === 0) throw new AppError(400, 'FILE_EMPTY', 'That file is empty.');

  const detected = detectFileType(file.buffer);
  if (!detected) {
    throw new AppError(415, 'UNSUPPORTED_FILE_TYPE', 'Only PDF, JPEG, and PNG files are accepted.');
  }

  const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const storageKey = await storage.saveFile(file.buffer, detected.ext);

  try {
    return await prisma.$transaction(async (tx) => {
      // One upload per applicant at a time, so the limit and versioning are race-free.
      await lockUser(tx, applicant.id);

      let finalCategory = category;
      let finalAppointmentId = appointmentId || null;
      let version = 1;
      let previous = null;

      if (replacesId) {
        previous = await tx.document.findFirst({
          where: { id: replacesId, applicantId: applicant.id },
        });
        if (!previous) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
        if (!previous.isCurrent || !REPLACEABLE.includes(previous.status)) {
          throw new AppError(
            409,
            'NOT_REPLACEABLE',
            'Only a rejected document, or one that needs correction, can be replaced.',
          );
        }
        if (category && category !== previous.category) {
          throw new AppError(
            400,
            'CATEGORY_MISMATCH',
            'A replacement must have the same category.',
          );
        }
        finalCategory = previous.category;
        finalAppointmentId = finalAppointmentId || previous.appointmentId;
        version = previous.version + 1;
      } else {
        const current = await tx.document.count({
          where: { applicantId: applicant.id, isCurrent: true },
        });
        if (current >= rules.MAX_CURRENT_DOCUMENTS) {
          throw new AppError(
            409,
            'TOO_MANY_DOCUMENTS',
            `You can have at most ${rules.MAX_CURRENT_DOCUMENTS} documents on file.`,
          );
        }
      }

      if (finalAppointmentId) {
        const appointment = await tx.appointment.findFirst({
          where: { id: finalAppointmentId, applicantId: applicant.id },
          select: { id: true },
        });
        if (!appointment)
          throw new AppError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');
      }

      if (previous) {
        await tx.document.update({ where: { id: previous.id }, data: { isCurrent: false } });
      }

      const document = await tx.document.create({
        data: {
          applicantId: applicant.id,
          appointmentId: finalAppointmentId,
          category: finalCategory,
          originalName: sanitizeFileName(file.originalname),
          storageKey,
          sizeBytes: file.size,
          contentType: detected.type,
          sha256,
          version,
          replacesId: previous ? previous.id : null,
        },
        select: documentSelect(),
      });

      await recordAudit(
        {
          actorId: applicant.id,
          action: 'DOCUMENT_UPLOADED',
          targetType: 'DOCUMENT',
          targetId: document.id,
          metadata: {
            category: finalCategory,
            version,
            sizeBytes: file.size,
            contentType: detected.type,
            replacesId: previous ? previous.id : null,
          },
          ipAddress: ip,
        },
        tx,
      );

      return document;
    });
  } catch (err) {
    // The database step failed, so don't leave an orphan file behind.
    await storage.deleteFile(storageKey).catch(() => {});
    if (err.code === 'P2002') {
      throw new AppError(409, 'NOT_REPLACEABLE', 'That document has already been replaced.');
    }
    throw err;
  }
}

async function list({ user, query }) {
  const staff = isStaff(user);
  const where = {};

  if (!staff) where.applicantId = user.id;
  else if (query.applicantId) where.applicantId = query.applicantId;

  if (query.status) where.status = query.status;
  if (query.category) where.category = query.category;
  if (query.appointmentId) where.appointmentId = query.appointmentId;
  if (!query.includeHistory) where.isCurrent = true;

  const [total, documents] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.findMany({
      where,
      select: documentSelect({ withApplicant: staff }),
      orderBy: [{ uploadedAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return { documents, meta: { page: query.page, pageSize: query.pageSize, total } };
}


async function getForDownload({ user, id, ip }) {
  const staff = isStaff(user);
  const document = await prisma.document.findFirst({
    where: staff ? { id } : { id, applicantId: user.id },
    select: {
      id: true,
      applicantId: true,
      storageKey: true,
      originalName: true,
      contentType: true,
    },
  });
  if (!document) throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');

  await recordAudit({
    actorId: user.id,
    action: 'DOCUMENT_DOWNLOADED',
    targetType: 'DOCUMENT',
    targetId: document.id,
    metadata: { ownerId: document.applicantId, byStaff: user.id !== document.applicantId },
    ipAddress: ip,
  });

  return document;
}

// The download name's extension always matches the type we detected.
function downloadNameFor(document, extensionFor) {
  const base = path.parse(document.originalName).name || 'document';
  return `${base}.${extensionFor(document.contentType)}`;
}

module.exports = { upload, list, getOne, getForDownload, downloadNameFor };
