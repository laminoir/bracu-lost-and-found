import { useEffect, useState } from 'react';
import { api } from '../api.js';
import TopContributor from '../TopContributor.jsx';

const MEDALS = ['🥇', '🥈', '🥉'];
const badge = (points) => (points >= 100 ? '🌟 Campus Legend' : points >= 30 ? '🦸 Finder Hero' : '🤝 Helper');

export default function Leaderboard() {
  const [leaders, setLeaders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/leaderboard')
      .then((d) => setLeaders(d.leaders))
      .catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <h1>Top finders</h1>
      <p className="muted">Return an item and get 10 points once the owner confirms.</p>
      {error && <p className="error">{error}</p>}
      {!error && !leaders && <p className="muted">Loading…</p>}
      {leaders?.length === 0 && <p className="muted">No returns yet. Be the first!</p>}
      <TopContributor leaders={leaders} />
      <ol className="grid">
        {leaders?.map((l, i) => (
          <li key={i} className={l.isMe ? 'card me' : 'card'}>
            <span className="rank">{MEDALS[i] || `#${i + 1}`}</span>
            <h3>
              {l.name}
              {l.isMe && ' (you)'}
            </h3>
            <p>
              <strong>{l.points} pts</strong> · {l.returns} {l.returns === 1 ? 'return' : 'returns'}
            </p>
            <p className="muted">{badge(l.points)}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
