import {
  createUser, findUserByEmail, findUserById, publicUser,
} from "../models/user.model.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";

const issueSession = (res, status, user) =>
  res.status(status).json({ user: publicUser(user), token: signToken(user) });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body ?? {};
    // Type-check before use: a numeric email crashed findUserByEmail
    // (email.toLowerCase) and a numeric password slipped past the
    // length check into scrypt — both surfaced as 500s, and a string
    // like "not-an-email" was accepted with a 201.
    if (
      typeof name !== "string" || typeof email !== "string" || typeof password !== "string"
      || !name.trim() || !email.trim() || !password
    ) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }
    if (!EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ error: "A valid email address is required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }
    if (await findUserByEmail(email.trim())) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }
    const user = await createUser({
      name: name.trim(), email: email.trim(), passwordHash: await hashPassword(password),
    });
    return issueSession(res, 201, user);
  } catch (err) {
    return next(err);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const user = await findUserByEmail(email);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    return issueSession(res, 200, user);
  } catch (err) {
    return next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await findUserById(req.user.id);
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.status(200).json({ user: publicUser(user) });
  } catch (err) {
    return next(err);
  }
};

// Stateless JWT auth: the client discards its token. Endpoint exists so the
// frontend logout call has a real target.
export const logout = (req, res) => res.status(200).json({ ok: true });

// After Google OAuth succeeds, hand the JWT to the SPA via its callback route.
export const googleCallback = (req, res) => {
  const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").split(",")[0].trim();
  const token = signToken(req.user);
  return res.redirect(`${frontendUrl}/auth/callback?token=${encodeURIComponent(token)}`);
};
