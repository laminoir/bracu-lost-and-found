import { Router } from 'express';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { isAdmin } from '../admins.js';
import { requireAuth } from '../middleware/session.js';
import { validateReview } from '../validators.js';

const router = Router();

// An average of one or two ratings says little, and could reveal who gave it.
const MIN_REVIEWS = 5;

const mine = (r) => (r ? { stars: r.stars, comment: r.comment, showPublicly: r.showPublicly } : null);

async function totals() {
  const [row] = await Review.aggregate([{ $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$stars' } } }]);
  return row ? { count: row.count, average: Math.round(row.average * 10) / 10 } : { count: 0, average: null };
}

async function requireAdmin(req, res, next) {
  try {
    if (!isAdmin(await User.findById(req.userId))) return res.status(403).json({ error: 'Admins only.' });
    return next();
  } catch (err) {
    return next(err);
  }
}

// For the home page. Comments appear only if their writer agreed, with a first
// name. Low ratings are treated the same as high ones.
router.get('/', async (_req, res, next) => {
  try {
    const summary = await totals();
    if (summary.count < MIN_REVIEWS) return res.json({ summary: null, comments: [] });
    const rows = await Review.find({ showPublicly: true, hidden: false, comment: { $ne: '' } })
      .sort({ updatedAt: -1 })
      .limit(6)
      .populate('user', 'name');
    res.json({
      summary,
      comments: rows
        .filter((r) => r.user)
        .map((r) => ({ id: r._id, name: r.user.name.split(/\s+/)[0], stars: r.stars, comment: r.comment })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    res.json({ review: mine(await Review.findOne({ user: req.userId })) });
  } catch (err) {
    next(err);
  }
});

router.put('/mine', requireAuth, async (req, res, next) => {
  try {
    const { errors, values } = validateReview(req.body);
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    const review = await Review.findOneAndUpdate({ user: req.userId }, values, {
      upsert: true,
      returnDocument: 'after',
      setDefaultsOnInsert: true,
    });
    res.json({ review: mine(review) });
  } catch (err) {
    next(err);
  }
});

// Every review, including private comments.
router.get('/all', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const rows = await Review.find().sort({ updatedAt: -1 }).limit(200).populate('user', 'name');
    res.json({
      summary: await totals(),
      reviews: rows.map((r) => ({
        id: r._id,
        name: r.user?.name || 'Deleted account',
        date: r.updatedAt,
        hidden: r.hidden,
        ...mine(r),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// Hides an abusive comment from the home page. The rating still counts.
router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (typeof req.body.hidden !== 'boolean') return res.status(400).json({ error: 'Hidden must be true or false.' });
    const review =
      mongoose.isValidObjectId(req.params.id) &&
      (await Review.findByIdAndUpdate(req.params.id, { hidden: req.body.hidden }, { timestamps: false }));
    if (!review) return res.status(404).json({ error: 'Review not found.' });
    res.json({ hidden: req.body.hidden });
  } catch (err) {
    next(err);
  }
});

export default router;
