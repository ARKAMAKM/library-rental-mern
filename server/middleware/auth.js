const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

async function userFromToken(token) {
  const { id } = jwt.verify(token, process.env.JWT_SECRET);
  return User.findById(id);
}

// Route requires a logged-in user.
const protect = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (!token) throw new ApiError(401, 'Please log in to continue');

  let user;
  try {
    user = await userFromToken(token);
  } catch {
    throw new ApiError(401, 'Session expired or invalid token - please log in again');
  }
  if (!user) throw new ApiError(401, 'User no longer exists');

  req.user = user;
  next();
});

// Route works for both guests and logged-in users (used by the cart).
const optionalAuth = asyncHandler(async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    try {
      req.user = await userFromToken(token);
    } catch {
      req.user = null; // bad/expired token -> treat as guest
    }
  }
  next();
});

const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') return next(new ApiError(403, 'Admin access only'));
  next();
};

module.exports = { protect, optionalAuth, adminOnly };
