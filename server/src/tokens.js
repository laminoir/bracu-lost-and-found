import crypto from 'node:crypto';

// The raw token goes in the email link; only its hash is stored.
export const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

export function makeVerificationToken(ttlMs = 24 * 60 * 60 * 1000) {
  const token = crypto.randomBytes(32).toString('hex');
  return { token, hash: hashToken(token), expires: new Date(Date.now() + ttlMs) };
}
