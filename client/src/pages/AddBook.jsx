import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api';

const CATEGORIES = ['Fiction', 'Non-Fiction', 'Academic', 'Comics'];
const FORMATS = ['Hardcover', 'Paperback', 'E-Book'];

// Admin page: adds a book. The cover is sent as multipart/form-data,
// received by Multer on the server and stored in MongoDB GridFS.
export default function AddBook() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', author: '', description: '', category: 'Fiction', formats: ['Paperback'], availableCopies: 1,
  });
  const [cover, setCover] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const toggleFormat = (f) =>
    setForm({ ...form, formats: form.formats.includes(f) ? form.formats.filter((x) => x !== f) : [...form.formats, f] });

  const onFile = (e) => {
    const file = e.target.files[0];
    setCover(file || null);
    setPreview(file ? URL.createObjectURL(file) : '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!cover) return setError('Choose a cover image for the book.');
    if (!form.formats.length) return setError('Tick at least one format.');

    const data = new FormData();
    data.append('title', form.title);
    data.append('author', form.author);
    data.append('description', form.description);
    data.append('category', form.category);
    data.append('formats', form.formats.join(','));
    data.append('availableCopies', form.availableCopies);
    data.append('cover', cover);

    setBusy(true);
    try {
      const res = await api.post('/books', data);
      navigate(`/books/${res.data.book._id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="form-page wide">
      <h1>Add a book</h1>
      <p>New books go straight into the catalogue.</p>
      <form className="form" onSubmit={handleSubmit}>
        <label>Title<input required value={form.title} onChange={set('title')} /></label>
        <label>Author<input required value={form.author} onChange={set('author')} /></label>
        <label>Description<textarea required rows={5} value={form.description} onChange={set('description')} /></label>
        <div className="two">
          <label>
            Shelf
            <select value={form.category} onChange={set('category')}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Copies<input type="number" min="0" required value={form.availableCopies} onChange={set('availableCopies')} /></label>
        </div>
        <fieldset>
          <legend>Formats</legend>
          {FORMATS.map((f) => (
            <label key={f} className="inline">
              <input type="checkbox" checked={form.formats.includes(f)} onChange={() => toggleFormat(f)} /> {f}
            </label>
          ))}
        </fieldset>
        <label>
          <span>Cover image <span className="hint">(JPG, PNG or WEBP, up to 2 MB)</span></span>
          <input type="file" accept="image/*" onChange={onFile} />
        </label>
        {preview && <img src={preview} alt="Cover preview" className="preview" />}
        {error && <p className="error small" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add to catalogue'}</button>
      </form>
    </div>
  );
}
