import User from '../models/User.js';
import { requireAuth as checkToken } from './auth.js';

// A password reset signs out every device, so a session that started before
// the last reset is refused even though its token has not expired yet.
async function checkSession(req, res, next) {
  try {
    const user = await User.findById(req.userId).select('passwordChangedAt');
    if (!user || (user.passwordChangedAt && req.sessionStart < user.passwordChangedAt.getTime())) {
      return res.status(401).json({ error: 'Session expired. Sign in again.' });
    }
    return next();
  } catch (err) {
    return next(err);
  }
}

export const requireAuth = [checkToken, checkSession];
