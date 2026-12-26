import { dbEnabled, query } from "../config/db.js";

// User store: PostgreSQL when DATABASE_URL is set, in-memory otherwise.
const memoryUsers = [];
let nextId = 1;

const toUser = (row) =>
  row && {
    id: row.id,
    name: row.name,
    email: row.email,
    provider: row.provider,
    passwordHash: row.password_hash ?? row.passwordHash ?? null,
    googleId: row.google_id ?? row.googleId ?? null,
  };

export const publicUser = (user) =>
  user && { id: user.id, name: user.name, email: user.email, provider: user.provider };

export const findUserByEmail = async (email) => {
  const normalized = email.toLowerCase();
  if (!dbEnabled) return toUser(memoryUsers.find((u) => u.email === normalized)) || null;
  const { rows } = await query("SELECT * FROM users WHERE email = $1", [normalized]);
  return toUser(rows[0]) || null;
};

export const findUserById = async (id) => {
  if (!dbEnabled) return toUser(memoryUsers.find((u) => u.id === Number(id))) || null;
  const { rows } = await query("SELECT * FROM users WHERE id = $1", [id]);
  return toUser(rows[0]) || null;
};

export const createUser = async ({ name, email, passwordHash = null, googleId = null, provider = "local" }) => {
  const normalized = email.toLowerCase();
  if (!dbEnabled) {
    const user = { id: nextId++, name, email: normalized, passwordHash, googleId, provider };
    memoryUsers.push(user);
    return toUser(user);
  }
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, google_id, provider)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [name, normalized, passwordHash, googleId, provider]
  );
  return toUser(rows[0]);
};

export const findOrCreateGoogleUser = async ({ googleId, name, email }) => {
  if (!dbEnabled) {
    const existing =
      memoryUsers.find((u) => u.googleId === googleId) ||
      memoryUsers.find((u) => u.email === email.toLowerCase());
    if (existing) {
      existing.googleId = existing.googleId || googleId;
      return toUser(existing);
    }
    return createUser({ name, email, googleId, provider: "google" });
  }
  const { rows } = await query(
    "SELECT * FROM users WHERE google_id = $1 OR email = $2 LIMIT 1",
    [googleId, email.toLowerCase()]
  );
  if (rows[0]) {
    if (!rows[0].google_id) {
      await query("UPDATE users SET google_id = $1 WHERE id = $2", [googleId, rows[0].id]);
    }
    return toUser(rows[0]);
  }
  return createUser({ name, email, googleId, provider: "google" });
};
