const mongoose = require('mongoose');
const { getBucket } = require('../config/db');

// Save a file buffer (from Multer's memory storage) into GridFS. Resolves with the new file id.
function uploadToGridFS(buffer, filename, contentType) {
  return new Promise((resolve, reject) => {
    const uploadStream = getBucket().openUploadStream(filename, {
      metadata: { contentType },
    });
    uploadStream.on('error', reject);
    uploadStream.on('finish', () => resolve(uploadStream.id));
    uploadStream.end(buffer);
  });
}

async function deleteFromGridFS(fileId) {
  if (!fileId) return;
  try {
    await getBucket().delete(new mongoose.Types.ObjectId(fileId));
  } catch (err) {
    // File already gone - nothing to do.
    if (!/FileNotFound|File not found/i.test(err.message)) throw err;
  }
}

module.exports = { uploadToGridFS, deleteFromGridFS };
