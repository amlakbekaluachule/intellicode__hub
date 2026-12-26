import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { completeCode, explainCode } from "../controllers/ai.controller.js";

const router = Router();

router.use(authMiddleware);
router.post("/complete", completeCode);
router.post("/explain", explainCode);

export default router;
