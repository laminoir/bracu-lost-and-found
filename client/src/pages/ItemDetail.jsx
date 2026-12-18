import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function ItemDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [contact, setContact] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/items/${id}`)
      .then((d) => setItem(d.item))
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!item) return <p className="muted">Loading…</p>;

  const isOwner = user && String(user.id) === String(item.reporter.id);

  async function showContact() {
    try {
      setContact(await api(`/items/${id}/contact`));
    } catch (e) {
      setError(e.message);
    }
  }

  async function resolve() {
    try {
      const d = await api(`/items/${id}/resolve`, { method: 'PATCH' });
      setItem(d.item);
    } catch (e) {
      setError(e.message);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this post?')) return;
    try {
      await api(`/items/${id}`, { method: 'DELETE' });
      navigate('/');
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <article className="detail">
      <span className={`tag ${item.type}`}>{item.type}</span>
      {item.status === 'resolved' && <span className="tag resolved">resolved</span>}
      <h1>{item.title}</h1>
      <p>{item.description}</p>
      <p className="muted">
        {item.category} · {item.location} · {new Date(item.date).toLocaleDateString()}
      </p>
      <p className="muted">Posted by {item.reporter.name || 'a BRACU student'}</p>

      {isOwner ? (
        <div className="actions">
          {item.status === 'open' && <button onClick={resolve}>Mark as returned / resolved</button>}
          <button className="danger" onClick={remove}>
            Delete
          </button>
        </div>
      ) : user ? (
        contact ? (
          <p className="notice">
            Contact {contact.name}: <a href={`mailto:${contact.email}`}>{contact.email}</a>
            <br />
            <small>Ask them for details only the real owner would know before handing anything over.</small>
          </p>
        ) : (
          <button onClick={showContact}>Contact the reporter</button>
        )
      ) : (
        <p>
          <Link to="/login">Sign in</Link> with your BRACU email to contact the reporter.
        </p>
      )}
    </article>
  );
}
