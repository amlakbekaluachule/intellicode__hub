import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProjectCard from "../components/ProjectCard.jsx";
import {
  getProjects, createProject, publishProject, deleteProject,
} from "../api/project.api.js";

const DashboardPage = () => {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProjects()
      .then(({ projects: mine }) => setProjects(mine))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const { project } = await createProject({ name, description });
      setProjects((current) => [project, ...current]);
      setName("");
      setDescription("");
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePublishToggle = async (project) => {
    try {
      const { project: updated } = await publishProject(project.id, !project.published);
      setProjects((current) => current.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (project) => {
    try {
      await deleteProject(project.id);
      setProjects((current) => current.filter((p) => p.id !== project.id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <h1 className="text-3xl font-bold mb-6">Dashboard</h1>

      <form onSubmit={handleCreate} className="bg-white p-6 rounded-lg shadow mb-8 flex flex-col gap-3 sm:flex-row">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Project name"
          className="flex-1 px-3 py-2 border rounded"
          required
        />
        <input
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          className="flex-1 px-3 py-2 border rounded"
        />
        <button type="submit" className="py-2 px-4 bg-green-600 text-white rounded hover:bg-green-700 transition">
          + New Project
        </button>
      </form>

      {error && <p className="text-red-500 mb-4">{error}</p>}
      {loading && <p className="text-gray-500">Loading projects…</p>}
      {!loading && projects.length === 0 && (
        <p className="text-gray-500">No projects yet — create your first one above.</p>
      )}

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project}>
            <div className="flex gap-4 text-sm font-medium">
              <Link to={`/editor/${project.id}`} className="text-violet-700 hover:underline">
                Open
              </Link>
              <button onClick={() => handlePublishToggle(project)} className="text-blue-600 hover:underline">
                {project.published ? "Unpublish" : "Publish"}
              </button>
              <button onClick={() => handleDelete(project)} className="text-red-600 hover:underline">
                Delete
              </button>
            </div>
          </ProjectCard>
        ))}
      </div>
    </div>
  );
};

export default DashboardPage;
