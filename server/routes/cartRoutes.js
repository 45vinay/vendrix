const express = require('express');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const Cart = require('../models/cart');
const Product = require('../models/product');

const router = express.Router();

// Add product to cart (only for 'user' role)
router.post('/add', protect, authorizeRoles('user'), async (req, res) => {
  const { productId, quantity } = req.body;

  try {
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    let cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const existingItem = cart.items.find(item => item.product.toString() === productId);

    if (existingItem) {
      existingItem.quantity += quantity || 1;
    } else {
      cart.items.push({ product: productId, quantity: quantity || 1 });
    }

    await cart.save();
    res.status(200).json({ message: 'Product added to cart', cart });
  } catch (err) {
    res.status(500).json({ message: 'Error adding to cart', error: err.message });
  }
});

// Remove product from cart (only for 'user' role)
router.delete('/remove', protect, authorizeRoles('user'), async (req, res) => {
  const { productId } = req.body;

  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    cart.items = cart.items.filter(item => item.product.toString() !== productId);
    await cart.save();

    res.status(200).json({ message: 'Product removed from cart', cart });
  } catch (err) {
    res.status(500).json({ message: 'Error removing product', error: err.message });
  }
});

// Decrease quantity of a product in cart (only for 'user' role)
router.patch('/decrease', protect, authorizeRoles('user'), async (req, res) => {
  const { productId, quantity } = req.body; // quantity to decrease

  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const item = cart.items.find(item => item.product.toString() === productId);
    if (!item) return res.status(404).json({ message: 'Product not in cart' });

    if (item.quantity > quantity) {
      item.quantity -= quantity;
    } else {
      // Remove the item if quantity becomes 0 or less
      cart.items = cart.items.filter(item => item.product.toString() !== productId);
    }

    await cart.save();
    res.status(200).json({ message: 'Product quantity updated', cart });
  } catch (err) {
    res.status(500).json({ message: 'Error updating product quantity', error: err.message });
  }
});

// Get user's cart (only for 'user' role)
router.get('/', protect, authorizeRoles('user'), async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    res.status(200).json(cart);
  } catch (err) {
    res.status(500).json({ message: 'Error retrieving cart', error: err.message });
  }
});

module.exports = router;