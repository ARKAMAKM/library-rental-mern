import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { coverUrl, errorMessage, money } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Cart() {
  const { cart, updateItem, removeItem } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const run = async (fn) => {
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (!cart.items.length) {
    return (
      <div className="empty">
        <h2>Your cart is empty</h2>
        <p>Add books from the catalogue and they'll wait here until you check out.</p>
        <Link to="/" className="button">Browse the catalogue</Link>
      </div>
    );
  }

  const hasStockProblem = cart.items.some((i) => !i.inStock);

  return (
    <div>
      <header className="page-head">
        <h1>Your cart</h1>
        <p>Books you're about to borrow. You can change copies or remove a book before checking out.</p>
      </header>
      {error && <p className="notice">{error}</p>}

      <div className="cart-layout">
        <table className="table">
          <thead>
            <tr>
              <th>Book</th>
              <th>Format</th>
              <th>Copies</th>
              <th className="num">Fee</th>
              <th><span className="visually-hidden">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            {cart.items.map((item) => (
              <tr key={item._id}>
                <td>
                  <div className="cart-book">
                    <img src={coverUrl(item.book)} alt="" />
                    <div>
                      <Link to={`/books/${item.book._id}`}>{item.book.title}</Link>
                      <div className="small muted">{item.book.author}</div>
                      {!item.inStock && <div className="small error">Only {item.book.availableCopies} left on the shelf</div>}
                    </div>
                  </div>
                </td>
                <td>{item.format}</td>
                <td>
                  <select
                    aria-label={`Copies of ${item.book.title}`}
                    value={item.quantity}
                    onChange={(e) => run(() => updateItem(item._id, Number(e.target.value)))}
                  >
                    {[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}
                  </select>
                </td>
                <td className="num">{money(item.subtotal, cart.currency)}</td>
                <td className="num">
                  <button className="quiet" onClick={() => run(() => removeItem(item._id))}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <aside className="summary">
          <dl>
            <div><dt>Fee per book</dt><dd>{money(cart.feePerBook, cart.currency)}</dd></div>
            <div><dt>Books</dt><dd>{cart.totalItems}</dd></div>
            <div className="total"><dt>Total</dt><dd>{money(cart.totalFee, cart.currency)}</dd></div>
          </dl>
          <button disabled={hasStockProblem} onClick={() => navigate('/checkout')}>Check out</button>
          {hasStockProblem && <p className="small error">Lower the copies on the books marked above to continue.</p>}
          {!user && <p className="small muted">You'll log in at checkout. Your cart comes with you.</p>}
        </aside>
      </div>
    </div>
  );
}
