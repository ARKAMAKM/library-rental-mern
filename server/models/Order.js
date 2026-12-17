const mongoose = require('mongoose');
const { FORMATS } = require('../config/constants');

const orderItemSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    // Title/author are copied in so the order still reads correctly if the book is edited later.
    title: { type: String, required: true },
    author: { type: String, required: true },
    format: { type: String, enum: FORMATS, required: true },
    quantity: { type: Number, required: true, min: 1 },
    feePerBook: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      validate: { validator: (v) => v.length > 0, message: 'Order must contain at least one book' },
    },
    totalFee: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    orderDate: { type: Date, default: Date.now },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['active', 'returned', 'overdue'], default: 'active' },
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

orderSchema.index({ user: 1, orderDate: -1 });

module.exports = mongoose.model('Order', orderSchema);
