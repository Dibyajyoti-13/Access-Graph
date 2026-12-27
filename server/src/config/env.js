import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/accessgraph'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(20 * 1024 * 1024).default(5 * 1024 * 1024),
  READ_ONLY_DEMO: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => v === true || String(v).toLowerCase() === 'true')
});

export function loadEnv(overrides = {}) {
  const parsed = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    PORT: process.env.PORT,
    MONGODB_URI: process.env.MONGODB_URI,
    CLIENT_ORIGIN: process.env.CLIENT_ORIGIN,
    MAX_UPLOAD_BYTES: process.env.MAX_UPLOAD_BYTES,
    READ_ONLY_DEMO: process.env.READ_ONLY_DEMO,
    ...overrides
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return parsed.data;
}
