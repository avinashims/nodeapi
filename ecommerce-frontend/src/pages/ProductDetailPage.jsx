import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formatPrice, productApi, resolveProductImageUrl } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [selectedColorId, setSelectedColorId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const colors = product?.colors || [];
  const hasColors = colors.length > 0;

  const selectedColor = useMemo(
    () => colors.find((c) => c.id === selectedColorId) || null,
    [colors, selectedColorId]
  );

  const availableStock = hasColors ? selectedColor?.stock ?? 0 : product?.stock ?? 0;

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await productApi.get(id);
        if (!cancelled) {
          setProduct(res.data);
          const firstColor = res.data.colors?.[0];
          setSelectedColorId(firstColor?.id ?? null);
          setQuantity(1);
        }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (quantity > availableStock && availableStock > 0) {
      setQuantity(availableStock);
    }
  }, [availableStock, quantity]);

  async function handleAddToCart() {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    if (hasColors && !selectedColorId) {
      setError("Please select a color");
      return;
    }
    try {
      setError("");
      await addToCart(product.id, quantity, hasColors ? selectedColorId : undefined);
      setMessage("Added to cart");
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <p className="muted">Loading product...</p>;
  if (error && !product) return <p className="alert alert-error">{error}</p>;
  if (!product) return null;

  const imageSrc = resolveProductImageUrl(selectedColor?.imageUrl || product.imageUrl);

  return (
    <div className="product-detail">
      <Link to="/" className="back-link">
        ← Back to shop
      </Link>
      <div className="product-detail__grid">
        <div className="product-detail__image">
          {imageSrc ? (
            <img src={imageSrc} alt={product.name} />
          ) : (
            <span className="product-card__placeholder">No image</span>
          )}
        </div>
        <div>
          <h1>{product.name}</h1>
          {product.category?.name && (
            <p className="product-detail__category">Category: {product.category.name}</p>
          )}
          <p className="product-detail__price">{formatPrice(product.price)}</p>
          <p className="muted">
            {availableStock > 0 ? `${availableStock} in stock` : "Out of stock"}
            {selectedColor ? ` — ${selectedColor.name}` : ""}
          </p>
          {product.description && <p>{product.description}</p>}

          {hasColors && (
            <div className="product-options">
              <p className="product-options__label">Colors</p>
              <div className="color-swatches" role="listbox" aria-label="Product colors">
                {colors.map((color) => {
                  const isActive = color.id === selectedColorId;
                  const swatchStyle = color.hexCode ? { backgroundColor: color.hexCode } : undefined;
                  return (
                    <button
                      key={color.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`color-swatch${isActive ? " color-swatch--active" : ""}`}
                      style={swatchStyle}
                      title={`${color.name} (${color.stock} in stock)`}
                      onClick={() => {
                        setSelectedColorId(color.id);
                        setQuantity(1);
                        setError("");
                      }}
                    >
                      {!color.hexCode && <span className="color-swatch__text">{color.name}</span>}
                    </button>
                  );
                })}
              </div>
              {selectedColor && <p className="muted product-options__selected">{selectedColor.name}</p>}
            </div>
          )}

          <p>
            <Link to="/assistant" className="btn btn-secondary">
              Ask AI about products
            </Link>
          </p>

          {availableStock > 0 && (
            <div className="quantity-row">
              <label htmlFor="qty">Quantity</label>
              <input
                id="qty"
                type="number"
                min={1}
                max={availableStock}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
              <button type="button" className="btn btn-primary" onClick={handleAddToCart}>
                Add to cart
              </button>
            </div>
          )}
          {message && <p className="alert alert-success">{message}</p>}
          {error && <p className="alert alert-error">{error}</p>}
        </div>
      </div>
    </div>
  );
}
