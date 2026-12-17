import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { coverUrl, errorMessage, formatDate } from '../api';
import { useCart } from '../context/CartContext';

const RENTAL_DAYS = 14;

export default function BookDetail() {
  const { id } = useParams();
  const { addItem } = useCart();
  const [book, setBook] = useState(null);
  const [format, setFormat] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    api
      .get(`/books/${id}`)
      .then((res) => {
        setBook(res.data.book);
        setFormat(res.data.book.formats[0]);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  const handleAdd = async () => {
    setMessage('');
    setError('');
    setAdding(true);
    try {
      await addItem(book._id, format, Number(quantity));
      setMessage(`${quantity} ${format.toLowerCase()} ${Number(quantity) === 1 ? 'copy' : 'copies'} added to your cart.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setAdding(false);
    }
  };

  if (error && !book) return <p className="notice">{error}</p>;
  if (!book) return <p className="muted">Loading…</p>;

  const copies = book.availableCopies;
  const maxQty = Math.min(5, copies);
  const dueDate = new Date(Date.now() + RENTAL_DAYS * 24 * 60 * 60 * 1000);

  return (
    <div>
      <Link to="/" className="back">Back to the catalogue</Link>
      <div className="detail">
        <span className="cover">
          <img src={coverUrl(book)} alt={`Cover of ${book.title}`} />
        </span>

        <div>
          <h1>{book.title}</h1>
          <p className="byline">by {book.author}</p>

          <dl className="facts">
            <div><dt>Shelf</dt><dd>{book.category}</dd></div>
            <div><dt>Formats</dt><dd>{book.formats.join(', ')}</dd></div>
            <div>
              <dt>On the shelf</dt>
              <dd className={copies > 0 ? 'stock' : 'stock out'}>
                {copies > 0 ? `${copies} ${copies === 1 ? 'copy' : 'copies'}` : 'All copies are out'}
              </dd>
            </div>
          </dl>

          <p className="description">{book.description}</p>

          {copies > 0 ? (
            <div className="rent-panel">
              <div className="row">
                {book.formats.length > 1 && (
                  <label>
                    Format
                    <select value={format} onChange={(e) => setFormat(e.target.value)}>
                      {book.formats.map((f) => <option key={f}>{f}</option>)}
                    </select>
                  </label>
                )}
                <label>
                  Copies
                  <select value={quantity} onChange={(e) => setQuantity(e.target.value)}>
                    {Array.from({ length: maxQty }, (_, i) => i + 1).map((n) => <option key={n}>{n}</option>)}
                  </select>
                </label>
                <button onClick={handleAdd} disabled={adding}>{adding ? 'Adding…' : 'Add to cart'}</button>
              </div>
              <p className="terms">Borrow it today and bring it back by <strong>{formatDate(dueDate)}</strong>.</p>
              {message && <p className="success small" role="status" style={{ marginTop: 10 }}>{message} <Link to="/cart">Go to cart</Link></p>}
              {error && <p className="error small" role="alert" style={{ marginTop: 10 }}>{error}</p>}
            </div>
          ) : (
            <p className="notice">Every copy is out on loan right now. Check back in a few days.</p>
          )}
        </div>
      </div>
    </div>
  );
}
