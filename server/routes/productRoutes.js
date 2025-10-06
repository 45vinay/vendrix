const express = require('express');
const Product = require('../models/product');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const productController = require('../controllers/productController');

const router = express.Router();

// Add a new product (vendors and admins only)
router.post('/add', protect, authorizeRoles('vendor', 'admin'), async (req, res) => {
  const { name, description, price, category, imageUrl, stock } = req.body;

  try {
    const newProduct = new Product({
      name,
      description,
      price,
      category,
      imageUrl,
      stock,
      vendor: req.user._id, // Assign vendor from logged-in user
    });

    const product = await newProduct.save();
    res.status(201).json({ message: 'Product added successfully', product });
  } catch (error) {
    res.status(500).json({ message: 'Error adding product' });
  }
});

// Get all products (public) with stock status
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().populate('vendor', 'name email');
    const productsWithStatus = products.map(p => ({
      ...p.toObject(),
      status: p.stock === 0
        ? 'Out of Stock'
        : p.stock < 5
          ? `Only ${p.stock} left in stock`
          : 'In Stock'
    }));
    res.json(productsWithStatus);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching products' });
  }
});

// Get a single product by ID (public)
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('vendor', 'name email');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching product' });
  }
});

// Update a product (admins can update any, vendors only their own)
router.put('/:id', protect, authorizeRoles('vendor', 'admin'), async (req, res) => {
  const { name, description, price, category, imageUrl, stock } = req.body;

  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    if (req.user.role === 'vendor' && product.vendor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: You can only update your own products' });
    }

    if (name !== undefined) product.name = name;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = price;
    if (category !== undefined) product.category = category;
    if (imageUrl !== undefined) product.imageUrl = imageUrl;
    if (stock !== undefined) product.stock = stock;

    const updatedProduct = await product.save();

    res.json({ message: 'Product updated successfully', product: updatedProduct });
  } catch (error) {
    res.status(500).json({ message: 'Error updating product' });
  }
});

// Delete a product (admins can delete any, vendors only their own)
router.delete('/:id', protect, authorizeRoles('vendor', 'admin'), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    if (req.user.role === 'vendor' && product.vendor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: You can only delete your own products' });
    }

    await product.deleteOne();
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting product' });
  }
});

// Add stock to a product (vendors/admins)
router.patch('/:id/add-stock', protect, authorizeRoles('vendor', 'admin'), async (req, res) => {
  const { stock } = req.body;

  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    if (req.user.role === 'vendor' && product.vendor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied: You can only update your own products' });
    }

    product.stock += parseInt(stock) || 0;
    const updated = await product.save();

    res.json({ message: 'Stock added successfully', product: updated });
  } catch (error) {
    res.status(500).json({ message: 'Error updating stock' });
  }
});


// Search products by keyword (name, description, or category)
router.get('/search/:keyword', async (req, res) => {
  const keyword = req.params.keyword;
  const regex = new RegExp(keyword, 'i'); // 'i' for case-insensitive search

  try {
    const products = await Product.find({
      $or: [
        { name: regex },
        { description: regex },
        { category: regex },
      ]
    }).populate('vendor', 'name email');

    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Error searching products', error: error.message });
  }
});

// Live search suggestions
router.get('/search/suggestions', async (req, res) => {
  const { q } = req.query;

  try {
    if (!q || q.trim() === '') {
      return res.status(400).json({ message: 'Search query missing' });
    }

    const suggestions = await Product.find({
      name: { $regex: q, $options: 'i' }, // case-insensitive partial match
    }).limit(10).select('name _id');

    res.status(200).json({ suggestions });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch suggestions', error: error.message });
  }
});

// advanced search
router.get('/',productController.getAllProducts);


module.exports = router;