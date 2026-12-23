import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Stars from '../Stars.jsx';

const LABELS = ['Bad', 'Poor', 'Okay', 'Good', 'Great'];

function AllFeedback() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/reviews/all')
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function setHidden(id, hidden) {
    try {
      await api(`/reviews/${id}`, { method: 'PATCH', body: { hidden } });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <section className="reviews">
      <h2>All feedback (only admins see this)</h2>
      {error && <p className="error">{error}</p>}
      {data && (
        <p className="muted">
          {data.summary.count === 0
            ? 'No reviews yet.'
            : `Average ${data.summary.average.toFixed(1)} out of 5, from ${data.summary.count}.`}
        </p>
      )}
      <ul className="plain">
        {data?.reviews.map((r) => (
          <li key={r.id} className="card">
            <Stars value={r.stars} />
            {r.comment && <p className="comment">{r.comment}</p>}
            <p className="muted">
              {r.name} · {new Date(r.date).toLocaleDateString()} · {r.showPublicly ? 'may be shown publicly' : 'private'}
            </p>
            {r.showPublicly && r.comment && (
              <button className="link" onClick={() => setHidden(r.id, !r.hidden)}>
                {r.hidden ? 'Show on home page again' : 'Hide from home page'}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Feedback() {
  const { user } = useAuth();
  const [form, setForm] = useState({ stars: 0, comment: '', showPublicly: false });
  const [existing, setExisting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/reviews/mine')
      .then((d) => {
        if (!d.review) return;
        setForm(d.review);
        setExisting(true);
      })
      .catch((e) => setError(e.message));
  }, []);

  const change = (values) => {
    setForm((f) => ({ ...f, ...values }));
    setNotice('');
  };

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!form.stars) {
      setError('Choose a number of stars first.');
      return;
    }
    setBusy(true);
    try {
      const d = await api('/reviews/mine', { method: 'PUT', body: form });
      setForm(d.review);
      setExisting(true);
      setNotice('Thank you! Your feedback was saved. You can change it here any time.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form className="form" onSubmit={submit}>
        <h1>Rate this app</h1>
        <p className="muted">Rate the app, not other students. An honest answer helps most.</p>
        <fieldset className="star-input">
          <legend>Your rating</legend>
          {LABELS.map((label, i) => (
            <label key={label} className={i < form.stars ? 'on' : ''} title={label}>
              <input
                type="radio"
                name="stars"
                value={i + 1}
                checked={form.stars === i + 1}
                onChange={() => change({ stars: i + 1 })}
                aria-label={`${i + 1} out of 5, ${label}`}
              />
              ★
            </label>
          ))}
          <span className="muted">{LABELS[form.stars - 1]}</span>
        </fieldset>
        <label>
          What should be better? (optional)
          <textarea
            rows={4}
            maxLength={500}
            value={form.comment}
            onChange={(e) => change({ comment: e.target.value })}
          />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={form.showPublicly}
            onChange={(e) => change({ showPublicly: e.target.checked })}
          />
          You can show my comment publicly with my first name
        </label>
        {!form.showPublicly && <p className="muted">Your comment stays private to the person who runs this app.</p>}
        {error && <p className="error">{error}</p>}
        {notice && <p className="notice">{notice}</p>}
        <button disabled={busy}>{busy ? 'Please wait…' : existing ? 'Update my feedback' : 'Send feedback'}</button>
      </form>
      {user?.isAdmin && <AllFeedback />}
    </>
  );
}
