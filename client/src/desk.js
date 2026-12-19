export const OFFICIAL_DESK = 'BRACU official Lost & Found desk, beside BRAC University pocket gate 2';

export const day = (value) => new Date(value).toLocaleDateString();
export const dayTime = (value) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });

// The value format of <input type="datetime-local">, in the visitor's time zone.
export const inputTime = (daysAhead) => {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
