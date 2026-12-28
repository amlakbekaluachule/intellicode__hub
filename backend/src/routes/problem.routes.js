import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { createSeededEngine, SEED_PROBLEMS } from "../problems/engine.js";

const router = Router();
const engine = createSeededEngine();

router.use(authMiddleware);

router.get("/", (req, res) => {
  res.status(200).json(SEED_PROBLEMS.map((p) => engine.publicProblem(p.id)));
});

router.get("/:id", (req, res) => {
  const problem = engine.publicProblem(req.params.id);
  if (!problem) return res.status(404).json({ error: "Problem not found" });
  return res.status(200).json(problem);
});

router.post("/:id/hint", (req, res) => {
  try {
    return res.status(200).json(engine.unlockHint(req.user.id, req.params.id));
  } catch {
    return res.status(404).json({ error: "Problem not found" });
  }
});

router.post("/:id/submit", async (req, res) => {
  const { code } = req.body ?? {};
  if (typeof code !== "string" || code.length > 100_000) {
    return res.status(400).json({ error: "code must be a string of at most 100 KB" });
  }
  try {
    const result = await engine.submit(req.user.id, req.params.id, code);
    return res.status(200).json(result);
  } catch {
    return res.status(404).json({ error: "Problem not found" });
  }
});

router.get("/:id/progress", (req, res) => {
  if (!engine.publicProblem(req.params.id)) {
    return res.status(404).json({ error: "Problem not found" });
  }
  return res.status(200).json(engine.getProgress(req.user.id, req.params.id));
});

export default router;
