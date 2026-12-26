import { randomUUID } from "node:crypto";

// ---------------------------------------------------------------------------
// Security headers (helmet-equivalent subset, no extra dependency).
// The API serves JSON only, so a strict CSP is safe here; the static demo /
// SPA set their own headers at the hosting layer.
// ---------------------------------------------------------------------------
export const securityHeaders = (req, res, next) => {
  res.set({
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-site",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "X-Permitted-Cross-Domain-Policies": "none",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  });
  // HSTS only makes sense over HTTPS; sending it on plain-http localhost
  // would pin developers' browsers to https for localhost.
  if (req.secure || req.headers["x-forwarded-proto"] === "https") {
    res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  res.removeHeader("X-Powered-By");
  next();
};

// ---------------------------------------------------------------------------
// Request IDs + structured access logging. Every response carries
// X-Request-Id (echoing a client-supplied one when sane) so logs from many
// horizontally-scaled instances can be correlated. Set LOG_REQUESTS=false
// to silence access logs (e.g. in tests).
// ---------------------------------------------------------------------------
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

export const requestContext = (req, res, next) => {
  const incoming = req.headers["x-request-id"];
  req.id = typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming)
    ? incoming
    : randomUUID();
  res.set("X-Request-Id", req.id);

  if (process.env.LOG_REQUESTS !== "false" && process.env.NODE_ENV !== "test") {
    const started = process.hrtime.bigint();
    res.on("finish", () => {
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      console.log(JSON.stringify({
        level: "info",
        msg: "request",
        requestId: req.id,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs: Math.round(ms * 10) / 10,
      }));
    });
  }
  next();
};

// ---------------------------------------------------------------------------
// Fixed-window rate limiting.
//
// The default store is in-process memory: correct for a single instance,
// and each instance behind a load balancer enforces its own share. For
// strict global limits across many instances, swap `store` for a shared
// Redis-backed counter with the same { hit(key, windowMs) } shape — see
// docs/SCALING.md. Limits are env-tunable without code changes.
// ---------------------------------------------------------------------------
const memoryStore = new Map();

// Periodically drop expired buckets so the map cannot grow unboundedly
// under IP churn. unref() so it never keeps a process (or test) alive.
const sweeper = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of memoryStore) {
    if (bucket.resetAt <= now) memoryStore.delete(key);
  }
}, 60_000);
sweeper.unref?.();

export const rateLimit = ({ windowMs, max, name = "global", store = memoryStore }) => {
  return (req, res, next) => {
    if (process.env.RATE_LIMIT_DISABLED === "true") return next();
    const now = Date.now();
    const key = `${name}:${req.ip || req.socket?.remoteAddress || "unknown"}`;
    let bucket = store.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      store.set(key, bucket);
    }
    bucket.count += 1;

    const remaining = Math.max(0, max - bucket.count);
    res.set({
      "RateLimit-Limit": String(max),
      "RateLimit-Remaining": String(remaining),
      "RateLimit-Reset": String(Math.ceil((bucket.resetAt - now) / 1000)),
    });

    if (bucket.count > max) {
      res.set({ "Retry-After": String(Math.ceil((bucket.resetAt - now) / 1000)) });
      return res.status(429).json({
        error: "Too many requests, please retry later",
        requestId: req.id,
      });
    }
    return next();
  };
};

const intEnv = (name, fallback) => {
  const value = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

// Generous global ceiling (abuse backstop), tighter buckets for the
// credential and AI endpoints where abuse actually costs money/safety.
export const globalRateLimit = rateLimit({
  name: "global",
  windowMs: intEnv("RATE_LIMIT_WINDOW_MS", 15 * 60_000),
  max: intEnv("RATE_LIMIT_MAX", 600),
});

export const authRateLimit = rateLimit({
  name: "auth",
  windowMs: intEnv("AUTH_RATE_LIMIT_WINDOW_MS", 15 * 60_000),
  max: intEnv("AUTH_RATE_LIMIT_MAX", 60),
});

export const aiRateLimit = rateLimit({
  name: "ai",
  windowMs: intEnv("AI_RATE_LIMIT_WINDOW_MS", 60_000),
  max: intEnv("AI_RATE_LIMIT_MAX", 60),
});
