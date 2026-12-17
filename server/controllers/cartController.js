const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { rentalFeePerBook, currency, MAX_QTY_PER_ITEM } = require('../config/constants');

const GUEST_ID_PATTERN = /^[a-zA-Z0-9-]{8,64}$/;

// Who owns the cart for this request? Logged-in user first, otherwise the guest id header.
function cartOwner(req) {
  if (req.user) return { user: req.user._id };
  const guestId = req.headers['x-guest-id'];
  if (guestId && GUEST_ID_PATTERN.test(guestId)) return { guestId };
  throw new ApiError(400, 'Missing guest id: send an "x-guest-id" header or log in');
}

function getOrCreateCart(owner) {
  // upsert: returns the existing cart, or creates an empty one for this owner
  return Cart.findOneAndUpdate(owner, { $setOnInsert: { items: [] } }, { upsert: true, new: true });
}

function parseQuantity(value) {
  const qty = Number(value ?? 1);
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY_PER_ITEM) {
    throw new ApiError(400, `Quantity must be a whole number between 1 and ${MAX_QTY_PER_ITEM}`);
  }
  return qty;
}

// Copies of a book are shared by all its formats, so count every cart line for that book.
function qtyOfBookInCart(cart, bookId, exceptItemId = null) {
  return cart.items
    .filter((i) => i.book.toString() === bookId.toString() && (!exceptItemId || i._id.toString() !== exceptItemId))
    .reduce((sum, i) => sum + i.quantity, 0);
}

// Builds the JSON response: populated items + totals.
async function cartResponse(cart) {
  if (!cart) return { cart: { items: [], totalItems: 0, totalFee: 0, feePerBook: rentalFeePerBook(), currency: currency() } };

  await cart.populate('items.book', 'title author coverImageId formats availableCopies category');

  // Drop lines whose book was deleted from the catalog.
  const missing = cart.items.filter((i) => !i.book);
  if (missing.length) {
    cart.items = cart.items.filter((i) => i.book);
    await cart.save();
  }

  const fee = rentalFeePerBook();
  const items = cart.items.map((i) => ({
    _id: i._id,
    book: i.book,
    format: i.format,
    quantity: i.quantity,
    feePerBook: fee,
    subtotal: fee * i.quantity,
    inStock: i.book.availableCopies >= i.quantity,
  }));
  const totalItems = items.reduce((s, i) => s + i.quantity, 0);

  return { cart: { _id: cart._id, items, totalItems, totalFee: totalItems * fee, feePerBook: fee, currency: currency() } };
}

// GET /api/cart
exports.getCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne(cartOwner(req));
  res.json(await cartResponse(cart));
});

// POST /api/cart/items   body: { bookId, format, quantity }
exports.addItem = asyncHandler(async (req, res) => {
  const owner = cartOwner(req);
  const { bookId } = req.body;
  if (!mongoose.Types.ObjectId.isValid(bookId)) throw new ApiError(400, 'Valid bookId is required');
  const quantity = parseQuantity(req.body.quantity);

  const book = await Book.findById(bookId);
  if (!book) throw new ApiError(404, 'Book not found');
  if (book.availableCopies < 1) throw new ApiError(400, `"${book.title}" is not available right now`);

  // If the book has only one format, the client doesn't need to send it.
  const format = req.body.format || (book.formats.length === 1 ? book.formats[0] : null);
  if (!format) throw new ApiError(400, `Please choose a format: ${book.formats.join(', ')}`);
  if (!book.formats.includes(format)) {
    throw new ApiError(400, `"${book.title}" is available only as: ${book.formats.join(', ')}`);
  }

  const cart = await getOrCreateCart(owner);
  if (qtyOfBookInCart(cart, book._id) + quantity > book.availableCopies) {
    throw new ApiError(400, `Only ${book.availableCopies} copies of "${book.title}" are available`);
  }

  const existing = cart.items.find((i) => i.book.toString() === bookId && i.format === format);
  if (existing) {
    if (existing.quantity + quantity > MAX_QTY_PER_ITEM) {
      throw new ApiError(400, `You can rent at most ${MAX_QTY_PER_ITEM} copies of the same book and format`);
    }
    existing.quantity += quantity;
  } else {
    cart.items.push({ book: book._id, format, quantity });
  }
  await cart.save();

  res.status(201).json(await cartResponse(cart));
});

// PUT /api/cart/items/:itemId   body: { quantity }
exports.updateItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne(cartOwner(req));
  const item = cart?.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, 'Cart item not found');

  const quantity = parseQuantity(req.body.quantity);
  const book = await Book.findById(item.book);
  if (book && qtyOfBookInCart(cart, book._id, req.params.itemId) + quantity > book.availableCopies) {
    throw new ApiError(400, `Only ${book.availableCopies} copies of "${book.title}" are available`);
  }

  item.quantity = quantity;
  await cart.save();
  res.json(await cartResponse(cart));
});

// DELETE /api/cart/items/:itemId
exports.removeItem = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne(cartOwner(req));
  const item = cart?.items.id(req.params.itemId);
  if (!item) throw new ApiError(404, 'Cart item not found');

  item.deleteOne();
  await cart.save();
  res.json(await cartResponse(cart));
});

// DELETE /api/cart
exports.clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne(cartOwner(req));
  if (cart) {
    cart.items = [];
    await cart.save();
  }
  res.json(await cartResponse(cart));
});

// Moves a guest cart into the user's cart (called on login/register and by POST /api/cart/merge).
async function mergeGuestCart(userId, guestId) {
  if (!guestId || !GUEST_ID_PATTERN.test(guestId)) return;
  const guestCart = await Cart.findOne({ guestId });
  if (!guestCart) return;

  if (guestCart.items.length) {
    const userCart = await getOrCreateCart({ user: userId });
    for (const gItem of guestCart.items) {
      const match = userCart.items.find((i) => i.book.equals(gItem.book) && i.format === gItem.format);
      if (match) match.quantity = Math.min(MAX_QTY_PER_ITEM, match.quantity + gItem.quantity);
      else userCart.items.push({ book: gItem.book, format: gItem.format, quantity: gItem.quantity });
    }
    await userCart.save();
  }
  await guestCart.deleteOne();
}
exports.mergeGuestCart = mergeGuestCart;

// POST /api/cart/merge  (protected, sends x-guest-id)
exports.mergeCart = asyncHandler(async (req, res) => {
  await mergeGuestCart(req.user._id, req.headers['x-guest-id']);
  const cart = await Cart.findOne({ user: req.user._id });
  res.json(await cartResponse(cart));
});
