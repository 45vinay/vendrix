const mongoose = require('mongoose');

// Order item subdocument schema
const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  price: {
    type: Number,
    required: true, // Price at the time of order
  },
});

// Shipping location schema
const locationSchema = new mongoose.Schema({
  address: {
    type: String,
    required: true,
  },
  latitude: {
    type: Number,
  },
  longitude: {
    type: Number,
  },
});

// Return / Exchange schema
const returnSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true,
  },
  quantity: {
    type: Number,
    required: true,
  },
  reason: {
    type: String,
  },
  status: {
    type: String,
    enum: ['requested', 'approved', 'rejected', 'completed'],
    default: 'requested',
  },
  type: {
    type: String,
    enum: ['return', 'exchange'],
    required: true,
  },
  amountRefunded: {
    type: Number,
    default: 0,
  },
  exchangedProduct: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
  },
});

// Main order schema
const orderSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  items: [orderItemSchema],
  totalAmount: {
    type: Number,
    required: true,
  },
  shippingLocation: locationSchema,

  // Payment tracking
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed', 'refunded'],
    default: 'pending',
  },
  paidAt: {
    type: Date,
  },

  // Delivery status
  deliveryStatus: {
    type: String,
    enum: ['processing', 'shipped', 'delivered', 'cancelled', 'returned'],
    default: 'processing',
  },

  // Customer confirmation
  customerConfirmed: {
    type: Boolean,
    default: false,
  },
  confirmedAt: {
    type: Date,
  },

  // Returns and exchanges
  returns: [returnSchema],
}, {
  timestamps: true,
});

module.exports = mongoose.model('Order', orderSchema);