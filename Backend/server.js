require("dotenv").config();

const express = require("express");
const cors = require("cors");
const db = require("./config/db");
const path = require("path");
const jwt = require("jsonwebtoken");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const admin = require("./config/firebaseAdmin");

console.log("=== SERVER STARTING ===");
console.log("DB_PORT =", process.env.DB_PORT);
console.log("PORT =", process.env.PORT);
console.log("DB_HOST =", process.env.DB_HOST);
console.log("DB_NAME =", process.env.DB_NAME);
console.log("DB_USER =", process.env.DB_USER);

process.on("uncaughtException", (err) => {
  console.error("UNCAUGHT EXCEPTION:", err);
});

process.on("unhandledRejection", (err) => {
  console.error("UNHANDLED REJECTION:", err);
});

const app = express();

/* ================= AUTH RATE LIMIT ================= */

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: "Too many attempts. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/* ================= MIDDLEWARE ================= */

const allowedOrigins = [
  "http://localhost:5173",
  "https://captainschoice.in",
  "https://www.captainschoice.in",
  "https://wheat-shark-791228.hostingersite.com",
  "https://blanchedalmond-toad-950794.hostingersite.com",
];

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.error("CORS rejected origin:", origin);
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  }),
);

/* ================= RAZORPAY WEBHOOK ================= */

app.use(
  "/api/payments/webhook",
  express.raw({
    type: "application/json",
    limit: "1mb",
  }),
);

/* ================= JSON PARSER ================= */

app.use(
  express.json({
    limit: "10mb",
  }),
);

/* ================= REQUEST LOGGER ================= */

app.use((req, res, next) => {
  console.log(new Date().toISOString(), req.method, req.originalUrl);

  next();
});

/* ================= CUSTOMER HEADER ================= */

app.use((req, res, next) => {
  const customerId = req.headers.customerid;

  if (customerId) {
    req.customerId = customerId;
  }

  next();
});

/* ================= ROUTES IMPORT ================= */

const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const userRoutes = require("./routes/userRoutes");
const addressRoutes = require("./routes/addressRoutes");
const wishlistRoutes = require("./routes/wishlistRoutes");
const recurringRoutes = require("./routes/recurringRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const adminRoutes = require("./routes/adminRoutes");
const adminAuthRoutes = require("./routes/adminAuthRoutes");
const dashboardRoutes = require("./routes/dashboard");
const wasteRoutes = require("./routes/waste");
const orderRoutes = require("./routes/orderRoutes");
const inventoryRoutes = require("./routes/inventoryRoutes");
const analyticsRoutes = require("./routes/analytics");
const reportRoutes = require("./routes/reports");
const shippingRoutes = require("./routes/shipping");
const customerRoutes = require("./routes/customers");
const staffRoutes = require("./routes/staff");
const cartRoutes = require("./routes/cartRoutes");
const purchaseReportRoutes = require("./routes/purchaseReportRoutes");
const salesReportRoutes = require("./routes/salesReportRoutes");
const transactionReportRoutes = require("./routes/transactionReportRoutes");
const comparisonReportRoutes = require("./routes/comparisonReportRoutes");
const profitReportRoutes = require("./routes/profitReportRoutes");
const reportsRoutes = require("./routes/reportsRoutes");
const gstReportRoutes = require("./routes/gstReportRoutes");
const purchaseRoutes = require("./routes/purchaseRoutes");
const supplierRoutes = require("./routes/supplierRoutes");
const exportRoutes = require("./routes/exportRoutes");
const paymentRoutes = require("./routes/paymentRoutes");

/* ================= FIREBASE LOGIN ================= */

app.post("/api/auth/firebase-login", authLimiter, async (req, res) => {
  let connection;

  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Firebase authentication token required",
      });
    }

    const firebaseToken = authHeader.slice(7).trim();

    if (!firebaseToken) {
      return res.status(401).json({
        success: false,
        message: "Firebase token is missing",
      });
    }

    if (!process.env.JWT_CUSTOMER_SECRET) {
      console.error("JWT_CUSTOMER_SECRET is missing");

      return res.status(500).json({
        success: false,
        message: "Authentication configuration error",
      });
    }

    // Verify Firebase ID token
    const decodedToken = await admin.auth().verifyIdToken(firebaseToken);

    // Accept only Firebase phone authentication
    if (
      decodedToken.firebase?.sign_in_provider !== "phone" ||
      !decodedToken.phone_number
    ) {
      return res.status(401).json({
        success: false,
        message: "Verified phone authentication required",
      });
    }

    const firebaseUid = decodedToken.uid;
    const phone = decodedToken.phone_number;

    connection = await db.getConnection();

    await connection.beginTransaction();

    // First find customer using Firebase UID
    const [firebaseUsers] = await connection.query(
      `
        SELECT *
        FROM customers
        WHERE firebase_uid = ?
        LIMIT 1
        FOR UPDATE
        `,
      [firebaseUid],
    );

    let customer = firebaseUsers[0] || null;

    // If Firebase UID is not found, check existing phone number
    if (!customer) {
      const phoneVariants = [phone];

      // Support existing Indian customers stored without +91
      if (phone.startsWith("+91")) {
        phoneVariants.push(phone.slice(3));
      }

      const [phoneUsers] = await connection.query(
        `
          SELECT *
          FROM customers
          WHERE phone IN (?, ?)
          FOR UPDATE
          `,
        phoneVariants,
      );

      // Do not automatically link ambiguous phone records
      if (phoneUsers.length > 1) {
        await connection.rollback();

        return res.status(409).json({
          success: false,
          message:
            "Multiple customer records use this phone number. Please contact support.",
        });
      }

      customer = phoneUsers[0] || null;
    }

    // Existing customer
    if (customer) {
      // Prevent linking a different Firebase identity
      if (customer.firebase_uid && customer.firebase_uid !== firebaseUid) {
        await connection.rollback();

        return res.status(409).json({
          success: false,
          message: "This phone number is linked to another account.",
        });
      }

      // Update verified Firebase identity
      await connection.query(
        `
          UPDATE customers
          SET
            firebase_uid = ?,
            phone = ?,
            phone_verified = 1
          WHERE id = ?
          `,
        [firebaseUid, phone, customer.id],
      );
    } else {
      // Create new customer
      const [insertResult] = await connection.query(
        `
          INSERT INTO customers
          (
            firebase_uid,
            phone,
            phone_verified
          )
          VALUES (?, ?, 1)
          `,
        [firebaseUid, phone],
      );

      customer = {
        id: insertResult.insertId,
        firebase_uid: firebaseUid,
        phone,
        phone_verified: 1,
        is_profile_submitted: 0,
      };
    }

    await connection.commit();

    // Generate existing application JWT
    const token = jwt.sign(
      {
        customerId: customer.id,
      },
      process.env.JWT_CUSTOMER_SECRET,
      {
        expiresIn: "7d",
        algorithm: "HS256",
      },
    );

    console.log("Firebase customer login successful:", customer.id);

    return res.status(200).json({
      success: true,
      token,
      customerId: customer.id,
      isNewUser: !customer.is_profile_submitted,
      message: "Login successful",
      customer: {
        id: customer.id,
        phone,
        phone_verified: 1,
        name: customer.name || "",
        email: customer.email || "",
        is_profile_submitted: customer.is_profile_submitted || 0,
        is_profile_approved: customer.is_profile_approved || 0,
      },
    });
  } catch (error) {
    if (connection) {
      await connection.rollback().catch(() => {});
    }

    console.error("FIREBASE CUSTOMER LOGIN ERROR:", error.message);

    if (
      error.code === "auth/id-token-expired" ||
      error.code === "auth/argument-error" ||
      error.code === "auth/invalid-id-token" ||
      error.code === "auth/invalid-credential"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired Firebase token",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Customer authentication failed",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

/* ================= STATIC UPLOADS ================= */

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* ================= ADMIN ROUTES ================= */

app.use("/api/admin", adminRoutes);
app.use("/api/admin-auth", adminAuthRoutes);

/* ================= MAIN APIs ================= */

app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/user", userRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/recurring", recurringRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/waste", wasteRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/recurring-orders", recurringRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/shipping", shippingRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/purchase-reports", purchaseReportRoutes);
app.use("/api/sales-reports", salesReportRoutes);
app.use("/api/transaction-reports", transactionReportRoutes);
app.use("/api/comparison-reports", comparisonReportRoutes);
app.use("/api/profit-reports", profitReportRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/gst-reports", gstReportRoutes);
app.use("/api/purchases", purchaseRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api/export", exportRoutes);
app.use("/api/payments", paymentRoutes);

/* ================= REACT BUILD ================= */

app.use(express.static(path.join(__dirname, "../dist")));

app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, "../dist/index.html"));
});

/* ================= DATABASE CHECK ================= */

(async () => {
  try {
    await db.query("SELECT 1");

    console.log("DATABASE CONNECTED");
  } catch (err) {
    console.error("DATABASE ERROR:", err);
  }
})();

/* ================= START SERVER ================= */

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
