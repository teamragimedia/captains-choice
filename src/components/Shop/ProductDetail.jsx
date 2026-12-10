import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

import LoginPopup from "../../components/LoginPopup";
import { IMAGE_BASE_URL } from "../../config";
import API from "../../api";

import {
  FaStar,
  FaShoppingCart,
  FaBolt,
  FaMinus,
  FaPlus,
} from "react-icons/fa";

import RelatedProducts from "./RelatedProducts";
import "./productDetail.css";

function ProductDetail() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [product, setProduct] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [mainImage, setMainImage] = useState("");
  const [showLogin, setShowLogin] = useState(false);
  const [loading, setLoading] = useState(true);

  // ================= IMAGE URL HELPER =================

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

  // ================= FETCH PRODUCT =================

  useEffect(() => {
    let active = true;

    const fetchProduct = async () => {
      try {
        setLoading(true);

        const res = await API.get(`/products/${id}`);

        if (!active) return;

        const data = res.data;

        setProduct(data);

        // Select first available variant by default.
        if (Array.isArray(data.variants) && data.variants.length > 0) {
          setSelectedVariantId(data.variants[0].id);
        } else {
          // Backward compatibility for older products.
          setSelectedVariantId(null);
        }

        const images =
          Array.isArray(data.images) && data.images.length > 0
            ? [...data.images].sort(
                (a, b) =>
                  (Number(a?.sort_order) || 0) - (Number(b?.sort_order) || 0),
              )
            : data.image
              ? [data.image]
              : [];

        setMainImage(images[0] || "");
        setQuantity(1);
      } catch (error) {
        console.error("PRODUCT FETCH ERROR:", error);

        if (active) {
          setProduct(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchProduct();

    return () => {
      active = false;
    };
  }, [id]);

  // ================= PRODUCT GALLERY =================

  const galleryImages = product
    ? Array.isArray(product.images) && product.images.length > 0
      ? [...product.images].sort(
          (a, b) => (Number(a?.sort_order) || 0) - (Number(b?.sort_order) || 0),
        )
      : product.image
        ? [product.image]
        : []
    : [];

  // ================= SELECTED VARIANT =================

  const productVariants = Array.isArray(product?.variants)
    ? product.variants
    : [];

  const hasVariants = productVariants.length > 0;

  const selectedVariant = hasVariants
    ? productVariants.find(
        (variant) => String(variant.id) === String(selectedVariantId),
      ) || productVariants[0]
    : null;

  const unitPrice = Number(selectedVariant?.price ?? product?.price ?? 0);

  const selectedPack = selectedVariant?.pack_size || product?.weight || "";

  const availableStock = Number(selectedVariant?.stock ?? product?.stock ?? 0);

  const subtotal = unitPrice * quantity;

  const isOutOfStock = availableStock <= 0;

  // ================= CHANGE VARIANT =================

  const handleVariantSelect = (variant) => {
    setSelectedVariantId(variant.id);
    setQuantity(1);
  };

  // ================= ADD TO CART =================

  const addToCart = async () => {
    const token = localStorage.getItem("token");
    const customerId = localStorage.getItem("customerId");

    if (!token || !customerId) {
      setShowLogin(true);
      return false;
    }

    if (isOutOfStock) {
      alert("This pack size is currently out of stock.");
      return false;
    }

    if (quantity > availableStock) {
      alert(`Only ${availableStock} units are available.`);
      return false;
    }

    try {
      await API.post(
        "/cart/add",
        {
          product_id: product.id,
          quantity,

          // Selected pack variant details
          variant_id: selectedVariant?.id || null,
          pack_size: selectedPack || null,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            customerid: customerId,
          },
        },
      );

      alert("Added To Cart");

      window.dispatchEvent(new Event("storage"));
      window.location.reload();

      return true;
    } catch (error) {
      console.error("ADD TO CART ERROR:", error);

      if (error.response?.status === 401) {
        setShowLogin(true);
      } else {
        alert(
          error.response?.data?.message || "Unable to add product to cart.",
        );
      }

      return false;
    }
  };

  // ================= BUY NOW =================

  const buyNow = async () => {
    const customerId = localStorage.getItem("customerId");

    if (!customerId) {
      setShowLogin(true);
      return;
    }

    const success = await addToCart();

    if (success) {
      navigate("/cart");
    }
  };

  // ================= LOADING =================

  if (loading) {
    return <h2 className="pdp-loading">Loading product...</h2>;
  }

  // ================= PRODUCT NOT FOUND =================

  if (!product) {
    return (
      <div className="pdp-not-found">
        <h2>Product not found</h2>

        <button onClick={() => navigate("/shop")}>Back to Shop</button>
      </div>
    );
  }

  // ================= UI =================

  return (
    <>
      <LoginPopup isOpen={showLogin} onClose={() => setShowLogin(false)} />

      <div className="product-detail-page">
        <div className="product-detail-wrapper">
          {/* LEFT - PRODUCT GALLERY */}

          <div className="product-detail-left">
            <div className="product-main-image">
              {mainImage ? (
                <img
                  key={getImageUrl(mainImage)}
                  src={getImageUrl(mainImage)}
                  alt={product.name}
                  onError={(e) => {
                    console.error(
                      "MAIN PRODUCT IMAGE FAILED:",
                      e.currentTarget.src,
                    );

                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "/placeholder.png";
                  }}
                />
              ) : (
                <div className="no-product-image">No Image Available</div>
              )}
            </div>

            {/* IMAGE THUMBNAILS */}

            {galleryImages.length > 0 && (
              <div className="product-thumbnails">
                {galleryImages.map((img, index) => (
                  <button
                    type="button"
                    key={index}
                    className={mainImage === img ? "active" : ""}
                    onClick={() => setMainImage(img)}
                    aria-label={`View product image ${index + 1}`}
                    aria-pressed={mainImage === img}
                  >
                    <img
                      src={getImageUrl(img)}
                      alt={`${product.name} ${index + 1}`}
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "/placeholder.png";
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT - PRODUCT DETAILS */}

          <div className="product-detail-right">
            <h1 className="product-title">{product.name}</h1>

            <div className="product-rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <FaStar key={star} />
              ))}

              <span>4.8</span>
            </div>

            {/* DYNAMIC PRICE */}

            <div className="product-price-box">
              ₹
              {unitPrice.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>

            {/* DYNAMIC PACK SIZE SELECTOR */}

            <h4 className="product-label">Select Pack Size</h4>

            <div className="product-pack-buttons">
              {hasVariants ? (
                productVariants.map((variant) => {
                  const isSelected =
                    String(selectedVariant?.id) === String(variant.id);

                  const variantOutOfStock = Number(variant.stock || 0) <= 0;

                  return (
                    <button
                      type="button"
                      key={variant.id}
                      className={isSelected ? "active" : ""}
                      onClick={() => handleVariantSelect(variant)}
                      disabled={variantOutOfStock}
                      title={
                        variantOutOfStock ? "Out of stock" : variant.pack_size
                      }
                    >
                      {variant.pack_size}
                    </button>
                  );
                })
              ) : (
                <button type="button" className="active" disabled>
                  {product.weight || "Standard Pack"}
                </button>
              )}
            </div>

            {/* STOCK STATUS */}

            <div
              style={{
                marginTop: "12px",
                marginBottom: "18px",
                fontSize: "14px",
                color: isOutOfStock ? "#dc2626" : "#15803d",
                fontWeight: 600,
              }}
            >
              {isOutOfStock
                ? "Out of Stock"
                : `${availableStock} units available`}
            </div>

            {/* QUANTITY */}

            <h4 className="product-label">Quantity</h4>

            <div className="product-quantity-box">
              <button
                onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
              >
                <FaMinus />
              </button>

              <span>{quantity}</span>

              <button
                onClick={() =>
                  setQuantity((prev) => Math.min(availableStock, prev + 1))
                }
                aria-label="Increase quantity"
                disabled={isOutOfStock || quantity >= availableStock}
              >
                <FaPlus />
              </button>
            </div>

            {/* PRICE SUMMARY */}

            <div className="product-summary">
              <div className="product-summary-row">
                <span>Unit Price:</span>
                <b>₹{unitPrice.toLocaleString("en-IN")}</b>
              </div>

              <div className="product-summary-row">
                <span>Pack Size:</span>
                <b>{selectedPack}</b>
              </div>

              <div className="product-summary-row">
                <span>Quantity:</span>
                <b>{quantity}</b>
              </div>

              <div className="product-summary-row">
                <span>Subtotal:</span>
                <b>
                  ₹
                  {subtotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </b>
              </div>
            </div>

            {/* ACTION BUTTONS */}

            <div className="product-buttons">
              <button
                className="product-cart-btn"
                onClick={addToCart}
                disabled={isOutOfStock}
              >
                <FaShoppingCart />
                {isOutOfStock ? "Out of Stock" : "Add To Cart"}
              </button>

              <button
                className="product-buy-btn"
                onClick={buyNow}
                disabled={isOutOfStock}
              >
                <FaBolt />
                Buy Now
              </button>
            </div>
          </div>
        </div>

        {/* RELATED PRODUCTS */}

        <RelatedProducts
          currentProductId={product.id}
          category={product.category}
        />
      </div>
    </>
  );
}


export default ProductDetail;
