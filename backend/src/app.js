import express from "express";
import cors from "cors";
import passport, { googleEnabled } from "./config/passport.js";
import { dbEnabled, query } from "./config/db.js";
import {
  securityHeaders,
  requestContext,
  globalRateLimit,
  authRateLimit,
  aiRateLimit,
} from "./middleware/security.js";
import authRoutes from "./routes/auth.routes.js";
import projectRoutes from "./routes/project.routes.js";
import aiRoutes from "./routes/ai.routes.js";
import sandboxRoutes from "./routes/sandbox.routes.js";
import problemRoutes from "./routes/problem.routes.js";

const app = express();
app.disable("x-powered-by");
// Behind Render/Railway/a load balancer, req.ip and req.secure come from
// X-Forwarded-* — but only trust them when explicitly deployed that way,
// otherwise clients could spoof IPs to dodge rate limits.
if (process.env.TRUST_PROXY === "true") app.set("trust proxy", 1);

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
  })
);
app.use(securityHeaders);
app.use(requestContext);
app.use(globalRateLimit);
app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || "1mb" }));
app.use(passport.initialize());

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "OK",
    database: dbEnabled ? "postgresql" : "in-memory",
    googleOAuth: googleEnabled,
    ai: process.env.OPENAI_API_KEY ? "openai" : "local-fallback",
    uptimeSeconds: Math.round(process.uptime()),
    requestId: req.id,
  });
});

// Readiness (vs liveness above): actually pings PostgreSQL when configured,
// so orchestrators stop routing to an instance that lost its database.
app.get("/health/ready", async (req, res) => {
  if (!dbEnabled) return res.status(200).json({ status: "ready", database: "in-memory" });
  try {
    await query("SELECT 1");
    return res.status(200).json({ status: "ready", database: "postgresql" });
  } catch {
    return res.status(503).json({ status: "not-ready", database: "postgresql" });
  }
});

app.use("/auth", authRateLimit, authRoutes);
app.use("/projects", projectRoutes);
app.use("/ai", aiRateLimit, aiRoutes);
app.use("/sandbox", sandboxRoutes);
app.use("/problems", problemRoutes);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(JSON.stringify({
    level: "error", msg: err.message, requestId: req.id, path: req.originalUrl,
  }));
  const status = err.status || (err.type === "entity.too.large" ? 413 : 500);
  // Never leak internals (SQL errors, stack details) to clients in prod.
  const message =
    status < 500 || process.env.NODE_ENV !== "production"
      ? err.message || "Internal server error"
      : "Internal server error";
  res.status(status).json({ error: message, requestId: req.id });
});

export default app;
