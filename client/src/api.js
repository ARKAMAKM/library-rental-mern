import axios from 'axios';

// Every visitor gets a random guest id so they can use the cart before logging in.
export function getGuestId() {
  let id = localStorage.getItem('guestId');
  if (!id) {
    id = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem('guestId', id);
  }
  return id;
}

const api = axios.create({ baseURL: '/api' });

// Attach the JWT (if logged in) and the guest id to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  config.headers['x-guest-id'] = getGuestId();
  return config;
});

export const errorMessage = (err) => err.response?.data?.message || err.message || 'Something went wrong';

export const coverUrl = (book) => `/api/images/${book.coverImageId}`;

export const money = (amount, currency = 'LKR') =>
  `${currency} ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

export const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export default api;
