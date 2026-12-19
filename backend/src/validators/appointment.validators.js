const { z } = require('zod');

const optionalText = z.string().trim().max(500, 'Maximum 500 characters.').optional();

const bookSchema = z.object({
  slotId: z.string().uuid('Invalid slot.'),
  notes: optionalText,
});

const rescheduleSchema = z.object({
  newSlotId: z.string().uuid('Invalid slot.'),
});

const cancelSchema = z
  .object({ reason: optionalText })
  .optional()
  .transform((v) => v ?? {});

const statusSchema = z
  .object({
    status: z.enum(['CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED']),
    note: optionalText,
  })
  .refine((v) => v.status !== 'CANCELLED' || (v.note && v.note.length > 0), {
    message: 'A reason is required when cancelling.',
    path: ['note'],
  });

const appointmentListQuery = z.object({
  status: z.enum(['BOOKED', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),

  active: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),

  upcoming: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),

  order: z.enum(['asc', 'desc']).optional(),
  applicantId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  
});


module.exports = { bookSchema, rescheduleSchema, cancelSchema, statusSchema, appointmentListQuery };
