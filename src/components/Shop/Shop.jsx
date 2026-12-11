import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import API from "../../api";

import Breadcrumb from "./Breadcrumb";
import Sidebar from "./Sidebar";
import ProductGrid from "./ProductGrid";

import "./Shop.css";

// Normalize category names for comparison
const normalize = (str = "") =>
  String(str).toLowerCase().replace(/&/g, "and").replace(/\s+/g, " ").trim();

function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [filtered, setFiltered] = useState([]);

  const [category, setCategory] = useState(
    searchParams.get("category") || "All Products",
  );

  const [search, setSearch] = useState("");
  const [sortType, setSortType] = useState("popular");

  // Read category whenever URL changes
  useEffect(() => {
    const urlCategory = searchParams.get("category");

    setCategory(urlCategory || "All Products");
  }, [searchParams]);

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await API.get("/products");

        const productData = Array.isArray(res.data)
          ? res.data
          : res.data?.products || [];

        setProducts(productData);
      } catch (error) {
        console.error("Error fetching products:", error);
        setProducts([]);
      }
    };

    fetchProducts();
  }, []);

  // Change category and update URL
  const handleCategoryChange = (newCategory) => {
    setCategory(newCategory);

    if (newCategory === "All Products") {
      setSearchParams({});
    } else {
      setSearchParams({ category: newCategory });
    }
  };

  // Filter and sort products
  useEffect(() => {
    let temp = [...products];

    // Category filter
    if (normalize(category) !== normalize("All Products")) {
      temp = temp.filter(
        (product) => normalize(product.category) === normalize(category),
      );
    }

    // Search filter
    if (search.trim()) {
      temp = temp.filter((product) =>
        product.name?.toLowerCase().includes(search.trim().toLowerCase()),
      );
    }

    // Sorting
    if (sortType === "latest") {
      temp.sort(
        (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0),
      );
    }

    if (sortType === "popular") {
      temp.sort((a, b) => (b.purchaseCount || 0) - (a.purchaseCount || 0));
    }

    if (sortType === "trending") {
      temp.sort((a, b) => (b.stockSold || 0) - (a.stockSold || 0));
    }

    setFiltered(temp);
  }, [category, search, products, sortType]);

  return (
    <div className="shop-page">
      <Breadcrumb />

      {/* HEADER */}
      <div className="shop-header">
        <div className="shop-header-inner">
          <h1>Shop</h1>
          <p>Wholesale prices on 1000+ products. Shop by category</p>
        </div>
      </div>

      {/* MAIN CONTENT */}
      <div className="shop-container">
        <Sidebar
          selected={category}
          setCategory={handleCategoryChange}
          products={products}
        />

        <div className="shop-right">
          {/* TOP BAR */}
          <div className="shop-top">
            <input
              type="text"
              placeholder="Search products..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              className="sort-dropdown"
              value={sortType}
              onChange={(e) => setSortType(e.target.value)}
            >
              <option value="popular">Popular</option>
              <option value="latest">Latest Products</option>
              <option value="trending">Trending Products</option>
            </select>
          </div>

          <p className="count">Showing {filtered.length} products</p>

          <ProductGrid products={filtered} />
        </div>
      </div>
    </div>
  );
}

export default Shop;
