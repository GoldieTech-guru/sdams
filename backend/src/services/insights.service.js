const prisma = require('../lib/prisma');
const AppError = require('../utils/AppError');
const { lagosToUtc } = require('../utils/time');
const { toCsv } = require('../utils/csv');
const { recordAudit } = require('./audit.service');

const DAY = 24 * 60 * 60 * 1000;
const MAX_REPORT_ROWS = 5000;

// "from" and "to" are Lagos calendar dates, both inclusive.
function dayRange(from, to) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: lagosToUtc(from, '00:00') } : {}),
    ...(to ? { lt: new Date(lagosToUtc(to, '00:00').getTime() + DAY) } : {}),
  };
}

async function listAuditLogs(query) {
  const where = {};
  if (query.action) where.action = query.action;
  if (query.targetType) where.targetType = query.targetType;
  if (query.actorId) where.actorId = query.actorId;
  const range = dayRange(query.from, query.to);
  if (range) where.createdAt = range;

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
  ]);

  // actorId is a plain id (no foreign key), so look the people up separately.
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter(Boolean))];
  const actors = await prisma.user.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, fullName: true, email: true, role: true },
  });
  const byId = new Map(actors.map((a) => [a.id, a]));

  return {
    logs: rows.map((r) => ({
      id: r.id,
      action: r.action,
      targetType: r.targetType,
      targetId: r.targetId,
      metadata: r.metadata,
      ipAddress: r.ipAddress,
      createdAt: r.createdAt,
      actor: r.actorId ? byId.get(r.actorId) || null : null,
    })),
    meta: { page: query.page, pageSize: query.pageSize, total },
  };
}

async function listAuditActions() {
  const rows = await prisma.auditLog.findMany({
    distinct: ['action'],
    select: { action: true },
    orderBy: { action: 'asc' },
  });
  return rows.map((r) => r.action);
}

const toMap = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], r._count._all]));

async function stats() {
  // Lagos is UTC+1 all year, so "today in Lagos" is one hour ahead of UTC.
  const todayKey = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
  const start = lagosToUtc(todayKey, '00:00');
  const end = new Date(start.getTime() + 14 * DAY);

  const [appointmentRows, documentRows, userRows, pendingDocuments, unassignedPending, perDay] =
    await Promise.all([
      prisma.appointment.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.document.groupBy({ by: ['status'], where: { isCurrent: true }, _count: { _all: true } }),
      prisma.user.groupBy({ by: ['role'], where: { isActive: true }, _count: { _all: true } }),
      prisma.document.count({ where: { isCurrent: true, status: 'PENDING' } }),
      prisma.document.count({
        where: { isCurrent: true, status: 'PENDING', assignedOfficerId: null },
      }),
      // startsAt is stored as UTC: read it as UTC, then convert to Lagos before taking the date.
      prisma.$queryRaw`
        SELECT ((s."startsAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Lagos')::date AS day,
               COUNT(*)::int AS count
        FROM "appointments" a
        JOIN "availability_slots" s ON s."id" = a."slotId"
        WHERE a."status" IN ('BOOKED', 'CONFIRMED')
          AND s."startsAt" >= ${start} AND s."startsAt" < ${end}
        GROUP BY 1
        ORDER BY 1`,
    ]);

  const counts = new Map(
    perDay.map((r) => [
      r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day).slice(0, 10),
      r.count,
    ]),
  );
  const upcomingByDay = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(Date.parse(`${todayKey}T00:00:00Z`) + i * DAY).toISOString().slice(0, 10);
    return { date, count: counts.get(date) || 0 };
  });

  return {
    appointmentsByStatus: toMap(appointmentRows, 'status'),
    documentsByStatus: toMap(documentRows, 'status'),
    activeUsersByRole: toMap(userRows, 'role'),
    pendingDocuments,
    unassignedPending,
    upcomingByDay,
  };
}

function assertReportSize(rows) {
  if (rows.length > MAX_REPORT_ROWS) {
    throw new AppError(
      400,
      'REPORT_TOO_LARGE',
      `That report has more than ${MAX_REPORT_ROWS} rows. Choose a shorter date range.`,
    );
  }
}

const today = () => new Date().toISOString().slice(0, 10);

async function appointmentsReport({ query, actor, ip }) {
  const range = dayRange(query.from, query.to);
  const rows = await prisma.appointment.findMany({
    where: range ? { slot: { startsAt: range } } : {},
    orderBy: [{ slot: { startsAt: 'asc' } }, { id: 'asc' }],
    take: MAX_REPORT_ROWS + 1,
    select: {
      id: true,
      status: true,
      createdAt: true,
      cancelledAt: true,
      applicant: { select: { fullName: true, email: true } },
      slot: { select: { startsAt: true, endsAt: true, appointmentType: { select: { title: true } } } },
    },
  });
  assertReportSize(rows);

  const csv = toCsv(
    ['Appointment ID', 'Status', 'Applicant', 'Email', 'Type', 'Starts (UTC)', 'Ends (UTC)', 'Booked at (UTC)', 'Cancelled at (UTC)'],
    rows.map((r) => [
      r.id,
      r.status,
      r.applicant.fullName,
      r.applicant.email,
      r.slot.appointmentType.title,
      r.slot.startsAt,
      r.slot.endsAt,
      r.createdAt,
      r.cancelledAt,
    ]),
  );

  await recordAudit({
    actorId: actor.id,
    action: 'REPORT_EXPORTED',
    targetType: 'REPORT',
    targetId: 'appointments',
    metadata: { from: query.from || null, to: query.to || null, rows: rows.length },
    ipAddress: ip,
  });
  return { csv, filename: `appointments-${today()}.csv` };
}

async function documentsReport({ query, actor, ip }) {
  const range = dayRange(query.from, query.to);
  const rows = await prisma.document.findMany({
    where: range ? { uploadedAt: range } : {},
    orderBy: [{ uploadedAt: 'asc' }, { id: 'asc' }],
    take: MAX_REPORT_ROWS + 1,
    select: {
      id: true,
      category: true,
      status: true,
      version: true,
      isCurrent: true,
      contentType: true,
      sizeBytes: true,
      uploadedAt: true,
      applicant: { select: { fullName: true, email: true } },
    },
  });
  assertReportSize(rows);

  // File names are deliberately left out: they often contain personal details.
  const csv = toCsv(
    ['Document ID', 'Applicant', 'Email', 'Category', 'Status', 'Version', 'Current', 'Type', 'Size (bytes)', 'Uploaded (UTC)'],
    rows.map((r) => [
      r.id,
      r.applicant.fullName,
      r.applicant.email,
      r.category,
      r.status,
      r.version,
      r.isCurrent ? 'yes' : 'no',
      r.contentType,
      r.sizeBytes,
      r.uploadedAt,
    ]),
  );

  await recordAudit({
    actorId: actor.id,
    action: 'REPORT_EXPORTED',
    targetType: 'REPORT',
    targetId: 'documents',
    metadata: { from: query.from || null, to: query.to || null, rows: rows.length },
    ipAddress: ip,
  });
  return { csv, filename: `documents-${today()}.csv` };
}

module.exports = { listAuditLogs, listAuditActions, stats, appointmentsReport, documentsReport };