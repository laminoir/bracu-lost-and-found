const API_BASE = import.meta.env.VITE_API_URL || '';
const TOKEN_KEY = 'bracu-lf-token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed.');
    err.data = data;
    throw err;
  }
  return data;
}

export const CATEGORIES = [
  'ID / Cards',
  'Electronics',
  'Books & Notes',
  'Bags',
  'Clothing',
  'Keys',
  'Other',
];
