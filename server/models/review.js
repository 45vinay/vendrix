const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  comment: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  },
  verified: {
    type: Boolean,
    default: false
  },
  helpful: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  images: [{
    type: String,
    validate: {
      validator: function(v) {
        return /^https?:\/\//.test(v);
      },
      message: 'Image URL must be valid'
    }
  }]
}, {
  timestamps: true
});

// Update product's average rating when review is added/modified
reviewSchema.post('save', async function() {
  const Review = this.constructor;
  const stats = await Review.aggregate([
    { $match: { product: this.product } },
    {
      $group: {
        _id: '$product',
        avgRating: { $avg: '$rating' },
        numReviews: { $sum: 1 }
      }
    }
  ]);

  await mongoose.model('Product').findByIdAndUpdate(this.product, {
    averageRating: stats[0]?.avgRating || 0,
    reviewCount: stats[0]?.numReviews || 0
  });
});

const Review = mongoose.model('Review', reviewSchema);
module.exports = Review;