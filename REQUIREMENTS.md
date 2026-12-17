# Assignment requirements checklist

How each point of the *Library & Book Rental Management System* assignment is met, and where to find it in the code.
Every point is checked automatically by `server/tests/requirements-check.mjs` (27 checks, all passing).

## 1. User accounts & authentication

| Requirement | Where |
|---|---|
| Register (name, email, password) and log in | `server/controllers/authController.js`, `client/src/pages/Register.jsx`, `Login.jsx` |
| Passwords stored with bcrypt | `server/models/User.js` (`pre('save')` hook, `bcrypt.hash(..., 10)`); the password is never returned (`select: false`) |
| JWT for protected routes | `server/middleware/auth.js` (`protect`), used in `routes/orderRoutes.js`; the client sends `Authorization: Bearer <token>` from `client/src/api.js` |

## 2. Book catalog

| Requirement | Where |
|---|---|
| Seeded catalog (minimum 20) | `server/seed/books.js`: 24 books, run with `npm run seed` |
| Novel, biography, textbook, comic, self-help | e.g. *To Kill a Mockingbird*, *Steve Jobs*, *Introduction to Algorithms*, *Watchmen*, *Atomic Habits* |
| Title, author, description, cover, category, format, available copies | `server/models/Book.js` |
| Categories Fiction / Non-Fiction / Academic / Comics; formats Hardcover / Paperback / E-Book | `server/config/constants.js` |
| Covers uploaded with Multer and stored in GridFS (not URLs) | `server/middleware/upload.js` (Multer), `server/utils/gridfs.js` (GridFS bucket `covers`), served by `GET /api/images/:id`; the seed uploads `seed/covers/*.png` the same way |
| Book detail page | `GET /api/books/:id`, `client/src/pages/BookDetail.jsx` |

## 3. Search, filters & pagination

| Requirement | Where |
|---|---|
| Search title / author / description | `server/controllers/bookController.js` (`search` → case-insensitive `$or`) |
| Filter by category, format, availability (available/all) | same file: `category`, `format`, `availability` |
| Filters work together | all filters are added to one MongoDB query (AND) |
| Pagination `?page=1&limit=10` | same file; response includes `total` and `totalPages`; the website shows 10 books per page |

Example: `GET /api/books?search=the&category=Fiction&format=Paperback&availability=available&page=1&limit=10`

## 4. Rental cart

| Requirement | Where |
|---|---|
| Add to cart with selected format | `POST /api/cart/items` `{ bookId, format, quantity }`; format picker on the book page |
| Update quantity, remove items | `PUT /api/cart/items/:itemId`, `DELETE /api/cart/items/:itemId`; `client/src/pages/Cart.jsx` |
| Cart saved per user | `server/models/Cart.js` (one cart per `user`) |
| Add to cart without logging in | guest cart keyed by the `x-guest-id` header; merged into the user's cart on login/register |

## 5. Checkout & rental orders

| Requirement | Where |
|---|---|
| Mock checkout, flat fee per book | `POST /api/orders/checkout` in `server/controllers/orderController.js`; fee `RENTAL_FEE_PER_BOOK` (LKR 150) |
| Order saved with user, books (format/quantity), due date (14 days), total fee, order date | `server/models/Order.js` |

## 6. Rental confirmation email

| Requirement | Where |
|---|---|
| Email sent with Nodemailer after checkout | `server/utils/sendEmail.js` |
| Contains rental summary (titles, formats, quantities, total), order ID, rental date and due date | `buildEmail()` in the same file |

With no SMTP settings, emails go to a free Ethereal test inbox and the server console prints a link to view each one.
To send real emails, set the Gmail SMTP values in `server/.env` (see README).

## Running the requirement checks

The checks create users and orders, so run them against a separate test database:

```bash
cd server
# terminal 1: test copy of the API on port 5050
MONGO_URI=mongodb://127.0.0.1:27017/library_rental_test npm run seed
MONGO_URI=mongodb://127.0.0.1:27017/library_rental_test PORT=5050 node server.js

# terminal 2
npm run test:api
```

On Windows PowerShell, set the variables first: `$env:MONGO_URI="mongodb://127.0.0.1:27017/library_rental_test"; $env:PORT="5050"`.
