import { Router } from 'express';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/session.js';

const router = Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const list = await Notification.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.json({
      unread: list.filter((n) => !n.read).length,
      notifications: list.map((n) => ({
        id: n._id,
        itemId: n.item,
        message: n.message,
        read: n.read,
        createdAt: n.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', requireAuth, async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.userId, read: false }, { read: true });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;
