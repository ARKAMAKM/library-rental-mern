import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const [cart, setCart] = useState({ items: [], totalItems: 0, totalFee: 0, currency: 'LKR' });

  const refresh = useCallback(async () => {
    const res = await api.get('/cart');
    setCart(res.data.cart);
  }, []);

  // Reload the cart when the user logs in/out (login merges the guest cart on the server).
  useEffect(() => {
    if (!authLoading) refresh().catch(() => {});
  }, [user, authLoading, refresh]);

  const addItem = async (bookId, format, quantity = 1) =>
    setCart((await api.post('/cart/items', { bookId, format, quantity })).data.cart);
  const updateItem = async (itemId, quantity) =>
    setCart((await api.put(`/cart/items/${itemId}`, { quantity })).data.cart);
  const removeItem = async (itemId) => setCart((await api.delete(`/cart/items/${itemId}`)).data.cart);

  return (
    <CartContext.Provider value={{ cart, refresh, addItem, updateItem, removeItem }}>{children}</CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
