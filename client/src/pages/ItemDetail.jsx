import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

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
          <strong>{c.claimant.name}</strong> <span className="muted">({c.status})</span>
          <p>Answer: {c.answer}</p>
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

function ContactPanel({ itemId }) {
  const [contact, setContact] = useState(null);
  const [claimInfo, setClaimInfo] = useState(null);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');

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
      await api(`/items/${itemId}/claims`, { method: 'POST', body: { answer } });
      setClaimInfo({ ...claimInfo, claimStatus: 'pending' });
    } catch (err) {
      setError(err.message);
    }
  }

  if (contact) {
    return (
      <p className="notice">
        Contact {contact.name}: <a href={`mailto:${contact.email}`}>{contact.email}</a>
        <br />
        <small>Ask for details only the real owner would know before handing anything over.</small>
      </p>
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
        {error && <p className="error">{error}</p>}
        <button>Send answer</button>
      </form>
    );
  }
  return (
    <>
      {error && <p className="error">{error}</p>}
      <button onClick={showContact}>Contact the reporter</button>
    </>
  );
}

export default function ItemDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/items/${id}`)
      .then((d) => setItem(d.item))
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!item) return <p className="muted">Loading…</p>;

  const isOwner = user && String(user.id) === String(item.reporter.id);

  async function resolve() {
    if (!window.confirm('Mark this item as returned / resolved? It will be hidden from the list and cannot be reopened.')) return;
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
        <>
          <div className="actions">
            {item.status === 'open' && <button onClick={resolve}>Mark as returned / resolved</button>}
            <button className="danger" onClick={remove}>
              Delete
            </button>
          </div>
          {item.hasQuestion && <Claims itemId={id} />}
        </>
      ) : user ? (
        <ContactPanel itemId={id} />
      ) : (
        <p>
          <Link to="/login">Sign in</Link> with your BRACU email to contact the reporter.
        </p>
      )}
    </article>
  );
}
