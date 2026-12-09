import pkg from 'pg';
import type { Pool as PgPool } from 'pg';

const { Pool } = pkg;

function normalizeEnvSecret(value?: string): string | undefined {
  if (!value) return undefined;
  let trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  return trimmed || undefined;
}

const rawConnectionString = normalizeEnvSecret(process.env.DATABASE_URL);

function isPlaceholderConnectionString(uri?: string): boolean {
  if (!uri) return true;
  return (
    uri.includes('[PROJECT_REF]') ||
    uri.includes('[PASSWORD]') ||
    uri.includes('[REGION]') ||
    uri.includes('username:password') ||
    uri === 'MY_DATABASE_URL'
  );
}

function validatePostgresUri(uri?: string): { valid: boolean; reason?: string } {
  if (!uri || isPlaceholderConnectionString(uri)) {
    return {
      valid: false,
      reason: 'DATABASE_URL is not configured in server environment secrets.',
    };
  }
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
      return {
        valid: false,
        reason: `DATABASE_URL must use postgres:// or postgresql:// protocol (got ${parsed.protocol}).`,
      };
    }
    const afterProto = uri.slice(parsed.protocol.length);
    if (!afterProto.startsWith('//') || afterProto.startsWith('///')) {
      return {
        valid: false,
        reason:
          'DATABASE_URL is malformed: expected "postgresql://user:password@host:5432/postgres" with "//" after the protocol.',
      };
    }
    if (!parsed.hostname || parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return {
        valid: false,
        reason:
          'DATABASE_URL points to an empty or local host. Please verify the Supabase Session Pooler URI in Settings > Secrets.',
      };
    }
    if (!parsed.username || !parsed.password) {
      return {
        valid: false,
        reason:
          'DATABASE_URL is missing username or password delimiters (expected "user:password@host").',
      };
    }
    return { valid: true };
  } catch {
    return {
      valid: false,
      reason: 'DATABASE_URL is malformed and could not be parsed as a PostgreSQL URI.',
    };
  }
}

const uriValidation = validatePostgresUri(rawConnectionString);

export function isDatabaseConfigured(): boolean {
  return Boolean(rawConnectionString && !isPlaceholderConnectionString(rawConnectionString));
}

export function isDatabaseUriValid(): boolean {
  return uriValidation.valid;
}

export const pool: PgPool | null = uriValidation.valid
  ? new Pool({
      connectionString: rawConnectionString,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 15,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    })
  : null;

let lastDbError: string | null = uriValidation.valid ? null : (uriValidation.reason ?? null);

export function sanitizeDbError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  return raw
    .replace(/postgre(s|sql):\/\/[^@]+@/gi, 'postgresql://[REDACTED]@')
    .replace(
      /password\s+authentication\s+failed\s+for\s+user\s+"[^"]+"/gi,
      'password authentication failed for user "[REDACTED]"'
    )
    .replace(/getaddrinfo\s+ENOTFOUND\s+\S+/gi, 'getaddrinfo ENOTFOUND [REDACTED_HOST]');
}

export function getLastDbError(): string | null {
  return lastDbError;
}

if (pool) {
  pool.on('error', (err) => {
    const sanitizedMsg = sanitizeDbError(err);
    lastDbError = sanitizedMsg;
    console.error(`Supabase PostgreSQL Pool Error: ${sanitizedMsg}`);
  });
}

export async function connectDB(): Promise<boolean> {
  if (!pool) {
    console.warn(
      `${lastDbError || 'DATABASE_URL is not configured.'} Starting server without an active database connection; database-backed endpoints will return 503 until DATABASE_URL is properly configured.`
    );
    return false;
  }

  try {
    const client = await pool.connect();
    try {
      await client.query('SELECT 1 AS ok');
      const res = await client.query<{ db_user: string; database_name: string }>(
        'SELECT current_user AS db_user, current_database() AS database_name'
      );
      const dbUser = res.rows[0]?.db_user;
      const dbName = res.rows[0]?.database_name;
      lastDbError = null;
      console.log(
        `Supabase PostgreSQL Connected successfully as user: ${dbUser} on database: ${dbName}`
      );

      if (dbUser === 'postgres') {
        console.warn(
          'WARNING: Connected as postgres administrator account. Runtime backend should connect using codebreakers_app.[PROJECT_REF].'
        );
      }

      // Safe, non-destructive additive column ensure for Phase 4/5 extended accessibility & registration profile fields
      try {
        await client.query(
          `ALTER TABLE accessibility_preferences
           ADD COLUMN IF NOT EXISTS extended_preferences JSONB NOT NULL DEFAULT '{}'::jsonb`
        );
        await client.query(
          `ALTER TABLE users
           ADD COLUMN IF NOT EXISTS educational_background VARCHAR(64),
           ADD COLUMN IF NOT EXISTS other_background VARCHAR(160),
           ADD COLUMN IF NOT EXISTS programming_experience VARCHAR(64),
           ADD COLUMN IF NOT EXISTS previously_studied_topics JSONB NOT NULL DEFAULT '[]'::jsonb`
        );
      } catch {
        // Non-owner runtime roles (e.g. codebreakers_app) cleanly skip DDL; migration SQL is provided in server/migrations/
      }
      return true;
    } finally {
      client.release();
    }
  } catch (error: unknown) {
    const sanitizedMsg = sanitizeDbError(error);
    lastDbError = sanitizedMsg;
    console.error(`Supabase PostgreSQL Connection Failed: ${sanitizedMsg}`);
    return false;
  }
}
