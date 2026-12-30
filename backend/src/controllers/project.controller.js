import {
  createProject as createProjectRecord,
  listProjectsByOwner,
  listPublicProjects,
  getProjectForOwner,
  updateProject as updateProjectRecord,
  deleteProject as deleteProjectRecord,
} from "../models/project.model.js";

const wrap = (fn) => async (req, res, next) => {
  try {
    return await fn(req, res);
  } catch (err) {
    return next(err);
  }
};

// A project's files are editor documents: an array of { name, content }
// string pairs. Anything else (a bare string, an object map, entries
// with numeric content) used to be stored verbatim and handed back to
// every client that opened the project.
const filesError = (files) => {
  if (files === undefined) return null;
  if (!Array.isArray(files)) return "files must be an array";
  for (const file of files) {
    if (!file || typeof file !== "object" || Array.isArray(file)) {
      return "each file must be an object with name and content";
    }
    if (typeof file.name !== "string" || !file.name.trim()) {
      return "each file needs a non-empty string name";
    }
    if (typeof file.content !== "string") {
      return "each file needs string content";
    }
  }
  return null;
};

export const createProject = wrap(async (req, res) => {
  const { name, description = "", files } = req.body ?? {};
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "Project name is required" });
  }
  if (typeof description !== "string") {
    return res.status(400).json({ error: "description must be a string" });
  }
  const invalid = filesError(files);
  if (invalid) return res.status(400).json({ error: invalid });
  const project = await createProjectRecord({
    name: name.trim(), description, files, ownerId: req.user.id,
  });
  return res.status(201).json({ project });
});

// ?limit=1..100 (default 50) & ?offset=0.. — clamped, never an error, so
// old clients that send nothing keep working.
const pagination = (req) => {
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
  const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
  return { limit, offset };
};

const page = (res, { items, total }, { limit, offset }) =>
  res.status(200).json({
    projects: items,
    pagination: { limit, offset, total, hasMore: offset + items.length < total },
  });

export const getProjects = wrap(async (req, res) => {
  const params = pagination(req);
  return page(res, await listProjectsByOwner(req.user.id, params), params);
});

export const getPublicProjects = wrap(async (req, res) => {
  const params = pagination(req);
  // The public feed is identical for everyone and changes slowly: let
  // browsers/CDNs cache it briefly instead of hitting the DB per visitor.
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  return page(res, await listPublicProjects(params), params);
});

export const getProjectById = wrap(async (req, res) => {
  const project = await getProjectForOwner(req.params.id, req.user.id);
  if (!project) return res.status(404).json({ error: "Project not found" });
  return res.status(200).json({ project });
});

export const updateProject = wrap(async (req, res) => {
  const { name, description, files, published } = req.body ?? {};
  const invalid = filesError(files);
  if (invalid) return res.status(400).json({ error: invalid });
  const project = await updateProjectRecord(req.params.id, req.user.id, {
    name, description, files, published,
  });
  if (!project) return res.status(404).json({ error: "Project not found" });
  return res.status(200).json({ project });
});

export const publishProject = wrap(async (req, res) => {
  const published = req.body?.published !== false;
  const project = await updateProjectRecord(req.params.id, req.user.id, { published });
  if (!project) return res.status(404).json({ error: "Project not found" });
  return res.status(200).json({ project });
});

export const deleteProject = wrap(async (req, res) => {
  const deleted = await deleteProjectRecord(req.params.id, req.user.id);
  if (!deleted) return res.status(404).json({ error: "Project not found" });
  return res.status(200).json({ ok: true });
});
