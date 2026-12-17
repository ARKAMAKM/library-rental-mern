# Library & Book Rental Management System (MERN)

A library / book rental web app built with **MongoDB, Express.js, React and Node.js**.
Users can browse the catalog, search and filter books, add books to a rental cart (even as a guest),
log in, check out, and receive a rental confirmation email.

## Features

| Requirement | How it is implemented |
|---|---|
| Register / login | `POST /api/auth/register`, `POST /api/auth/login` |
| Secure passwords | bcrypt hashing in a Mongoose `pre('save')` hook; password field excluded from queries (`select: false`) |
| JWT auth | `protect` middleware checks `Authorization: Bearer <token>` on protected routes |
| Book catalog (seeded) | 24 demo books across all 4 categories and 3 formats (`npm run seed`) |
| Cover images in GridFS | Upload via **Multer** (memory storage), then streamed into the MongoDB **GridFS** bucket `covers`; served from `GET /api/images/:id` |
| Book detail page | `GET /api/books/:id` + React detail page |
| Search | `search` matches title, author or description (case-insensitive) |
| Filters (combined) | `category`, `format`, `availability=available\|all`, all applied together with AND |
| Pagination | `?page=1&limit=10`; response includes `total` and `totalPages` |
| Rental cart | Add with selected format, update quantity, remove items; one cart saved per user |
| Guest cart | Guests are identified by an `x-guest-id` header; their cart is **merged into the user's cart on login/register** |
| Mock checkout | Flat fee per book (`RENTAL_FEE_PER_BOOK`), due date = order date + `RENTAL_DAYS` (14) |
| Rental orders | Saved with user reference, books (format + quantity), due date, total fee, order date |
| Confirmation email | Nodemailer email with rental summary, Order ID, rental date and due date |

Extra details:
- Stock is reserved with a conditional atomic update (`availableCopies >= qty`), so two users can't rent the last copy at the same time. If any step fails, reserved copies are put back.
- Copies are shared between formats of the same book, and the cart can't hold more copies than are available.
- Central error handler returns clean JSON errors (validation, invalid IDs, duplicate email, file too large, etc.).
- Admin user (created by the seed) can add new books with a cover upload from the React "Add Book" page.

## Tech stack

- **Backend:** Node.js, Express 4, Mongoose 8, Multer, GridFS, bcryptjs, jsonwebtoken, Nodemailer
- **Frontend:** React 18 (Vite), React Router 6, Axios

## Getting started

### Prerequisites
- Node.js 18 or newer
- MongoDB running locally (`mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

### 1. Backend

```bash
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
# edit .env if needed (MONGO_URI, JWT_SECRET, SMTP settings)
npm run seed                # creates the admin user + 24 books with covers in GridFS
npm run dev                 # API on http://localhost:5000
```

### 2. Frontend

```bash
cd client
npm install
npm run dev                 # app on http://localhost:5173
```

The Vite dev server forwards `/api` requests to `http://localhost:5000`.

### Demo accounts
- **Admin:** `admin@library.com` / `admin123` (can add books)
- Normal users: register from the app.

### Email setup
- **No setup needed for testing:** if `SMTP_HOST` is empty, the server creates a free [Ethereal](https://ethereal.email) test inbox and prints a **preview link** for each email in the server console.
- **Real email (Gmail):** set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=<your gmail>`, `SMTP_PASS=<Gmail App Password>`.

## Environment variables (`server/.env`)

| Variable | Description | Default |
|---|---|---|
| `PORT` | API port | `5000` |
| `MONGO_URI` | MongoDB connection string | — |
| `JWT_SECRET` | Secret used to sign JWTs | — |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Allowed CORS origin | `http://localhost:5173` |
| `RENTAL_FEE_PER_BOOK` | Flat rental fee per book | `150` |
| `RENTAL_DAYS` | Rental period in days | `14` |
| `CURRENCY` | Currency label | `LKR` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Admin account created by the seed | `admin@library.com` / `admin123` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Nodemailer SMTP settings | Ethereal test inbox |

## API reference

Base URL: `http://localhost:5000/api`

Headers:
- `Authorization: Bearer <token>` for protected routes
- `x-guest-id: <any random id, 8-64 chars>` for guest cart requests

### Auth
| Method | Endpoint | Auth | Body |
|---|---|---|---|
| POST | `/auth/register` | — | `{ name, email, password }` |
| POST | `/auth/login` | — | `{ email, password }` |
| GET | `/auth/me` | JWT | — |

Both register and login return `{ token, user }` and merge the guest cart from `x-guest-id` into the user's cart.

### Books
| Method | Endpoint | Auth | Notes |
|---|---|---|---|
| GET | `/books` | — | Query: `search`, `category`, `format`, `availability` (`available`/`all`), `page`, `limit` (max 50), `sort` (`title`/`author`/`newest`/`copies`) |
| GET | `/books/meta` | — | Category and format lists |
| GET | `/books/:id` | — | Book details |
| POST | `/books` | Admin | `multipart/form-data`: `title, author, description, category, formats` (comma separated), `availableCopies`, `cover` (image file) |
| PUT | `/books/:id` | Admin | Same fields, all optional; new `cover` replaces the old GridFS file |
| DELETE | `/books/:id` | Admin | Also deletes the cover from GridFS |
| GET | `/images/:id` | — | Streams a cover image from GridFS |

Example: `GET /api/books?search=the&category=Fiction&format=Paperback&availability=available&page=1&limit=10`

Response:
```json
{
  "books": [ ... ],
  "pagination": { "page": 1, "limit": 10, "total": 4, "totalPages": 1 },
  "filters": { "search": "the", "category": "Fiction", "format": "Paperback", "availability": "available", "sort": "title" }
}
```

### Cart (guest or logged-in user)
| Method | Endpoint | Body |
|---|---|---|
| GET | `/cart` | — |
| POST | `/cart/items` | `{ bookId, format, quantity }` (`format` optional when the book has one format) |
| PUT | `/cart/items/:itemId` | `{ quantity }` (1-5) |
| DELETE | `/cart/items/:itemId` | — |
| DELETE | `/cart` | — (clear) |
| POST | `/cart/merge` | — (JWT + `x-guest-id`; merging also happens automatically on login) |

### Orders (JWT required)
| Method | Endpoint | Notes |
|---|---|---|
| POST | `/orders/checkout` | Creates the rental order from the cart, reduces stock, clears the cart, sends the email |
| GET | `/orders/my` | The logged-in user's rentals |
| GET | `/orders/:id` | One rental (own orders only) |

A Postman collection is included: `Library-Rental-API.postman_collection.json`.

See [REQUIREMENTS.md](REQUIREMENTS.md) for a point-by-point map of the assignment requirements, and `npm run test:api` (in `server/`) to check them all automatically.

## Project structure

```
library-app/
├── server/
│   ├── app.js                 # Express app, middleware, routes
│   ├── server.js              # starts the server after MongoDB connects
│   ├── config/                # db connection + GridFS bucket, constants
│   ├── models/                # User, Book, Cart, Order
│   ├── controllers/           # auth, books, images, cart, orders
│   ├── routes/
│   ├── middleware/            # auth (protect/optionalAuth/adminOnly), multer upload, error handler
│   ├── utils/                 # GridFS helpers, Nodemailer email, helpers
│   └── seed/                  # books.js (24 books), covers/ (images), seed.js
└── client/
    └── src/
        ├── api.js             # axios instance (adds JWT + guest id)
        ├── context/           # AuthContext, CartContext
        ├── components/        # Navbar, BookCard, Pagination, ProtectedRoute
        └── pages/             # BookList, BookDetail, Cart, Login, Register, Checkout, OrderDetail, MyOrders, AddBook
```

## Data models

- **User:** `name, email (unique), password (bcrypt), role (user/admin)`
- **Book:** `title, author, description, category, formats[], availableCopies, coverImageId (GridFS file id)`
- **Cart:** `user` **or** `guestId`, `items[{ book, format, quantity }]` (guest carts expire after 30 days of inactivity)
- **Order:** `user, items[{ book, title, author, format, quantity, feePerBook, subtotal }], totalFee, currency, orderDate, dueDate, status, emailSent`
