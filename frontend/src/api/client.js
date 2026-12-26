// Shared API client. In dev the base URL is empty and Vite proxies API paths
// to the backend (see vite.config.js); set VITE_API_BASE_URL in production.
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

// Full-page redirects (Google OAuth) need an absolute backend origin.
export const BACKEND_URL = API_BASE_URL || "http://localhost:5000";

const TOKEN_KEY = "intellicode_token";

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export const apiRequest = async (path, { method = "GET", body } = {}) => {
  const token = getToken();
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed (${response.status})`);
  }
  return data;
};
