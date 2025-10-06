const Order = require('../models/order');
const { generateInvoice } = require('../utils/invoiceGenerator');
const User = require('../models/user');
const path = require('path');
const fs = require('fs');

exports.placeOrder = async (req, res) => {
  const user = await User.findById(req.user._id).select('name email');
  const { items, totalAmount } = req.body;

  const order = await Order.create({
    user: req.user._id,
    items,
    totalAmount,
    status: 'Processing'
  });

  order.user = user;

  await generateInvoice(order);

  res.status(201).json({ message: 'Order placed successfully', orderId: order._id });
};

exports.downloadInvoice = async (req, res) => {
  const orderId = req.params.id;
  const invoicePath = path.join(__dirname, `../invoices/invoice-${orderId}.pdf`);

  if (!fs.existsSync(invoicePath)) {
    return res.status(404).json({ message: 'Invoice not found' });
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="invoice-${orderId}.pdf"`);

  const stream = fs.createReadStream(invoicePath);
  stream.pipe(res);
};
