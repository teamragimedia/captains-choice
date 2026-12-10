import { useEffect, useState } from "react";

import "../../admin/Admin.css";
import { AdminAPI } from "../../api";
import BASE_URL from "../../config";

function ProductAdmin() {
  const [products, setProducts] = useState([]);
  const [editId, setEditId] = useState(null);
  const [existingImages, setExistingImages] = useState([]);
  const [newImagePreviews, setNewImagePreviews] = useState([]);

  const [form, setForm] = useState({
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
    setForm({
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

  // Build multipart form data
  const buildFormData = (includeExisting = false) => {
    const formData = new FormData();

    formData.append("name", form.name);
    formData.append("weight", form.weight);
    formData.append("price", form.price);
    formData.append("category", form.category);
    formData.append("stock", form.stock);
    formData.append("sku", form.sku);
    formData.append("barcode", form.barcode);
    formData.append("gst_rate", form.gst_rate);
    formData.append("hsn_code", form.hsn_code);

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
    if (!form.name.trim() || form.price === "") {
      alert("Please enter product name and price.");
      return;
    }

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
    if (!form.name.trim() || form.price === "") {
      alert("Please enter product name and price.");
      return;
    }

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
            <label>Weight</label>
            <input
              name="weight"
              value={form.weight}
              onChange={handleChange}
              placeholder="Weight"
            />
          </div>

          <div className="input-group">
            <label>Price</label>
            <input
              type="number"
              name="price"
              value={form.price}
              onChange={handleChange}
              placeholder="Price"
            />
          </div>

          <div className="input-group">
            <label>Stock</label>
            <input
              type="number"
              name="stock"
              value={form.stock}
              onChange={handleChange}
              placeholder="Stock"
            />
          </div>

          <div className="input-group">
            <label>SKU</label>
            <input
              name="sku"
              value={form.sku}
              onChange={handleChange}
              placeholder="SKU"
            />
          </div>

          <div className="input-group">
            <label>Barcode</label>
            <input
              name="barcode"
              value={form.barcode}
              onChange={handleChange}
              placeholder="Barcode"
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

          {/* MULTIPLE IMAGE UPLOAD */}
          <div className="input-group product-multiple-upload">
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
                    src={`${BASE_URL}/uploads/products/${img}`}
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
                <div
                  className="image-preview-item"
                  key={`${img.name}-${index}`}
                >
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
              {filteredProducts.map((p) => (
                <tr key={p.id}>
                  <td>{p.id}</td>
                  <td>{p.name}</td>
                  <td>₹{p.price}</td>

                  <td>
                    <span className={`stock ${getStockClass(Number(p.stock))}`}>
                      {p.stock}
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
              ))}

              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan="11">No products found.</td>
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
