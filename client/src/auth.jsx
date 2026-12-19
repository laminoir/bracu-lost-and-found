import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  // Points change when someone else confirms a return, so they are re-read.
  const refresh = useCallback(() => {
    if (!getToken()) return;
    api('/auth/me')
      .then((d) => setUser(d.user))
      .catch(() => {});
  }, []);

  const value = {
    user,
    loading,
    refresh,
    async login(email, password) {
      const d = await api('/auth/login', { method: 'POST', body: { email, password } });
      setToken(d.token);
      setUser(d.user);
    },
    // Registering does not sign you in: the email must be verified first.
    async register(name, email, password) {
      const d = await api('/auth/register', { method: 'POST', body: { name, email, password } });
      return d.message;
    },
    resend: (email) => api('/auth/resend', { method: 'POST', body: { email } }),
    logout() {
      setToken(null);
      setUser(null);
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
