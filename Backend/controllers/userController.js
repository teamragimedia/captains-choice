const db = require("../config/db");

exports.getProfile = async (req, res) => {
  try {
    // Get authenticated customer ID from JWT middleware
    const userId = req.customerId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    // Fetch customer details
    const [user] = await db.query(
      `
      SELECT *
      FROM customers
      WHERE id = ?
      `,
      [userId],
    );

    if (user.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Customer not found",
      });
    }

    // Fetch customer addresses
    const [addresses] = await db.query(
      `
      SELECT *
      FROM addresses
      WHERE customer_id = ?
      `,
      [userId],
    );

    return res.json({
      user: user[0],
      addresses,
    });
  } catch (err) {
    console.error("GET CUSTOMER PROFILE ERROR:", err);

    return res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};
