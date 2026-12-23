import { Router } from 'express';
import Reward from '../models/Reward.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/session.js';

const router = Router();

// Top ten finders. Signed-in students only, and names only (no emails).
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await Reward.aggregate([
      { $group: { _id: '$finder', points: { $sum: '$points' }, returns: { $sum: 1 } } },
      { $sort: { points: -1, _id: 1 } },
      { $limit: 10 },
    ]);
    const users = await User.find({ _id: { $in: rows.map((r) => r._id) } }, 'name');
    const names = new Map(users.map((u) => [String(u._id), u.name]));
    res.json({
      leaders: rows
        .filter((r) => names.has(String(r._id)))
        .map((r) => ({
          name: names.get(String(r._id)),
          points: r.points,
          returns: r.returns,
          isMe: String(r._id) === String(req.userId),
        })),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
