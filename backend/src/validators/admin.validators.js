const { z } = require('zod');

const userIdParams = z.object({
  id: z.string().uuid('Invalid user id.'),
});

const userStatusBody = z.object({
  isActive: z.boolean(),
});

module.exports = { userIdParams, userStatusBody };