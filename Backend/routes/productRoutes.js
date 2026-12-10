const express = require("express");
const fs = require("fs");
const path = require("path");

const upload = require("../middleware/upload");
const importUpload = require("../middleware/importUpload");

const { importProducts } = require("../controllers/productImportController");
const { exportProducts } = require("../controllers/productExportController");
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

// Uploaded images
const getUploadedImages = (req) => {
  return [...(req.files?.images || []), ...(req.files?.image || [])];
};

// Parse existing image filenames
const parseExistingImages = (value) => {
  if (value === undefined) return null;

  try {
    const parsed = JSON.parse(value);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter((item) => typeof item === "string" && item.trim());
  } catch {
    return [];
  }
};

// Parse variants from FormData JSON
const parseVariants = (value) => {
  if (value === undefined) return null;

  let variants;

  try {
    variants = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    throw new Error("Invalid variants data.");
  }

  if (!Array.isArray(variants)) {
    throw new Error("Variants must be an array.");
  }

  return variants.map((variant, index) => {
    const packSize = String(variant.pack_size || "").trim();
    const price = Number(variant.price);
    const stock = Number(variant.stock ?? 0);

    if (!packSize) {
      throw new Error(`Pack size is required for variant ${index + 1}.`);
    }

    if (
      variant.price === "" ||
      variant.price === undefined ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      throw new Error(`Enter a valid price for ${packSize}.`);
    }

    if (!Number.isInteger(stock) || stock < 0) {
      throw new Error(`Enter valid stock for ${packSize}.`);
    }

    return {
      pack_size: packSize,
      price,
      stock,
      sku: variant.sku?.trim() || null,
      barcode: variant.barcode?.trim() || null,
      is_active:
        variant.is_active === false || Number(variant.is_active) === 0 ? 0 : 1,
    };
  });
};

// Save variants
const saveVariants = async (connection, productId, variants) => {
  for (const variant of variants) {
    await connection.query(
      `
      INSERT INTO product_variants
      (
        product_id,
        pack_size,
        price,
        stock,
        sku,
        barcode,
        is_active
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [
        productId,
        variant.pack_size,
        variant.price,
        variant.stock,
        variant.sku,
        variant.barcode,
        variant.is_active,
      ],
    );
  }
};

// Attach gallery images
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
    ids,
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

// Attach variants
const attachProductVariants = async (products) => {
  if (!products.length) return products;

  const ids = products.map((p) => p.id);
  const placeholders = ids.map(() => "?").join(",");

  const [variantRows] = await db.query(
    `
    SELECT
      id,
      product_id,
      pack_size,
      price,
      stock,
      sku,
      barcode,
      is_active
    FROM product_variants
    WHERE product_id IN (${placeholders})
    ORDER BY id ASC
    `,
    ids,
  );

  const variantMap = {};

  variantRows.forEach((variant) => {
    if (!variantMap[variant.product_id]) {
      variantMap[variant.product_id] = [];
    }

    variantMap[variant.product_id].push(variant);
  });

  return products.map((product) => ({
    ...product,
    variants: variantMap[product.id] || [],
  }));
};

// Attach all product data
const attachProductData = async (products) => {
  const withImages = await attachProductImages(products);
  return attachProductVariants(withImages);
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

    const products = await attachProductData(rows);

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
  updateProductsFromExcel,
);

/* =====================================================
   GET SINGLE PRODUCT
===================================================== */

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [rows] = await db.query("SELECT * FROM products WHERE id = ?", [id]);

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const products = await attachProductData(rows);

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

router.post("/", verifyAdmin, uploadProductImages, async (req, res) => {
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

    const variants = parseVariants(req.body.variants);

    const uploadedFiles = getUploadedImages(req);

    if (uploadedFiles.length > 4) {
      throw new Error("Maximum 4 images are allowed.");
    }

    const imageNames = uploadedFiles.map((file) => file.filename);
    const primaryImage = imageNames[0] || null;

    // Use first variant for legacy product fields
    const firstVariant = variants?.[0];

    const finalWeight = firstVariant?.pack_size ?? weight ?? null;
    const finalPrice = firstVariant?.price ?? Number(price || 0);
    const finalStock = firstVariant?.stock ?? Number(stock || 0);

    if (!name || !category) {
      throw new Error("Product name and category are required.");
    }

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
        finalWeight,
        finalPrice,
        category,
        finalStock,
        sku || null,
        barcode || null,
        Number(gst_rate || 0),
        hsn_code || null,
        primaryImage,
        0,
        0,
      ],
    );

    const productId = result.insertId;

    // Save variants
    if (variants?.length) {
      await saveVariants(connection, productId, variants);
    }

    // Save product images
    for (let i = 0; i < imageNames.length; i++) {
      await connection.query(
        `
          INSERT INTO product_images
          (product_id, image, sort_order)
          VALUES (?, ?, ?)
          `,
        [productId, imageNames[i], i],
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: "Product added successfully",
      productId,
      image: primaryImage,
      images: imageNames,
      variants: variants || [],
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
});

/* =====================================================
   UPDATE PRODUCT
===================================================== */

router.put("/:id", verifyAdmin, uploadProductImages, async (req, res) => {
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

    const variants = parseVariants(req.body.variants);

    const uploadedFiles = getUploadedImages(req);
    const newImages = uploadedFiles.map((file) => file.filename);

    await connection.beginTransaction();

    const [productRows] = await connection.query(
      "SELECT * FROM products WHERE id = ? FOR UPDATE",
      [id],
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
      [id],
    );

    const existingImagesFromDB = currentImages.length
      ? currentImages.map((item) => item.image)
      : currentProduct.image
        ? [currentProduct.image]
        : [];

    const requestedExistingImages = parseExistingImages(
      req.body.existingImages,
    );

    let finalImages =
      requestedExistingImages !== null
        ? requestedExistingImages
        : existingImagesFromDB;

    if (requestedExistingImages !== null) {
      finalImages = finalImages.filter((image) =>
        existingImagesFromDB.includes(image),
      );
    }

    finalImages = [...finalImages, ...newImages];

    if (finalImages.length > 4) {
      throw new Error("Maximum 4 images are allowed.");
    }

    const primaryImage = finalImages[0] || null;

    // Preserve existing values if fields were omitted
    const firstVariant = variants?.[0];

    const finalWeight =
      firstVariant?.pack_size ?? weight ?? currentProduct.weight;

    const finalPrice =
      firstVariant?.price ?? Number(price ?? currentProduct.price);

    const finalStock =
      firstVariant?.stock ?? Number(stock ?? currentProduct.stock);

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
        name ?? currentProduct.name,
        finalWeight,
        finalPrice,
        category ?? currentProduct.category,
        finalStock,
        sku ?? currentProduct.sku,
        barcode ?? currentProduct.barcode,
        Number(gst_rate ?? currentProduct.gst_rate ?? 0),
        hsn_code ?? currentProduct.hsn_code,
        primaryImage,
        id,
      ],
    );

    // Replace variants only when variants were sent
    if (variants !== null) {
      await connection.query(
        "DELETE FROM product_variants WHERE product_id = ?",
        [id],
      );

      if (variants.length) {
        await saveVariants(connection, Number(id), variants);
      }
    }

    // Replace gallery records
    await connection.query("DELETE FROM product_images WHERE product_id = ?", [
      id,
    ]);

    for (let i = 0; i < finalImages.length; i++) {
      await connection.query(
        `
          INSERT INTO product_images
          (product_id, image, sort_order)
          VALUES (?, ?, ?)
          `,
        [id, finalImages[i], i],
      );
    }

    await connection.commit();

    res.json({
      success: true,
      message: "Product updated successfully",
      image: primaryImage,
      images: finalImages,
      variants: variants,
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
});

/* =====================================================
   DELETE PRODUCT
===================================================== */

router.delete("/:id", verifyAdmin, async (req, res) => {
  const connection = await db.getConnection();

  try {
    const { id } = req.params;

    await connection.beginTransaction();

    await connection.query("DELETE FROM product_images WHERE product_id = ?", [
      id,
    ]);

    // Explicitly delete variants
    await connection.query(
      "DELETE FROM product_variants WHERE product_id = ?",
      [id],
    );

    await connection.query("DELETE FROM products WHERE id = ?", [id]);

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
