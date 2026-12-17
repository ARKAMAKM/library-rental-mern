const router = require('express').Router();
const c = require('../controllers/bookController');
const { protect, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');

router.get('/', c.getBooks);
router.get('/meta', c.getMeta);
router.get('/:id', c.getBook);

// Admin: add / edit / delete books. The cover file field name is "cover".
router.post('/', protect, adminOnly, upload.single('cover'), c.createBook);
router.put('/:id', protect, adminOnly, upload.single('cover'), c.updateBook);
router.delete('/:id', protect, adminOnly, c.deleteBook);

module.exports = router;
