const Product = require('../models/product');

exports.getAllProducts = async (req, res) => {
  try {
    const { search, category, minPrice, maxPrice } = req.query;

    let filter = {};

    // Search by name
    if (search) {
      filter.name = { $regex: search, $options: 'i' };
    }

    // Filter by category
    if (category) {
      filter.category = category;
    }

    // Price filters
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }

    const products = await Product.find(filter).populate('vendor', 'name email');

    const response = products.map(p => ({
      ...p.toObject(),
      status:
        p.stock === 0
          ? 'Out of Stock'
          : p.stock < 5
          ? `Only ${p.stock} left in stock`
          : 'In Stock',
    }));

    res.json(response);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching products' });
  }
};