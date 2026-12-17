const mongoose = require('mongoose');

let bucket = null;

// Connect to MongoDB and prepare the GridFS bucket used for book cover images.
async function connectDB(uri = process.env.MONGO_URI) {
  await mongoose.connect(uri);
  bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'covers' });
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

// GridFS stores files in two collections: covers.files (metadata) and covers.chunks (binary data).
function getBucket() {
  if (!bucket) throw new Error('GridFS bucket not initialised - call connectDB() first');
  return bucket;
}

module.exports = { connectDB, getBucket };
