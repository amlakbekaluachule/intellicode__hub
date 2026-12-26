// Load .env before any app module reads process.env (passport, db, CORS).
import "dotenv/config";
import app from "./app.js";
import { initDb, closeDb } from "./config/db.js";

const PORT = process.env.PORT || 5000;

try {
  await initDb();
} catch (err) {
  console.error(
    "❌ Could not connect to PostgreSQL via DATABASE_URL. " +
      "Check backend/.env, or unset DATABASE_URL to run on the in-memory store."
  );
  console.error(err.message || err.code || err);
  process.exit(1);
}

const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

// Bound slow-loris style sockets; keep-alive slightly above typical LB idle
// timeouts so the load balancer, not Node, decides when to recycle.
server.headersTimeout = 65_000;
server.requestTimeout = 60_000;
server.keepAliveTimeout = 61_000;

// Graceful shutdown: stop accepting new connections, let in-flight requests
// finish, then drain the DB pool. Deploys/restarts on Render, Railway, ECS
// etc. send SIGTERM — without this, requests die mid-flight on every deploy.
let shuttingDown = false;
const shutdown = (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received — shutting down gracefully…`);

  const force = setTimeout(() => {
    console.error("Shutdown timed out, forcing exit");
    process.exit(1);
  }, Number(process.env.SHUTDOWN_TIMEOUT_MS) || 10_000);
  force.unref();

  server.close(async () => {
    try {
      await closeDb();
      console.log("✅ Shutdown complete");
      process.exit(0);
    } catch (err) {
      console.error("Error during shutdown:", err.message || err);
      process.exit(1);
    }
  });
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
