import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();
  const count = cart.totalItems || 0;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <Link to="/" className="brand">
          <span className="brand-name">City Library</span>
          <span className="brand-note">Book rentals</span>
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>Catalogue</NavLink>
          <NavLink to="/cart">
            Cart{count > 0 && <span className="cart-count" aria-label={`${count} books`}>{count}</span>}
          </NavLink>
          {user ? (
            <>
              <NavLink to="/orders">My rentals</NavLink>
              {user.role === 'admin' && <NavLink to="/admin/add-book">Add a book</NavLink>}
              <span className="nav-user">{user.name}</span>
              <button className="link-btn" onClick={handleLogout}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Log in</NavLink>
              <NavLink to="/register">Join</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
