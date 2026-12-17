const Book = require('../models/Book');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadToGridFS, deleteFromGridFS } = require('../utils/gridfs');
const { escapeRegex } = require('../utils/helpers');
const { CATEGORIES, FORMATS } = require('../config/constants');

const SORTS = {
  title: { title: 1 },
  author: { author: 1, title: 1 },
  newest: { createdAt: -1 },
  copies: { availableCopies: -1, title: 1 },
};

// GET /api/books?search=&category=&format=&availability=available|all&page=1&limit=10&sort=title
// All filters are combined with AND, so they can be used together.
exports.getBooks = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const { category, format } = req.query;
  const search = String(req.query.search || '').trim();
  const availability = req.query.availability || 'all';
  const sortKey = req.query.sort || 'title';

  const filter = {};

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: rx }, { author: rx }, { description: rx }];
  }
  if (category) {
    if (!CATEGORIES.includes(category)) throw new ApiError(400, `category must be one of: ${CATEGORIES.join(', ')}`);
    filter.category = category;
  }
  if (format) {
    if (!FORMATS.includes(format)) throw new ApiError(400, `format must be one of: ${FORMATS.join(', ')}`);
    filter.formats = format; // matches books whose formats array contains this value
  }
  if (!['available', 'all'].includes(availability)) throw new ApiError(400, 'availability must be "available" or "all"');
  if (availability === 'available') filter.availableCopies = { $gt: 0 };

  if (!SORTS[sortKey]) throw new ApiError(400, `sort must be one of: ${Object.keys(SORTS).join(', ')}`);

  const [books, total] = await Promise.all([
    Book.find(filter).sort(SORTS[sortKey]).skip((page - 1) * limit).limit(limit).lean(),
    Book.countDocuments(filter),
  ]);

  res.json({
    books,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    filters: { search, category: category || null, format: format || null, availability, sort: sortKey },
  });
});

// GET /api/books/meta  -> lists used by the frontend filter dropdowns
exports.getMeta = (req, res) => res.json({ categories: CATEGORIES, formats: FORMATS });

// GET /api/books/:id
exports.getBook = asyncHandler(async (req, res) => {
  const book = await Book.findById(req.params.id).lean();
  if (!book) throw new ApiError(404, 'Book not found');
  res.json({ book });
});

// multipart/form-data sends everything as strings, so normalise the fields.
function bookFieldsFromBody(body) {
  const fields = {};
  ['title', 'author', 'description', 'category'].forEach((key) => {
    if (body[key] !== undefined) fields[key] = String(body[key]).trim();
  });
  if (body.formats !== undefined) {
    const raw = Array.isArray(body.formats) ? body.formats : String(body.formats).split(',');
    fields.formats = [...new Set(raw.map((f) => f.trim()).filter(Boolean))];
  }
  if (body.availableCopies !== undefined && body.availableCopies !== '') {
    fields.availableCopies = Number(body.availableCopies);
  }
  return fields;
}

// POST /api/books  (admin, multipart with "cover" file)
exports.createBook = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'Cover image is required (field name: "cover")');

  const book = new Book(bookFieldsFromBody(req.body));
  // Validate everything except the cover first, so we never store an orphan image.
  await book.validate({ pathsToSkip: ['coverImageId'] });

  book.coverImageId = await uploadToGridFS(req.file.buffer, req.file.originalname, req.file.mimetype);
  try {
    await book.save();
  } catch (err) {
    await deleteFromGridFS(book.coverImageId);
    throw err;
  }
  res.status(201).json({ book });
});

// PUT /api/books/:id  (admin, multipart; cover optional)
exports.updateBook = asyncHandler(async (req, res) => {
  const book = await Book.findById(req.params.id);
  if (!book) throw new ApiError(404, 'Book not found');

  book.set(bookFieldsFromBody(req.body));
  await book.validate();

  let oldCoverId = null;
  if (req.file) {
    oldCoverId = book.coverImageId;
    book.coverImageId = await uploadToGridFS(req.file.buffer, req.file.originalname, req.file.mimetype);
  }
  await book.save();
  if (oldCoverId) await deleteFromGridFS(oldCoverId);

  res.json({ book });
});

// DELETE /api/books/:id  (admin)
exports.deleteBook = asyncHandler(async (req, res) => {
  const book = await Book.findByIdAndDelete(req.params.id);
  if (!book) throw new ApiError(404, 'Book not found');
  await deleteFromGridFS(book.coverImageId);
  res.json({ message: 'Book deleted' });
});
