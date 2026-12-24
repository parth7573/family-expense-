import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  MONGODB_URI: z.string().min(1),
  FIREBASE_PROJECT_ID: z.string().min(1),
  FIREBASE_CLIENT_EMAIL: z.string().email(),
  FIREBASE_PRIVATE_KEY: z.string().min(1),
  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  CORS_ORIGIN: z.string().optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),
  PUSH_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment configuration:', parsedEnv.error.flatten().fieldErrors);
  throw new Error('Environment validation failed. Check apps/backend/.env.');
}

const corsOrigin = parsedEnv.data.CORS_ORIGIN ?? 'http://localhost:8081';
const corsOrigins = corsOrigin.split(',').map((origin) => origin.trim()).filter(Boolean);
if (
  parsedEnv.data.NODE_ENV === 'production' &&
  (!parsedEnv.data.CORS_ORIGIN ||
    corsOrigins.length === 0 ||
    corsOrigins.some((origin) => origin === '*' || origin.includes('*')))
) {
  throw new Error('Production requires explicit, non-wildcard CORS_ORIGIN values.');
}

export const env = {
  ...parsedEnv.data,
  CORS_ORIGIN: corsOrigin,
  FIREBASE_PRIVATE_KEY: parsedEnv.data.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  CORS_ORIGINS: corsOrigins,
};
