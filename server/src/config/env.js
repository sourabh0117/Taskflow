import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  MONGODB_URI: z
    .string({ error: 'is required' })
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://')
    .refine((uri) => !/[<>]/.test(uri), 'still contains <placeholder> values'),
  JWT_SECRET: z
    .string({ error: 'is required' })
    .min(32, 'must be at least 32 characters')
    .refine((value) => !/[<>]/.test(value), 'still contains <placeholder> values'),
  JWT_EXPIRES_IN_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
});

/** Pure validator, so it can be tested without touching process.env. */
export function parseEnv(source) {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    // Report variable names and rules only; values may be secrets.
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }

  return Object.freeze(result.data);
}

/** Loads server/.env (if present) regardless of the current working directory. */
export function loadEnv() {
  try {
    // Built into Node; variables already set in the shell take precedence.
    process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch (error) {
    // A missing file is normal in production, where the host injects variables.
    if (error.code !== 'ENOENT') throw error;
  }

  return parseEnv(process.env);
}
