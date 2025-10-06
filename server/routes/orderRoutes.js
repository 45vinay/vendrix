const express = require('express');
const moment = require('moment');
const { protect, authorizeRoles } = require('../middleware/authMiddleware');
const Order = require('../models/order');
const Product = require('../models/product');
const router = express.Router();
const { generateInvoiceAndSave,downloadInvoice } = require('../utils/invoiceGenerator');

// Place a new order with stock check and update
router.post('/place', protect, async (req, res) => {
  const { items, shippingLocation } = req.body;

  if (!items || items.length === 0) {
    return res.status(400).json({ message: 'No items to place in the order' });
  }

  try {
    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        // Fixed template literal syntax
        return res.status(404).json({ message: `Product not found: ${item.product}` });
      }
      if (product.stock < item.quantity) {
        // Fixed template literal syntax
        return res.status(400).json({
          message: `Only ${product.stock} left in stock for ${product.name}`
        });
      }

      totalAmount += product.price * item.quantity;
      orderItems.push({
        product: item.product,
        quantity: item.quantity,
        price: product.price
      });
    }

    for (const item of items) {
      await Product.findByIdAndUpdate(
        item.product,
        { $inc: { stock: -item.quantity } }
      );
    }

    const order = new Order({
      user: req.user._id,
      items: orderItems,
      totalAmount,
      shippingLocation,
      deliveryStatus: 'processing',
      paymentStatus: 'pending',
      customerConfirmed: false,
    });

    const savedOrder = await order.save();
    res.status(201).json({ message: 'Order placed successfully', order: savedOrder });
  } catch (error) {
    res.status(500).json({ message: 'Error placing order', error: error.message });
  }
});

// Get all orders for the logged-in user
router.get('/my-orders', protect, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).populate('items.product');
    res.status(200).json({ orders });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching orders', error: error.message });
  }
});

// Confirm receipt of order
router.patch('/confirm-receipt/:orderId', protect, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only confirm your own orders' });
    }

    order.customerConfirmed = true;
    order.confirmedAt = new Date();
    order.paymentStatus = 'paid';
    order.paidAt = new Date();
    order.deliveryStatus = 'delivered';

    await order.save();

    res.status(200).json({ message: 'Order receipt confirmed', order });
  } catch (error) {
    res.status(500).json({ message: 'Error confirming receipt', error: error.message });
  }
});

// Request a return within 7 days
router.patch('/:id/return', protect, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only return your own order' });
    }

    if (!order.customerConfirmed) {
      return res.status(400).json({ message: 'You must confirm receipt before return' });
    }

    const confirmedDate = moment(order.confirmedAt);
    const now = moment();
    if (now.diff(confirmedDate, 'days') > 7) {
      return res.status(400).json({ message: 'Return window expired' });
    }

    if (order.deliveryStatus === 'returned') {
      return res.status(400).json({ message: 'Order already returned' });
    }

    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: item.quantity }
      });
    }

    order.deliveryStatus = 'returned';
    order.paymentStatus = 'refunded';
    await order.save();

    res.status(200).json({ message: 'Order returned and refunded', order });
  } catch (error) {
    res.status(500).json({ message: 'Error processing return', error: error.message });
  }
});

// Admin: Manual refund
router.patch('/refund/:orderId', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.paymentStatus !== 'paid') {
      return res.status(400).json({ message: 'Only paid orders can be refunded' });
    }

    order.paymentStatus = 'refunded';
    order.deliveryStatus = 'returned';
    await order.save();

    res.status(200).json({ message: 'Order refunded', order });
  } catch (error) {
    res.status(500).json({ message: 'Error processing refund', error: error.message });
  }
});

// Admin: Update order status
router.patch('/update-status/:orderId', protect, authorizeRoles('admin'), async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'packed', 'shipped', 'delivered', 'cancelled'];

  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.deliveryStatus === 'returned') {
      return res.status(400).json({ message: 'Cannot update status of returned order' });
    }

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status update' });
    }

    order.deliveryStatus = status;
    await order.save();

    // Fixed template literal syntax
    res.status(200).json({ message: `Order status updated to ${status}`, order });
  } catch (error) {
    res.status(500).json({ message: 'Error updating status', error: error.message });
  }
});

// Admin: View all orders
router.get('/all', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const orders = await Order.find().populate('items.product user');
    res.status(200).json({ orders });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching all orders', error: error.message });
  }
});

// Vendor: View orders of their products only
router.get('/vendor-orders', protect, async (req, res) => {
  try {
    const products = await Product.find({ vendor: req.user._id }).select('_id');
    const productIds = products.map(p => p._id);

    const orders = await Order.find({ 'items.product': { $in: productIds } })
      .populate('items.product user');

    res.status(200).json({ orders });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching vendor orders', error: error.message });
  }
});

// Generate and download invoice
router.get('/invoice/:orderId', protect, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).populate('user');
    if (!order) return res.status(404).json({ message: 'Order not found' });

    if (order.user._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only download your own invoices' });
    }

    const invoicePath = await generateInvoiceAndSave(order);
    res.download(invoicePath);
  } catch (error) {
    res.status(500).json({ message: 'Error generating invoice', error: error.message });
  }
});

module.exports = router;
