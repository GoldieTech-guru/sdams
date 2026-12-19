const prisma = require('../lib/prisma');

// Pass a transaction client as `db` to make the audit entry part of that transaction.
// Never put passwords, tokens, or file contents in `metadata`.
async function recordAudit(entry, db = prisma) {
  return db.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      metadata: entry.metadata ?? undefined,
      ipAddress: entry.ipAddress ?? null,
    },
  });
}

module.exports = { recordAudit };
