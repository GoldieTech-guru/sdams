const { z } = require('zod');
const { isoDateTime, dateOnly, timeOfDay } = require('./common.validators');

const slotListQuery = z
  .object({
    appointmentTypeId: z.string().uuid().optional(),
    from: isoDateTime.optional(),
    to: isoDateTime.optional(),
  })
  .refine((q) => !q.from || !q.to || q.to > q.from, {
    message: '"to" must be after "from".',
    path: ['to'],
  });

const createSlotSchema = z.object({
  appointmentTypeId: z.string().uuid('Invalid appointment type.'),
  startsAt: isoDateTime,
});

// Times are in Lagos local time. The server converts them to UTC.
const generateSlotsSchema = z
  .object({
    appointmentTypeId: z.string().uuid('Invalid appointment type.'),
    fromDate: dateOnly,
    toDate: dateOnly,
    times: z.array(timeOfDay).min(1, 'Add at least one time.').max(12, 'At most 12 times per day.'),
    weekdaysOnly: z.boolean().default(true),
  })
  .refine((v) => v.toDate >= v.fromDate, {
    message: 'toDate must be on or after fromDate.',
    path: ['toDate'],
  })
  .refine(
    (v) =>
      (new Date(`${v.toDate}T00:00:00Z`) - new Date(`${v.fromDate}T00:00:00Z`)) / 86400000 <= 60,
    { message: 'The date range can be at most 60 days.', path: ['toDate'] },
  );

const slotOpenSchema = z.object({
  isOpen: z.boolean(),
});

module.exports = { slotListQuery, createSlotSchema, generateSlotsSchema, slotOpenSchema };
