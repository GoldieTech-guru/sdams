const { z } = require('zod');
const { CATEGORIES } = require('./document.validators');

const queueQuery = z.object({
  assigned: z.enum(['me', 'unassigned', 'all']).default('all'),
  category: z.enum(CATEGORIES).optional(),
  applicantId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const decisionSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED', 'NEEDS_CORRECTION']),
    note: z.string().trim().max(1000, 'Maximum 1000 characters.').optional(),
  })
  .refine((v) => v.decision === 'APPROVED' || (v.note && v.note.length >= 5), {
    message: 'Explain the decision (at least 5 characters) so the applicant knows what to fix.',
    path: ['note'],
  });

const assignSchema = z.object({
  officerId: z.string().uuid('Choose a reviewer.'),
});

module.exports = { queueQuery, decisionSchema, assignSchema };
