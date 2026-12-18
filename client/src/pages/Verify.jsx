import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';

export default function Verify() {
  const [params] = useSearchParams();
  const [state, setState] = useState({ status: 'working', message: '' });

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setState({ status: 'error', message: 'This link is missing its token.' });
      return;
    }
    api(`/auth/verify?token=${encodeURIComponent(token)}`)
      .then((d) => setState({ status: 'ok', message: d.message }))
      .catch((e) => setState({ status: 'error', message: e.message }));
  }, [params]);

  return (
    <div>
      <h1>Email verification</h1>
      {state.status === 'working' && <p className="muted">Checking your link…</p>}
      {state.status === 'ok' && (
        <p className="notice">
          {state.message} <Link to="/login">Sign in</Link>
        </p>
      )}
      {state.status === 'error' && <p className="error">{state.message}</p>}
    </div>
  );
}
