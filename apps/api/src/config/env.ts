import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

const vercelOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : undefined;

const isLocalhostUrl = (val?: string) =>
  Boolean(val && /(localhost|127\.0\.0\.1)/i.test(val));

if (!process.env.DATABASE_URL || (process.env.VERCEL && isLocalhostUrl(process.env.DATABASE_URL))) {
  const candidates = [
    process.env.DATABASE_URL_POOLED,
    process.env.DATABASE_URL_POSTGRES_URL,
    process.env.DATABASE_URL_DATABASE_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.POSTGRES_URL,
    process.env.DATABASE_URL_PRISMA_DATABASE_URL,
    process.env.PRISMA_DATABASE_URL,
  ].filter((v): v is string => Boolean(v && v.trim() && !isLocalhostUrl(v)));
  const resolvedDb =
    candidates.find((v) => v.startsWith('postgres://') || v.startsWith('postgresql://')) ??
    candidates[0];
  if (resolvedDb) {
    process.env.DATABASE_URL = resolvedDb;
  }
}

if (process.env.VERCEL && vercelOrigin) {
  if (isLocalhostUrl(process.env.APP_URL)) process.env.APP_URL = vercelOrigin;
  if (isLocalhostUrl(process.env.API_URL)) process.env.API_URL = vercelOrigin;
  if (isLocalhostUrl(process.env.GOOGLE_CALLBACK_URL)) {
    process.env.GOOGLE_CALLBACK_URL = `${vercelOrigin}/api/v1/auth/google/callback`;
  }
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().url().default(vercelOrigin || 'http://localhost:5173'),
  API_URL: z.string().url().default(vercelOrigin || 'http://localhost:4000'),
  CORS_ORIGINS: z.string().default(vercelOrigin || 'http://localhost:5173'),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z
    .string()
    .optional()
    .default(`${vercelOrigin || 'http://localhost:4000'}/api/v1/auth/google/callback`),
  STRIPE_SECRET_KEY: z.string().optional().default(''),
  STRIPE_WEBHOOK_SECRET: z.string().optional().default(''),
  STRIPE_PRO_MONTHLY_PRICE_ID: z.string().optional().default(''),
  STRIPE_PRO_ANNUAL_PRICE_ID: z.string().optional().default(''),
  STRIPE_BUSINESS_MONTHLY_PRICE_ID: z.string().optional().default(''),
  STRIPE_BUSINESS_ANNUAL_PRICE_ID: z.string().optional().default(''),
  OPENAI_API_KEY: z.string().optional().default(''),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  GOOGLE_MAPS_API_KEY: z.string().optional().default(''),
  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: z.string().optional().default('false'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('LocalBook <noreply@localbook.app>'),
  MAX_UPLOAD_SIZE_MB: z.coerce.number().positive().default(5),
  UPLOAD_DIR: z.string().default('uploads'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const corsOrigins = Array.from(
  new Set([
    ...env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
    ...(env.APP_URL ? [env.APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ]),
);
