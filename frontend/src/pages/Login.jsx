import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { googleLoginUrl } from "../api/auth.api.js";

const LoginPage = () => {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    searchParams.get("error") === "google_not_configured"
      ? "Google sign-in isn't configured on the server yet — use email instead."
      : ""
  );
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (mode === "register") await register({ name, email, password });
      else await login({ email, password });
      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = "w-full mb-4 px-3 py-2 border rounded";

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow-md w-full max-w-sm text-center">
        <h1 className="text-2xl font-semibold mb-6">
          {mode === "register" ? "Create account" : "Login"}
        </h1>

        {mode === "register" && (
          <input
            type="text"
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
            required
          />
        )}
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          required
        />
        <input
          type="password"
          placeholder="Password (min. 8 characters)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
          required
        />

        {error && <p className="text-red-500 mb-4">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2 px-4 bg-violet-700 text-white rounded hover:bg-violet-800 transition disabled:opacity-50"
        >
          {submitting ? "Please wait…" : mode === "register" ? "Register" : "Login"}
        </button>

        <a
          href={googleLoginUrl}
          className="block w-full mt-3 py-2 px-4 border rounded hover:bg-gray-50 transition"
        >
          Continue with Google
        </a>

        <button
          type="button"
          onClick={() => setMode(mode === "register" ? "login" : "register")}
          className="mt-4 text-violet-700 hover:underline text-sm"
        >
          {mode === "register" ? "Already have an account? Login" : "New here? Create an account"}
        </button>
      </form>
    </div>
  );
};

export default LoginPage;
