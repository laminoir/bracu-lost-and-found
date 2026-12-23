import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const d = await api('/auth/forgot', { method: 'POST', body: { email } });
      setNotice(d.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <h1>Forgot password</h1>
      <p className="muted">Enter the BRACU email you signed up with. We will send you a link to choose a new password.</p>
      <label>
        BRACU email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@g.bracu.ac.bd"
          autoComplete="username"
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}
      <button disabled={busy}>{busy ? 'Please wait…' : 'Send reset link'}</button>
      <p className="muted">
        <Link to="/login">Back to sign in</Link>
      </p>
    </form>
  );
}
