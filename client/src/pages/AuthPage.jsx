import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

const sameEmail = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { login, register, resend } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', confirmEmail: '', password: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    // The link goes to this address, so a typo means it never arrives.
    if (isRegister && !sameEmail(form.email, form.confirmEmail)) {
      setError('The two email addresses do not match.');
      return;
    }
    setBusy(true);
    try {
      if (isRegister) {
        setNotice(await register(form.name, form.email, form.password));
      } else {
        await login(form.email, form.password);
        navigate('/');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendAgain() {
    try {
      const d = await resend(form.email);
      setNotice(d.message);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <h1>{isRegister ? 'Create account' : 'Sign in'}</h1>
      {isRegister && (
        <label>
          Name
          <input value={form.name} onChange={set('name')} required />
        </label>
      )}
      <label>
        BRACU email
        <input type="email" value={form.email} onChange={set('email')} placeholder="you@g.bracu.ac.bd" required />
      </label>
      {isRegister && (
        <label>
          Confirm BRACU email
          <input
            type="email"
            value={form.confirmEmail}
            onChange={set('confirmEmail')}
            placeholder="Type the same address again"
            autoComplete="off"
            required
          />
        </label>
      )}
      <label>
        Password
        <input type="password" value={form.password} onChange={set('password')} minLength={8} required />
      </label>
      {error && <p className="error">{error}</p>}
      {notice && (
        <p className="notice">
          {notice}
          {isRegister && (
            <>
              <br />
              <small>Wrong address? Correct it above and create the account again.</small>
            </>
          )}
        </p>
      )}
      <button disabled={busy}>{busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}</button>
      {!isRegister && error.includes('Verify your email') && (
        <button type="button" className="link" onClick={sendAgain}>
          Send the verification link again
        </button>
      )}
      {!isRegister && (
        <p>
          <Link to="/forgot">Forgot password?</Link>
        </p>
      )}
      <p className="muted">
        {isRegister ? (
          <>
            Have an account? <Link to="/login">Sign in</Link>
          </>
        ) : (
          <>
            New here? <Link to="/register">Create an account</Link>
          </>
        )}
      </p>
    </form>
  );
}
