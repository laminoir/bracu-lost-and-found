import { Router } from 'express';
import mongoose from 'mongoose';
import Item from '../models/Item.js';
import User from '../models/User.js';
import Claim from '../models/Claim.js';
import Notification from '../models/Notification.js';
import Reward from '../models/Reward.js';
import { POINTS_PER_RETURN, pointsFor } from '../points.js';
import { requireAuth } from '../middleware/session.js';
import { CATEGORIES, ITEM_TYPES, cleanContact, validateItem } from '../validators.js';
import { MATCH_THRESHOLD, scoreMatch } from '../matching.js';

// Tell both reporters when a new post looks like an open post of the opposite type.
async function notifyMatches(item) {
  const candidates = await Item.find({
    status: 'open',
    type: item.type === 'lost' ? 'found' : 'lost',
    category: item.category,
    reporter: { $ne: item.reporter },
  }).limit(200);
  for (const other of candidates) {
    if (scoreMatch(item, other) < MATCH_THRESHOLD) continue;
    await Notification.insertMany([
      { user: other.reporter, item: item._id, message: `A new ${item.type} post may match your "${other.title}": ${item.title}` },
      { user: item.reporter, item: other._id, message: `Your "${item.title}" may match an existing ${other.type} post: ${other.title}` },
    ]);
  }
}

const router = Router();

// Optional free text: the reward offer, or how to collect the item.
const cleanText = (value, max) => (typeof value === 'string' && value.trim().slice(0, max)) || undefined;
const cleanReward = (value) => cleanText(value, 200);

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const DAY = 24 * 60 * 60 * 1000;
// A finder cannot keep an item more than 2 days. They pick any moment within
// that, and without a choice it is the full 2 days. Null means not allowed.
const MAX_HOLD = 2 * DAY;
const claimDeadline = (value) => {
  if (!value) return new Date(Date.now() + MAX_HOLD);
  const when = new Date(value);
  return when > new Date() && when <= new Date(Date.now() + MAX_HOLD + 60_000) ? when : null;
};
const claimClosed = (item) => Boolean(item.handedOverAt || (item.claimBy && item.claimBy < new Date()));

// Time is up and nobody has a claim waiting or approved, so it goes to the desk.
const isUnclaimed = async (item) =>
  item.status === 'open' &&
  claimClosed(item) &&
  !(await Claim.exists({ item: item._id, status: { $in: ['pending', 'approved'] } }));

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
    hasQuestion: Boolean(item.verificationQuestion),
    reward: item.reward,
    claimBy: item.claimBy,
    claimPlace: item.claimPlace,
    handedOverAt: item.handedOverAt,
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
    const shaped = shape(item);
    if (shaped.reporter.name) shaped.reporter.points = await pointsFor(shaped.reporter.id);
    shaped.returned = Boolean(await Reward.exists({ item: item._id }));
    shaped.unclaimed = await isUnclaimed(item);
    res.json({ item: shaped });
  } catch (err) {
    next(err);
  }
});

// Signed-in students only. If the finder set a verification question, the
// requester needs an approved claim before the reporter's details are shown.
router.get('/:id/contact', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    const isOwner = String(item.reporter) === String(req.userId);
    if (item.verificationQuestion && !isOwner) {
      const claim = await Claim.findOne({ item: item._id, claimant: req.userId });
      if (!claim || claim.status !== 'approved') {
        return res.status(403).json({
          error: 'Answer the finder\'s question first.',
          needsClaim: true,
          question: item.verificationQuestion,
          claimStatus: claim ? claim.status : null,
        });
      }
    }
    const reporter = await User.findById(item.reporter);
    res.json({ name: reporter.name, email: reporter.email, phone: item.phone, social: item.social, pickup: item.pickup });
  } catch (err) {
    next(err);
  }
});

// Claimant answers the verification question (one claim per student per item).
router.post('/:id/claims', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item || !item.verificationQuestion) return res.status(404).json({ error: 'Nothing to claim here.' });
    if (String(item.reporter) === String(req.userId)) {
      return res.status(400).json({ error: 'You posted this item.' });
    }
    if (await Reward.exists({ item: item._id })) {
      return res.status(409).json({ error: 'This item has already been returned.' });
    }
    if (claimClosed(item)) {
      return res.status(409).json({ error: 'The claim time has ended. Please ask at the official Lost & Found desk.' });
    }
    const answer = String(req.body.answer || '').trim();
    if (answer.length < 2) return res.status(400).json({ error: 'Write your answer.' });
    const claim = await Claim.findOneAndUpdate(
      { item: item._id, claimant: req.userId },
      { answer: answer.slice(0, 500), reward: cleanReward(req.body.reward) || null, status: 'pending' },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
    await Notification.create({
      user: item.reporter,
      item: item._id,
      message: `Someone answered the question on "${item.title}". Review their claim.`,
    });
    res.status(201).json({ claim: { id: claim._id, status: claim.status } });
  } catch (err) {
    next(err);
  }
});

// The signed-in student's own claim, so the page can offer "I got it back".
router.get('/:id/my-claim', requireAuth, checkId, async (req, res, next) => {
  try {
    const claim = await Claim.findOne({ item: req.params.id, claimant: req.userId });
    res.json({ claim: claim ? { id: claim._id, status: claim.status, reward: claim.reward } : null });
  } catch (err) {
    next(err);
  }
});

// The owner confirms the item is back in their hands, which gives the finder
// points. Deliberately not done at approval time: the finder is the one who
// approves, so that would let them award points to themselves.
router.post('/:id/received', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) === String(req.userId)) {
      return res.status(403).json({ error: 'You cannot give points to yourself.' });
    }
    const claim = await Claim.findOne({ item: item._id, claimant: req.userId, status: 'approved' });
    if (!claim) return res.status(403).json({ error: 'You need an approved claim on this item.' });
    try {
      await Reward.create({ item: item._id, finder: item.reporter, owner: req.userId, points: POINTS_PER_RETURN });
    } catch (e) {
      if (e.code === 11000) return res.status(409).json({ error: 'Points were already given for this item.' });
      throw e;
    }
    item.status = 'resolved';
    await item.save();
    await Notification.create({
      user: item.reporter,
      item: item._id,
      message: `The owner confirmed they got "${item.title}" back. You earned ${POINTS_PER_RETURN} points.${
        claim.reward ? ` Their reward offer: ${claim.reward}` : ''
      }`,
    });
    res.status(201).json({ points: POINTS_PER_RETURN });
  } catch (err) {
    next(err);
  }
});

// Finder reviews claims on their own item.
router.get('/:id/claims', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) !== String(req.userId)) {
      return res.status(403).json({ error: 'Only the finder can see claims.' });
    }
    const claims = await Claim.find({ item: item._id }).populate('claimant', 'name email').sort({ createdAt: -1 });
    const points = await Promise.all(claims.map((c) => pointsFor(c.claimant._id)));
    res.json({
      question: item.verificationQuestion,
      claims: claims.map((c, i) => ({
        id: c._id,
        answer: c.answer,
        reward: c.reward,
        status: c.status,
        claimant: { name: c.claimant.name, email: c.claimant.email, points: points[i] },
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/claims/:claimId', requireAuth, checkId, async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'Status must be approved or rejected.' });
    }
    if (!mongoose.isValidObjectId(req.params.claimId)) return res.status(404).json({ error: 'Claim not found.' });
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) !== String(req.userId)) {
      return res.status(403).json({ error: 'Only the finder can decide.' });
    }
    const claim = await Claim.findOne({ _id: req.params.claimId, item: item._id });
    if (!claim) return res.status(404).json({ error: 'Claim not found.' });
    if (await Reward.exists({ item: item._id })) {
      return res.status(409).json({ error: 'This item has already been returned.' });
    }
    if (status === 'approved' && item.handedOverAt) {
      return res.status(409).json({ error: 'This item was already handed to the official desk.' });
    }
    claim.status = status;
    await claim.save();
    await Notification.create({
      user: claim.claimant,
      item: item._id,
      message:
        status === 'approved'
          ? `Your claim on "${item.title}" was approved. You can now see how to contact the finder and collect it.`
          : `Your claim on "${item.title}" was not approved.`,
    });
    res.json({ claim: { id: claim._id, status: claim.status } });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const contact = cleanContact(req.body);
    const errors = [...validateItem(req.body), ...contact.errors];
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    const { type, title, description, category, location, date, verificationQuestion, reward, claimBy, claimPlace } = req.body;
    const deadline = type === 'found' ? claimDeadline(claimBy) : undefined;
    if (deadline === null) {
      return res.status(400).json({ error: 'Pick a claim time in the future, within 2 days.' });
    }
    const item = await Item.create({
      type,
      title,
      description,
      category,
      location,
      date: date || undefined,
      verificationQuestion: type === 'found' && verificationQuestion ? String(verificationQuestion).trim() : undefined,
      reward: type === 'lost' ? cleanReward(reward) : undefined,
      claimBy: deadline,
      claimPlace: type === 'found' ? cleanText(claimPlace, 120) : undefined,
      ...contact.values,
      reporter: req.userId,
    });
    await notifyMatches(item).catch((e) => console.error('match notification failed', e));
    res.status(201).json({ item: shape(item) });
  } catch (err) {
    next(err);
  }
});

// Reporter adds or changes their contact details. Empty values remove them.
router.patch('/:id/contact', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) !== String(req.userId)) {
      return res.status(403).json({ error: 'Only the reporter can do this.' });
    }
    const { errors, values } = cleanContact(req.body);
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    item.set(values);
    await item.save();
    res.json({ phone: item.phone, social: item.social, pickup: item.pickup });
  } catch (err) {
    next(err);
  }
});

// The finder records that an unclaimed item was given to the official desk.
router.patch('/:id/handover', requireAuth, checkId, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found.' });
    if (String(item.reporter) !== String(req.userId)) {
      return res.status(403).json({ error: 'Only the reporter can do this.' });
    }
    if (item.handedOverAt || !(await isUnclaimed(item))) {
      return res.status(409).json({ error: 'This item cannot be handed over yet.' });
    }
    item.handedOverAt = new Date();
    await item.save();
    res.json({ item: shape(item) });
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
