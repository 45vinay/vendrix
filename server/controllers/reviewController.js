const Review = require('../models/review');
const Product = require('../models/product');
const Order = require('../models/order');

exports.addReview = async (req, res) => {
  try {
    const { rating, title, comment, images } = req.body;
    const productId = req.params.productId;

    // Check if user has received and confirmed the order
    const order = await Order.findOne({
      user: req.user._id,
      'items.product': productId,
      deliveryStatus: 'delivered',
      customerConfirmed: true
    });

    if (!order) {
      return res.status(403).json({
        success: false,
        message: 'You can only review products after confirming delivery'
      });
    }

    // Check if user has already reviewed this product
    const existingReview = await Review.findOne({
      user: req.user._id,
      product: productId
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this product'
      });
    }

    // Create review
    const review = await Review.create({
      user: req.user._id,
      product: productId,
      rating,
      title,
      comment,
      images,
      verified: true
    });

    await review.populate('user', 'name');

    // Update product's average rating
    const stats = await Review.aggregate([
      { $match: { product: review.product } },
      {
        $group: {
          _id: '$product',
          avgRating: { $avg: '$rating' },
          numReviews: { $sum: 1 }
        }
      }
    ]);

    await Product.findByIdAndUpdate(productId, {
      averageRating: stats[0]?.avgRating || 0,
      reviewCount: stats[0]?.numReviews || 0
    });

    res.status(201).json({
      success: true,
      data: review
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

exports.getProductReviews = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sort = req.query.sort || '-createdAt'; // Default sort by newest

    const reviews = await Review.find({ product: req.params.productId })
      .populate('user', 'name')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit);

    const total = await Review.countDocuments({ product: req.params.productId });

    res.json({
      success: true,
      count: reviews.length,
      total,
      pages: Math.ceil(total / limit),
      currentPage: page,
      data: reviews
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

exports.markHelpful = async (req, res) => {
  try {
    const review = await Review.findById(req.params.reviewId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        error: 'Review not found'
      });
    }

    // Prevent marking own review as helpful
    if (review.user.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot mark your own review as helpful'
      });
    }

    // Toggle helpful status
    const index = review.helpful.indexOf(req.user._id);
    if (index === -1) {
      review.helpful.push(req.user._id);
    } else {
      review.helpful.splice(index, 1);
    }

    await review.save();

    res.json({
      success: true,
      data: review
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};

exports.deleteReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.reviewId);

    if (!review) {
      return res.status(404).json({
        success: false,
        error: 'Review not found'
      });
    }

    // Check if user owns the review or is admin
    if (review.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own reviews'
      });
    }

    await review.deleteOne();

    // Update product's average rating after deletion
    const stats = await Review.aggregate([
      { $match: { product: review.product } },
      {
        $group: {
          _id: '$product',
          avgRating: { $avg: '$rating' },
          numReviews: { $sum: 1 }
        }
      }
    ]);

    await Product.findByIdAndUpdate(review.product, {
      averageRating: stats[0]?.avgRating || 0,
      reviewCount: stats[0]?.numReviews || 0
    });

    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message
    });
  }
};