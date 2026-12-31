import { z } from 'zod';

/** Optional setting: an empty value (as Docker Compose passes unset ones) counts as absent. */
const optionalText = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Postgres connection string. Without it the server uses an embedded PGlite database (dev only). */
  DATABASE_URL: z.string().optional(),
  /** Directory for the embedded PGlite database; "memory" keeps it in memory. */
  PGLITE_DIR: z.string().default('.data/pglite'),
  /** Redis connection string. Without it live match state is kept in process memory (single instance). */
  REDIS_URL: z.string().optional(),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters'),
  /** Public URL of this server. */
  BETTER_AUTH_URL: z.url().default('http://localhost:3000'),
  /** Origin of the web app (CORS + trusted origin for auth). Comma-separated for several. */
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  /** Allow MCP clients to register themselves (Dynamic Client Registration). */
  MCP_ALLOW_DCR: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  /** Tool calls allowed per agent per minute. */
  MCP_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(240),
  /** Delay before the server bot plays, so humans can follow the table. */
  BOT_DELAY_MS: z.coerce.number().int().min(0).default(700),
  /** How long the house AI waits before each move, so its DT can give an order. */
  HOUSE_AI_THINK_MS: z.coerce.number().int().min(0).default(6000),
  /** "Continue with Google" (OAuth client from Google Cloud). Both are needed to enable it. */
  GOOGLE_CLIENT_ID: optionalText,
  GOOGLE_CLIENT_SECRET: optionalText,
  /** Accounts that can open the site statistics at /admin. Comma-separated emails. */
  ADMIN_EMAILS: optionalText,
  /**
   * Directory with the built web app (apps/web/dist). When set, the server also
   * serves the SPA, so web, API, MCP and websockets share one origin.
   */
  WEB_DIST: z.string().optional(),
  /**
   * Shared secret that the CDN (CloudFront) sends as `X-Origin-Secret`. When set,
   * requests without it are rejected, so nobody can bypass the WAF by hitting
   * the server's IP directly. Health checks on /api/health stay open.
   */
  ORIGIN_SECRET: z.string().min(16).optional(),
  /** The commit this image was built from. Set by the image itself. */
  MENDUCH_VERSION: optionalText,
  /** Run database migrations on startup. */
  MIGRATE_ON_START: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment:\n${issues.join('\n')}`);
  }
  if (parsed.data.NODE_ENV === 'production' && !parsed.data.DATABASE_URL) {
    throw new Error('DATABASE_URL is required in production');
  }
  return parsed.data;
}

export function webOrigins(env: Env): string[] {
  return env.WEB_ORIGIN.split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

/** Emails (lowercase) of the accounts allowed to see the site statistics. */
export function adminEmails(env: Env): Set<string> {
  return new Set(
    (env.ADMIN_EMAILS ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}
