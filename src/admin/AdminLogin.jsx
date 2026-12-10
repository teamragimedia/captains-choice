import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import "./Admin.css";
import { PublicAPI } from "../api";
import logo from "../assets/Captain’s Choice Logo.png";

const AdminLogin = () => {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!form.email.trim() || !form.password) {
      alert("Please enter email and password.");
      return;
    }

    try {
      setLoading(true);

      const res = await PublicAPI.post("/admin-auth/login", form);

      const { token, user } = res.data;

      if (!token || !user) {
        throw new Error("Invalid admin login response.");
      }

      const allowedRoles = ["admin", "manager", "superadmin"];

      if (!allowedRoles.includes(user.role)) {
        throw new Error("You do not have admin access.");
      }

      // Preserve customer session
      localStorage.setItem("adminToken", token);

      localStorage.setItem("adminRole", user.role);

      localStorage.setItem("adminUser", JSON.stringify(user));

      alert("Admin login successful!");

      navigate("/admin", { replace: true });
    } catch (error) {
      console.error("ADMIN LOGIN ERROR:", error);

      alert(
        error.response?.data?.message || error.message || "Admin login failed.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login">
      <div className="login-wrapper">
        <img src={logo} alt="Captain's Choice" className="adminlogo" />

        <p className="sub-text">Admin Portal</p>

        <form className="login-card" onSubmit={handleLogin}>
          <h3>Login</h3>

          <label>Email Address</label>

          <input
            type="email"
            placeholder="Enter email address"
            value={form.email}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                email: e.target.value,
              }))
            }
            required
          />

          <label>Password</label>

          <input
            type="password"
            placeholder="Enter password"
            value={form.password}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                password: e.target.value,
              }))
            }
            required
          />

          <button type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        <p className="footer">© 2026 Captain's Choice. All rights reserved.</p>
      </div>
    </div>
  );
};

export default AdminLogin;
