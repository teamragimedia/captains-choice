const express = require("express");
const router = express.Router();
const PDFDocument = require("pdfkit");

const db = require("../config/db");
const Auth = require("../middleware/Auth");
const AdminAuth = require("../middleware/AdminAuth");

/* =========================================
   CUSTOMER: GET MY INVOICES
   GET /api/invoices/my
========================================= */
router.get("/my", Auth, async (req, res) => {
  try {
    const customerId = Number(req.customerId);

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Please log in to view invoices.",
      });
    }

    const [invoices] = await db.query(
      `SELECT *
       FROM invoices
       WHERE customer_id = ?
       ORDER BY id DESC`,
      [customerId],
    );

    return res.json({ success: true, invoices });
  } catch (error) {
    console.error("Fetch customer invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoices.",
    });
  }
});

/* =========================================
   ADMIN: GET ALL INVOICES
   GET /api/invoices
========================================= */
router.get("/", AdminAuth, async (req, res) => {
  try {
    const [invoices] = await db.query(
      `SELECT
         i.*,
         c.name AS customer_name,
         c.email AS customer_email,
         c.phone AS customer_phone
       FROM invoices i
       LEFT JOIN customers c ON c.id = i.customer_id
       ORDER BY i.id DESC`,
    );

    return res.json({ success: true, invoices });
  } catch (error) {
    console.error("Fetch all invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch invoices.",
    });
  }
});

/* =========================================
   ADMIN: CREATE INVOICE
   POST /api/invoices/create
========================================= */
router.post("/create", AdminAuth, async (req, res) => {
  try {
    const customerId = Number(req.body.customer_id);
    const orderId = Number(req.body.order_id);
    const amount = Number(req.body.amount);

    if (
      !Number.isSafeInteger(customerId) ||
      customerId <= 0 ||
      !Number.isSafeInteger(orderId) ||
      orderId <= 0 ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid customer ID, order ID and amount are required.",
      });
    }

    const [orders] = await db.query(
      `SELECT id, customer_id, total_price, payment_status
       FROM orders
       WHERE id = ?
       LIMIT 1`,
      [orderId],
    );

    if (!orders.length) {
      return res.status(404).json({
        success: false,
        message: "Order not found.",
      });
    }

    const order = orders[0];

    if (Number(order.customer_id) !== customerId) {
      return res.status(400).json({
        success: false,
        message: "The order does not belong to this customer.",
      });
    }

    const orderAmount = Number(order.total_price);

    if (!Number.isFinite(orderAmount) || orderAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "The order has an invalid total.",
      });
    }

    const paymentStatus = String(order.payment_status || "").toLowerCase();

    if (!["paid", "captured"].includes(paymentStatus)) {
      return res.status(409).json({
        success: false,
        message: "An invoice can only be created for a paid order.",
      });
    }

    const adminId =
      req.admin?.id ?? req.admin?.adminId ?? req.admin?.userId ?? null;

    if (!adminId) {
      return res.status(401).json({
        success: false,
        message: "Admin identity is missing from the login token.",
      });
    }

    const [result] = await db.query(
      `INSERT INTO invoices
         (customer_id, order_id, amount, status, created_by)
       VALUES (?, ?, ?, 'Paid', ?)`,
      [customerId, orderId, orderAmount, adminId],
    );

    const [createdInvoices] = await db.query(
      `SELECT *
       FROM invoices
       WHERE id = ?
       LIMIT 1`,
      [result.insertId],
    );

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully.",
      invoice: createdInvoices[0],
    });
  } catch (error) {
    console.error("Create invoice error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create invoice.",
    });
  }
});

/* =========================================
   ADMIN: GET SINGLE INVOICE DETAILS
   GET /api/invoices/:id
========================================= */
router.get("/:id", AdminAuth, async (req, res) => {
  try {
    const invoiceId = Number(req.params.id);

    if (!Number.isSafeInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const [invoices] = await db.query(
      `SELECT
         i.*,
         c.name AS customer_name,
         c.email AS customer_email,
         c.phone AS customer_phone,
         o.order_number,
         o.created_at AS order_created_at,
         o.payment_status AS order_payment_status,
         o.payment_method AS order_payment_method
       FROM invoices i
       LEFT JOIN customers c
         ON c.id = i.customer_id
       LEFT JOIN orders o
         ON o.id = i.order_id
       WHERE i.id = ?
       LIMIT 1`,
      [invoiceId],
    );

    if (!invoices.length) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    const invoice = invoices[0];

    // Keep the original invoice status, but expose the order's
    // actual payment details under the field names the UI can use.
    invoice.payment_status =
      invoice.order_payment_status ||
      invoice.payment_status ||
      invoice.status ||
      null;

    invoice.payment_method =
      invoice.order_payment_method || invoice.payment_method || null;

    return res.json({
      success: true,
      invoice,
    });
  } catch (error) {
    console.error("Fetch invoice details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load invoice details.",
      error: error.message,
    });
  }
});

/* =========================================
   CUSTOMER: DOWNLOAD TAX INVOICE PDF
   GET /api/invoices/:id/download
========================================= */
router.get("/:id/download", Auth, async (req, res) => {
  try {
    const customerId = Number(req.customerId);
    const invoiceId = Number(req.params.id);

    if (!Number.isSafeInteger(customerId) || customerId <= 0) {
      return res.status(401).json({
        success: false,
        message: "Please log in to download your invoice.",
      });
    }

    if (!Number.isSafeInteger(invoiceId) || invoiceId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    // Fetch only the invoice belonging to this customer.
    const [rows] = await db.query(
      `SELECT
          i.id AS invoice_record_id,
          i.invoice_id,
          i.amount AS invoice_amount,
          i.status AS invoice_status,
          i.created_at AS invoice_date,
          i.customer_id,
          i.order_id,

          c.name AS customer_name,
          c.email AS customer_email,
          c.phone AS customer_phone,

          o.order_number,
          o.subtotal,
          o.discount,
          o.gst,
          o.shipping,
          o.total_price,
          o.payment_status,
          o.payment_method,
          o.address_id

       FROM invoices i
       LEFT JOIN customers c ON c.id = i.customer_id
       LEFT JOIN orders o ON o.id = i.order_id
       WHERE i.id = ? AND i.customer_id = ?
       LIMIT 1`,
      [invoiceId, customerId],
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    const invoice = rows[0];

    // Get itemised products for the order.
    const [items] = await db.query(
      `SELECT
          oi.product_name,
          oi.hsn_code,
          oi.quantity,
          oi.price,
          oi.total,
          oi.taxable_value,
          oi.gst_rate,
          oi.cgst_amount,
          oi.sgst_amount,
          oi.igst_amount,
          oi.sku,
          p.weight
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?
       ORDER BY oi.id ASC`,
      [invoice.order_id],
    );

    // Load seller details.
    const [settings] = await db.query(
      `SELECT *
       FROM company_gst_settings
       ORDER BY id ASC
       LIMIT 1`,
    );

    const seller = settings[0] || {};

    // Load shipping address if one is available.
    const [addresses] = await db.query(
      `SELECT *
       FROM addresses
       WHERE id = ?
       LIMIT 1`,
      [invoice.address_id],
    );

    const address = addresses[0] || {};

    const doc = new PDFDocument({
      size: "A4",
      margin: 28,
      bufferPages: true,
      info: {
        Title: `Tax Invoice INV-${invoice.invoice_record_id}`,
        Author: seller.company_name || "Captain Choice",
      },
    });

    const filename = `INV-${invoice.invoice_record_id}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);

    doc.on("error", (error) => {
      console.error("PDF generation error:", error);
      if (!res.destroyed) res.destroy(error);
    });

    doc.pipe(res);

    const pageWidth = 539;
    const left = 28;
    const right = left + pageWidth;

    const navy = "#28476B";
    const paleBlue = "#D6E4F3";
    const cream = "#D8D1A5";
    const lightGreen = "#EAF2E2";

    const money = (value) =>
      Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

    const line = (x1, y1, x2, y2, color = "#333333") => {
      doc
        .save()
        .strokeColor(color)
        .lineWidth(0.5)
        .moveTo(x1, y1)
        .lineTo(x2, y2)
        .stroke()
        .restore();
    };

    const cell = (x, y, w, h, text = "", options = {}) => {
      doc
        .save()
        .fillColor(options.fill || "#FFFFFF")
        .rect(x, y, w, h)
        .fill();

      doc
        .save()
        .strokeColor("#333333")
        .lineWidth(0.5)
        .rect(x, y, w, h)
        .stroke();

      doc
        .font(options.bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(options.size || 8)
        .fillColor(options.color || "#111111")
        .text(String(text ?? ""), x + 4, y + 4, {
          width: w - 8,
          height: h - 5,
          align: options.align || "left",
          lineBreak: false,
          ellipsis: true,
        });

      doc.restore();
      doc.restore();
    };

    // Seller header and logo placeholder.
    const headerY = 25;
    const sellerW = 365;
    const logoW = pageWidth - sellerW;
    const sellerRows = [
      ["Company/Seller Name:", seller.company_name || "Captain Choice"],
      ["Address:", seller.address || ""],
      ["Phone No.:", seller.phone || ""],
      ["Email ID:", seller.email || ""],
      ["GSTIN:", seller.gstin || ""],
      [
        "State:",
        [seller.state || "", seller.state_code || ""]
          .filter(Boolean)
          .join(" - "),
      ],
    ];

    sellerRows.forEach(([label, value], index) => {
      const y = headerY + index * 15;

      cell(left, y, sellerW, 15, `${label} ${value}`, {
        fill: paleBlue,
        bold: index === 0,
        size: 8,
      });
    });

    cell(left + sellerW, headerY, logoW, 90, "LOGO", {
      fill: "#A8C3E2",
      bold: true,
      size: 22,
      align: "center",
    });

    let y = headerY + 90;

    doc.rect(left, y, pageWidth, 14).fill(navy);
    y += 14;

    cell(left, y, pageWidth, 28, "Tax Invoice", {
      bold: true,
      size: 19,
      align: "center",
    });

    y += 28;
    doc.rect(left, y, pageWidth, 14).fill(navy);
    y += 14;

    // Billing and shipping information.
    const half = pageWidth / 2;
    const detailsHeight = 17;

    cell(left, y, half, detailsHeight, "Bill To:", {
      fill: lightGreen,
      bold: true,
    });

    cell(left + half, y, half, detailsHeight, "Shipping To:", {
      fill: lightGreen,
      bold: true,
    });

    y += detailsHeight;

    const billRows = [
      `Name: ${invoice.customer_name || ""}`,
      `Address: ${address.address || address.address_line1 || ""}`,
      `Contact No.: ${invoice.customer_phone || ""}`,
      `GSTIN No.:`,
      `State:`,
    ];

    const shipRows = [
      `Name: ${address.name || invoice.customer_name || ""}`,
      `Address: ${address.address || address.address_line1 || ""}`,
      `Contact No.: ${address.phone || invoice.customer_phone || ""}`,
      `GSTIN No.:`,
      `State: ${address.state || ""}`,
    ];

    billRows.forEach((text, index) => {
      cell(left, y, half, detailsHeight, text);
      cell(left + half, y, half, detailsHeight, shipRows[index], {
        fill: lightGreen,
      });
      y += detailsHeight;
    });

    cell(
      left,
      y,
      half,
      detailsHeight,
      `Invoice No.: INV-${invoice.invoice_record_id}`,
      { fill: paleBlue, bold: true },
    );

    cell(
      left + half,
      y,
      half,
      detailsHeight,
      `Date: ${new Date(invoice.invoice_date).toLocaleDateString("en-IN")}`,
      { fill: lightGreen, bold: true },
    );

    y += detailsHeight + 12;

    // Itemised product table.
    const columns = [
      { label: "#", width: 25, align: "center" },
      { label: "Item name", width: 116 },
      { label: "HSN", width: 45, align: "center" },
      { label: "QTY", width: 34, align: "center" },
      { label: "Unit", width: 40, align: "center" },
      { label: "Price/Unit", width: 61, align: "right" },
      { label: "GST %", width: 40, align: "center" },
      { label: "Amount", width: 84, align: "right" },
    ];

    const headerHeight = 24;
    let x = left;

    columns.forEach((column) => {
      cell(x, y, column.width, headerHeight, column.label, {
        fill: cream,
        bold: true,
        align: column.align || "left",
        size: 7,
      });
      x += column.width;
    });

    y += headerHeight;

    const itemHeight = 20;
    let itemSubtotal = 0;
    let totalQuantity = 0;

    items.forEach((item, index) => {
      if (y > 660) {
        doc.addPage();
        y = 35;
      }

      const qty = Number(item.quantity || 0);
      const total = Number(item.total || 0);

      itemSubtotal += total;
      totalQuantity += qty;

      const values = [
        index + 1,
        item.product_name || "Product",
        item.hsn_code || "—",
        qty,
        item.weight || "—",
        money(item.price),
        `${Number(item.gst_rate || 0)}%`,
        money(total),
      ];

      x = left;

      columns.forEach((column, columnIndex) => {
        cell(x, y, column.width, itemHeight, values[columnIndex], {
          fill: index % 2 === 0 ? "#FFFFFF" : "#E3EBF5",
          align: column.align || "left",
          size: 7,
        });

        x += column.width;
      });

      y += itemHeight;
    });

    // Item total row.
    cell(left, y, 220, 22, "Total", {
      fill: navy,
      color: "#FFFFFF",
      bold: true,
      align: "center",
    });

    cell(left + 220, y, 34, 22, totalQuantity, {
      fill: navy,
      color: "#FFFFFF",
      bold: true,
      align: "center",
    });

    cell(left + 254, y, pageWidth - 254, 22, money(itemSubtotal), {
      fill: navy,
      color: "#FFFFFF",
      bold: true,
      align: "right",
    });

    y += 35;

    // Amount in words and financial summary.
    const wordsX = left;
    const wordsW = 220;
    const summaryX = left + 220;
    const summaryW = pageWidth - 220;

    cell(wordsX, y, wordsW, 25, "Amount in words:", {
      fill: paleBlue,
      bold: true,
    });

    cell(
      wordsX,
      y + 25,
      wordsW,
      65,
      "Please verify the total before issuing this invoice.",
      { fill: paleBlue, size: 8 },
    );

    const summary = [
      ["Sub Total:", money(invoice.subtotal)],
      ["Packaging Fee:", money(invoice.packaging_fee || 0)],
      ["Delivery Fee:", money(invoice.shipping)],
      ["Discount:", money(invoice.discount)],
      ["GST:", money(invoice.gst)],
      ["Total:", money(invoice.total_price)],
      [
        "Received:",
        money(invoice.payment_status === "paid" ? invoice.total_price : 0),
      ],
      [
        "Balance:",
        money(invoice.payment_status === "paid" ? 0 : invoice.total_price),
      ],
    ];

    const summaryRowHeight = 19;

    summary.forEach(([label, value], index) => {
      const rowY = y + index * summaryRowHeight;
      const isTotal = label === "Total:";

      cell(summaryX, rowY, summaryW * 0.62, summaryRowHeight, label, {
        fill: isTotal ? cream : index % 2 ? "#FFFFFF" : paleBlue,
        bold: isTotal,
      });

      cell(
        summaryX + summaryW * 0.62,
        rowY,
        summaryW * 0.38,
        summaryRowHeight,
        value,
        {
          fill: isTotal ? cream : index % 2 ? "#FFFFFF" : paleBlue,
          bold: isTotal,
          align: "right",
        },
      );
    });

    y += Math.max(90, summary.length * summaryRowHeight) + 15;

    if (y > 750) {
      doc.addPage();
      y = 40;
    }

    cell(left, y, wordsW, 70, "Company seal and signature", {
      fill: paleBlue,
      align: "center",
    });

    doc
      .fontSize(9)
      .fillColor("#555555")
      .text("Thank you for shopping with Captain's Choice.", left, y + 80, {
        width: pageWidth,
        align: "center",
      });

    doc.end();
  } catch (error) {
    console.error("Customer invoice download error:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: "Unable to generate invoice PDF.",
      });
    }

    res.destroy(error);
  }
});

module.exports = router;
