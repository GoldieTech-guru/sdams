require('dotenv').config();
const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters')
    .refine((v) => !v.startsWith('CHANGE_ME'), 'JWT_SECRET is still the placeholder; generate a real one'),
  SESSION_HOURS: z.coerce.number().int().min(1).max(72).default(8),
  // How many reverse proxies sit in front of the API (0 when none).
  // Needed so req.ip is the real client, which rate limiting and the audit log rely on.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
  // Defaults to true in production. Set to false ONLY for a plain-HTTP local demo.
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const nodeEnv = parsed.data.NODE_ENV;
const cookieSecure = parsed.data.COOKIE_SECURE
  ? parsed.data.COOKIE_SECURE === 'true'
  : nodeEnv === 'production';

if (nodeEnv === 'production' && !cookieSecure) {
  console.warn(
    'WARNING: COOKIE_SECURE is false in production. Session cookies will be sent over plain HTTP. ' +
      'This is only acceptable for a local demo.',
  );
}

module.exports = {
  nodeEnv,
  port: parsed.data.PORT,
  frontendOrigin: parsed.data.FRONTEND_ORIGIN,
  databaseUrl: parsed.data.DATABASE_URL,
  jwtSecret: parsed.data.JWT_SECRET,
  sessionHours: parsed.data.SESSION_HOURS,
  trustProxy: parsed.data.TRUST_PROXY,
  cookieSecure,
};