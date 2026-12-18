import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { CATEGORIES, ITEM_TYPES, validateItem } from '../validators.js';

const router = Router();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function shape(item) {
  const reporter = item.reporter && item.reporter.name ? item.reporter : null;
  return {
    id: item._id,
    type: item.type,
    title: item.title,
    description: item.description,
    category: item.category,
    location: item.location,
    date: item.date,
    status: item.status,
    createdAt: item.createdAt,
    reporter: reporter ? { id: reporter._id, name: reporter.name } : { id: item.reporter },
  };
}

function checkId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Item not found.' });
  }
  next();
}

// Browse / search / filter. Public; contact details are NOT included.
router.get('/', async (req, res, next) => {
  try {
    const { q, type, category, status = 'open' } = req.query;
    const filter = {};
    if (ITEM_TYPES.includes(type)) filter.type = type;
    if (CATEGORIES.includes(category)) filter.category = category;
    if (['open', 'resolved'].includes(status)) filter.status = status;
    if (typeof q === 'string' && q.trim()) {
      const rx = new RegExp(escapeRegex(q.trim().slice(0, 60)), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { location: rx }];
    }
    const items = await Item.find(filter).sort({ createdAt: -1 }).limit(100).populate('reporter', 'name');
    res.json({ items: items.map(shape) });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireAuth, async (req, res, next) => {
  try {
    const items = await Item.find({ reporter: req.userId }).sort({ createdAt: -1 }).populate('reporter', 'name');
    res.json({ items: items.map(shape) });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id).populate('reporter', 'name');
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    res.json({ item: shape(item) });
  } catch (err) {
    next(err);
  }
});

// Only signed-in BRACU students can see how to contact the reporter.
router.get('/:id/contact', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    const reporter = await User.findById(item.reporter);
    res.json({ name: reporter.name, email: reporter.email });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const errors = validateItem(req.body);
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    const { type, title, description, category, location, date } = req.body;
    const item = await Item.create({
      type,
      title,
      description,
      category,
      location,
      date: date || undefined,
      reporter: req.userId,
    });
    res.status(201).json({ item: shape(item) });
  } catch (err) {
    next(err);
  }
});

// Reporter marks the item as resolved (returned / claimed).
router.patch('/:id/resolve', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) !== String(req.userId)) {
      return res.status(403).json({ error: 'Only the reporter can do this.' });
    }
    item.status = 'resolved';
    await item.save();
    res.json({ item: shape(item) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) !== String(req.userId)) {
      return res.status(403).json({ error: 'Only the reporter can do this.' });
    }
    await item.deleteOne();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
