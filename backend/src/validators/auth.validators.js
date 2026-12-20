const { z } = require('zod');

const email = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254, 'Email is too long.');

// bcrypt only uses the first 72 bytes, so we cap the length instead of
// letting anything past that be silently ignored.
const newPassword = z
  .string()
  .min(12, 'Password must be at least 12 characters.')
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Password is too long (72 bytes maximum).')
  .regex(/[a-z]/, 'Include at least one lowercase letter.')
  .regex(/[A-Z]/, 'Include at least one uppercase letter.')
  .regex(/[0-9]/, 'Include at least one number.');

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(100, 'Name is too long.'),
  email,
  password: newPassword,
});


const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required.').max(128, 'Password is too long.'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(128, 'Password is too long.'),
  newPassword,
});
  portal: z.enum(['applicant', 'staff']).optional(),
module.exports = { registerSchema, loginSchema, changePasswordSchema, email, newPassword };