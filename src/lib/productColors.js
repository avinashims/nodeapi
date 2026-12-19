function parseColorsInput(raw) {
  if (raw === undefined || raw === null || raw === "") {
    return { value: undefined };
  }

  let parsed;
  try {
    parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return { error: "Invalid colors JSON. Send a JSON array in the colors field." };
  }

  if (!Array.isArray(parsed)) {
    return { error: "colors must be a JSON array" };
  }

  const colors = [];
  for (let i = 0; i < parsed.length; i++) {
    const row = parsed[i];
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    if (!name) {
      return { error: `Color #${i + 1} needs a name` };
    }
    const stock = parseInt(row.stock, 10);
    if (isNaN(stock) || stock < 0) {
      return { error: `Color "${name}" needs a valid stock (0 or more)` };
    }
    let hexCode = row.hexCode ? String(row.hexCode).trim() : null;
    if (hexCode && !/^#?[0-9A-Fa-f]{3,8}$/.test(hexCode)) {
      return { error: `Color "${name}" has invalid hex code` };
    }
    if (hexCode && !hexCode.startsWith("#")) {
      hexCode = `#${hexCode}`;
    }
    colors.push({
      name,
      hexCode,
      imageUrl: row.imageUrl ? String(row.imageUrl).trim() : null,
      stock,
      sortOrder: i,
    });
  }

  return { value: colors };
}

async function replaceProductColors(tx, productId, colors) {
  await tx.productColor.deleteMany({ where: { productId } });
  if (colors.length === 0) {
    return;
  }
  await tx.productColor.createMany({
    data: colors.map((c) => ({
      productId,
      name: c.name,
      hexCode: c.hexCode,
      imageUrl: c.imageUrl,
      stock: c.stock,
      sortOrder: c.sortOrder,
    })),
  });
  const totalStock = colors.reduce((sum, c) => sum + c.stock, 0);
  await tx.product.update({
    where: { id: productId },
    data: { stock: totalStock },
  });
}

function productUsesColorStock(product) {
  return Array.isArray(product.colors) && product.colors.length > 0;
}

function resolveLineStock(product, color) {
  if (productUsesColorStock(product)) {
    return color?.stock ?? 0;
  }
  return product.stock;
}

module.exports = {
  parseColorsInput,
  replaceProductColors,
  productUsesColorStock,
  resolveLineStock,
};
