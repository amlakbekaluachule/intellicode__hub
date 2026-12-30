// Input-validation regression tests: boots the real Express app in
// in-memory mode and drives malformed JSON bodies at it over HTTP.
// Each case used to produce a 500 (or worse — a process crash) or be
// silently accepted; all must now be clean 400s and the server must
// stay alive afterwards.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

delete process.env.DATABASE_URL;
delete process.env.OPENAI_API_KEY;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
process.env.JWT_SECRET = "test-secret-for-input-validation";
process.env.FRONTEND_URL = "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { initDb } = await import("../src/config/db.js");

let server;
let base;
let token;

const req = async (path, { method = "GET", body, auth } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* plain text */
  }
  return { status: res.status, json };
};

before(async () => {
  await initDb();
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const reg = await req("/auth/register", {
    method: "POST",
    body: { name: "Val Idation", email: "val@example.com", password: "correct-horse-8" },
  });
  assert.equal(reg.status, 201);
  token = reg.json.token;
});

after(() => server?.close());

test("POST /ai/explain with a non-string code is a 400, not a process crash", async () => {
  for (const body of [{ code: 42 }, { code: { nested: true } }, { code: ["x"] }, { prompt: 42 }]) {
    const { status, json } = await req("/ai/explain", { method: "POST", auth: token, body });
    assert.equal(status, 400, JSON.stringify(body));
    assert.ok(json.error);
  }
  const complete = await req("/ai/complete", {
    method: "POST", auth: token, body: { code: 42 },
  });
  assert.equal(complete.status, 400);
  // The process survived: a well-formed request still succeeds.
  const ok = await req("/ai/explain", {
    method: "POST", auth: token, body: { code: "const x = 1;" },
  });
  assert.equal(ok.status, 200);
  assert.ok(ok.json.explanation);
});

test("register rejects non-string fields and malformed emails with 400", async () => {
  const cases = [
    { name: "Num Mail", email: 42, password: "correct-horse-8" },
    { name: "Num Pass", email: "numpass@example.com", password: 12345678 },
    { name: 42, email: "numname@example.com", password: "correct-horse-8" },
    { name: "Bad Mail", email: "not-an-email", password: "correct-horse-8" },
    { name: "Bad Mail", email: "missing@tld", password: "correct-horse-8" },
    { name: "Bad Mail", email: "spaces in@example.com", password: "correct-horse-8" },
    { name: "   ", email: "blankname@example.com", password: "correct-horse-8" },
  ];
  for (const body of cases) {
    const { status, json } = await req("/auth/register", { method: "POST", body });
    assert.equal(status, 400, JSON.stringify(body));
    assert.ok(json.error);
    assert.doesNotMatch(json.error, /toLowerCase|scrypt|internal/i);
  }
  // None of the rejected registrations created an account.
  const login = await req("/auth/login", {
    method: "POST",
    body: { email: "numpass@example.com", password: "12345678" },
  });
  assert.equal(login.status, 401);
});

test("login rejects non-string fields with 400 instead of 500", async () => {
  const { status } = await req("/auth/login", {
    method: "POST",
    body: { email: "val@example.com", password: 12345678 },
  });
  assert.equal(status, 400);
});

test("POST /projects validates the files shape", async () => {
  const bad = [
    { name: "P", files: "index.js" },
    { name: "P", files: { name: "index.js", content: "x" } },
    { name: "P", files: [null] },
    { name: "P", files: ["index.js"] },
    { name: "P", files: [{ name: 5, content: "x" }] },
    { name: "P", files: [{ name: "  ", content: "x" }] },
    { name: "P", files: [{ name: "a.js" }] },
    { name: "P", files: [{ name: "a.js", content: 42 }] },
    { name: 42 },
    { name: "P", description: 42 },
  ];
  for (const body of bad) {
    const { status, json } = await req("/projects", { method: "POST", auth: token, body });
    assert.equal(status, 400, JSON.stringify(body));
    assert.ok(json.error);
  }
  const good = await req("/projects", {
    method: "POST",
    auth: token,
    body: { name: "Valid", files: [{ name: "a.js", content: "let a = 1;\n" }] },
  });
  assert.equal(good.status, 201);
  assert.deepEqual(good.json.project.files, [{ name: "a.js", content: "let a = 1;\n" }]);

  // The update path applies the same shape check.
  const badUpdate = await req(`/projects/${good.json.project.id}`, {
    method: "PUT",
    auth: token,
    body: { files: [{ name: "a.js", content: null }] },
  });
  assert.equal(badUpdate.status, 400);
});
