import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../api";
import "../styles/CategoriesPage.css";

function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    API.get("/categories/active")
      .then((res) => {
        const data = Array.isArray(res.data)
          ? res.data
          : res.data.categories || [];

        setCategories(data);
      })
      .catch((error) => {
        console.error("Failed to load categories:", error);
      })
      .finally(() => setLoading(false));
  }, []);

  const openCategory = (categoryName) => {
    navigate(`/shop?category=${encodeURIComponent(categoryName)}`);
  };

  return (
    <main className="categories-page">
      {/* Page Header */}
      <section className="categories-page-header">
        <div className="categories-page-container">
          <span>EXPLORE OUR COLLECTION</span>
          <h1>Shop by Category</h1>
          <p>
            Discover everything your professional kitchen needs, all in one
            place.
          </p>
        </div>
      </section>

      {/* Categories */}
      <section className="categories-page-content">
        <div className="categories-page-container">
          <div className="categories-page-title">
            <div>
              <h2>All Categories</h2>
              <p>Explore our complete range of products.</p>
            </div>

            <span>{categories.length} Categories</span>
          </div>

          {loading ? (
            <div className="categories-loading">Loading categories...</div>
          ) : categories.length === 0 ? (
            <div className="categories-loading">No categories available.</div>
          ) : (
            <div className="categories-page-grid">
              {categories.map((cat) => (
                <button
                  type="button"
                  key={cat.id}
                  className="categories-page-card"
                  style={{ backgroundColor: cat.color || "#f3f5f8" }}
                  onClick={() => openCategory(cat.name)}
                >
                  <div className="categories-page-icon">{cat.icon}</div>

                  <h3>{cat.name}</h3>

                  <span className="categories-page-link">
                    Explore Products
                    <span aria-hidden="true"> →</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default CategoriesPage;
