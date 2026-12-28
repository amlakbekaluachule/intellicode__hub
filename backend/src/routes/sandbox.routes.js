import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { defaultExecutor, QueueFullError } from "../sandbox/executor.js";

const router = Router();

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

// GET /sandbox/stats — pool occupancy and counters (ops/debugging).
router.get("/stats", (req, res) => res.status(200).json(defaultExecutor.stats()));

export default router;
