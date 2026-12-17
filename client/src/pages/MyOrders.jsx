import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, formatDate, money } from '../api';

export default function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/orders/my')
      .then((res) => setOrders(res.data.orders))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  if (error) return <p className="notice">{error}</p>;
  if (!orders) return <p className="muted">Loading…</p>;

  if (orders.length === 0) {
    return (
      <div className="empty">
        <h2>No rentals yet</h2>
        <p>Books you borrow will appear here with their return dates.</p>
        <Link to="/" className="button">Find a book</Link>
      </div>
    );
  }

  return (
    <div>
      <header className="page-head">
        <h1>My rentals</h1>
        <p>Everything you've borrowed, newest first.</p>
      </header>
      <table className="table">
        <thead>
          <tr><th>Rental</th><th>Borrowed</th><th>Return by</th><th>Books</th><th className="num">Fee</th><th>Status</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o._id}>
              <td><Link to={`/orders/${o._id}`}>{o._id.slice(-8).toUpperCase()}</Link></td>
              <td>{formatDate(o.orderDate)}</td>
              <td><strong>{formatDate(o.dueDate)}</strong></td>
              <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
              <td className="num">{money(o.totalFee, o.currency)}</td>
              <td><span className="status">{o.status}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
