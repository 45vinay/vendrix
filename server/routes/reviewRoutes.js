const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  addReview,
  getProductReviews,
  markHelpful,
  deleteReview
} = require('../controllers/reviewController');

const router = express.Router();

router.post('/:productId', protect, addReview);
router.get('/:productId', getProductReviews);
router.post('/:reviewId/helpful', protect, markHelpful);
router.delete('/:reviewId', protect, deleteReview);
module.exports = router;