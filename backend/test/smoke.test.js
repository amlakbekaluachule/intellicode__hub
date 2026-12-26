// End-to-end smoke test: boots the real Express app in in-memory mode
// (no DATABASE_URL, no Google OAuth, no OpenAI key) and drives it over HTTP.
// This is the testable equivalent of the external-service paths: email/
// password auth stands in for Google OAuth, and the local AI fallback stands
// in for OpenAI. Run with `npm test` from backend/.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

// Force the zero-config mode before any app module reads process.env.
delete process.env.DATABASE_URL;
delete process.env.OPENAI_API_KEY;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
process.env.JWT_SECRET = "test-only-secret";
process.env.FRONTEND_URL = "http://localhost:5173";

const { default: app } = await import("../src/app.js");
const { initDb } = await import("../src/config/db.js");

let server;
let base;
let token;
let projectId;

const req = async (path, { method = "GET", body, auth, redirect } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    redirect,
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
    /* redirects / plain text */
  }
  return { status: res.status, json, headers: res.headers };
};

before(async () => {
  await initDb();
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server?.close());

test("health reports in-memory mode and unconfigured externals", async () => {
  const { status, json } = await req("/health");
  assert.equal(status, 200);
  assert.equal(json.status, "OK");
  assert.equal(json.database, "in-memory");
  assert.equal(json.googleOAuth, false);
  assert.equal(json.ai, "local-fallback");
});

test("unknown route is a JSON 404", async () => {
  const { status, json } = await req("/no-such-route");
  assert.equal(status, 404);
  assert.ok(json.error);
});

test("protected routes reject missing and invalid tokens", async () => {
  for (const [path, method] of [
    ["/auth/me", "GET"],
    ["/projects", "GET"],
    ["/ai/explain", "POST"],
    ["/ai/complete", "POST"],
  ]) {
    const body = method === "GET" ? undefined : {};
    assert.equal((await req(path, { method, body })).status, 401, path);
    assert.equal(
      (await req(path, { method, body, auth: "not-a-real-token" })).status,
      401,
      `${path} with bad token`
    );
  }
});

test("register validates input", async () => {
  assert.equal((await req("/auth/register", { method: "POST", body: {} })).status, 400);
  const short = await req("/auth/register", {
    method: "POST",
    body: { name: "Ada", email: "ada@example.com", password: "short" },
  });
  assert.equal(short.status, 400);
});

test("register issues a JWT and never leaks the password hash", async () => {
  const { status, json } = await req("/auth/register", {
    method: "POST",
    body: { name: "Ada Lovelace", email: "Ada@Example.com", password: "correct-horse-8" },
  });
  assert.equal(status, 201);
  assert.ok(json.token);
  assert.equal(json.user.email, "ada@example.com");
  assert.equal(json.user.passwordHash, undefined);
  token = json.token;
});

test("duplicate registration is a 409, case-insensitively", async () => {
  const { status } = await req("/auth/register", {
    method: "POST",
    body: { name: "Ada Again", email: "ADA@example.com", password: "correct-horse-8" },
  });
  assert.equal(status, 409);
});

test("login rejects wrong password and accepts the right one", async () => {
  const wrong = await req("/auth/login", {
    method: "POST",
    body: { email: "ada@example.com", password: "wrong-password" },
  });
  assert.equal(wrong.status, 401);

  const missing = await req("/auth/login", { method: "POST", body: {} });
  assert.equal(missing.status, 400);

  const ok = await req("/auth/login", {
    method: "POST",
    body: { email: "ada@example.com", password: "correct-horse-8" },
  });
  assert.equal(ok.status, 200);
  assert.ok(ok.json.token);
  token = ok.json.token;
});

test("GET /auth/me returns the signed-in user", async () => {
  const { status, json } = await req("/auth/me", { auth: token });
  assert.equal(status, 200);
  assert.equal(json.user.name, "Ada Lovelace");
});

test("project create validates and applies default files", async () => {
  assert.equal(
    (await req("/projects", { method: "POST", auth: token, body: {} })).status,
    400
  );
  const { status, json } = await req("/projects", {
    method: "POST",
    auth: token,
    body: { name: "Analytical Engine", description: "Notes on the engine" },
  });
  assert.equal(status, 201);
  assert.equal(json.project.published, false);
  assert.ok(json.project.files.length >= 1);
  projectId = json.project.id;
});

test("project list/get/update round-trips editor files", async () => {
  const list = await req("/projects", { auth: token });
  assert.equal(list.status, 200);
  assert.equal(list.json.projects.length, 1);

  const files = [{ name: "index.js", content: "console.log('hello');\n" }];
  const updated = await req(`/projects/${projectId}`, {
    method: "PUT",
    auth: token,
    body: { name: "Analytical Engine v2", files },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.project.name, "Analytical Engine v2");
  assert.deepEqual(updated.json.project.files, files);

  const badFiles = await req(`/projects/${projectId}`, {
    method: "PUT",
    auth: token,
    body: { files: "not-an-array" },
  });
  assert.equal(badFiles.status, 400);

  const got = await req(`/projects/${projectId}`, { auth: token });
  assert.equal(got.status, 200);
  assert.deepEqual(got.json.project.files, files);
});

test("projects are owner-scoped", async () => {
  const other = await req("/auth/register", {
    method: "POST",
    body: { name: "Grace Hopper", email: "grace@example.com", password: "compiler-1944" },
  });
  const otherToken = other.json.token;
  assert.equal((await req(`/projects/${projectId}`, { auth: otherToken })).status, 404);
  assert.equal(
    (await req(`/projects/${projectId}`, { method: "PUT", auth: otherToken, body: { name: "x" } })).status,
    404
  );
  assert.equal(
    (await req(`/projects/${projectId}`, { method: "DELETE", auth: otherToken })).status,
    404
  );
  const otherList = await req("/projects", { auth: otherToken });
  assert.equal(otherList.json.projects.length, 0);
});

test("publish exposes the project publicly with ownerName; unpublish hides it", async () => {
  const beforePublish = await req("/projects/public");
  assert.equal(beforePublish.json.projects.length, 0);

  const published = await req(`/projects/${projectId}/publish`, {
    method: "POST",
    auth: token,
    body: {},
  });
  assert.equal(published.status, 200);
  assert.equal(published.json.project.published, true);

  const pub = await req("/projects/public");
  assert.equal(pub.status, 200);
  assert.equal(pub.json.projects.length, 1);
  assert.equal(pub.json.projects[0].ownerName, "Ada Lovelace");

  await req(`/projects/${projectId}/publish`, {
    method: "POST",
    auth: token,
    body: { published: false },
  });
  assert.equal((await req("/projects/public")).json.projects.length, 0);
});

test("AI explain/complete use the local fallback without an OpenAI key", async () => {
  const explain = await req("/ai/explain", {
    method: "POST",
    auth: token,
    body: { code: "function add(a, b) {\n  return a + b;\n}\n" },
  });
  assert.equal(explain.status, 200);
  assert.match(explain.json.explanation, /function definition/);
  assert.match(explain.json.explanation, /OPENAI_API_KEY/);

  const complete = await req("/ai/complete", {
    method: "POST",
    auth: token,
    body: { code: "const x = 1;" },
  });
  assert.equal(complete.status, 200);
  assert.match(complete.json.completion, /const x = 1;/);

  assert.equal(
    (await req("/ai/explain", { method: "POST", auth: token, body: { code: "  " } })).status,
    400
  );
});

test("Google OAuth degrades to a clear redirect when unconfigured", async () => {
  for (const path of ["/auth/google", "/auth/google/callback", "/auth/google/failure"]) {
    const { status, headers } = await req(path, { redirect: "manual" });
    assert.equal(status, 302, path);
    assert.match(headers.get("location"), /\/login\?error=google_not_configured/);
  }
});

test("logout succeeds and delete removes the project", async () => {
  assert.equal((await req("/auth/logout", { method: "POST", body: {} })).status, 200);

  assert.equal(
    (await req(`/projects/${projectId}`, { method: "DELETE", auth: token })).status,
    200
  );
  assert.equal((await req(`/projects/${projectId}`, { auth: token })).status, 404);
  assert.equal(
    (await req(`/projects/${projectId}`, { method: "DELETE", auth: token })).status,
    404
  );
});
