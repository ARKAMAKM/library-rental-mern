const mongoose = require('mongoose');
const { getBucket } = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/images/:id  -> streams a cover image out of GridFS
exports.getImage = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(400, 'Invalid image id');
  const id = new mongoose.Types.ObjectId(req.params.id);

  const [file] = await getBucket().find({ _id: id }).limit(1).toArray();
  if (!file) throw new ApiError(404, 'Image not found');

  res.set({
    'Content-Type': file.metadata?.contentType || file.contentType || 'application/octet-stream',
    'Content-Length': file.length,
    'Cache-Control': 'public, max-age=86400',
  });

  getBucket()
    .openDownloadStream(id)
    .on('error', () => {
      if (!res.headersSent) res.status(404).end();
      else res.end();
    })
    .pipe(res);
});
