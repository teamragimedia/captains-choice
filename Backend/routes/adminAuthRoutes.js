const express = require("express");
const router = express.Router();

const db = require("../config/db");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");

/* =========================================================
   ADMIN LOGIN
   POST /api/admin-auth/login
========================================================= */

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password required.",
      });
    }

    // 2. Validate JWT secret
    const SECRET = process.env.JWT_ADMIN_SECRET;

    if (!SECRET) {
      console.error("JWT_ADMIN_SECRET is missing from environment.");

      return res.status(500).json({
        success: false,
        message: "Server authentication configuration error.",
      });
    }

    console.log("ADMIN LOGIN REQUEST:", email);

    // 3. Find admin user
    const [rows] = await db.query(
      `
      SELECT *
      FROM users
      WHERE email = ?
      LIMIT 1
      `,
      [email.trim().toLowerCase()],
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = rows[0];

    // 4. Check account status
    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Contact Super Admin.",
      });
    }

    // 5. Validate role
    const role = user.role?.toLowerCase().trim();

    const allowedRoles = ["admin", "manager", "superadmin"];

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have admin access.",
      });
    }

    // 6. Verify password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // 7. Generate admin JWT
    const token = jwt.sign(
      {
        id: user.id,
        role: role,
      },
      SECRET,
      {
        expiresIn: "1d",
      },
    );

    // 8. Send response
    return res.status(200).json({
      success: true,
      message: "Admin login successful.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: role,
      },
    });
  } catch (error) {
    console.error("ADMIN LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Server error during admin login.",
    });
  }
});

module.exports = router;
