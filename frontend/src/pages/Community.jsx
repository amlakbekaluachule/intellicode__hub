import React, { useEffect, useState } from "react";
import ProjectCard from "../components/ProjectCard.jsx";
import { getPublicProjects } from "../api/project.api.js";

const CommunityPage = () => {
  const [projects, setProjects] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPublicProjects()
      .then(({ projects: published }) => setProjects(published))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      <h1 className="text-3xl font-bold mb-6">Community Projects</h1>
      {error && <p className="text-red-500 mb-4">{error}</p>}
      {loading && <p className="text-gray-500">Loading…</p>}
      {!loading && projects.length === 0 && (
        <p className="text-gray-500">
          Nothing published yet. Publish a project from your dashboard to see it here.
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </div>
  );
};

export default CommunityPage;
