import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

// Sign-up, resend and password reset send an email, so they are limited to protect the
// daily sending allowance and people's inboxes. Counts are kept in memory.
const HOUR = 60 * 60 * 1000;

const limit = (options) =>
  rateLimit({
    windowMs: HOUR,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please try again in an hour.' },
    // The key below does not rely on X-Forwarded-For, so skip that warning.
    validate: { xForwardedForHeader: false },
    ...options,
  });

// On Render, requests arrive through Cloudflare, which puts the visitor's
// address in this header. Elsewhere it is the connection's address.
const visitor = (req) => ipKeyGenerator(req.get('cf-connecting-ip') || req.ip);

// Generous, because many students share one campus network address.
export const perVisitor = limit({ limit: 30, keyGenerator: visitor });

// Counted whether or not the account exists, so it reveals nothing.
const emailLimit = () =>
  limit({
    limit: 3,
    keyGenerator: (req) => String(req.body?.email || '').trim().toLowerCase(),
  });

export const perEmail = emailLimit();
// Counted separately, so asking for verification links does not use these up.
export const perEmailReset = emailLimit();
