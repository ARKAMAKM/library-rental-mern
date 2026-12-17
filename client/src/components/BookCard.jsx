import { Link } from 'react-router-dom';
import { coverUrl } from '../api';

// A book standing on the shelf: cover on the ledge, title and stock underneath.
export default function BookCard({ book }) {
  const copies = book.availableCopies;
  return (
    <Link to={`/books/${book._id}`} className="book">
      <div className="book-stand">
        <span className="cover">
          <img src={coverUrl(book)} alt="" loading="lazy" />
        </span>
      </div>
      <div className="book-info">
        <h3>{book.title}</h3>
        <p className="author">{book.author}</p>
        <span className={copies > 0 ? 'stock' : 'stock out'}>
          {copies > 0 ? `${copies} ${copies === 1 ? 'copy' : 'copies'} on the shelf` : 'All copies are out'}
        </span>
      </div>
    </Link>
  );
}
