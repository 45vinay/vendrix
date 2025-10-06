const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

// Ensure invoices folder exists
const invoicesDir = path.join(__dirname, '../invoices');
if (!fs.existsSync(invoicesDir)) {
  fs.mkdirSync(invoicesDir);
}

const generateInvoiceAndSave = async (order) => {
  return new Promise((resolve, reject) => {
    try {
      const invoicePath = path.join(invoicesDir, `invoice-${order._id}.pdf`);
      const doc = new PDFDocument({ size: 'A4' });

      const stream = fs.createWriteStream(invoicePath);
      doc.pipe(stream);

      // Header
      doc.fontSize(24).text('INVOICE', { align: 'center' }).moveDown(1);

      // Customer Info
      doc.fontSize(12).text(`Order ID: ${order._id}`);
      doc.text(`Customer: ${order.user.name || 'N/A'}`);
      doc.text(`Email: ${order.user.email || 'N/A'}`);
      doc.text(`Date: ${new Date().toLocaleDateString()}`);
      doc.moveDown(1);

      // Table Header
      doc.text('Items:', { underline: true });

      // Items Table
      order.items.forEach((item, index) => {
        const line = `${index + 1}. ${item.product.name} - ₹${item.price} x ${item.quantity} = ₹${item.price * item.quantity}`;
        doc.text(line);
      });

      doc.moveDown();
      doc.fontSize(14).text(`Total Amount: ₹${order.totalAmount}`);
      doc.end();

      stream.on('finish', () => resolve(invoicePath));
      stream.on('error', reject);
    } catch (err) {
      reject(err);
    }
  });
};

module.exports = {
  generateInvoiceAndSave
};
