import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  login as loginRequest,
  register as registerRequest,
  logout as logoutRequest,
  getCurrentUser,
} from "../api/auth.api.js";
import { clearToken, getToken, setToken } from "../api/client.js";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  // Restore the session from a stored JWT on page load.
  useEffect(() => {
    if (!getToken()) return;
    getCurrentUser()
      .then(({ user: current }) => setUser(current))
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const establishSession = ({ user: sessionUser, token }) => {
    setToken(token);
    setUser(sessionUser);
    return sessionUser;
  };

  const login = useCallback(async (credentials) => establishSession(await loginRequest(credentials)), []);
  const register = useCallback(async (details) => establishSession(await registerRequest(details)), []);

  // Used by the Google OAuth callback route, which arrives with only a token.
  const loginWithToken = useCallback(async (token) => {
    setToken(token);
    const { user: current } = await getCurrentUser();
    setUser(current);
    return current;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Stateless JWT: local cleanup is what matters.
    }
    clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, loginWithToken, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
