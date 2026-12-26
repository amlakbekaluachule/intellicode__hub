import { Router } from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import {
  createProject,
  getProjects,
  getPublicProjects,
  getProjectById,
  updateProject,
  publishProject,
  deleteProject,
} from "../controllers/project.controller.js";

const router = Router();

// Public community listing (must precede /:id). Everything else needs auth.
router.get("/public", getPublicProjects);

router.use(authMiddleware);
router.post("/", createProject);
router.get("/", getProjects);
router.get("/:id", getProjectById);
router.put("/:id", updateProject);
router.delete("/:id", deleteProject);
router.post("/:id/publish", publishProject);

export default router;
