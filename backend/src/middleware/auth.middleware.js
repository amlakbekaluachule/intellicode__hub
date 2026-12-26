import { verifyToken } from "../utils/jwt.js";

// Requires a valid `Authorization: Bearer <jwt>` header (issued by
// /auth/login, /auth/register, or the Google OAuth callback).
const authMiddleware = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, email: payload.email, name: payload.name };
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

export default authMiddleware;
