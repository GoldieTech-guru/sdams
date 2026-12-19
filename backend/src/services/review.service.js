const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { lockDocument } = require('../lib/locks');
const { documentSelect } = require('../utils/documentSelect');
const { categoryLabel } = require('../utils/labels');
const { recordAudit } = require('./audit.service');

const STAFF_SELECT = documentSelect({ withApplicant: true });

function assertReviewable(document) {
  if (!document.isCurrent || document.status !== 'PENDING') {
    throw new AppError(
      409,
      'NOT_REVIEWABLE',
      'This document has already been reviewed or has been replaced.',
    );
  }
}

async function queue({ user, query }) {
  const where = { isCurrent: true, status: 'PENDING' };
  if (query.assigned === 'me') where.assignedOfficerId = user.id;
  if (query.assigned === 'unassigned') where.assignedOfficerId = null;
  if (query.category) where.category = query.category;
  if (query.applicantId) where.applicantId = query.applicantId;

  const [total, documents] = await Promise.all([
    prisma.document.count({ where }),
    prisma.document.findMany({
      where,
      select: STAFF_SELECT,
      orderBy: [{ uploadedAt: 'asc' }, { id: 'asc' }], // oldest first
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  return { documents, meta: { page: query.page, pageSize: query.pageSize, total } };
}

async function claim({ actor, documentId, ip }) {
  return prisma.$transaction(async (tx) => {
    await lockDocument(tx, documentId);
    const document = await tx.document.findUnique({ where: { id: documentId } });
    assertReviewable(document);

    if (document.assignedOfficerId && document.assignedOfficerId !== actor.id) {
      throw new AppError(
        409,
        'ALREADY_ASSIGNED',
        'Another reviewer has already claimed this document.',
      );
    }
    if (document.assignedOfficerId === actor.id) {
      return tx.document.findUnique({ where: { id: documentId }, select: STAFF_SELECT });
    }

    const updated = await tx.document.update({
      where: { id: documentId },
      data: { assignedOfficerId: actor.id },
      select: STAFF_SELECT,
    });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'DOCUMENT_CLAIMED',
        targetType: 'DOCUMENT',
        targetId: documentId,
        ipAddress: ip,
      },
      tx,
    );
    return updated;
  });
}

async function release({ actor, documentId, ip }) {
  return prisma.$transaction(async (tx) => {
    await lockDocument(tx, documentId);
    const document = await tx.document.findUnique({ where: { id: documentId } });
    assertReviewable(document);

    if (!document.assignedOfficerId) {
      return tx.document.findUnique({ where: { id: documentId }, select: STAFF_SELECT });
    }
    if (document.assignedOfficerId !== actor.id && actor.role !== 'ADMIN') {
      throw new AppError(
        403,
        'NOT_ASSIGNEE',
        'Only the assigned reviewer or an administrator can release this document.',
      );
    }

    const updated = await tx.document.update({
      where: { id: documentId },
      data: { assignedOfficerId: null },
      select: STAFF_SELECT,
    });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'DOCUMENT_RELEASED',
        targetType: 'DOCUMENT',
        targetId: documentId,
        metadata: { previousOfficerId: document.assignedOfficerId },
        ipAddress: ip,
      },
      tx,
    );
    return updated;
  });
}

async function assign({ actor, documentId, officerId, ip }) {
  return prisma.$transaction(async (tx) => {
    await lockDocument(tx, documentId);
    const document = await tx.document.findUnique({ where: { id: documentId } });
    assertReviewable(document);

    const officer = await tx.user.findFirst({
      where: { id: officerId, role: 'VERIFICATION_OFFICER', isActive: true },
      select: { id: true },
    });
    if (!officer) {
      throw new AppError(400, 'INVALID_OFFICER', 'Choose an active verification officer.');
    }

    const updated = await tx.document.update({
      where: { id: documentId },
      data: { assignedOfficerId: officer.id },
      select: STAFF_SELECT,
    });

    await tx.notification.create({
      data: {
        userId: officer.id,
        type: 'SYSTEM',
        title: 'Document assigned to you',
        message: `A ${categoryLabel(document.category)} has been assigned to you for review.`,
        linkPath: '/review',
      },
    });
    await recordAudit(
      {
        actorId: actor.id,
        action: 'DOCUMENT_ASSIGNED',
        targetType: 'DOCUMENT',
        targetId: documentId,
        metadata: { officerId: officer.id },
        ipAddress: ip,
      },
      tx,
    );
    return updated;
  });
}

async function decide({ actor, documentId, decision, note, ip }) {
  return prisma.$transaction(async (tx) => {
    await lockDocument(tx, documentId);
    const document = await tx.document.findUnique({ where: { id: documentId } });
    assertReviewable(document);

    if (
      document.assignedOfficerId &&
      document.assignedOfficerId !== actor.id &&
      actor.role !== 'ADMIN'
    ) {
      throw new AppError(
        403,
        'ASSIGNED_TO_ANOTHER',
        'This document is assigned to another reviewer.',
      );
    }

    await tx.documentReview.create({
      data: {
        documentId,
        reviewerId: actor.id,
        previousStatus: document.status,
        newStatus: decision,
        note: note || null,
      },
    });

    const updated = await tx.document.update({
      where: { id: documentId },
      data: {
        status: decision,
        // Deciding on an unassigned document claims it. Admin overrides leave the assignee alone.
        assignedOfficerId: document.assignedOfficerId || actor.id,
      },
      select: STAFF_SELECT,
    });

    const label = categoryLabel(document.category);
    const notices = {
      APPROVED: ['Document approved', `Your ${label} has been approved.`],
      REJECTED: ['Document rejected', `Your ${label} was rejected. Reason: ${note}`],
      NEEDS_CORRECTION: ['Correction needed', `Your ${label} needs a correction. ${note}`],
    };
    const [title, message] = notices[decision];
    await tx.notification.create({
      data: {
        userId: document.applicantId,
        type: 'DOCUMENT_STATUS_CHANGED',
        title,
        message,
        linkPath: '/app/documents',
      },
    });

    await recordAudit(
      {
        actorId: actor.id,
        action: 'DOCUMENT_REVIEWED',
        targetType: 'DOCUMENT',
        targetId: documentId,
        metadata: { decision, previousStatus: document.status },
        ipAddress: ip,
      },
      tx,
    );
    return updated;
  });
}

module.exports = { queue, claim, release, assign, decide };
