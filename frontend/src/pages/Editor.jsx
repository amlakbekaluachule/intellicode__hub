import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import FileTree from "../components/Editor/FileTree.jsx";
import CodeEditor from "../components/Editor/MonacoEditor.jsx";
import { getProjectById, updateProject } from "../api/project.api.js";
import { getCompletion, explainCode } from "../api/ai.api.js";

const EditorPage = () => {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [files, setFiles] = useState([]);
  const [currentFileIndex, setCurrentFileIndex] = useState(0);
  const [status, setStatus] = useState("");
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    getProjectById(projectId)
      .then(({ project: loaded }) => {
        setProject(loaded);
        setFiles(loaded.files?.length ? loaded.files : [{ name: "index.js", content: "" }]);
      })
      .catch((err) => setError(err.message));
  }, [projectId]);

  if (error) return <p className="p-8 text-red-500">{error}</p>;
  if (!project) return <p className="p-8 text-gray-500">Loading project…</p>;

  const currentFile = files[currentFileIndex];

  const handleCodeChange = (content) => {
    setFiles((current) =>
      current.map((file, index) => (index === currentFileIndex ? { ...file, content } : file))
    );
    setStatus("");
  };

  const handleSave = async () => {
    try {
      const { project: saved } = await updateProject(project.id, { files });
      setProject(saved);
      setStatus("Saved ✓");
    } catch (err) {
      setStatus(`Save failed: ${err.message}`);
    }
  };

  const handleAIComplete = async () => {
    try {
      setStatus("Asking AI…");
      const { completion } = await getCompletion(currentFile.content);
      handleCodeChange(completion);
      setStatus("AI completion applied — review, then Save.");
    } catch (err) {
      setStatus(`AI failed: ${err.message}`);
    }
  };

  const handleAIExplain = async () => {
    try {
      setStatus("Asking AI…");
      const { explanation: text } = await explainCode(currentFile.content);
      setExplanation(text);
      setStatus("");
    } catch (err) {
      setStatus(`AI failed: ${err.message}`);
    }
  };

  return (
    <div className="flex bg-gray-100" style={{ height: "calc(100vh - 73px)" }}>
      <div className="w-1/4">
        <FileTree files={files} onFileSelect={setCurrentFileIndex} activeFileIndex={currentFileIndex} />
      </div>
      <div className="flex-1 flex flex-col p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-xl">
            {project.name} <span className="text-gray-400 font-normal">/ {currentFile.name}</span>
          </h2>
          <div className="flex items-center gap-2">
            {status && <span className="text-sm text-gray-500 mr-2">{status}</span>}
            <Link to="/dashboard" className="py-1 px-3 border rounded bg-white hover:bg-gray-50 transition">
              Dashboard
            </Link>
            <button onClick={handleAIExplain} className="py-1 px-3 bg-gray-700 text-white rounded hover:bg-gray-800 transition">
              AI Explain
            </button>
            <button onClick={handleAIComplete} className="py-1 px-3 bg-violet-700 text-white rounded hover:bg-violet-800 transition">
              AI Complete
            </button>
            <button onClick={handleSave} className="py-1 px-3 bg-green-600 text-white rounded hover:bg-green-700 transition">
              Save
            </button>
          </div>
        </div>
        <div className="flex-1">
          <CodeEditor code={currentFile.content} onChange={handleCodeChange} />
        </div>
        {explanation && (
          <div className="mt-4 bg-white border rounded p-4 text-sm whitespace-pre-wrap">
            <strong>AI explanation:</strong> {explanation}
          </div>
        )}
      </div>
    </div>
  );
};

export default EditorPage;
