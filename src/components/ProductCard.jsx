import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { IoCartOutline } from "react-icons/io5";
import { IMAGE_BASE_URL } from "../config";
import API from "../api";

function ProductCard({ product }) {
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);

  const imageUrl = product?.image
    ? `${IMAGE_BASE_URL}/uploads/products/${product.image}`
    : "/placeholder.png";

  const openProduct = () => {
    if (!product?.id) return;

    navigate(`/product/${product.id}`);
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleCartClick = async (event) => {
    event.stopPropagation();

    if (!product?.id || adding) return;

    const token = localStorage.getItem("token");
    const customerId = localStorage.getItem("customerId");

    if (!token || !customerId) {
      alert("Please login to add products to your cart.");
      return;
    }

    try {
      setAdding(true);

      const response = await API.post(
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

      if (response.status === 200 || response.status === 201) {
        alert("Product added to cart successfully!");

        // Refresh cart count in the header.
        window.dispatchEvent(new Event("cartUpdated"));
      }
    } catch (error) {
      console.error("Add to cart error:", error);

      if (error.response?.status === 401) {
        alert("Your session has expired. Please login again.");
      } else {
        alert(
          error.response?.data?.message ||
            "Unable to add product to cart. Please try again.",
        );
      }
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      className="container product-card"
      onClick={openProduct}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openProduct();
        }
      }}
      role="link"
      tabIndex={0}
      style={{ cursor: "pointer" }}
    >
      <div className="product-image">
        <img
          src={imageUrl}
          alt={product?.name || "Product"}
          onError={(event) => {
            event.currentTarget.onerror = null;
            event.currentTarget.src = "/placeholder.png";
          }}
        />
      </div>

      <div className="product-info">
        <h4>{product?.name}</h4>

        <span className="product-weight">{product?.weight || "1 kg"}</span>

        <div className="product-bottom">
          <span className="price">₹{product?.price ?? 0}</span>

          <button
            className="cart-btn"
            type="button"
            aria-label="Add to cart"
            onClick={handleCartClick}
            disabled={adding}
          >
            {adding ? "..." : <IoCartOutline size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProductCard;
