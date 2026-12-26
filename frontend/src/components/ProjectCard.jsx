import React from "react";

const ProjectCard = ({ project, children }) => (
  <div className="bg-white p-6 rounded-lg shadow hover:shadow-lg transition">
    <div className="flex justify-between items-center mb-2">
      <h2 className="text-xl font-semibold">{project.name}</h2>
      {project.published && (
        <span className="text-green-600 font-medium text-sm">Published</span>
      )}
    </div>
    {project.description && <p className="text-gray-600 mb-4">{project.description}</p>}
    {project.ownerName && <p className="text-gray-500 text-sm mb-4">Owner: {project.ownerName}</p>}
    {children}
  </div>
);

export default ProjectCard;
