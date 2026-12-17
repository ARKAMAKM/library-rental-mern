import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage, money } from '../api';
import { useCart } from '../context/CartContext';
import BookCard from '../components/BookCard';
import Pagination from '../components/Pagination';

const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const FORMATS = ['Hardcover', 'Paperback', 'E-Book'];
const LIMIT = 10; // matches the assignment's ?page=1&limit=10

export default function BookList() {
  // Filters live in the URL (?search=&category=...) so they survive refresh and the back button.
  const [params, setParams] = useSearchParams();
  const search = params.get('search') || '';
  const category = params.get('category') || '';
  const format = params.get('format') || '';
  const availability = params.get('availability') || 'all';
  const page = Number(params.get('page')) || 1;

  const { cart } = useCart();
  const [searchInput, setSearchInput] = useState(search);
  const [data, setData] = useState({ books: [], pagination: { page: 1, totalPages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => setSearchInput(search), [search]);

  useEffect(() => {
    setLoading(true);
    setError('');
    api
      .get('/books', { params: { search, category, format, availability, page, limit: LIMIT } })
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [search, category, format, availability, page]);

  // Changing any filter resets to page 1.
  const updateParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value && value !== 'all') next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  const onSearch = (e) => {
    e.preventDefault();
    updateParam('search', searchInput.trim());
  };

  const fee = money(cart.feePerBook ?? 150, cart.currency || 'LKR').replace('.00', '');
  const total = data.pagination.total;
  const hasFilters = params.toString() && !(params.size === 1 && params.has('page'));

  return (
    <div>
      <header className="catalogue-head">
        <div>
          <h1>What would you like to read?</h1>
          <p>Choose a book, pick a format, and collect it from the front desk. Keep it for two weeks.</p>
        </div>
        <div className="rules">
          <strong>{fee}</strong>
          per book, for 14 days
        </div>
      </header>

      <div className="shelf-tabs" role="group" aria-label="Shelves">
        {['', ...CATEGORIES].map((c) => (
          <button key={c || 'all'} aria-pressed={category === c} onClick={() => updateParam('category', c)}>
            {c || 'All shelves'}
          </button>
        ))}
      </div>

      <form className="filters" onSubmit={onSearch} role="search">
        <div className="search">
          <input
            type="search"
            aria-label="Search books"
            placeholder="Title, author or a word from the description"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit">Search</button>
        </div>

        <select aria-label="Format" value={format} onChange={(e) => updateParam('format', e.target.value)}>
          <option value="">Any format</option>
          {FORMATS.map((f) => <option key={f}>{f}</option>)}
        </select>

        <select aria-label="Availability" value={availability} onChange={(e) => updateParam('availability', e.target.value)}>
          <option value="all">All books</option>
          <option value="available">On the shelf now</option>
        </select>

        {hasFilters && (
          <button type="button" className="secondary" onClick={() => setParams({})}>Clear filters</button>
        )}
      </form>

      {error && <p className="notice">{error}</p>}
      {loading ? (
        <p className="result-count">Finding books…</p>
      ) : (
        <>
          <p className="result-count" aria-live="polite">
            {total === 1 ? '1 book' : `${total} books`}
            {search && <> matching “{search}”</>}
          </p>
          {data.books.length === 0 ? (
            <div className="empty">
              <h2>Nothing on this shelf</h2>
              <p>Try a shorter search, or look on all shelves.</p>
              <button className="secondary" onClick={() => setParams({})}>Show all books</button>
            </div>
          ) : (
            <div className="shelf">
              {data.books.map((b) => <BookCard key={b._id} book={b} />)}
            </div>
          )}
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            onChange={(p) => updateParam('page', String(p))}
          />
        </>
      )}
    </div>
  );
}
