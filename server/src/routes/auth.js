import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken } from '../middleware/auth.js';
import { requireAuth } from '../middleware/session.js';
import { isValidPassword, PASSWORD_RULE, validateRegistration } from '../validators.js';
import { hashToken, makeVerificationToken } from '../tokens.js';
import { sendMail } from '../mailer.js';
import { isAdmin } from '../admins.js';
import { pointsFor } from '../points.js';
import { perEmail, perEmailReset, perVisitor } from '../middleware/limits.js';

const router = Router();

const publicUser = async (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  points: await pointsFor(u._id),
  isAdmin: isAdmin(u),
});
const clientOrigin = () => process.env.CLIENT_ORIGIN || 'http://localhost:5173';

async function sendVerification(user) {
  const { token, hash, expires } = makeVerificationToken();
  user.verifyTokenHash = hash;
  user.verifyExpires = expires;
  await user.save();
  await sendMail({
    to: user.email,
    subject: 'Verify your BRACU Lost & Found account',
    text: `Hi ${user.name},\n\nConfirm your email to start using BRACU Lost & Found:\n${clientOrigin()}/verify?token=${token}\n\nThis link expires in 24 hours.`,
  });
}

router.post('/register', perVisitor, async (req, res, next) => {
  try {
    const errors = validateRegistration(req.body);
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });

    const email = req.body.email.trim().toLowerCase();
    if (await User.findOne({ email })) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    const user = await User.create({ name: req.body.name.trim(), email, passwordHash });
    await sendVerification(user);
    // Naming the address lets a student notice a typo: a wrong one only bounces
    // back to the sending account, where they would never see it.
    res.status(201).json({ message: `We sent a verification link to ${email}. Check that inbox and its Spam folder.` });
  } catch (err) {
    next(err);
  }
});

router.get('/verify', async (req, res, next) => {
  try {
    const token = String(req.query.token || '');
    const user = token && (await User.findOne({ verifyTokenHash: hashToken(token) }));
    if (!user || !user.verifyExpires || user.verifyExpires < new Date()) {
      return res.status(400).json({ error: 'This link is invalid or has expired.' });
    }
    user.verified = true;
    user.verifyTokenHash = undefined;
    user.verifyExpires = undefined;
    await user.save();
    res.json({ message: 'Email verified. You can sign in now.' });
  } catch (err) {
    next(err);
  }
});

router.post('/resend', perVisitor, perEmail, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: String(req.body.email || '').trim().toLowerCase() });
    if (user && !user.verified) await sendVerification(user);
    // Same answer either way, so this cannot be used to find which emails exist.
    res.json({ message: 'If that account needs verifying, a new link was sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = await User.findOne({ email });
    const ok = user && (await bcrypt.compare(String(req.body.password || ''), user.passwordHash));
    if (!ok) return res.status(401).json({ error: 'Wrong email or password.' });
    if (!user.verified) {
      return res.status(403).json({ error: 'Verify your email first. Check your BRACU inbox.' });
    }
    res.json({ token: signToken(user.id), user: await publicUser(user) });
  } catch (err) {
    next(err);
  }
});

const RESET_TTL_MS = 60 * 60 * 1000;

router.post('/forgot', perVisitor, perEmailReset, async (req, res, next) => {
  try {
    const user = await User.findOne({ email: String(req.body.email || '').trim().toLowerCase() });
    if (user) {
      const { token, hash, expires } = makeVerificationToken(RESET_TTL_MS);
      user.resetTokenHash = hash;
      user.resetExpires = expires;
      await user.save();
      // Not awaited: waiting would make real accounts answer noticeably slower.
      sendMail({
        to: user.email,
        subject: 'Reset your BRACU Lost & Found password',
        text: `Hi ${user.name},\n\nChoose a new password for BRACU Lost & Found:\n${clientOrigin()}/reset?token=${token}\n\nThis link works once and expires in 1 hour. If you did not ask for it, ignore this email and your password stays the same.`,
      }).catch((e) => console.error('password reset email failed', e));
    }
    // Same answer either way, so this cannot be used to find which emails exist.
    res.json({ message: 'If that email has an account, a reset link was sent. Check that inbox and its Spam folder.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset', perVisitor, async (req, res, next) => {
  try {
    if (!isValidPassword(req.body.password)) return res.status(400).json({ error: PASSWORD_RULE });
    const passwordHash = await bcrypt.hash(req.body.password, 10);
    // Checked and used up in one step, so a link can never work twice.
    const user = await User.findOneAndUpdate(
      { resetTokenHash: hashToken(req.body.token || ''), resetExpires: { $gt: new Date() } },
      {
        $set: {
          passwordHash,
          // Opening the emailed link also proves the address is theirs.
          verified: true,
          // Whole seconds, like the start time inside a session token.
          passwordChangedAt: new Date(Math.floor(Date.now() / 1000) * 1000),
        },
        $unset: { resetTokenHash: 1, resetExpires: 1, verifyTokenHash: 1, verifyExpires: 1 },
      },
    );
    if (!user) return res.status(400).json({ error: 'This link is invalid or has expired. Ask for a new one.' });
    res.json({ message: 'Your password was changed.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user || !user.verified) return res.status(401).json({ error: 'Account not found.' });
    res.json({ user: await publicUser(user) });
  } catch (err) {
    next(err);
  }
});

export default router;
