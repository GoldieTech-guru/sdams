const { z } = require('zod');
const { email, newPassword } = require('./auth.validators');
const { dateOnly } = require('./common.validators');

const optionalBool = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));

const paging = (defaultSize, maxSize) => ({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(maxSize).default(defaultSize),
});

const rangeOrdered = (v) => !v.from || !v.to || v.to >= v.from;
const rangeMessage = { message: '"to" must be on or after "from".', path: ['to'] };

const userIdParams = z.object({
  id: z.string().uuid('Invalid user id.'),
});

const userStatusBody = z.object({
  isActive: z.boolean(),
});

const userListQuery = z.object({
  role: z.enum(['APPLICANT', 'VERIFICATION_OFFICER', 'ADMIN']).optional(),
  isActive: optionalBool,
  q: z.string().trim().max(100).optional(),
  ...paging(20, 100),
});

const createUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name.').max(100, 'Name is too long.'),
  email,
  password: newPassword,
  role: z.enum(['VERIFICATION_OFFICER', 'ADMIN']),
});

const auditQuery = z
  .object({
    action: z.string().trim().max(60).optional(),
    targetType: z.string().trim().max(40).optional(),
    actorId: z.string().uuid().optional(),
    from: dateOnly.optional(),
    to: dateOnly.optional(),
    ...paging(25, 100),
  })
  .refine(rangeOrdered, rangeMessage);

const reportQuery = z
  .object({ from: dateOnly.optional(), to: dateOnly.optional() })
  .refine(rangeOrdered, rangeMessage);

module.exports = {
  userIdParams,
  userStatusBody,
  userListQuery,
  createUserSchema,
  auditQuery,
  reportQuery,
};