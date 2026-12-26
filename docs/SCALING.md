# Scaling Intellicode Hub

How the backend is built to grow from one instance to many, what to tune,
and what to swap when a single box stops being enough.

## Architecture at a glance

```
GitHub Pages (docs/ demo) ─┐
React SPA (frontend/) ─────┼─► Load balancer ─► Express API instances (stateless, JWT)
                           │                         │
                           │                         ├─► PostgreSQL (pooled, indexed)
                           │                         └─► AI provider (OpenAI) or local fallback
```

- **Stateless API.** Auth is JWT (`Authorization: Bearer …`), sessions are
  never stored server-side, and no request depends on instance-local state
  (except the optional in-memory dev store and rate-limit counters, below).
  Any instance can serve any request, so scaling out is "run more copies".
- **Graceful shutdown.** `SIGTERM`/`SIGINT` stops new connections, drains
  in-flight requests, then closes the DB pool (`SHUTDOWN_TIMEOUT_MS` caps
  the wait). Deploys don't drop requests.
- **Health vs readiness.** `GET /health` is liveness + mode report;
  `GET /health/ready` actually pings PostgreSQL so orchestrators stop
  routing to an instance that lost its database.

## Deploying

### Demo (free, static)

GitHub Pages → Settings → Pages → *Deploy from a branch* → `main`, `/docs`.
Live at <https://amlakbekaluachule.github.io/intellicode__hub/>. The demo
runs a local analysis engine in the browser and can optionally connect to a
deployed API (Connect backend button) for the AI panel.

### API + database (Render blueprint)

`render.yaml` at the repo root provisions:

- a Node web service (`backend/`, health-checked at `/health`), and
- a managed PostgreSQL database wired in via `DATABASE_URL`,

with `JWT_SECRET` generated, `TRUST_PROXY=true` (Render terminates TLS), and
pool/rate-limit defaults set. After deploying, set:

| Env var | Value |
| --- | --- |
| `FRONTEND_URL` | Your SPA/demo origin(s), comma-separated (CORS + OAuth redirect) |
| `BACKEND_URL` | The API's public origin (Google OAuth callback) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional — email/password auth works without |
| `OPENAI_API_KEY` | Optional — local AI fallback runs without it |

The same shape ports directly to Railway, Fly.io, ECS, or Kubernetes:
container image from `backend/Dockerfile`, `DATABASE_URL`, a secret
`JWT_SECRET`, and `TRUST_PROXY=true` behind the platform load balancer.

## Database scaling

- **Connection pooling.** `pg` pool per instance, sized by `DB_POOL_MAX`
  (default 10), with idle/connection/statement timeouts
  (`DB_IDLE_TIMEOUT_MS`, `DB_CONNECTION_TIMEOUT_MS`,
  `DB_STATEMENT_TIMEOUT_MS`). Rule of thumb:
  `instances × DB_POOL_MAX` must stay under PostgreSQL `max_connections`.
  Past ~10 instances, put **PgBouncer** (transaction pooling) in front and
  shrink `DB_POOL_MAX` to 2–5.
- **Indexes.** Owner listing (`owner_id, updated_at DESC`) and the public
  feed (partial index `WHERE published`) are indexed at schema creation.
- **Bounded queries.** Project listings are paginated (`?limit=1..100`,
  `?offset=`) and return `{ projects, pagination: { limit, offset, total,
  hasMore } }` — response size never grows with a user's project count.
- **SSL.** Set `DATABASE_SSL=true` (or `sslmode=require` in the URL) for
  managed Postgres; verification is on unless explicitly relaxed.
- **Read replicas** are the next step if reads dominate: route
  `listPublicProjects`/`getProjectForOwner` to a replica pool; writes and
  auth stay on the primary. The model layer (`backend/src/models/`) is the
  only place that would change.

## Caching

- The public project feed sends
  `Cache-Control: public, max-age=30, stale-while-revalidate=120`, so a CDN
  or browser absorbs repeat traffic. Put Cloudflare/CloudFront in front of
  `GET /projects/public` for global caching.
- Private endpoints are never cached. If per-user reads become hot, add a
  Redis cache-aside layer in the model functions with short TTLs and
  invalidation on project update/delete — the model boundary keeps this a
  local change.

## Rate limiting & abuse

Tiered fixed-window limits, all env-tunable:

| Bucket | Default | Env |
| --- | --- | --- |
| Global (per IP) | 600 / 15 min | `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS` |
| Auth (`/auth/*`) | 60 / 15 min | `AUTH_RATE_LIMIT_MAX`, `AUTH_RATE_LIMIT_WINDOW_MS` |
| AI (`/ai/*`) | 60 / min | `AI_RATE_LIMIT_MAX`, `AI_RATE_LIMIT_WINDOW_MS` |

Responses carry `RateLimit-Limit/Remaining/Reset`; rejections are `429`
with `Retry-After`. Counters are in-process memory: each instance enforces
its own share, which is fine as an abuse backstop. For strict global
limits, swap the store in `backend/src/middleware/security.js` for a
Redis-backed counter with the same `{ hit(key, windowMs) }` shape — the
middleware already accepts a custom store.

Also on by default: security headers (strict CSP for the JSON API, HSTS
behind HTTPS, `nosniff`, frame denial), `X-Request-Id` on every response
(client IDs echoed when sane), structured JSON access logs
(`LOG_REQUESTS=false` to silence), JSON body cap (`JSON_BODY_LIMIT`,
default 1 MB), and production error responses that never leak internals.

> `TRUST_PROXY=true` is required behind a load balancer so `req.ip` (rate
> limits) and `req.secure` (HSTS) reflect the real client — and must stay
> **off** when clients connect directly, or IPs can be spoofed.

## AI provider abstraction

`backend/src/utils/openai.js` is the single seam: with `OPENAI_API_KEY` it
calls the chat API (`OPENAI_MODEL`, default `gpt-4o-mini`); without one, a
deterministic local heuristic answers so the editor never hard-fails.
To scale AI usage: add response caching keyed by a hash of the code,
per-user quotas on top of the AI rate-limit bucket, and a queue
(BullMQ/SQS) if completions get long-running. Swapping providers means
changing one file.

## Horizontal scaling checklist

1. Set `DATABASE_URL` (never run the in-memory store in production —
   it is per-instance and resets on restart).
2. `TRUST_PROXY=true`, strong `JWT_SECRET`, `FRONTEND_URL` locked to real
   origins.
3. Size pools: `instances × DB_POOL_MAX < max_connections`, else PgBouncer.
4. Health-check `/health/ready` at the load balancer; liveness on `/health`.
5. Ship logs centrally — every line is JSON with `requestId`.
6. CDN-cache `GET /projects/public`; consider Redis for rate-limit counters
   and hot reads once instance count makes per-instance limits too loose.
