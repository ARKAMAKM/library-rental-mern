import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../api';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = params.get('redirect') || '/';
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Use a password with at least 6 characters.');
    if (form.password !== form.confirm) return setError("The two passwords don't match.");

    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate(redirect);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-page">
      <h1>Get a library card</h1>
      <p>One account for renting books and keeping track of return dates.</p>
      <form className="form" onSubmit={handleSubmit}>
        <label>Your name<input required autoComplete="name" value={form.name} onChange={set('name')} /></label>
        <label>Email<input type="email" autoComplete="email" required value={form.email} onChange={set('email')} /></label>
        <label>
          <span>Password <span className="hint">(6 characters or more)</span></span>
          <input type="password" autoComplete="new-password" required value={form.password} onChange={set('password')} />
        </label>
        <label>Type it again<input type="password" autoComplete="new-password" required value={form.confirm} onChange={set('confirm')} /></label>
        {error && <p className="error small" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Creating your card…' : 'Create account'}</button>
      </form>
      <p className="form-switch">
        Already a member? <Link to={`/login?redirect=${encodeURIComponent(redirect)}`}>Log in</Link>
      </p>
    </div>
  );
}
