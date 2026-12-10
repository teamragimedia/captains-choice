import { useNavigate } from "react-router-dom";
import { IMAGE_BASE_URL } from "../../config";

function ProductGrid({ products = [] }) {
  const navigate = useNavigate();

  const handleProductClick = (productId) => {
    if (productId) {
      navigate(`/product/${productId}`);
    }
  };

  return (
    <div className="grid">
      {products.map((p) => {
        const productId = p.id || p._id;

        const primaryImage = p.image || p.images?.[0] || null;

        const imageUrl = primaryImage
          ? `${IMAGE_BASE_URL}/uploads/products/${primaryImage}`
          : "/placeholder.png";

        return (
          <div
            className="card"
            key={productId}
            role="link"
            tabIndex={productId ? 0 : -1}
            onClick={() => handleProductClick(productId)}
            onKeyDown={(e) => {
              if (productId && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                handleProductClick(productId);
              }
            }}
            style={{
              cursor: productId ? "pointer" : "default",
            }}
          >
            <div className="product-image">
              <img
                src={imageUrl}
                alt={p.name || "Product"}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "/placeholder.png";
                }}
              />
            </div>

            <div className="card-body">
              <h3>{p.name}</h3>
              <h4>{p.weight}</h4>
              <p>₹{p.price}</p>
            </div>

            <button
              type="button"
              disabled={!productId}
              onClick={(e) => {
                e.stopPropagation();
                handleProductClick(productId);
              }}
            >
              Add to Order
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default ProductGrid;
