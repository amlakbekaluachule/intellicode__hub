import { apiRequest } from "./client.js";

export const createProject = (projectData) =>
  apiRequest("/projects", { method: "POST", body: projectData });

export const getProjects = () => apiRequest("/projects");

export const getPublicProjects = () => apiRequest("/projects/public");

export const getProjectById = (id) => apiRequest(`/projects/${id}`);

export const updateProject = (id, updates) =>
  apiRequest(`/projects/${id}`, { method: "PUT", body: updates });

export const publishProject = (id, published = true) =>
  apiRequest(`/projects/${id}/publish`, { method: "POST", body: { published } });

export const deleteProject = (id) =>
  apiRequest(`/projects/${id}`, { method: "DELETE" });
