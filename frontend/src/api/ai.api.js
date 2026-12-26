import { apiRequest } from "./client.js";

export const getCompletion = (code) => {
  if (!code?.trim()) throw new Error("Code is required");
  return apiRequest("/ai/complete", { method: "POST", body: { code } });
};

export const explainCode = (code) => {
  if (!code?.trim()) throw new Error("Code is required");
  return apiRequest("/ai/explain", { method: "POST", body: { code } });
};
