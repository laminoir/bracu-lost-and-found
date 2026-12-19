import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, CATEGORIES } from '../api.js';
import ContactFields from '../ContactFields.jsx';
import { OFFICIAL_DESK, inputTime } from '../desk.js';

export default function ReportItem() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    type: 'lost',
    title: '',
    description: '',
    category: CATEGORIES[0],
    location: '',
    date: new Date().toISOString().slice(0, 10),
    verificationQuestion: '',
    reward: '',
    phone: '',
    social: '',
    pickup: '',
    claimBy: inputTime(2),
    claimPlace: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      // Send an exact moment, so the server does not have to guess the time zone.
      const claimBy = form.type === 'found' && form.claimBy ? new Date(form.claimBy).toISOString() : undefined;
      const d = await api('/items', { method: 'POST', body: { ...form, claimBy } });
      navigate(`/items/${d.item.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <h1>Report an item</h1>
      <label>
        I
        <select value={form.type} onChange={set('type')}>
          <option value="lost">lost something</option>
          <option value="found">found something</option>
        </select>
      </label>
      <label>
        Title
        <input value={form.title} onChange={set('title')} placeholder="Black wallet" required />
      </label>
      <label>
        Description
        <textarea
          value={form.description}
          onChange={set('description')}
          rows={4}
          placeholder="Colour, brand, marks. Keep one detail back so you can verify the real owner."
          required
        />
      </label>
      <label>
        Category
        <select value={form.category} onChange={set('category')}>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Where
        <input value={form.location} onChange={set('location')} placeholder="Ayesha Abed Library" required />
      </label>
      <label>
        Date
        <input type="date" value={form.date} onChange={set('date')} />
      </label>
      {form.type === 'found' && (
        <label>
          Question only the owner can answer (optional)
          <input
            value={form.verificationQuestion}
            onChange={set('verificationQuestion')}
            maxLength={200}
            placeholder="What sticker is on the back?"
          />
          <small className="muted">
            You will approve a claim before your contact details are shared. You earn points when the owner confirms they
            got it back.
          </small>
        </label>
      )}
      {form.type === 'found' && (
        <>
          <label>
            Claim deadline (within 2 days)
            <input
              type="datetime-local"
              value={form.claimBy}
              onChange={set('claimBy')}
              min={inputTime(0)}
              max={inputTime(2)}
              required
            />
            <small className="muted">You can keep it for 2 days at most. If nobody claims it by then, hand it to the {OFFICIAL_DESK}.</small>
          </label>
          <label>
            Place to claim it (optional, shown to everyone)
            <input value={form.claimPlace} onChange={set('claimPlace')} maxLength={120} placeholder="UB2 ground floor" />
          </label>
        </>
      )}
      {form.type === 'lost' && (
        <label>
          Reward for whoever returns it (optional)
          <input value={form.reward} onChange={set('reward')} maxLength={200} placeholder="Coffee at the cafeteria" />
          <small className="muted">Shown on your post.</small>
        </label>
      )}
      <ContactFields
        values={form}
        restricted={form.type === 'found' && Boolean(form.verificationQuestion.trim())}
        onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
      />
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Posting…' : 'Post'}</button>
    </form>
  );
}
