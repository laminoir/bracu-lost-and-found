import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import Anime from './Anime.jsx';
import Notifications from './pages/Notifications.jsx';
import Verify from './pages/Verify.jsx';
import Home from './pages/Home.jsx';
import ItemDetail from './pages/ItemDetail.jsx';
import ReportItem from './pages/ReportItem.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import AuthPage from './pages/AuthPage.jsx';
import Feedback from './pages/Feedback.jsx';
import Leaderboard from './pages/Leaderboard.jsx';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Loading…</p>;
  return user ? children : <Navigate to="/login" replace />;
}

function useUnreadCount(user) {
  const [unread, setUnread] = useState(0);
  const location = useLocation();
  useEffect(() => {
    if (!user) return setUnread(0);
    api('/notifications')
      .then((d) => setUnread(d.unread))
      .catch(() => setUnread(0));
  }, [user, location.pathname]);
  return unread;
}

export default function App() {
  const { user, logout, refresh } = useAuth();
  const unread = useUnreadCount(user);
  const { pathname } = useLocation();
  useEffect(refresh, [refresh, pathname]);
  return (
    <>
      <Anime />
      <header className="nav">
        <Link to="/" className="brand">
          BRACU Lost &amp; Found
        </Link>
        <nav>
          <Link to="/report">Report an item</Link>
          {user && <Link to="/leaderboard">Top finders</Link>}
          {user && <Link to="/feedback">Feedback</Link>}
          {user ? (
            <>
              <Link to="/notifications">
                Notifications{unread > 0 && <span className="badge">{unread}</span>}
              </Link>
              <span className="muted">
                {user.name} · {user.points} pts
              </span>
              <button className="link" onClick={logout}>
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login">Sign in</Link>
          )}
        </nav>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/items/:id" element={<ItemDetail />} />
          <Route
            path="/report"
            element={
              <RequireAuth>
                <ReportItem />
              </RequireAuth>
            }
          />
          <Route
            path="/notifications"
            element={
              <RequireAuth>
                <Notifications />
              </RequireAuth>
            }
          />
          <Route
            path="/leaderboard"
            element={
              <RequireAuth>
                <Leaderboard />
              </RequireAuth>
            }
          />
          <Route
            path="/feedback"
            element={
              <RequireAuth>
                <Feedback />
              </RequireAuth>
            }
          />
          <Route path="/verify" element={<Verify />} />
          <Route path="/login" element={<AuthPage mode="login" />} />
          <Route path="/forgot" element={<ForgotPassword />} />
          <Route path="/reset" element={<ResetPassword />} />
          <Route path="/register" element={<AuthPage mode="register" />} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
