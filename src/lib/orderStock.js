const { productUsesColorStock } = require("./productColors");

async function loadOrderLineProduct(tx, item) {
  if (item.product && item.color) {
    return { product: item.product, color: item.color };
  }
  const product = await tx.product.findUnique({
    where: { id: item.productId },
    include: { colors: true },
  });
  let color = null;
  if (item.colorId) {
    color = product?.colors?.find((c) => c.id === item.colorId) || null;
    if (!color) {
      color = await tx.productColor.findUnique({ where: { id: item.colorId } });
    }
  }
  return { product, color };
}

async function decrementStockForItems(tx, orderItems) {
  for (const item of orderItems) {
    const { product, color } = await loadOrderLineProduct(tx, item);
    if (!product) {
      throw new Error(`Product #${item.productId} not found`);
    }
    const usesColors = productUsesColorStock(product);
    if (usesColors) {
      if (!color || color.stock < item.quantity) {
        throw new Error(`Insufficient stock for ${product.name} (${color?.name || "color"})`);
      }
    } else if (product.stock < item.quantity) {
      throw new Error(`Insufficient stock for ${product.name}`);
    }
  }

  for (const item of orderItems) {
    const { product, color } = await loadOrderLineProduct(tx, item);
    if (productUsesColorStock(product) && color) {
      await tx.productColor.update({
        where: { id: color.id },
        data: { stock: { decrement: item.quantity } },
      });
      const remaining = await tx.productColor.aggregate({
        where: { productId: product.id },
        _sum: { stock: true },
      });
      await tx.product.update({
        where: { id: product.id },
        data: { stock: remaining._sum.stock || 0 },
      });
    } else {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      });
    }
  }
}

async function incrementStockForItems(tx, orderItems) {
  for (const item of orderItems) {
    const { product, color } = await loadOrderLineProduct(tx, item);
    if (productUsesColorStock(product) && color) {
      await tx.productColor.update({
        where: { id: color.id },
        data: { stock: { increment: item.quantity } },
      });
      const remaining = await tx.productColor.aggregate({
        where: { productId: product.id },
        _sum: { stock: true },
      });
      await tx.product.update({
        where: { id: product.id },
        data: { stock: remaining._sum.stock || 0 },
      });
    } else {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
  }
}

function orderStockWasReserved(order) {
  return order.paymentStatus === "PAID" || order.paymentMethod === "COD";
}

module.exports = {
  decrementStockForItems,
  incrementStockForItems,
  orderStockWasReserved,
};
