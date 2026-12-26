import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

// Landing route after Google OAuth: backend redirects here with ?token=<jwt>.
const AuthCallbackPage = () => {
  const { loginWithToken } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    if (!token) {
      navigate("/login", { replace: true });
      return;
    }
    loginWithToken(token)
      .then(() => navigate("/dashboard", { replace: true }))
      .catch(() => setError("Google sign-in failed. Please try email login."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <p className={error ? "text-red-500" : "text-gray-500"}>
        {error || "Signing you in…"}
      </p>
    </div>
  );
};

export default AuthCallbackPage;
