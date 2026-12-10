const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const secret = process.env.JWT_CUSTOMER_SECRET;

    // Check JWT secret
    if (!secret) {
      console.error("JWT_CUSTOMER_SECRET is not configured.");

      return res.status(500).json({
        success: false,
        message: "Authentication configuration error",
      });
    }

    // Check authorization header
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Login required",
      });
    }

    const token = authHeader.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication token missing",
      });
    }

    // Verify application JWT
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"],
    });

    // Support existing customerId and legacy id payloads
    const customerId = Number(decoded.customerId ?? decoded.id);

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid customer token",
      });
    }

    // Attach authenticated customer information
    req.user = {
      ...decoded,
      id: customerId,
      customerId: customerId,
    };

    req.customerId = customerId;

    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again.",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};
