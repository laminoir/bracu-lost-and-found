import jwt from 'jsonwebtoken';

export function signToken(userId, secret = process.env.JWT_SECRET) {
  return jwt.sign({ sub: userId }, secret, { expiresIn: '7d' });
}

// Requires "Authorization: Bearer <token>". Sets req.userId.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Sign in required.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.sub;
    req.sessionStart = payload.iat * 1000;
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Sign in again.' });
  }
}
