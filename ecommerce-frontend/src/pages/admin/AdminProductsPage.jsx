import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "../../components/ProductCard";
import { productApi, categoryApi, aiApi, resolveProductImageUrl } from "../../api/client";

const emptyForm = {
  name: "",
  description: "",
  price: "",
  stock: "0",
  categoryId: "",
};

const emptyColorRow = () => ({ name: "", hexCode: "#111111", stock: "0" });

export default function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [existingImageUrl, setExistingImageUrl] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [colorRows, setColorRows] = useState([]);

  async function loadProducts() {
    const res = await productApi.list({ limit: 50 });
    setProducts(res.data.products);
  }

  useEffect(() => {
    Promise.all([loadProducts(), categoryApi.list()])
      .then(([, catRes]) => setCategories(catRes.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!imageFile) {
      if (!existingImageUrl) setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile, existingImageUrl]);

  async function startEdit(product) {
    setEditingId(product.id);
    let full = product;
    try {
      const res = await productApi.get(product.id);
      full = res.data;
    } catch {
      /* use list item */
    }
    setForm({
      name: full.name,
      description: full.description || "",
      price: String(full.price),
      stock: String(full.stock),
      categoryId: full.categoryId ? String(full.categoryId) : "",
    });
    setColorRows(
      (full.colors || []).map((c) => ({
        name: c.name,
        hexCode: c.hexCode || "#111111",
        stock: String(c.stock),
      }))
    );
    setImageFile(null);
    setExistingImageUrl(full.imageUrl || null);
    setImagePreview(full.imageUrl ? resolveProductImageUrl(full.imageUrl) : null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
    setColorRows([]);
    setImageFile(null);
    setExistingImageUrl(null);
    setImagePreview(null);
  }

  function updateColorRow(index, field, value) {
    setColorRows((rows) => rows.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function addColorRow() {
    setColorRows((rows) => [...rows, emptyColorRow()]);
  }

  function removeColorRow(index) {
    setColorRows((rows) => rows.filter((_, i) => i !== index));
  }

  function handleImageChange(e) {
    const file = e.target.files?.[0];
    setImageFile(file || null);
    if (file) setExistingImageUrl(null);
  }

  function buildFormData() {
    const fd = new FormData();
    fd.append("name", form.name);
    fd.append("description", form.description);
    fd.append("price", form.price);
    fd.append("stock", form.stock);
    fd.append("categoryId", form.categoryId);
    if (imageFile) {
      fd.append("image", imageFile);
    }
    fd.append(
      "colors",
      JSON.stringify(
        colorRows
          .filter((row) => row.name.trim())
          .map((row) => ({
            name: row.name.trim(),
            hexCode: row.hexCode?.trim() || null,
            stock: parseInt(row.stock, 10) || 0,
          }))
      )
    );
    return fd;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      const fd = buildFormData();
      if (editingId) {
        await productApi.update(editingId, fd);
        setMessage("Product updated successfully");
      } else {
        await productApi.create(fd);
        setMessage("Product created successfully");
      }
      resetForm();
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateDescription() {
    if (!form.name.trim()) {
      setError("Enter a product name first");
      return;
    }
    setError("");
    setMessage("");
    setGenerating(true);
    try {
      const categoryName = categories.find((cat) => String(cat.id) === String(form.categoryId))?.name || "";
      const res = await aiApi.generateDescription({
        name: form.name.trim(),
        category: categoryName,
        price: form.price,
      });
      setForm((current) => ({ ...current, description: res.data.description }));
      setMessage("AI description generated. Review it, then save the product.");
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this product?")) return;
    setMessage("");
    try {
      await productApi.remove(id);
      setMessage("Product deleted");
      if (editingId === id) resetForm();
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-page__header">
        <h2>Products</h2>
        <p className="muted">{products.length} products in catalog</p>
      </div>

      {message && <p className="alert alert-success">{message}</p>}
      {error && <p className="alert alert-error">{error}</p>}

      <div className="admin-split">
        <form className="card form admin-form" onSubmit={handleSubmit}>
          <h3>{editingId ? `Edit product #${editingId}` : "Add new product"}</h3>
          <label>
            Name
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </label>
          <label>
            <span className="label-row">
              Description
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleGenerateDescription}
                disabled={generating || !form.name.trim()}
              >
                {generating ? "Generating..." : "Generate with AI"}
              </button>
            </span>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
            />
          </label>
          <div className="form-row">
            <label>
              Price (₹)
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                required
              />
            </label>
            <label>
              Stock
              <input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
                required={colorRows.length === 0}
                disabled={colorRows.length > 0}
              />
              {colorRows.length > 0 && (
                <span className="muted file-hint">Total stock is summed from color rows below.</span>
              )}
            </label>
          </div>
          <div className="color-variations-editor">
            <div className="color-variations-editor__header">
              <strong>Color variations</strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addColorRow}>
                + Add color
              </button>
            </div>
            {colorRows.length === 0 ? (
              <p className="muted file-hint">Optional. Add colors like the ukashamart product page (name, swatch, stock).</p>
            ) : (
              colorRows.map((row, index) => (
                <div key={index} className="color-variation-row">
                  <input
                    placeholder="Color name (e.g. White / Black patch)"
                    value={row.name}
                    onChange={(e) => updateColorRow(index, "name", e.target.value)}
                  />
                  <input
                    type="color"
                    value={row.hexCode?.startsWith("#") ? row.hexCode : `#${row.hexCode || "111111"}`}
                    onChange={(e) => updateColorRow(index, "hexCode", e.target.value)}
                    title="Swatch color"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Stock"
                    value={row.stock}
                    onChange={(e) => updateColorRow(index, "stock", e.target.value)}
                  />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeColorRow(index)}>
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
          <label>
            Category
            {categories.length === 0 ? (
              <p className="muted file-hint">
                No categories. <Link to="/admin/categories">Add categories</Link> in admin first.
              </p>
            ) : (
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                required
              >
                <option value="">Select category</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            )}
          </label>
          <label>
            Product image
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageChange}
            />
            <span className="muted file-hint">JPEG, PNG, WebP, or GIF — max 5MB</span>
          </label>
          {imagePreview && (
            <div className="image-preview">
              <img src={imagePreview} alt="Preview" />
            </div>
          )}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : editingId ? "Save changes" : "Add product"}
            </button>
            {editingId && (
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="admin-split__main">
          <h3>Catalog</h3>
          {loading ? (
            <p className="muted">Loading products...</p>
          ) : products.length === 0 ? (
            <p className="muted">No products yet. Add one using the form.</p>
          ) : (
            <div className="product-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  showAdminActions
                  onEdit={startEdit}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
