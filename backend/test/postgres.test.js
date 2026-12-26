// PostgreSQL SQL-layer test without a live database: pg-mem emulates
// PostgreSQL in-process, and setPoolForTests points the exact production
// model/SQL code (schema creation, parameterized queries, JSONB, JOINs,
// RETURNING) at it. The production path is unchanged — with DATABASE_URL
// set, server.js uses a real `pg` Pool against the same code.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { newDb } from "pg-mem";

delete process.env.DATABASE_URL;
delete process.env.OPENAI_API_KEY;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
process.env.JWT_SECRET = "test-only-secret";
process.env.FRONTEND_URL = "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { initDb, setPoolForTests } = await import("../src/config/db.js");
const { findOrCreateGoogleUser, findUserByEmail } = await import(
  "../src/models/user.model.js"
);

let server;
let base;
let token;
let projectId;

const req = async (path, { method = "GET", body, auth } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, json: await res.json().catch(() => null) };
};

before(async () => {
  const mem = newDb();
  const { Pool } = mem.adapters.createPg();
  setPoolForTests(new Pool());
  await initDb(); // runs the production CREATE TABLE schema on pg-mem
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server?.close());

test("health reports postgresql mode", async () => {
  const { status, json } = await req("/health");
  assert.equal(status, 200);
  assert.equal(json.database, "postgresql");
});

test("register/login/me run on SQL", async () => {
  const registered = await req("/auth/register", {
    method: "POST",
    body: { name: "Alan Turing", email: "Alan@Example.com", password: "enigma-1939-x" },
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.json.user.email, "alan@example.com");
  assert.ok(Number.isInteger(registered.json.user.id));
  token = registered.json.token;

  const duplicate = await req("/auth/register", {
    method: "POST",
    body: { name: "Alan Again", email: "alan@example.com", password: "enigma-1939-x" },
  });
  assert.equal(duplicate.status, 409);

  const wrong = await req("/auth/login", {
    method: "POST",
    body: { email: "alan@example.com", password: "wrong-password" },
  });
  assert.equal(wrong.status, 401);

  const login = await req("/auth/login", {
    method: "POST",
    body: { email: "alan@example.com", password: "enigma-1939-x" },
  });
  assert.equal(login.status, 200);
  token = login.json.token;

  const me = await req("/auth/me", { auth: token });
  assert.equal(me.status, 200);
  assert.equal(me.json.user.name, "Alan Turing");
});

test("project CRUD + JSONB files + publish/public JOIN run on SQL", async () => {
  const created = await req("/projects", {
    method: "POST",
    auth: token,
    body: { name: "Turing Machine", description: "Universal computation" },
  });
  assert.equal(created.status, 201);
  assert.equal(created.json.project.published, false);
  assert.ok(created.json.project.files.length >= 1);
  projectId = created.json.project.id;

  const files = [
    { name: "machine.js", content: "export const step = (tape) => tape;\n" },
    { name: "README.md", content: "# Turing Machine\n" },
  ];
  const updated = await req(`/projects/${projectId}`, {
    method: "PUT",
    auth: token,
    body: { files, description: "Universal computation, v2" },
  });
  assert.equal(updated.status, 200);
  assert.deepEqual(updated.json.project.files, files);
  assert.equal(updated.json.project.description, "Universal computation, v2");
  // COALESCE update: untouched name survives a partial update.
  assert.equal(updated.json.project.name, "Turing Machine");

  const list = await req("/projects", { auth: token });
  assert.equal(list.json.projects.length, 1);

  const published = await req(`/projects/${projectId}/publish`, {
    method: "POST",
    auth: token,
    body: {},
  });
  assert.equal(published.json.project.published, true);

  const pub = await req("/projects/public");
  assert.equal(pub.json.projects.length, 1);
  assert.equal(pub.json.projects[0].ownerName, "Alan Turing");
  assert.deepEqual(pub.json.projects[0].files, files);
});

test("owner scoping is enforced in SQL", async () => {
  const other = await req("/auth/register", {
    method: "POST",
    body: { name: "Edsger Dijkstra", email: "edsger@example.com", password: "goto-harmful-68" },
  });
  const otherToken = other.json.token;
  assert.equal((await req(`/projects/${projectId}`, { auth: otherToken })).status, 404);
  assert.equal(
    (await req(`/projects/${projectId}`, { method: "DELETE", auth: otherToken })).status,
    404
  );
});

test("Google user provisioning (find-or-create + email linking) runs on SQL", async () => {
  // First Google sign-in creates the account (the passport strategy's job).
  const created = await findOrCreateGoogleUser({
    googleId: "google-sub-123",
    name: "Katherine Johnson",
    email: "Katherine@Example.com",
  });
  assert.equal(created.provider, "google");
  assert.equal(created.email, "katherine@example.com");

  // Repeat sign-in returns the same row, not a duplicate.
  const again = await findOrCreateGoogleUser({
    googleId: "google-sub-123",
    name: "Katherine Johnson",
    email: "katherine@example.com",
  });
  assert.equal(again.id, created.id);

  // Google sign-in matching an existing local account links google_id to it.
  const linked = await findOrCreateGoogleUser({
    googleId: "google-sub-alan",
    name: "Alan Turing",
    email: "alan@example.com",
  });
  const alan = await findUserByEmail("alan@example.com");
  assert.equal(linked.id, alan.id);
  assert.equal(alan.googleId, "google-sub-alan");
  assert.equal(alan.provider, "local");
});

test("delete removes the row", async () => {
  assert.equal(
    (await req(`/projects/${projectId}`, { method: "DELETE", auth: token })).status,
    200
  );
  assert.equal((await req(`/projects/${projectId}`, { auth: token })).status, 404);
  assert.equal((await req("/projects/public")).json.projects.length, 0);
});
