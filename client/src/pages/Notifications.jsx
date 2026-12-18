import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Notifications() {
  const [list, setList] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/notifications')
      .then(async (d) => {
        setList(d.notifications);
        if (d.unread) await api('/notifications/read-all', { method: 'PATCH' });
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!list) return <p className="muted">Loading…</p>;

  return (
    <>
      <h1>Notifications</h1>
      {list.length === 0 && <p className="muted">Nothing yet. We will tell you when a post matches yours.</p>}
      <ul className="plain">
        {list.map((n) => (
          <li key={n.id} className={n.read ? 'card' : 'card unread'}>
            <Link to={`/items/${n.itemId}`}>{n.message}</Link>
            <p className="muted">{new Date(n.createdAt).toLocaleString()}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
