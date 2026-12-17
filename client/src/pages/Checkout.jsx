import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { errorMessage, formatDate, money } from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

const RENTAL_DAYS = 14;

export default function Checkout() {
  const { cart, refresh } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const dueDate = new Date(Date.now() + RENTAL_DAYS * 24 * 60 * 60 * 1000);

  const confirmRental = async () => {
    setError('');
    setBusy(true);
    try {
      const res = await api.post('/orders/checkout');
      await refresh(); // cart is now empty
      navigate(`/orders/${res.data.order._id}?new=1`);
    } catch (err) {
      setError(errorMessage(err));
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  if (!cart.items.length) {
    return (
      <div className="empty">
        <h2>Nothing to check out</h2>
        <p>Your cart is empty.</p>
        <Link to="/" className="button">Browse the catalogue</Link>
      </div>
    );
  }

  return (
    <div>
      <header className="page-head">
        <h1>Check out</h1>
        <p>Nothing is charged online. Pay the fee at the front desk when you collect your books.</p>
      </header>

      <div className="checkout-layout">
        <div>
          <ul className="order-lines">
            {cart.items.map((i) => (
              <li key={i._id}>
                <span>
                  <span className="title">{i.book.title}</span>
                  <span className="small muted"> {i.format}, {i.quantity} {i.quantity === 1 ? 'copy' : 'copies'}</span>
                </span>
                <span>{money(i.subtotal, cart.currency)}</span>
              </li>
            ))}
          </ul>
          <p className="small muted">We'll email a copy of this rental to <strong>{user.email}</strong>.</p>
        </div>

        <div className="slip">
          <div className="slip-title">Date due</div>
          <dl className="slip-rows">
            <div><dt>Borrower</dt><dd>{user.name}</dd></div>
            <div><dt>Books</dt><dd>{cart.totalItems}</dd></div>
            <div><dt>Fee</dt><dd>{money(cart.totalFee, cart.currency)}</dd></div>
            <div><dt>Loan period</dt><dd>{RENTAL_DAYS} days</dd></div>
          </dl>
          <div className="stamp">
            <small>Return by</small>
            <span>{formatDate(dueDate)}</span>
          </div>
          {error && <p className="error small" role="alert" style={{ marginTop: 16 }}>{error}</p>}
          <button className="confirm" onClick={confirmRental} disabled={busy}>
            {busy ? 'Confirming…' : 'Confirm rental'}
          </button>
          <p className="after"><Link to="/cart">Back to cart</Link></p>
        </div>
      </div>
    </div>
  );
}
