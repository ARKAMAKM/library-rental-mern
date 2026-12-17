const mongoose = require('mongoose');
const { CATEGORIES, FORMATS } = require('../config/constants');

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 200 },
    author: { type: String, required: [true, 'Author is required'], trim: true, maxlength: 150 },
    description: { type: String, required: [true, 'Description is required'], trim: true, maxlength: 3000 },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: { values: CATEGORIES, message: `Category must be one of: ${CATEGORIES.join(', ')}` },
    },
    formats: {
      type: [{ type: String, enum: { values: FORMATS, message: `Format must be one of: ${FORMATS.join(', ')}` } }],
      validate: { validator: (v) => Array.isArray(v) && v.length > 0, message: 'At least one format is required' },
    },
    availableCopies: {
      type: Number,
      required: [true, 'Available copies is required'],
      min: [0, 'Available copies cannot be negative'],
      validate: { validator: Number.isInteger, message: 'Available copies must be a whole number' },
    },
    // Points to the cover image file stored in GridFS (covers.files)
    coverImageId: { type: mongoose.Schema.Types.ObjectId, required: [true, 'Cover image is required'] },
  },
  { timestamps: true }
);

bookSchema.index({ category: 1, availableCopies: 1 });
bookSchema.index({ title: 1 });

module.exports = mongoose.model('Book', bookSchema);
