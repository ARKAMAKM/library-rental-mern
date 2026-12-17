// Seeds the database: admin user + 24 demo books with cover images stored in GridFS.
// Run with: npm run seed
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { connectDB, getBucket } = require('../config/db');
const { uploadToGridFS } = require('../utils/gridfs');
const Book = require('../models/Book');
const User = require('../models/User');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const books = require('./books');

const COVERS_DIR = path.join(__dirname, 'covers');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

async function seed() {
  await connectDB();

  console.log('Clearing old books, covers, carts and orders...');
  await Promise.all([Book.deleteMany({}), Cart.deleteMany({}), Order.deleteMany({})]);
  try {
    await getBucket().drop();
  } catch {
    // bucket did not exist yet
  }

  // Admin account (used to add new books with an uploaded cover)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@library.com').toLowerCase();
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Library Admin',
      email: adminEmail,
      password: process.env.ADMIN_PASSWORD || 'admin123',
      role: 'admin',
    });
    console.log(`Admin created: ${adminEmail}`);
  } else if (admin.role !== 'admin') {
    admin.role = 'admin';
    await admin.save();
  }

  for (const { cover, ...data } of books) {
    const filePath = path.join(COVERS_DIR, cover);
    if (!fs.existsSync(filePath)) throw new Error(`Cover image missing: ${filePath}`);

    const contentType = MIME[path.extname(cover).toLowerCase()] || 'application/octet-stream';
    const coverImageId = await uploadToGridFS(fs.readFileSync(filePath), cover, contentType);
    await Book.create({ ...data, coverImageId });
    console.log(`  + ${data.title}`);
  }

  console.log(`\nSeeded ${books.length} books.`);
  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect();
  process.exit(1);
});
