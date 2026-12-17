// End-to-end check of every assignment requirement against the test API on :5050.
// Run against a server started with a separate test database, e.g. port 5050 (see REQUIREMENTS.md).
const BASE = process.env.API_URL || 'http://localhost:5050/api';
const guest = 'guest-test-' + Date.now();
let pass = 0, fail = 0;
const ok = (cond, label, extra = '') => {
  if (cond) { pass++; console.log('PASS', label); } else { fail++; console.log('FAIL', label, extra); }
};
async function call(method, path, { body, token, guestId, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (guestId) headers['x-guest-id'] = guestId;
  let payload;
  if (form) payload = form;
  else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, data: json, headers: res.headers };
}

for (let i = 0; i < 30; i++) {
  try { await fetch(BASE + '/books'); break; } catch { await new Promise((r) => setTimeout(r, 500)); }
}

// 1. Auth
const email = `student${Date.now()}@test.local`;
let r = await call('POST', '/auth/register', { body: { name: 'Test Student', email, password: 'secret123' } });
ok(r.status === 201 || r.status === 200, '1. Register returns token', r.status);
const token = r.data.token;
ok(!JSON.stringify(r.data).includes('secret123') && !('password' in (r.data.user || {})), '1. Password not returned');
r = await call('POST', '/auth/login', { body: { email, password: 'secret123' } });
ok(r.status === 200 && r.data.token, '1. Login works');
r = await call('POST', '/auth/login', { body: { email, password: 'wrong' } });
ok(r.status === 401, '1. Wrong password rejected', r.status);
r = await call('GET', '/orders/my');
ok(r.status === 401, '1. Protected route needs JWT', r.status);
r = await call('GET', '/auth/me', { token });
ok(r.status === 200 && r.data.user.email === email, '1. JWT accepted on protected route');

// 2. Catalog
r = await call('GET', '/books?limit=50');
const books = r.data.books;
ok(books.length >= 20, `2. Seeded books >= 20 (${books.length})`);
const b = books[0];
ok(['title', 'author', 'description', 'category', 'formats', 'availableCopies', 'coverImageId'].every((k) => k in b), '2. Book has all required fields');
const img = await fetch(`${BASE}/images/${b.coverImageId}`);
ok(img.status === 200 && img.headers.get('content-type').startsWith('image/'), '2. Cover served from GridFS');
r = await call('GET', `/books/${b._id}`);
ok(r.status === 200 && r.data.book.title === b.title, '2. Book detail endpoint');

// 3. Search, filters, pagination
r = await call('GET', '/books?search=orwell');
ok(r.data.books.some((x) => /Nineteen/.test(x.title)), '3. Search by author');
r = await call('GET', '/books?search=habits');
ok(r.data.books.length >= 1, '3. Search by title');
r = await call('GET', '/books?category=Comics&format=Hardcover&availability=available');
ok(r.data.books.length > 0 && r.data.books.every((x) => x.category === 'Comics' && x.formats.includes('Hardcover') && x.availableCopies > 0), '3. Combined filters (category+format+availability)');
r = await call('GET', '/books?page=1&limit=10');
ok(r.data.books.length === 10 && r.data.pagination.totalPages === Math.ceil(r.data.pagination.total / 10), '3. Pagination page=1&limit=10');
const p2 = await call('GET', '/books?page=2&limit=10');
ok(p2.data.books[0]._id !== r.data.books[0]._id, '3. Page 2 differs from page 1');

// 4. Cart (guest, then merge on login)
const multi = books.find((x) => x.formats.length > 1 && x.availableCopies >= 3);
r = await call('POST', '/cart/items', { guestId: guest, body: { bookId: multi._id, format: multi.formats[1], quantity: 1 } });
ok(r.status === 200 || r.status === 201, '4. Guest can add to cart', JSON.stringify(r.data));
const itemId = r.data.cart.items[0]._id;
ok(r.data.cart.items[0].format === multi.formats[1], '4. Selected format saved');
r = await call('PUT', `/cart/items/${itemId}`, { guestId: guest, body: { quantity: 2 } });
ok(r.data.cart.items[0].quantity === 2, '4. Update quantity');
const other = books.find((x) => x._id !== multi._id && x.availableCopies > 0);
r = await call('POST', '/cart/items', { guestId: guest, body: { bookId: other._id, format: other.formats[0], quantity: 1 } });
const otherItem = r.data.cart.items.find((i) => i.book._id === other._id)._id;
r = await call('DELETE', `/cart/items/${otherItem}`, { guestId: guest });
ok(r.data.cart.items.length === 1, '4. Remove item');
r = await call('POST', '/auth/login', { guestId: guest, body: { email, password: 'secret123' } });
r = await call('GET', '/cart', { token });
ok(r.data.cart.items.length === 1 && r.data.cart.items[0].quantity === 2, '4. Guest cart merged into user cart on login');
r = await call('GET', '/cart', { token: (await call('POST', '/auth/login', { body: { email, password: 'secret123' } })).data.token });
ok(r.data.cart.items.length === 1, '4. Cart saved per user (new login sees same cart)');

// 5. Checkout
const before = (await call('GET', `/books/${multi._id}`)).data.book.availableCopies;
r = await call('POST', '/orders/checkout', { token });
ok(r.status === 201, '5. Checkout succeeds', JSON.stringify(r.data));
const o = r.data.order;
const days = (new Date(o.dueDate) - new Date(o.orderDate)) / 86400000;
ok(o.user && o.items[0].format && o.items[0].quantity === 2 && o.totalFee === 300 && o.orderDate && Math.round(days) === 14,
  `5. Order saved with user, format/qty, fee ${o.totalFee}, due in ${days} days`);
const after = (await call('GET', `/books/${multi._id}`)).data.book.availableCopies;
ok(after === before - 2, '5. Stock reduced by quantity');
r = await call('GET', '/cart', { token });
ok(r.data.cart.items.length === 0, '5. Cart cleared after checkout');
r = await call('GET', '/orders/my', { token });
ok(r.data.orders.length === 1, '5. Order listed in my rentals');

// 6. Email
ok(o.emailSent === true, '6. Confirmation email sent');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
