import { apiRequest, BACKEND_URL } from "./client.js";

export const register = ({ name, email, password }) =>
  apiRequest("/auth/register", { method: "POST", body: { name, email, password } });

export const login = ({ email, password }) =>
  apiRequest("/auth/login", { method: "POST", body: { email, password } });

export const logout = () => apiRequest("/auth/logout", { method: "POST" });

export const getCurrentUser = () => apiRequest("/auth/me");

// Browser navigates here; the backend redirects back to /auth/callback.
export const googleLoginUrl = `${BACKEND_URL}/auth/google`;
