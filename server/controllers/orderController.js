const mongoose = require('mongoose');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { sendRentalConfirmation } = require('../utils/sendEmail');
const { rentalFeePerBook, rentalDays, currency } = require('../config/constants');

// Puts copies back if checkout fails half way.
async function restock(reserved) {
  await Promise.all(reserved.map(({ bookId, qty }) => Book.updateOne({ _id: bookId }, { $inc: { availableCopies: qty } })));
}

// POST /api/orders/checkout  (protected) - mock checkout, no real payment
exports.checkout = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id }).populate('items.book');
  if (!cart || cart.items.length === 0) throw new ApiError(400, 'Your rental cart is empty');

  for (const item of cart.items) {
    if (!item.book) throw new ApiError(400, 'A book in your cart is no longer in the catalog - please remove it');
    if (!item.book.formats.includes(item.format)) {
      throw new ApiError(400, `"${item.book.title}" is no longer offered as ${item.format}`);
    }
  }

  // Total copies needed per book (different formats share the same stock).
  const needed = new Map();
  for (const item of cart.items) {
    const id = item.book._id.toString();
    needed.set(id, (needed.get(id) || 0) + item.quantity);
  }

  // Reserve copies. The update only succeeds if enough copies are still there,
  // so two people can't rent the last copy at the same time.
  const reserved = [];
  for (const [bookId, qty] of needed) {
    const result = await Book.updateOne(
      { _id: bookId, availableCopies: { $gte: qty } },
      { $inc: { availableCopies: -qty } }
    );
    if (result.modifiedCount === 0) {
      await restock(reserved);
      const book = cart.items.find((i) => i.book._id.toString() === bookId).book;
      const fresh = await Book.findById(bookId).select('availableCopies');
      throw new ApiError(409, `Not enough copies of "${book.title}" (available: ${fresh ? fresh.availableCopies : 0})`);
    }
    reserved.push({ bookId, qty });
  }

  const fee = rentalFeePerBook();
  const orderDate = new Date();
  const dueDate = new Date(orderDate.getTime() + rentalDays() * 24 * 60 * 60 * 1000);
  const items = cart.items.map((i) => ({
    book: i.book._id,
    title: i.book.title,
    author: i.book.author,
    format: i.format,
    quantity: i.quantity,
    feePerBook: fee,
    subtotal: fee * i.quantity,
  }));

  let order;
  try {
    order = await Order.create({
      user: req.user._id,
      items,
      totalFee: items.reduce((s, i) => s + i.subtotal, 0),
      currency: currency(),
      orderDate,
      dueDate,
    });
  } catch (err) {
    await restock(reserved);
    throw err;
  }

  cart.items = [];
  await cart.save();

  // The rental is already saved; a failed email should not fail the checkout.
  try {
    await sendRentalConfirmation(order, req.user);
    order.emailSent = true;
    await order.save();
  } catch (err) {
    console.error('Rental confirmation email failed:', err.message);
  }

  res.status(201).json({ order, message: order.emailSent ? 'Rental confirmed - email sent' : 'Rental confirmed' });
});

// GET /api/orders/my  (protected)
exports.getMyOrders = asyncHandler(async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ orderDate: -1 }).lean();
  res.json({ orders });
});

// GET /api/orders/:id  (protected, own orders only)
exports.getOrder = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(400, 'Invalid order id');
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).lean();
  if (!order) throw new ApiError(404, 'Order not found');
  res.json({ order });
});
