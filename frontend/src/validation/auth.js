import { z } from 'zod';

// These mirror the server's rules so people get instant feedback.
// The server still checks everything again.
const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .email('Enter a valid email address.');

const newPassword = z
  .string()
  .min(12, 'Use at least 12 characters.')
  .regex(/[a-z]/, 'Include a lowercase letter.')
  .regex(/[A-Z]/, 'Include an uppercase letter.')
  .regex(/[0-9]/, 'Include a number.')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'That password is too long.');

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Enter your full name.').max(100, 'That name is too long.'),
    email,
    password: newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your password.'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
  export const createStaffSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name.').max(100, 'That name is too long.'),
  email,
  password: newPassword,
  role: z.enum(['VERIFICATION_OFFICER', 'ADMIN']),
});
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    newPassword,
    confirmPassword: z.string().min(1, 'Re-enter your new password.'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((v) => v.newPassword !== v.currentPassword, {
    message: 'Choose a different password from your current one.',
    path: ['newPassword'],
  });