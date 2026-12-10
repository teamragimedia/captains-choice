const express = require("express");
const router = express.Router();

const db = require("../config/db");
const auth = require("../middleware/Auth");

const { getProfile } = require("../controllers/userController");

/* ================= GET PROFILE ================= */

router.get("/profile", auth, getProfile);

/* ================= GET CUSTOMER DETAILS ================= */

router.get("/me", auth, async (req, res) => {
  try {
    const customerId = req.customerId;

    const [result] = await db.query(
      `
      SELECT *
      FROM customers
      WHERE id = ?
      `,
      [customerId],
    );

    if (result.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json(result[0]);
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
});

/* ================= SUBMIT PROFILE ================= */

router.post("/submit-profile", auth, async (req, res) => {
  try {
    const customerId = req.customerId;

    const {
      business_name = "",
      name = "",
      email = "",
      phone = "",
      gst = "",
      fssai = "",
      business_type = "",
      monthly_volume = "",
    } = req.body;

    // Check existing profile status
    const [checkResult] = await db.query(
      `
      SELECT is_profile_submitted
      FROM customers
      WHERE id = ?
      `,
      [customerId],
    );

    if (checkResult.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (checkResult[0].is_profile_submitted) {
      return res.status(400).json({
        message: "Already submitted",
      });
    }

    // Update customer profile
    await db.query(
      `
      UPDATE customers
      SET
        business_name = ?,
        name = ?,
        email = ?,
        phone = ?,
        gst = ?,
        fssai = ?,
        business_type = ?,
        monthly_volume = ?,
        is_profile_submitted = 1,
        is_profile_approved = 0
      WHERE id = ?
      `,
      [
        business_name,
        name,
        email,
        phone,
        gst,
        fssai,
        business_type,
        monthly_volume,
        customerId,
      ],
    );

    res.json({
      success: true,
      message: "Profile submitted successfully",
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
});

/* ================= ADMIN APPROVE ================= */

router.put("/approve/:id", async (req, res) => {
  try {
    const id = req.params.id;

    await db.query(
      `
      UPDATE customers
      SET is_profile_approved = 1
      WHERE id = ?
      `,
      [id],
    );

    res.json({
      success: true,
      message: "Approved successfully",
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      message: "Server Error",
    });
  }
});

/* ================= USER STATS ================= */

router.get("/stats", async (req, res) => {
  try {
    res.json({
      totalOrders: 0,
      totalProducts: 0,
      totalUsers: 0,
    });
  } catch (err) {
    res.status(500).json({
      error: "Server error",
    });
  }
});

module.exports = router;
