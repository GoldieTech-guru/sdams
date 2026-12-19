const { z } = require('zod');

const createTypeSchema = z.object({
  title: z.string().trim().min(3, 'Title is too short.').max(120, 'Title is too long.'),
  description: z
    .string()
    .trim()
    .min(1, 'Description is required.')
    .max(1000, 'Description is too long.'),
  durationMinutes: z.number().int().min(5, 'Minimum 5 minutes.').max(240, 'Maximum 240 minutes.'),
});

const updateTypeSchema = createTypeSchema
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((v) => Object.keys(v).length > 0, 'Provide at least one field to update.');

const typeListQuery = z.object({
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

module.exports = { createTypeSchema, updateTypeSchema, typeListQuery };
