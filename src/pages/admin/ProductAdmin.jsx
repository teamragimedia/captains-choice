import { useEffect, useState } from "react";

import "../../admin/Admin.css";
import { AdminAPI } from "../../api";
import BASE_URL from "../../config";

const emptyVariant = () => ({
  pack_size: "",
  price: "",
  stock: "",
  sku: "",
  barcode: "",
});

const emptyForm = () => ({
  name: "",
  weight: "",
  price: "",
  category: "",
  stock: "",
  sku: "",
  barcode: "",
  gst_rate: "5",
  hsn_code: "",
  images: [],
});

function ProductAdmin() {
  const [products, setProducts] = useState([]);
  const [editId, setEditId] = useState(null);
  const [existingImages, setExistingImages] = useState([]);
  const [newImagePreviews, setNewImagePreviews] = useState([]);

  const [form, setForm] = useState(emptyForm());
  const [variants, setVariants] = useState([emptyVariant()]);

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [order, setOrder] = useState("asc");

  const [excelFile, setExcelFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const PRODUCT_API = "/products";

  // Image preview URLs
  useEffect(() => {
    const urls = form.images.map((file) => URL.createObjectURL(file));

    setNewImagePreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [form.images]);

  // Stock status
  const getStockClass = (stock) => {
    if (stock > 50) return "green";
    if (stock > 20) return "orange";
    return "red";
  };

  // Reset form
  const resetForm = () => {
    setForm(emptyForm());
    setVariants([emptyVariant()]);
    setExistingImages([]);
    setEditId(null);
  };

  // Fetch products
  const fetchProducts = async () => {
    try {
      const res = await AdminAPI.get(PRODUCT_API);
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("FETCH PRODUCTS ERROR:", err);

      if (err.response?.status === 401) {
        alert("Admin login expired. Please login again.");
      }
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Edit product
  const handleEdit = (product) => {
    setForm({
      name: product.name || "",
      weight: product.weight || "",
      price: product.price ?? "",
      category: product.category || "",
      stock: product.stock ?? "",
      sku: product.sku || "",
      barcode: product.barcode || "",
      gst_rate: String(product.gst_rate ?? "5"),
      hsn_code: product.hsn_code || "",
      images: [],
    });

    // Load saved variants. Older products get one default variant.
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      setVariants(
        product.variants.map((variant) => ({
          id: variant.id,
          pack_size: variant.pack_size || "",
          price: variant.price ?? "",
          stock: variant.stock ?? "",
          sku: variant.sku || "",
          barcode: variant.barcode || "",
        })),
      );
    } else {
      setVariants([
        {
          ...emptyVariant(),
          pack_size: product.weight || "",
          price: product.price ?? "",
          stock: product.stock ?? "",
          sku: product.sku || "",
          barcode: product.barcode || "",
        },
      ]);
    }

    setExistingImages(
      product.images?.length
        ? product.images
        : product.image
          ? [product.image]
          : [],
    );

    setEditId(product.id);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Form changes
  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Variant changes
  const handleVariantChange = (index, field, value) => {
    setVariants((prev) =>
      prev.map((variant, i) =>
        i === index ? { ...variant, [field]: value } : variant,
      ),
    );
  };

  const addVariant = () => {
    setVariants((prev) => [...prev, emptyVariant()]);
  };

  const removeVariant = (index) => {
    if (variants.length === 1) {
      alert("At least one pack size is required.");
      return;
    }

    setVariants((prev) => prev.filter((_, i) => i !== index));
  };

  // Select images
  const handleImageSelect = (e) => {
    const selected = Array.from(e.target.files || []);

    if (!selected.length) return;

    const total = existingImages.length + form.images.length + selected.length;

    if (total > 4) {
      alert(
        `Maximum 4 images allowed. Current images: ${
          existingImages.length + form.images.length
        }.`,
      );

      e.target.value = "";
      return;
    }

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];

    const invalidFile = selected.find(
      (file) => !validTypes.includes(file.type) || file.size > 5 * 1024 * 1024,
    );

    if (invalidFile) {
      alert("Only JPG, PNG, WEBP and GIF images up to 5MB are allowed.");
      e.target.value = "";
      return;
    }

    setForm((prev) => ({
      ...prev,
      images: [...prev.images, ...selected],
    }));

    e.target.value = "";
  };

  // Remove existing image
  const removeExistingImage = (index) => {
    setExistingImages((prev) => prev.filter((_, i) => i !== index));
  };

  // Remove new image
  const removeNewImage = (index) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  // Validate variants
  const validateProduct = () => {
    if (!form.name.trim()) {
      alert("Please enter product name.");
      return false;
    }

    if (variants.length === 0) {
      alert("Please add at least one pack size.");
      return false;
    }

    for (let i = 0; i < variants.length; i++) {
      const variant = variants[i];

      if (!String(variant.pack_size).trim()) {
        alert(`Please enter pack size for Variant ${i + 1}.`);
        return false;
      }

      if (
        variant.price === "" ||
        !Number.isFinite(Number(variant.price)) ||
        Number(variant.price) < 0
      ) {
        alert(`Please enter a valid price for Variant ${i + 1}.`);
        return false;
      }

      if (
        variant.stock === "" ||
        !Number.isFinite(Number(variant.stock)) ||
        Number(variant.stock) < 0
      ) {
        alert(`Please enter a valid stock quantity for Variant ${i + 1}.`);
        return false;
      }
    }

    const packSizes = variants.map((v) =>
      String(v.pack_size).trim().toLowerCase(),
    );

    if (new Set(packSizes).size !== packSizes.length) {
      alert("Each pack size must be unique. Please check duplicate variants.");
      return false;
    }

    return true;
  };

  // Build multipart form data
  const buildFormData = (includeExisting = false) => {
    const formData = new FormData();

    const firstVariant = variants[0];

    // Keep legacy product fields synchronized with the first variant.
    formData.append("name", form.name);
    formData.append("weight", firstVariant.pack_size);
    formData.append("price", firstVariant.price);
    formData.append("category", form.category);
    formData.append("stock", firstVariant.stock);
    formData.append("sku", form.sku);
    formData.append("barcode", form.barcode);
    formData.append("gst_rate", form.gst_rate);
    formData.append("hsn_code", form.hsn_code);

    // Send all pack variants to the backend.
    formData.append(
      "variants",
      JSON.stringify(
        variants.map((variant) => ({
          pack_size: String(variant.pack_size).trim(),
          price: Number(variant.price),
          stock: Number(variant.stock),
          sku: variant.sku || null,
          barcode: variant.barcode || null,
        })),
      ),
    );

    if (includeExisting) {
      formData.append("existingImages", JSON.stringify(existingImages));
    }

    form.images.forEach((image) => {
      formData.append("images", image);
    });

    return formData;
  };

  // Add product
  const addProduct = async () => {
    if (!validateProduct()) return;

    try {
      setSaving(true);

      const formData = buildFormData();

      await AdminAPI.post(PRODUCT_API, formData);

      alert("Product added successfully.");

      resetForm();
      await fetchProducts();
    } catch (err) {
      console.error("ADD PRODUCT ERROR:", err);
      alert(err.response?.data?.message || "Error adding product.");
    } finally {
      setSaving(false);
    }
  };

  // Update product
  const updateProduct = async () => {
    if (!validateProduct()) return;

    try {
      setSaving(true);

      const formData = buildFormData(true);

      await AdminAPI.put(`${PRODUCT_API}/${editId}`, formData);

      alert("Product updated successfully.");

      resetForm();
      await fetchProducts();
    } catch (err) {
      console.error("UPDATE PRODUCT ERROR:", err);
      alert(err.response?.data?.message || "Error updating product.");
    } finally {
      setSaving(false);
    }
  };

  // Delete product
  const deleteProduct = async (id) => {
    if (!window.confirm("Are you sure you want to delete this product?")) {
      return;
    }

    try {
      await AdminAPI.delete(`${PRODUCT_API}/${id}`);

      if (editId === id) {
        resetForm();
      }

      await fetchProducts();
      alert("Product deleted successfully.");
    } catch (err) {
      console.error("DELETE PRODUCT ERROR:", err);
      alert(err.response?.data?.message || "Error deleting product.");
    }
  };

  // Download Excel
  const downloadExcel = async () => {
    try {
      const response = await AdminAPI.get("/products/export", {
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");

      link.href = url;
      link.download = "products.xlsx";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("EXPORT ERROR:", error);
      alert("Failed to download Excel.");
    }
  };

  // Upload Excel
  const uploadExcel = async () => {
    if (!excelFile) {
      alert("Please select an Excel file.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("excel", excelFile);

      const res = await AdminAPI.post("/products/update-excel", formData);

      alert(`${res.data.updated} products updated successfully.`);

      setExcelFile(null);
      await fetchProducts();
    } catch (err) {
      console.error("EXCEL UPLOAD ERROR:", err);
      alert(err.response?.data?.message || "Excel upload failed.");
    }
  };

  // Search and sorting
  const filteredProducts = [...products]
    .filter((p) => p.name?.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      let valA = a[sortBy];
      let valB = b[sortBy];

      if (sortBy === "price" || sortBy === "stock") {
        valA = Number(valA || 0);
        valB = Number(valB || 0);
      } else {
        valA = valA?.toString().toLowerCase() || "";
        valB = valB?.toString().toLowerCase() || "";
      }

      if (valA === valB) return 0;

      return order === "asc" ? (valA > valB ? 1 : -1) : valA < valB ? 1 : -1;
    });

  return (
    <div className="admin-page product-page">
      {/* HEADER */}
      <div
        className="admin-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "20px",
        }}
      >
        <div>
          <h2>Product Management</h2>
          <p>Manage all your products in one place</p>
        </div>

        <div
          style={{
            display: "flex",
            gap: "10px",
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <button className="primary-btn" onClick={downloadExcel}>
            📥 Download Excel
          </button>

          <input
            type="file"
            accept=".xlsx,.xls"
            className="text-black"
            onChange={(e) => setExcelFile(e.target.files?.[0] || null)}
          />

          <button className="primary-btn" onClick={uploadExcel}>
            📤 Upload Excel
          </button>
        </div>
      </div>

      {/* ADD / EDIT PRODUCT */}
      <div className="admin-card">
        <h3>{editId ? "Edit Product" : "Add New Product"}</h3>

        <div className="form-grid">
          <div className="input-group">
            <label>Product Name</label>
            <input
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Product Name"
            />
          </div>

          <div className="input-group">
            <label>Category</label>
            <input
              name="category"
              value={form.category}
              onChange={handleChange}
              placeholder="Category"
            />
          </div>

          <div className="input-group">
            <label>Product SKU</label>
            <input
              name="sku"
              value={form.sku}
              onChange={handleChange}
              placeholder="Product SKU"
            />
          </div>

          <div className="input-group">
            <label>Product Barcode</label>
            <input
              name="barcode"
              value={form.barcode}
              onChange={handleChange}
              placeholder="Product Barcode"
            />
          </div>

          <div className="input-group">
            <label>GST Rate</label>
            <select
              name="gst_rate"
              value={form.gst_rate}
              onChange={handleChange}
            >
              <option value="0">0%</option>
              <option value="5">5%</option>
              <option value="12">12%</option>
              <option value="18">18%</option>
              <option value="28">28%</option>
            </select>
          </div>

          <div className="input-group">
            <label>HSN Code</label>
            <input
              name="hsn_code"
              value={form.hsn_code}
              onChange={handleChange}
              placeholder="HSN Code"
            />
          </div>
        </div>

        {/* PACK VARIANTS */}
        <div
          style={{
            marginTop: "28px",
            padding: "20px",
            border: "1px solid #e5e7eb",
            borderRadius: "12px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              marginBottom: "18px",
            }}
          >
            <div>
              <h3 style={{ margin: 0 }}>Pack Sizes & Pricing</h3>
              <p style={{ margin: "5px 0 0", color: "#777" }}>
                Add a separate price and stock quantity for every pack size.
              </p>
            </div>

            <button type="button" className="primary-btn" onClick={addVariant}>
              + Add Pack Size
            </button>
          </div>

          {variants.map((variant, index) => (
            <div
              key={variant.id || `variant-${index}`}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                gap: "12px",
                alignItems: "end",
                padding: "16px",
                marginBottom: "12px",
                background: "#f9fafb",
                border: "1px solid #e5e7eb",
                borderRadius: "10px",
              }}
            >
              <div className="input-group">
                <label>Pack Size</label>
                <input
                  value={variant.pack_size}
                  onChange={(e) =>
                    handleVariantChange(index, "pack_size", e.target.value)
                  }
                  placeholder="e.g. 250g, 1kg"
                />
              </div>

              <div className="input-group">
                <label>Price (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={variant.price}
                  onChange={(e) =>
                    handleVariantChange(index, "price", e.target.value)
                  }
                  placeholder="Price"
                />
              </div>

              <div className="input-group">
                <label>Stock</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={variant.stock}
                  onChange={(e) =>
                    handleVariantChange(index, "stock", e.target.value)
                  }
                  placeholder="Quantity"
                />
              </div>

              <div className="input-group">
                <label>Variant SKU (Optional)</label>
                <input
                  value={variant.sku}
                  onChange={(e) =>
                    handleVariantChange(index, "sku", e.target.value)
                  }
                  placeholder="Variant SKU"
                />
              </div>

              <div className="input-group">
                <label>Variant Barcode (Optional)</label>
                <input
                  value={variant.barcode}
                  onChange={(e) =>
                    handleVariantChange(index, "barcode", e.target.value)
                  }
                  placeholder="Barcode"
                />
              </div>

              <button
                type="button"
                className="delete-btn"
                onClick={() => removeVariant(index)}
                style={{ height: "42px" }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>

        {/* MULTIPLE IMAGE UPLOAD */}
        <div
          className="input-group product-multiple-upload"
          style={{ marginTop: "24px" }}
        >
          <label>Product Images (Maximum 4)</label>

          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple
            onChange={handleImageSelect}
          />

          <small>JPG, PNG, WEBP or GIF. Maximum 5MB per image.</small>

          <div className="image-preview-grid">
            {existingImages.map((img, index) => (
              <div className="image-preview-item" key={`existing-${img}`}>
                <img
                  src={
                    img.startsWith("http")
                      ? img
                      : img.startsWith("/uploads/")
                        ? `${BASE_URL}${img}`
                        : `${BASE_URL}/uploads/products/${img}`
                  }
                  alt={`Existing product ${index + 1}`}
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/placeholder.png";
                  }}
                />

                {index === 0 && (
                  <span className="primary-image-label">Primary Image</span>
                )}

                <button
                  type="button"
                  onClick={() => removeExistingImage(index)}
                >
                  Remove
                </button>
              </div>
            ))}

            {form.images.map((img, index) => (
              <div className="image-preview-item" key={`${img.name}-${index}`}>
                <img
                  src={newImagePreviews[index] || undefined}
                  alt={`New product ${index + 1}`}
                />

                {existingImages.length === 0 && index === 0 && (
                  <span className="primary-image-label">Primary Image</span>
                )}

                <button type="button" onClick={() => removeNewImage(index)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="product-form-actions">
          <button
            className="primary-btn"
            onClick={editId ? updateProduct : addProduct}
            disabled={saving}
          >
            {saving ? "Saving..." : editId ? "Update Product" : "Add Product"}
          </button>

          {editId && (
            <button
              type="button"
              className="cancel-edit-btn"
              onClick={resetForm}
              disabled={saving}
            >
              Cancel Edit
            </button>
          )}
        </div>
      </div>

      {/* ALL PRODUCTS */}
      <div className="admin-card">
        <h3>All Products</h3>

        <div className="filter-bar">
          <input
            type="text"
            placeholder="Search Product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="name">Name</option>
            <option value="price">Price</option>
            <option value="stock">Stock</option>
          </select>

          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
        </div>

        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Pack Sizes</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Category</th>
                <th>SKU</th>
                <th>Barcode</th>
                <th>HSN Code</th>
                <th>GST</th>
                <th>Images</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((p) => {
                const productVariants = Array.isArray(p.variants)
                  ? p.variants
                  : [];

                const packLabels = productVariants.length
                  ? productVariants.map((v) => v.pack_size).join(", ")
                  : p.weight || "-";

                const displayPrice = productVariants.length
                  ? `₹${Math.min(
                      ...productVariants.map((v) => Number(v.price || 0)),
                    )} onwards`
                  : `₹${p.price}`;

                const displayStock = productVariants.length
                  ? productVariants.reduce(
                      (total, v) => total + Number(v.stock || 0),
                      0,
                    )
                  : Number(p.stock || 0);

                return (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>{p.name}</td>
                    <td>{packLabels}</td>
                    <td>{displayPrice}</td>

                    <td>
                      <span className={`stock ${getStockClass(displayStock)}`}>
                        {displayStock}
                      </span>
                    </td>

                    <td>{p.category}</td>
                    <td>{p.sku}</td>
                    <td>{p.barcode}</td>
                    <td>{p.hsn_code}</td>
                    <td>{p.gst_rate}%</td>

                    <td>{p.images?.length || (p.image ? 1 : 0)}</td>

                    <td>
                      <div className="action-buttons">
                        <button
                          className="edit-btn"
                          onClick={() => handleEdit(p)}
                        >
                          Edit
                        </button>

                        <button
                          className="delete-btn"
                          onClick={() => deleteProduct(p.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="12">No products found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default ProductAdmin;
