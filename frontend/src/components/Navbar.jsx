import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

const Navbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <nav className="bg-white shadow px-8 py-4 flex justify-between items-center">
      <Link to={user ? "/dashboard" : "/login"} className="text-xl font-bold text-violet-700">
        🧠 Intellicode Hub
      </Link>
      <div className="flex items-center space-x-6">
        <Link to="/community" className="text-gray-700 hover:text-violet-700 transition">
          Community
        </Link>
        {user ? (
          <>
            <Link to="/dashboard" className="text-gray-700 hover:text-violet-700 transition">
              Dashboard
            </Link>
            <span className="text-gray-500 text-sm">{user.name}</span>
            <button
              onClick={handleLogout}
              className="py-1 px-3 bg-red-600 text-white rounded hover:bg-red-700 transition"
            >
              Logout
            </button>
          </>
        ) : (
          <Link
            to="/login"
            className="py-1 px-3 bg-violet-700 text-white rounded hover:bg-violet-800 transition"
          >
            Login
          </Link>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
