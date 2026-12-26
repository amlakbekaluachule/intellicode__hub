import { dbEnabled, query } from "../config/db.js";
import { findUserById } from "./user.model.js";

// Project store: PostgreSQL when DATABASE_URL is set, in-memory otherwise.
const memoryProjects = [];
let nextId = 1;

export const defaultFiles = () => [
  { name: "index.js", content: "// Your code here\n" },
  { name: "App.jsx", content: "// React component\n" },
  { name: "utils.js", content: "// Helper functions\n" },
];

const toProject = (row) =>
  row && {
    id: row.id,
    name: row.name,
    description: row.description,
    files: row.files ?? [],
    published: row.published,
    ownerId: row.owner_id ?? row.ownerId,
    ownerName: row.owner_name ?? row.ownerName ?? undefined,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
  };

export const createProject = async ({ name, description, ownerId, files }) => {
  const projectFiles = files?.length ? files : defaultFiles();
  if (!dbEnabled) {
    const project = {
      id: nextId++, name, description, files: projectFiles,
      published: false, ownerId, createdAt: new Date(), updatedAt: new Date(),
    };
    memoryProjects.push(project);
    return toProject(project);
  }
  const { rows } = await query(
    `INSERT INTO projects (name, description, files, owner_id)
     VALUES ($1, $2, $3::jsonb, $4) RETURNING *`,
    [name, description, JSON.stringify(projectFiles), ownerId]
  );
  return toProject(rows[0]);
};

// List endpoints are paginated (limit/offset, newest first) so response
// size and DB work stay bounded as a user's project count grows. They
// return { items, total } so callers can render page controls.
export const listProjectsByOwner = async (ownerId, { limit = 50, offset = 0 } = {}) => {
  if (!dbEnabled) {
    const owned = memoryProjects
      .filter((p) => p.ownerId === ownerId)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return { items: owned.slice(offset, offset + limit).map(toProject), total: owned.length };
  }
  const [{ rows }, count] = await Promise.all([
    query(
      "SELECT * FROM projects WHERE owner_id = $1 ORDER BY updated_at DESC LIMIT $2 OFFSET $3",
      [ownerId, limit, offset]
    ),
    query("SELECT COUNT(*)::int AS total FROM projects WHERE owner_id = $1", [ownerId]),
  ]);
  return { items: rows.map(toProject), total: count.rows[0].total };
};

export const listPublicProjects = async ({ limit = 50, offset = 0 } = {}) => {
  if (!dbEnabled) {
    // Match the PostgreSQL JOIN below: public listings carry ownerName.
    const published = memoryProjects
      .filter((p) => p.published)
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const page = published.slice(offset, offset + limit);
    const items = await Promise.all(
      page.map(async (p) =>
        toProject({ ...p, ownerName: (await findUserById(p.ownerId))?.name })
      )
    );
    return { items, total: published.length };
  }
  const [{ rows }, count] = await Promise.all([
    query(
      `SELECT p.*, u.name AS owner_name FROM projects p
       JOIN users u ON u.id = p.owner_id
       WHERE p.published = true ORDER BY p.updated_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    ),
    query("SELECT COUNT(*)::int AS total FROM projects WHERE published = true"),
  ]);
  return { items: rows.map(toProject), total: count.rows[0].total };
};

export const getProjectForOwner = async (id, ownerId) => {
  if (!dbEnabled) {
    return toProject(memoryProjects.find((p) => p.id === Number(id) && p.ownerId === ownerId)) || null;
  }
  const { rows } = await query(
    "SELECT * FROM projects WHERE id = $1 AND owner_id = $2", [id, ownerId]
  );
  return toProject(rows[0]) || null;
};

export const updateProject = async (id, ownerId, { name, description, files, published }) => {
  if (!dbEnabled) {
    const project = memoryProjects.find((p) => p.id === Number(id) && p.ownerId === ownerId);
    if (!project) return null;
    if (name !== undefined) project.name = name;
    if (description !== undefined) project.description = description;
    if (files !== undefined) project.files = files;
    if (published !== undefined) project.published = published;
    project.updatedAt = new Date();
    return toProject(project);
  }
  const { rows } = await query(
    `UPDATE projects SET
       name = COALESCE($3, name),
       description = COALESCE($4, description),
       files = COALESCE($5::jsonb, files),
       published = COALESCE($6, published),
       updated_at = now()
     WHERE id = $1 AND owner_id = $2 RETURNING *`,
    [id, ownerId, name ?? null, description ?? null,
     files ? JSON.stringify(files) : null, published ?? null]
  );
  return toProject(rows[0]) || null;
};

export const deleteProject = async (id, ownerId) => {
  if (!dbEnabled) {
    const index = memoryProjects.findIndex((p) => p.id === Number(id) && p.ownerId === ownerId);
    if (index === -1) return false;
    memoryProjects.splice(index, 1);
    return true;
  }
  const { rowCount } = await query(
    "DELETE FROM projects WHERE id = $1 AND owner_id = $2", [id, ownerId]
  );
  return rowCount > 0;
};
