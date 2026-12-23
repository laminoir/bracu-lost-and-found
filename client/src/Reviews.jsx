import { useEffect, useState } from 'react';
import { api } from './api.js';
import Stars from './Stars.jsx';

// The server sends nothing to show until there are enough reviews.
export default function Reviews() {
  const [data, setData] = useState(null);

  useEffect(() => {
    api('/reviews')
      .then(setData)
      .catch(() => {});
  }, []);

  if (!data?.summary) return null;
  return (
    <section className="reviews">
      <h2>What students say</h2>
      <p>
        <Stars value={data.summary.average} /> <strong>{data.summary.average.toFixed(1)}</strong> out of 5, from{' '}
        {data.summary.count} students
      </p>
      <ul className="grid">
        {data.comments.map((c) => (
          <li key={c.id} className="card">
            <Stars value={c.stars} />
            <p className="comment">{c.comment}</p>
            <p className="muted">{c.name}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
