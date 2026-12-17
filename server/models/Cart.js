const mongoose = require('mongoose');
const { FORMATS, MAX_QTY_PER_ITEM } = require('../config/constants');

const cartItemSchema = new mongoose.Schema({
  book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
  format: { type: String, enum: FORMATS, required: true },
  quantity: { type: Number, required: true, min: 1, max: MAX_QTY_PER_ITEM, default: 1 },
});

// A cart belongs either to a logged-in user OR to a guest (identified by a random id
// the browser keeps in localStorage and sends in the "x-guest-id" header).
const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    guestId: { type: String },
    items: [cartItemSchema],
  },
  { timestamps: true }
);

cartSchema.index({ user: 1 }, { unique: true, partialFilterExpression: { user: { $exists: true } } });
cartSchema.index({ guestId: 1 }, { unique: true, partialFilterExpression: { guestId: { $exists: true } } });
// Guest carts that are not touched for 30 days are removed automatically by MongoDB.
cartSchema.index(
  { updatedAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 30, partialFilterExpression: { guestId: { $exists: true } } }
);

module.exports = mongoose.model('Cart', cartSchema);
