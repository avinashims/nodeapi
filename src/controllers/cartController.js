const prisma = require("../lib/prisma");
const { toNumber } = require("../lib/utils");
const { productUsesColorStock, resolveLineStock } = require("../lib/productColors");

const cartItemInclude = {
  product: true,
  color: true,
};

async function getOrCreateCart(userId) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: cartItemInclude,
        orderBy: { id: "asc" },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        items: {
          include: cartItemInclude,
          orderBy: { id: "asc" },
        },
      },
    });
  }

  return cart;
}

function formatCart(cart) {
  const items = cart.items.map((item) => {
    const lineStock = resolveLineStock(item.product, item.color);
    const imageUrl = item.color?.imageUrl || item.product.imageUrl;
    return {
      id: item.id,
      productId: item.productId,
      colorId: item.colorId,
      quantity: item.quantity,
      color: item.color
        ? { id: item.color.id, name: item.color.name, hexCode: item.color.hexCode }
        : null,
      product: {
        id: item.product.id,
        name: item.product.name,
        price: item.product.price,
        stock: lineStock,
        imageUrl,
      },
      subtotal: toNumber(item.product.price) * item.quantity,
    };
  });

  const total = items.reduce((sum, item) => sum + item.subtotal, 0);

  return {
    id: cart.id,
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    total,
  };
}

function findCartLine(cart, productId, colorId) {
  return cart.items.find(
    (item) =>
      item.productId === productId &&
      (item.colorId === colorId || (item.colorId == null && colorId == null))
  );
}

async function loadProductWithColors(productId) {
  return prisma.product.findUnique({
    where: { id: productId },
    include: { colors: { orderBy: { sortOrder: "asc" } } },
  });
}

async function resolveColorForAdd(product, colorIdRaw) {
  const hasColors = productUsesColorStock(product);
  if (!hasColors) {
    return { color: null };
  }

  const colorId = parseInt(colorIdRaw, 10);
  if (isNaN(colorId) || colorId <= 0) {
    return { error: "Please select a color" };
  }

  const color = product.colors.find((c) => c.id === colorId);
  if (!color) {
    return { error: "Selected color is not available for this product" };
  }

  return { color };
}

async function getCart(req, res) {
  try {
    const cart = await getOrCreateCart(req.user.id);
    return res.status(200).json({ success: true, data: formatCart(cart) });
  } catch (error) {
    console.error("Get cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

async function addToCart(req, res) {
  try {
    const productId = parseInt(req.body.productId, 10);
    const quantity = parseInt(req.body.quantity, 10) || 1;
    const colorIdRaw = req.body.colorId;

    if (isNaN(productId) || productId <= 0) {
      return res.status(400).json({ success: false, message: "Valid product ID is required" });
    }

    if (isNaN(quantity) || quantity <= 0) {
      return res.status(400).json({ success: false, message: "Quantity must be at least 1" });
    }

    const product = await loadProductWithColors(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found" });
    }

    const colorResult = await resolveColorForAdd(product, colorIdRaw);
    if (colorResult.error) {
      return res.status(400).json({ success: false, message: colorResult.error });
    }
    const color = colorResult.color;
    const colorId = color?.id ?? null;
    const availableStock = resolveLineStock(product, color);

    if (availableStock < quantity) {
      return res.status(400).json({ success: false, message: "Insufficient stock" });
    }

    const cart = await getOrCreateCart(req.user.id);
    const existingItem = findCartLine(cart, productId, colorId);
    const newQuantity = (existingItem?.quantity || 0) + quantity;

    if (availableStock < newQuantity) {
      return res.status(400).json({ success: false, message: "Insufficient stock" });
    }

    if (existingItem) {
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQuantity },
      });
    } else {
      await prisma.cartItem.create({
        data: { cartId: cart.id, productId, colorId, quantity },
      });
    }

    const updatedCart = await getOrCreateCart(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Product added to cart",
      data: formatCart(updatedCart),
    });
  } catch (error) {
    console.error("Add to cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

async function updateCartItemById(req, res) {
  try {
    const itemId = parseInt(req.params.itemId, 10);
    const quantity = parseInt(req.body.quantity, 10);

    if (isNaN(itemId) || itemId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid cart item ID" });
    }

    if (isNaN(quantity) || quantity <= 0) {
      return res.status(400).json({ success: false, message: "Quantity must be at least 1" });
    }

    const cart = await getOrCreateCart(req.user.id);
    const cartItem = cart.items.find((item) => item.id === itemId);
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Item not in cart" });
    }

    const product = await loadProductWithColors(cartItem.productId);
    const availableStock = resolveLineStock(product, cartItem.color);

    if (availableStock < quantity) {
      return res.status(400).json({ success: false, message: "Insufficient stock" });
    }

    await prisma.cartItem.update({
      where: { id: cartItem.id },
      data: { quantity },
    });

    const updatedCart = await getOrCreateCart(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Cart updated",
      data: formatCart(updatedCart),
    });
  } catch (error) {
    console.error("Update cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

async function removeCartItemById(req, res) {
  try {
    const itemId = parseInt(req.params.itemId, 10);
    if (isNaN(itemId) || itemId <= 0) {
      return res.status(400).json({ success: false, message: "Invalid cart item ID" });
    }

    const cart = await getOrCreateCart(req.user.id);
    const cartItem = cart.items.find((item) => item.id === itemId);
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Item not in cart" });
    }

    await prisma.cartItem.delete({ where: { id: cartItem.id } });

    const updatedCart = await getOrCreateCart(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Product removed from cart",
      data: formatCart(updatedCart),
    });
  } catch (error) {
    console.error("Remove from cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

/** @deprecated use updateCartItemById */
async function updateCartItem(req, res) {
  try {
    const productId = parseInt(req.params.productId, 10);
    const quantity = parseInt(req.body.quantity, 10);
    const cart = await getOrCreateCart(req.user.id);
    const cartItem = cart.items.find((item) => item.productId === productId && item.colorId == null);
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Product not in cart" });
    }
    req.params.itemId = String(cartItem.id);
    return updateCartItemById(req, res);
  } catch (error) {
    console.error("Update cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

/** @deprecated use removeCartItemById */
async function removeFromCart(req, res) {
  try {
    const productId = parseInt(req.params.productId, 10);
    const cart = await getOrCreateCart(req.user.id);
    const cartItem = cart.items.find((item) => item.productId === productId && item.colorId == null);
    if (!cartItem) {
      return res.status(404).json({ success: false, message: "Product not in cart" });
    }
    req.params.itemId = String(cartItem.id);
    return removeCartItemById(req, res);
  } catch (error) {
    console.error("Remove from cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

async function clearCart(req, res) {
  try {
    const cart = await getOrCreateCart(req.user.id);
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });

    const updatedCart = await getOrCreateCart(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Cart cleared",
      data: formatCart(updatedCart),
    });
  } catch (error) {
    console.error("Clear cart error:", error);
    return res.status(500).json({ success: false, message: "Internal server error" });
  }
}

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  updateCartItemById,
  removeCartItemById,
  clearCart,
};
