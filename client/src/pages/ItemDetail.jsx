import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Confetti from '../Confetti.jsx';
import ContactFields from '../ContactFields.jsx';
import ClaimWindow from '../ClaimWindow.jsx';

function Claims({ itemId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/items/${itemId}/claims`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [itemId]);
  useEffect(load, [load]);

  async function decide(claimId, status) {
    try {
      await api(`/items/${itemId}/claims/${claimId}`, { method: 'PATCH', body: { status } });
      load();
    } catch (e) {
      setError(e.message);
    }
  }

  if (error) return <p className="error">{error}</p>;
  if (!data || !data.question) return null;
  return (
    <section>
      <h2>Claims</h2>
      <p className="muted">Your question: {data.question}</p>
      {data.claims.length === 0 && <p className="muted">No claims yet.</p>}
      {data.claims.map((c) => (
        <div key={c.id} className="card">
          <strong>{c.claimant.name}</strong>{' '}
          <span className="muted">
            ({c.status}) · {c.claimant.points} pts
          </span>
          <p>Answer: {c.answer}</p>
          {c.reward && <p>Reward offered: {c.reward}</p>}
          {c.status === 'pending' && (
            <div className="actions">
              <button onClick={() => decide(c.id, 'approved')}>Approve</button>
              <button className="danger" onClick={() => decide(c.id, 'rejected')}>
                Reject
              </button>
            </div>
          )}
          {c.status === 'approved' && (
            <p>
              Contact: <a href={`mailto:${c.claimant.email}`}>{c.claimant.email}</a>
            </p>
          )}
        </div>
      ))}
    </section>
  );
}

// The reporter's phone, social link and collection note.
function ContactEditor({ itemId, hasQuestion }) {
  const [values, setValues] = useState({ phone: '', social: '', pickup: '' });
  const [status, setStatus] = useState('');

  const fill = (d) => setValues({ phone: d.phone || '', social: d.social || '', pickup: d.pickup || '' });

  useEffect(() => {
    api(`/items/${itemId}/contact`)
      .then(fill)
      .catch(() => {});
  }, [itemId]);

  async function save(e) {
    e.preventDefault();
    try {
      fill(await api(`/items/${itemId}/contact`, { method: 'PATCH', body: values }));
      setStatus('Saved.');
    } catch (err) {
      setStatus(err.message);
    }
  }

  return (
    <form className="form" onSubmit={save}>
      <h2>Your contact details</h2>
      <ContactFields
        values={values}
        restricted={hasQuestion}
        onChange={(key, value) => {
          setValues((v) => ({ ...v, [key]: value }));
          setStatus('');
        }}
      />
      {status && <p className="muted">{status}</p>}
      <button>Save details</button>
    </form>
  );
}

// Shown to the owner once the finder has approved their claim.
function ConfirmReturn({ itemId, reward, onReturned }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (!window.confirm('Confirm you have this item back? The finder gets points and this cannot be undone.')) return;
    setBusy(true);
    try {
      await api(`/items/${itemId}/received`, { method: 'POST' });
      onReturned();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <div className="notice">
      <p>Your claim was approved. Once the item is back with you, confirm it so the finder gets their points.</p>
      {reward && <p>Your reward offer: {reward}</p>}
      {error && <p className="error">{error}</p>}
      <button onClick={confirm} disabled={busy}>
        I got it back
      </button>
    </div>
  );
}

function ContactPanel({ itemId, returned, onReturned }) {
  const [contact, setContact] = useState(null);
  const [claimInfo, setClaimInfo] = useState(null);
  const [answer, setAnswer] = useState('');
  const [reward, setReward] = useState('');
  const [error, setError] = useState('');
  const [myClaim, setMyClaim] = useState(null);

  useEffect(() => {
    api(`/items/${itemId}/my-claim`)
      .then((d) => setMyClaim(d.claim))
      .catch(() => {});
  }, [itemId]);

  async function showContact() {
    setError('');
    try {
      setContact(await api(`/items/${itemId}/contact`));
    } catch (e) {
      if (e.data?.needsClaim) setClaimInfo(e.data);
      else setError(e.message);
    }
  }

  async function submitClaim(e) {
    e.preventDefault();
    try {
      await api(`/items/${itemId}/claims`, { method: 'POST', body: { answer, reward } });
      setClaimInfo({ ...claimInfo, claimStatus: 'pending' });
    } catch (err) {
      setError(err.message);
    }
  }

  const confirmPanel = !returned && myClaim?.status === 'approved' && (
    <ConfirmReturn itemId={itemId} reward={myClaim.reward} onReturned={onReturned} />
  );

  if (contact) {
    return (
      <>
      <p className="notice">
        Contact {contact.name}: <a href={`mailto:${contact.email}`}>{contact.email}</a>
        {contact.phone && (
          <>
            <br />
            Phone: <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`}>{contact.phone}</a>
          </>
        )}
        {contact.social && (
          <>
            <br />
            Social:{' '}
            <a href={contact.social} target="_blank" rel="noopener noreferrer">
              {contact.social}
            </a>
          </>
        )}
        {contact.pickup && (
          <>
            <br />
            <strong>How to collect:</strong> {contact.pickup}
          </>
        )}
        <br />
        <small>Ask for details only the real owner would know before handing anything over.</small>
      </p>
      {confirmPanel}
      </>
    );
  }
  if (claimInfo) {
    if (claimInfo.claimStatus === 'pending') {
      return <p className="notice">Your answer was sent. You will get a notification when the finder decides.</p>;
    }
    return (
      <form className="form" onSubmit={submitClaim}>
        <p>
          <strong>To prove it is yours:</strong> {claimInfo.question}
        </p>
        {claimInfo.claimStatus === 'rejected' && <p className="error">Your last answer was not approved. You can try again.</p>}
        <input value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={500} required />
        <label>
          Reward for the finder (optional)
          <input value={reward} onChange={(e) => setReward(e.target.value)} maxLength={200} />
        </label>
        {error && <p className="error">{error}</p>}
        <button>Send answer</button>
      </form>
    );
  }
  return (
    <>
      {error && <p className="error">{error}</p>}
      <button onClick={showContact}>Contact and collection details</button>
      {confirmPanel}
    </>
  );
}

export default function ItemDetail() {
  const { id } = useParams();
  const { user, refresh } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [celebrate, setCelebrate] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/items/${id}`)
      .then((d) => setItem(d.item))
      .catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  if (error) return <p className="error">{error}</p>;
  if (!item) return <p className="muted">Loading…</p>;

  const isOwner = user && String(user.id) === String(item.reporter.id);

  async function resolve() {
    if (!window.confirm('Mark this item as returned / resolved? It will be hidden from the list and cannot be reopened.')) return;
    try {
      const d = await api(`/items/${id}/resolve`, { method: 'PATCH' });
      // The resolve response has no points or returned flag, so keep those.
      setItem((old) => ({ ...old, status: d.item.status }));
    } catch (e) {
      setError(e.message);
    }
  }

  async function handover() {
    if (!window.confirm('Confirm you gave this item to the official Lost & Found desk? This cannot be undone.')) return;
    try {
      await api(`/items/${id}/handover`, { method: 'PATCH' });
      load();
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
      {celebrate && <Confetti />}
      <span className={`tag ${item.type}`}>{item.type}</span>
      {item.status === 'resolved' && <span className="tag resolved">resolved</span>}
      <h1>{item.title}</h1>
      <p>{item.description}</p>
      <p className="muted">
        {item.category} · {item.location} · {new Date(item.date).toLocaleDateString()}
      </p>
      <p className="muted">
        Posted by {item.reporter.name || 'a BRACU student'}
        {item.reporter.name && ` · ${item.reporter.points} pts`}
      </p>
      <ClaimWindow item={item} isOwner={isOwner} onHandover={handover} />
      {item.reward && (
        <p className="notice">
          Reward offered: {item.reward}
          {!isOwner && (
            <>
              <br />
              <small>Found it? Post it as a found item with a question, so you earn points when the owner confirms.</small>
            </>
          )}
        </p>
      )}
      {celebrate && (
        <p className="notice">
          Glad you got it back! <Link to="/feedback">How was the app? Leave a quick rating</Link>
        </p>
      )}
      {item.returned && <p className="notice">Returned to its owner. The finder has received points.</p>}

      {isOwner ? (
        <>
          <div className="actions">
            {item.status === 'open' && <button onClick={resolve}>Mark as returned / resolved</button>}
            <button className="danger" onClick={remove}>
              Delete
            </button>
          </div>
          {item.status === 'open' && <ContactEditor itemId={id} hasQuestion={item.hasQuestion} />}
          {item.hasQuestion && <Claims itemId={id} />}
        </>
      ) : user ? (
        <ContactPanel
          itemId={id}
          returned={item.returned}
          onReturned={() => {
            setCelebrate(true);
            load();
            refresh();
          }}
        />
      ) : (
        <p>
          <Link to="/login">Sign in</Link> with your BRACU email to contact the reporter.
        </p>
      )}
    </article>
  );
}
