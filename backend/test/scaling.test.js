// Scaling/hardening behaviour: security headers, request IDs, rate
// limiting, pagination, readiness. Boots the real app in in-memory mode.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

delete process.env.DATABASE_URL;
delete process.env.OPENAI_API_KEY;
delete process.env.GOOGLE_CLIENT_ID;
delete process.env.GOOGLE_CLIENT_SECRET;
process.env.JWT_SECRET = "scaling-test-secret";
process.env.FRONTEND_URL = "http://localhost:5173";
process.env.LOG_REQUESTS = "false";

const { default: app } = await import("../src/app.js");
const { initDb } = await import("../src/config/db.js");
const { rateLimit } = await import("../src/middleware/security.js");

let server;
let base;
let token;

const req = async (path, { method = "GET", body, auth, headers = {} } = {}) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* plain text */ }
  return { status: res.status, json, headers: res.headers };
};

before(async () => {
  await initDb();
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  const reg = await req("/auth/register", {
    method: "POST",
    body: { name: "Scale Tester", email: "scale@example.com", password: "correct-horse-8" },
  });
  token = reg.json.token;
  for (let i = 1; i <= 3; i += 1) {
    await req("/projects", { method: "POST", auth: token, body: { name: `P${i}` } });
  }
});

after(() => server?.close());

test("security headers are set and X-Powered-By is gone", async () => {
  const { headers } = await req("/health");
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.match(headers.get("content-security-policy"), /default-src 'none'/);
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  assert.equal(headers.get("x-powered-by"), null);
});

test("request IDs are generated and sane client IDs are echoed", async () => {
  const generated = await req("/health");
  assert.match(generated.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
  assert.equal(generated.json.requestId, generated.headers.get("x-request-id"));

  const echoed = await req("/health", { headers: { "X-Request-Id": "trace-abc_123" } });
  assert.equal(echoed.headers.get("x-request-id"), "trace-abc_123");

  const hostile = await req("/health", { headers: { "X-Request-Id": "bad id with spaces!" } });
  assert.notEqual(hostile.headers.get("x-request-id"), "bad id with spaces!");
});

test("readiness endpoint reports the in-memory store", async () => {
  const { status, json } = await req("/health/ready");
  assert.equal(status, 200);
  assert.deepEqual(json, { status: "ready", database: "in-memory" });
});

test("project listing paginates with total/hasMore metadata", async () => {
  const first = await req("/projects?limit=2&offset=0", { auth: token });
  assert.equal(first.json.projects.length, 2);
  assert.deepEqual(first.json.pagination, { limit: 2, offset: 0, total: 3, hasMore: true });

  const rest = await req("/projects?limit=2&offset=2", { auth: token });
  assert.equal(rest.json.projects.length, 1);
  assert.equal(rest.json.pagination.hasMore, false);

  // Out-of-range params are clamped, not errors; no params = old behaviour.
  const clamped = await req("/projects?limit=9999&offset=-5", { auth: token });
  assert.equal(clamped.json.pagination.limit, 100);
  assert.equal(clamped.json.pagination.offset, 0);
  const plain = await req("/projects", { auth: token });
  assert.equal(plain.json.projects.length, 3);
});

test("public feed is cacheable and paginated", async () => {
  const { headers, json } = await req("/projects/public?limit=1");
  assert.match(headers.get("cache-control"), /public, max-age=30/);
  assert.equal(json.pagination.limit, 1);
});

test("rate limiter allows up to max, then 429s with Retry-After", () => {
  const limiter = rateLimit({ name: "unit", windowMs: 60_000, max: 2, store: new Map() });
  const run = () => {
    const headers = {};
    const res = {
      statusCode: 200,
      set(obj) { Object.assign(headers, obj); },
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; },
    };
    let nexted = false;
    limiter({ ip: "203.0.113.7", id: "req-1" }, res, () => { nexted = true; });
    return { res, headers, nexted };
  };

  assert.equal(run().nexted, true);
  const second = run();
  assert.equal(second.nexted, true);
  assert.equal(second.headers["RateLimit-Remaining"], "0");

  const blocked = run();
  assert.equal(blocked.nexted, false);
  assert.equal(blocked.res.statusCode, 429);
  assert.ok(Number(blocked.headers["Retry-After"]) > 0);
  assert.equal(blocked.res.body.requestId, "req-1");
});

test("global limiter advertises RateLimit headers on real responses", async () => {
  const { headers } = await req("/health");
  assert.ok(Number(headers.get("ratelimit-limit")) > 0);
  assert.ok(Number(headers.get("ratelimit-remaining")) >= 0);
});
