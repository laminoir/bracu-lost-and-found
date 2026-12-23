import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const { logout } = useAuth();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('The two passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const d = await api('/auth/reset', { method: 'POST', body: { token, password: form.password } });
      logout(); // Any session on this device ended with the old password.
      setDone(d.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div>
        <h1>Password changed</h1>
        <p className="notice">
          {done} <Link to="/login">Sign in</Link>
        </p>
      </div>
    );
  }
  if (!token) {
    return (
      <div>
        <h1>Choose a new password</h1>
        <p className="error">This link is not complete.</p>
        <Link to="/forgot">Send a new link</Link>
      </div>
    );
  }
  return (
    <form className="form" onSubmit={submit}>
      <h1>Choose a new password</h1>
      <label>
        New password
        <input
          type="password"
          value={form.password}
          onChange={set('password')}
          minLength={8}
          autoComplete="new-password"
          required
        />
      </label>
      <label>
        Confirm new password
        <input
          type="password"
          value={form.confirm}
          onChange={set('confirm')}
          minLength={8}
          autoComplete="new-password"
          required
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button disabled={busy}>{busy ? 'Please wait…' : 'Save new password'}</button>
      <p className="muted">
        Link not working? <Link to="/forgot">Send a new one</Link>
      </p>
    </form>
  );
}
