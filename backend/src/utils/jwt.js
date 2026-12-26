import jwt from "jsonwebtoken";

const secret = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production (see backend/.env.example)");
  }
  return "dev-only-insecure-secret-change-me";
};

export const signToken = (user) =>
  jwt.sign({ sub: user.id, email: user.email, name: user.name }, secret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

export const verifyToken = (token) => jwt.verify(token, secret());
