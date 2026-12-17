import { Routes, Route, Link } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import BookList from './pages/BookList';
import BookDetail from './pages/BookDetail';
import Cart from './pages/Cart';
import Login from './pages/Login';
import Register from './pages/Register';
import Checkout from './pages/Checkout';
import OrderDetail from './pages/OrderDetail';
import MyOrders from './pages/MyOrders';
import AddBook from './pages/AddBook';

export default function App() {
  return (
    <>
      <Navbar />
      <main className="container">
        <Routes>
          <Route path="/" element={<BookList />} />
          <Route path="/books/:id" element={<BookDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><MyOrders /></ProtectedRoute>} />
          <Route path="/orders/:id" element={<ProtectedRoute><OrderDetail /></ProtectedRoute>} />
          <Route path="/admin/add-book" element={<ProtectedRoute adminOnly><AddBook /></ProtectedRoute>} />
          <Route
            path="*"
            element={
              <div className="empty">
                <h2>This page isn't on our shelves</h2>
                <p><Link to="/">Go to the catalogue</Link></p>
              </div>
            }
          />
        </Routes>
      </main>
    </>
  );
}
