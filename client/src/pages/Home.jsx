import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, CATEGORIES } from '../api.js';
import { useAuth } from '../auth.jsx';
import Reviews from '../Reviews.jsx';
import TopContributor from '../TopContributor.jsx';

export default function Home() {
  const [filters, setFilters] = useState({ q: '', type: '', category: '' });
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const [leaders, setLeaders] = useState([]);

  // Names are only shown to signed-in students.
  useEffect(() => {
    if (!user) return setLeaders([]);
    api('/leaderboard')
      .then((d) => setLeaders(d.leaders))
      .catch(() => setLeaders([]));
  }, [user?.id]);

  useEffect(() => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
    setLoading(true);
    // small delay so typing in the search box does not fire a request per key
    const t = setTimeout(() => {
      api(`/items?${params}`)
        .then((d) => {
          setItems(d.items);
          setError('');
        })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [filters]);

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  return (
    <>
      <h1>Lost something? Found something?</h1>
      <TopContributor leaders={leaders} />
      <div className="filters">
        <input placeholder="Search title, description, place…" value={filters.q} onChange={set('q')} />
        <select value={filters.type} onChange={set('type')}>
          <option value="">Lost &amp; found</option>
          <option value="lost">Lost</option>
          <option value="found">Found</option>
        </select>
        <select value={filters.category} onChange={set('category')}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Loading…</p>}
      {!loading && !error && items.length === 0 && <p className="muted">No items match yet.</p>}

      <ul className="grid">
        {items.map((item) => (
          <li key={item.id} className="card">
            <span className={`tag ${item.type}`}>{item.type}</span>
            <h3>
              <Link to={`/items/${item.id}`}>{item.title}</Link>
            </h3>
            <p className="muted">
              {item.category} · {item.location}
            </p>
            <p className="muted">{new Date(item.date).toLocaleDateString()}</p>
            {item.reward && <p>Reward: {item.reward}</p>}
          </li>
        ))}
      </ul>
      <Reviews />
    </>
  );
}
