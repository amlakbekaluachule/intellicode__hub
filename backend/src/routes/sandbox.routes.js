import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { defaultExecutor, QueueFullError } from "../sandbox/executor.js";
import { createTestRunner } from "../sandbox/testrunner.js";

const router = Router();
const testRunner = createTestRunner(defaultExecutor);

router.use(authMiddleware);

// POST /sandbox/run { code, input? } — execute JavaScript in the sandbox.
router.post("/run", async (req, res) => {
  const { code, input } = req.body ?? {};
  if (typeof code !== "string") {
    return res.status(400).json({ error: "code must be a string" });
  }
  if (code.length > 100_000) {
    return res.status(413).json({ error: "code exceeds the 100 KB submission limit" });
  }
  try {
    const result = await defaultExecutor.submit(code, { input: typeof input === "string" ? input : "" });
    return res.status(200).json(result);
  } catch (e) {
    if (e instanceof QueueFullError) {
      return res.status(429).json({ error: "Sandbox is busy, try again shortly" });
    }
    throw e;
  }
});

// POST /sandbox/test { code, functionName, cases } — judge a submission
// against JSON test cases, one isolated sandbox job per case; verdicts
// are computed by the runner, never by the submitted code.
router.post("/test", async (req, res) => {
  const { code, functionName, cases } = req.body ?? {};
  if (typeof code !== "string") {
    return res.status(400).json({ error: "code must be a string" });
  }
  if (code.length > 100_000) {
    return res.status(413).json({ error: "code exceeds the 100 KB submission limit" });
  }
  try {
    const summary = await testRunner.runTests({ code, functionName, cases });
    return res.status(200).json(summary);
  } catch (e) {
    if (e instanceof QueueFullError) {
      return res.status(429).json({ error: "Sandbox is busy, try again shortly" });
    }
    if (e instanceof TypeError) {
      return res.status(400).json({ error: e.message });
    }
    throw e;
  }
});

// GET /sandbox/stats — pool occupancy and counters (ops/debugging).
router.get("/stats", (req, res) => res.status(200).json(defaultExecutor.stats()));

export default router;
