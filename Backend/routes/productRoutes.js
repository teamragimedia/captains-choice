
const express = require("express");
const fs = require("fs");
const path = require("path");

const upload = require("../middleware/upload");
const importUpload = require("../middleware/importUpload");

const {
  importProducts,
} = require("../controllers/productImportController");

const {
  exportProducts,
} = require("../controllers/productExportController");

const {
  updateProductsFromExcel,
} = require("../controllers/productUpdateExcelController");

const router = express.Router();

const db = require("../config/db");
const verifyAdmin = require("../middleware/verifyAdmin");

const uploadProductImages = upload.fields([
  { name: "images", maxCount: 4 },
  { name: "image", maxCount: 1 },
]);

// Get uploaded files (supports old image field too)
const getUploadedImages = (req) => {
  return [
    ...(req.files?.images || []),
    ...(req.files?.image || []),
  ];
};

// Parse existing image filenames sent by frontend
const parseExistingImages = (value) => {
  if (value === undefined) return null;

  try {
    const parsed = JSON.parse(value);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (item) => typeof item === "string" && item.trim()
    );
  } catch {
    return [];
  }
};

// Attach gallery images to product records
const attachProductImages = async (products) => {
  if (!products.length) return products;

  const ids = products.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");

  const [imageRows] = await db.query(
    `
    SELECT product_id, image, sort_order
    FROM product_images
    WHERE product_id IN (${placeholders})
    ORDER BY sort_order ASC, id ASC
    `,
    ids
  );

  const imageMap = {};

  imageRows.forEach((row) => {
    if (!imageMap[row.product_id]) {
      imageMap[row.product_id] = [];
    }

    imageMap[row.product_id].push(row.image);
  });

  return products.map((product) => {
    const images = imageMap[product.id] || [];

    // Backward compatibility for existing products
    const gallery = images.length
      ? images
      : product.image
        ? [product.image]
        : [];

    return {
      ...product,
      image: product.image || gallery[0] || null,
      images: gallery,
    };
  });
};

/* =====================================================
   GET ALL PRODUCTS
===================================================== */

router.get("/", async (req, res) => {
  try {
    const { category } = req.query;

    let sql = "SELECT * FROM products";
    const values = [];

    if (category) {
      sql += " WHERE LOWER(category) = LOWER(?)";
      values.push(category);
    }

    sql += " ORDER BY id DESC";

    const [rows] = await db.query(sql, values);

    const products = await attachProductImages(rows);

    res.json(products);
  } catch (error) {
    console.error("GET PRODUCTS ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Database error",
    });
  }
});

/* =====================================================
   EXPORT PRODUCTS
===================================================== */

router.get("/export", verifyAdmin, exportProducts);

/* =====================================================
   UPDATE PRODUCTS FROM EXCEL
===================================================== */

router.post(
  "/update-excel",
  verifyAdmin,
  importUpload.single("excel"),
  updateProductsFromExcel
);

/* =====================================================
   GET SINGLE PRODUCT
===================================================== */

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query(
      "SELECT * FROM products WHERE id = ?",
      [id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const products = await attachProductImages(rows);

    res.json(products[0]);
  } catch (error) {
    console.error("GET SINGLE PRODUCT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Database error",
    });
  }
});

/* =====================================================
   ADD PRODUCT
===================================================== */

router.post(
  "/",
  verifyAdmin,
  uploadProductImages,
  async (req, res) => {
    const connection = await db.getConnection();

    try {
      const {
        name,
        weight,
        price,
        category,
        stock,
        sku,
        barcode,
        gst_rate,
        hsn_code,
      } = req.body;

      const uploadedFiles = getUploadedImages(req);

      if (uploadedFiles.length > 4) {
        throw new Error("Maximum 4 images are allowed.");
      }

      const imageNames = uploadedFiles.map(
        (file) => file.filename
      );

      const primaryImage = imageNames[0] || null;

      await connection.beginTransaction();

      const [result] = await connection.query(
        `
        INSERT INTO products
        (
          name,
          weight,
          price,
          category,
          stock,
          sku,
          barcode,
          gst_rate,
          hsn_code,
          image,
          purchaseCount,
          stockSold
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          name,
          weight,
          Number(price),
          category,
          Number(stock || 0),
          sku || null,
          barcode || null,
          Number(gst_rate || 0),
          hsn_code || null,
          primaryImage,
          0,
          0,
        ]
      );

      const productId = result.insertId;

      for (let i = 0; i < imageNames.length; i++) {
        await connection.query(
          `
          INSERT INTO product_images
          (product_id, image, sort_order)
          VALUES (?, ?, ?)
          `,
          [productId, imageNames[i], i]
        );
      }

      await connection.commit();

      res.json({
        success: true,
        message: "Product added successfully",
        productId,
        image: primaryImage,
        images: imageNames,
      });
    } catch (error) {
      await connection.rollback();

      console.error("ADD PRODUCT ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message || "Product add failed",
      });
    } finally {
      connection.release();
    }
  }
);

/* =====================================================
   UPDATE PRODUCT
===================================================== */

router.put(
  "/:id",
  verifyAdmin,
  uploadProductImages,
  async (req, res) => {
    const connection = await db.getConnection();

    try {
      const { id } = req.params;

      const {
        name,
        weight,
        price,
        category,
        stock,
        sku,
        barcode,
        gst_rate,
        hsn_code,
      } = req.body;

      const uploadedFiles = getUploadedImages(req);

      const newImages = uploadedFiles.map(
        (file) => file.filename
      );

      await connection.beginTransaction();

      const [productRows] = await connection.query(
        "SELECT * FROM products WHERE id = ? FOR UPDATE",
        [id]
      );

      if (!productRows.length) {
        await connection.rollback();

        return res.status(404).json({
          success: false,
          message: "Product not found",
        });
      }

      const currentProduct = productRows[0];

      const [currentImages] = await connection.query(
        `
        SELECT image
        FROM product_images
        WHERE product_id = ?
        ORDER BY sort_order ASC, id ASC
        `,
        [id]
      );

      const existingImagesFromDB = currentImages.length
        ? currentImages.map((item) => item.image)
        : currentProduct.image
          ? [currentProduct.image]
          : [];

      const requestedExistingImages = parseExistingImages(
        req.body.existingImages
      );

      let finalImages =
        requestedExistingImages !== null
          ? requestedExistingImages
          : existingImagesFromDB;

      // Keep only images belonging to this product.
      if (requestedExistingImages !== null) {
        finalImages = finalImages.filter((image) =>
          existingImagesFromDB.includes(image)
        );
      }

      finalImages = [...finalImages, ...newImages];

      if (finalImages.length > 4) {
        throw new Error("Maximum 4 images are allowed.");
      }

      const primaryImage =
        finalImages[0] || null;

      await connection.query(
        `
        UPDATE products
        SET
          name = ?,
          weight = ?,
          price = ?,
          category = ?,
          stock = ?,
          sku = ?,
          barcode = ?,
          gst_rate = ?,
          hsn_code = ?,
          image = ?
        WHERE id = ?
        `,
        [
          name,
          weight,
          Number(price),
          category,
          Number(stock || 0),
          sku || null,
          barcode || null,
          Number(gst_rate || 0),
          hsn_code || null,
          primaryImage,
          id,
        ]
      );

      await connection.query(
        "DELETE FROM product_images WHERE product_id = ?",
        [id]
      );

      for (let i = 0; i < finalImages.length; i++) {
        await connection.query(
          `
          INSERT INTO product_images
          (product_id, image, sort_order)
          VALUES (?, ?, ?)
          `,
          [id, finalImages[i], i]
        );
      }

      await connection.commit();

      res.json({
        success: true,
        message: "Product updated successfully",
        image: primaryImage,
        images: finalImages,
      });
    } catch (error) {
      await connection.rollback();

      console.error("UPDATE PRODUCT ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message || "Update failed",
      });
    } finally {
      connection.release();
    }
  }
);

/* =====================================================
   DELETE PRODUCT
===================================================== */

router.delete("/:id", verifyAdmin, async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;

    await connection.beginTransaction();

    await connection.query(
      "DELETE FROM product_images WHERE product_id = ?",
      [id]
    );

    await connection.query(
      "DELETE FROM products WHERE id = ?",
      [id]
    );

    await connection.commit();

    res.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    await connection.rollback();

    console.error("DELETE PRODUCT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Delete failed",
    });
  } finally {
    connection.release();
  }
});

module.exports = router;
