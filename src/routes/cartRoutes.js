const express = require("express");
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  updateCartItemById,
  removeCartItemById,
  clearCart,
} = require("../controllers/cartController");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.use(authenticate);

router.get("/", getCart);
router.post("/", addToCart);
router.put("/items/:itemId", updateCartItemById);
router.delete("/items/:itemId", removeCartItemById);
router.put("/:productId", updateCartItem);
router.delete("/:productId", removeFromCart);
router.delete("/", clearCart);

module.exports = router;
