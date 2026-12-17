const router = require('express').Router();
const c = require('../controllers/cartController');
const { protect, optionalAuth } = require('../middleware/auth');

// optionalAuth: works for logged-in users (JWT) and guests (x-guest-id header)
router.get('/', optionalAuth, c.getCart);
router.delete('/', optionalAuth, c.clearCart);
router.post('/items', optionalAuth, c.addItem);
router.put('/items/:itemId', optionalAuth, c.updateItem);
router.delete('/items/:itemId', optionalAuth, c.removeItem);
router.post('/merge', protect, c.mergeCart);

module.exports = router;
