import pg from "pg";

const { Pool } = pg;

// PostgreSQL is used when DATABASE_URL is set. Without it the API runs on an
// in-memory store so a fresh clone works end-to-end for local development;
// data then resets on restart (a warning is logged at startup).
export let dbEnabled = Boolean(process.env.DATABASE_URL);

const intEnv = (name, fallback) => {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

// Pool sizing is the main DB scaling knob: total connections across all app
// instances (instances x DB_POOL_MAX) must stay under PostgreSQL's
// max_connections, or front the database with PgBouncer — see docs/SCALING.md.
const poolConfig = () => {
  const url = process.env.DATABASE_URL;
  const wantsSsl =
    process.env.DATABASE_SSL === "true" || /sslmode=(require|verify-ca|verify-full)/.test(url);
  return {
    connectionString: url,
    max: intEnv("DB_POOL_MAX", 10),
    idleTimeoutMillis: intEnv("DB_IDLE_TIMEOUT_MS", 30_000),
    connectionTimeoutMillis: intEnv("DB_CONNECTION_TIMEOUT_MS", 5_000),
    // Kill runaway queries server-side instead of letting them pin a client.
    statement_timeout: intEnv("DB_STATEMENT_TIMEOUT_MS", 15_000),
    application_name: process.env.DB_APPLICATION_NAME || "intellicode-hub",
    ...(wantsSsl
      ? { ssl: { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" } }
      : {}),
  };
};

export let pool = dbEnabled ? new Pool(poolConfig()) : null;

// A pool-level error (e.g. the DB restarting) must not crash the process;
// idle clients are evicted and replaced on the next query.
pool?.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err.message || err);
});

export const closeDb = async () => {
  if (pool) await pool.end();
};

export const query = (text, params) => pool.query(text, params);

// Test seam: lets the test suite point the exact production SQL/model layer
// at an in-memory PostgreSQL emulation (pg-mem) without a live database.
// Never called by application code; production still uses DATABASE_URL above.
export const setPoolForTests = (customPool) => {
  pool = customPool;
  dbEnabled = Boolean(customPool);
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT,
  google_id TEXT UNIQUE,
  provider TEXT NOT NULL DEFAULT 'local',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  files JSONB NOT NULL DEFAULT '[]'::jsonb,
  published BOOLEAN NOT NULL DEFAULT false,
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Hot paths: owner listing (owner_id, newest first) and the public feed.
CREATE INDEX IF NOT EXISTS projects_owner_updated_idx
  ON projects (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS projects_public_updated_idx
  ON projects (updated_at DESC) WHERE published = true;
`;

export const initDb = async () => {
  if (!dbEnabled) {
    console.warn(
      "⚠️  DATABASE_URL not set — using in-memory store (data resets on restart). " +
        "Set DATABASE_URL in backend/.env for PostgreSQL persistence."
    );
    return;
  }
  await pool.query(SCHEMA);
  console.log("✅ PostgreSQL connected, schema ready");
};
