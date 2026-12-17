import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import api, { errorMessage, formatDate, money } from '../api';

export default function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const isNew = params.get('new') === '1';
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/orders/${id}`)
      .then((res) => setOrder(res.data.order))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <p className="notice">{error}</p>;
  if (!order) return <p className="muted">Loading…</p>;

  const shortId = order._id.slice(-8).toUpperCase();
  const books = order.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div>
      {isNew && (
        <div className="confirmed" role="status">
          <h2>Your books are reserved</h2>
          <p>
            {order.emailSent
              ? 'We sent the details to your email. Collect the books from the front desk.'
              : "Your rental is saved, but the confirmation email didn't send. You can still collect the books with rental number " + shortId + '.'}
          </p>
        </div>
      )}

      <header className="page-head">
        <h1>Rental {shortId}</h1>
        <p>Borrowed on {formatDate(order.orderDate)}</p>
      </header>

      <div className="checkout-layout">
        <div>
          <table className="table">
            <thead>
              <tr><th>Book</th><th>Format</th><th>Copies</th><th className="num">Fee</th></tr>
            </thead>
            <tbody>
              {order.items.map((i, idx) => (
                <tr key={idx}>
                  <td>
                    <div className="cart-book">
                      <div>
                        <span className="title" style={{ fontFamily: 'var(--serif)', fontWeight: 600 }}>{i.title}</span>
                        <div className="small muted">{i.author}</div>
                      </div>
                    </div>
                  </td>
                  <td>{i.format}</td>
                  <td>{i.quantity}</td>
                  <td className="num">{money(i.subtotal, order.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="links">
            <Link to="/orders">All my rentals</Link>
            <Link to="/">Keep browsing</Link>
          </div>
        </div>

        <div className="slip">
          <div className="slip-title">Date due</div>
          <dl className="slip-rows">
            <div><dt>Rental</dt><dd>{shortId}</dd></div>
            <div><dt>Books</dt><dd>{books}</dd></div>
            <div><dt>Fee</dt><dd>{money(order.totalFee, order.currency)}</dd></div>
            <div><dt>Status</dt><dd className="status">{order.status}</dd></div>
          </dl>
          <div className={isNew ? 'stamp land' : 'stamp'}>
            <small>Return by</small>
            <span>{formatDate(order.dueDate)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
