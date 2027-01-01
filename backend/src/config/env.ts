import 'dotenv/config';
import { z } from 'zod';

const booleanString = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return fallback;
      return val.toLowerCase() === 'true' || val === '1';
    });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    TRUST_PROXY: z.coerce.number().int().min(0).default(1),

    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

    DATA_ENCRYPTION_KEY: z
      .string()
      .min(32, 'DATA_ENCRYPTION_KEY must be at least 32 characters (64-char hex recommended)'),

    FRONTEND_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((val) =>
        val
          .split(',')
          .map((s) => s.trim().replace(/\/+$/, ''))
          .filter(Boolean)
      ),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
    JWT_ISSUER: z.string().min(1).default('operations-crm-api'),
    JWT_AUDIENCE: z.string().min(1).default('operations-crm-web'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(1800).default(900),

    REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).max(2592000).default(604800),
    REFRESH_ABSOLUTE_TTL_SECONDS: z.coerce.number().int().min(600).max(7776000).default(604800),

    COOKIE_SECURE: booleanString(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    COOKIE_DOMAIN: z
      .string()
      .optional()
      .transform((v) => (v && v.trim() ? v.trim() : undefined)),

    MAX_FAILED_LOGINS: z.coerce.number().int().min(3).max(20).default(5),
    LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
    IP_LOGIN_WINDOW_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
    IP_LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(5).max(500).default(25),

    SEED_DEMO_DATA: booleanString(false),
    DEMO_DEFAULT_PASSWORD: z.string().min(8).max(128).optional(),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.COOKIE_SAME_SITE === 'none' && !cfg.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is "none"',
      });
    }
    if (cfg.NODE_ENV === 'production' && !cfg.COOKIE_SECURE) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('❌ Invalid environment configuration:');
  console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
