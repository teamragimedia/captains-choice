import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../api";
import { IMAGE_BASE_URL } from "../../config";

import "./relatedProducts.css";

function RelatedProducts({ currentProductId, category }) {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // IMAGE URL HELPER
  const getImageUrl = (image) => {
    if (!image) return "/placeholder.png";

    const imageName =
      typeof image === "string"
        ? image
        : image.image || image.filename || image.file_name || "";

    if (!imageName) return "/placeholder.png";

    if (/^https?:\/\//i.test(imageName)) {
      return imageName;
    }

    if (imageName.startsWith("/uploads/")) {
      return `${IMAGE_BASE_URL}${imageName}`;
    }

    if (imageName.startsWith("uploads/")) {
      return `${IMAGE_BASE_URL}/${imageName}`;
    }

    if (imageName.startsWith("products/")) {
      return `${IMAGE_BASE_URL}/uploads/${imageName}`;
    }

    return `${IMAGE_BASE_URL}/uploads/products/${imageName}`;
  };

  // FETCH RELATED PRODUCTS
  useEffect(() => {
    let active = true;

    const fetchRelatedProducts = async () => {
      try {
        setLoading(true);

        // Fetch all products
        const res = await API.get("/products");

        if (!active) return;

        const productList = Array.isArray(res.data)
          ? res.data
          : res.data?.products || [];

        // Exclude current product
        const otherProducts = productList.filter(
          (item) => Number(item.id) !== Number(currentProductId),
        );

        // Prioritize same-category products
        const normalizedCategory = String(category || "")
          .trim()
          .toLowerCase();

        const sameCategory = otherProducts.filter(
          (item) =>
            String(item.category || "")
              .trim()
              .toLowerCase() === normalizedCategory,
        );

        // If same-category products are unavailable,
        // show other products instead.
        const finalProducts =
          sameCategory.length > 0 ? sameCategory : otherProducts;

        setProducts(finalProducts.slice(0, 4));
      } catch (error) {
        console.error("RELATED PRODUCTS ERROR:", error);

        if (active) {
          setProducts([]);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchRelatedProducts();

    return () => {
      active = false;
    };
  }, [category, currentProductId]);

  // OPEN PRODUCT DETAILS
  const handleProductClick = (id) => {
    navigate(`/product/${id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ADD TO CART
  const handleAddToCart = async (product) => {
    const token = localStorage.getItem("token");
    const customerId = localStorage.getItem("customerId");

    if (!token || !customerId) {
      alert("Please login to add products to your cart.");
      return;
    }

    try {
      await API.post(
        "/cart/add",
        {
          product_id: product.id,
          quantity: 1,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            customerid: customerId,
          },
        },
      );

      window.dispatchEvent(new Event("cartUpdated"));
      alert("Added to cart");
    } catch (error) {
      console.error("RELATED PRODUCT ADD TO CART ERROR:", error);

      if (error.response?.status === 401) {
        alert("Your session has expired. Please login again.");
      } else {
        alert(
          error.response?.data?.message || "Unable to add product to cart.",
        );
      }
    }
  };

  if (loading) {
    return (
      <div className="related-section">
        <h2>Related Products</h2>
        <p>Loading products...</p>
      </div>
    );
  }

  if (products.length === 0) return null;

  return (
    <div className="related-section">
      <h2>Related Products</h2>

      <p className="related-subtitle">
        Similar items from {category || "our collection"}
      </p>

      <div className="related-grid">
        {products.map((item) => (
          <div
            className="related-card"
            key={item.id}
            onClick={() => handleProductClick(item.id)}
          >
            <div className="related-image-box">
              <img
                src={getImageUrl(item.images?.[0] || item.image)}
                alt={item.name}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/placeholder.png";
                }}
              />
            </div>

            <div className="related-content">
              <p className="related-category">{item.category}</p>

              <h3 className="related-name">{item.name}</h3>

              <p className="related-price">
                ₹{Number(item.price || 0).toLocaleString("en-IN")}
              </p>

              <button
                type="button"
                className="related-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  handleAddToCart(item);
                }}
              >
                Add to Cart
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default RelatedProducts;
