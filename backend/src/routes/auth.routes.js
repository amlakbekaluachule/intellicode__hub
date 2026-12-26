import { Router } from "express";
import passport, { googleEnabled } from "../config/passport.js";
import authMiddleware from "../middleware/auth.middleware.js";
import { register, login, logout, getMe, googleCallback } from "../controllers/auth.controller.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);
router.get("/me", authMiddleware, getMe);

const googleNotConfigured = (req, res) => {
  const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").split(",")[0].trim();
  return res.redirect(`${frontendUrl}/login?error=google_not_configured`);
};

if (googleEnabled) {
  router.get("/google", passport.authenticate("google", { scope: ["profile", "email"], session: false }));
  router.get(
    "/google/callback",
    passport.authenticate("google", { session: false, failureRedirect: "/auth/google/failure" }),
    googleCallback
  );
} else {
  router.get("/google", googleNotConfigured);
  router.get("/google/callback", googleNotConfigured);
}
router.get("/google/failure", googleNotConfigured);

export default router;
