const { z } = require('zod');

const CATEGORIES = ['IDENTIFICATION', 'ACADEMIC_CERTIFICATE', 'PROOF_OF_ADDRESS', 'OTHER'];

// HTML forms send empty fields as "". Treat that as "not provided".
const emptyToUndefined = (v) => (v === '' ? undefined : v);

const optionalUuid = z.preprocess(emptyToUndefined, z.string().uuid('Invalid id.').optional());

const uploadSchema = z
  .object({
    category: z.preprocess(emptyToUndefined, z.enum(CATEGORIES).optional()),
    appointmentId: optionalUuid,
    replacesId: optionalUuid,
  })
  .refine((v) => v.category || v.replacesId, {
    message: 'Choose a document category.',
    path: ['category'],
  });

const documentListQuery = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'NEEDS_CORRECTION']).optional(),
  category: z.enum(CATEGORIES).optional(),
  applicantId: z.string().uuid().optional(),
  appointmentId: z.string().uuid().optional(),
  includeHistory: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = { uploadSchema, documentListQuery, CATEGORIES };
