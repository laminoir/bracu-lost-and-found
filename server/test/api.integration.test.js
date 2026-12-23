import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import Item from '../src/models/Item.js';
import User from '../src/models/User.js';
import { setTransport } from '../src/mailer.js';
import Reward from '../src/models/Reward.js';

process.env.JWT_SECRET = 'integration-secret';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

let mongod;
let server;
let base;
const outbox = [];
// Sign-ups are limited per visitor address, so a test with many students can
// come from an address of its own. limits.test.js covers the limit itself.
let visitorAddress = '192.0.2.1';

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': visitorAddress, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json();
  return { status: res.status, data };
}

// Register, read the emailed link, verify, sign in. Returns { token, user }.
async function newStudent(name, email) {
  const reg = await call('/auth/register', { method: 'POST', body: { name, email, password: 'password123' } });
  assert.equal(reg.status, 201);
  assert.ok(reg.data.message.includes(email), 'the student is told which address the link went to');
  assert.equal(outbox.at(-1).to, email, 'the link goes to the address that signed up');

  const login = await call('/auth/login', { method: 'POST', body: { email, password: 'password123' } });
  assert.equal(login.status, 403, 'unverified accounts cannot sign in');

  const mail = outbox.filter((m) => m.to === email).at(-1);
  const token = new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
  const verified = await call(`/auth/verify?token=${token}`);
  assert.equal(verified.status, 200);

  const ok = await call('/auth/login', { method: 'POST', body: { email, password: 'password123' } });
  assert.equal(ok.status, 200);
  return ok.data;
}

before(async () => {
  setTransport(async (m) => {
    outbox.push(m);
  });
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Reward.init(); // the once-per-item rule relies on this unique index
  server = createApp().listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  setTransport(null);
  await new Promise((r) => server.close(r));
  await mongoose.disconnect();
  await mongod.stop();
});

test('full flow: verify, post, match, claim, approve, contact', { timeout: 120000 }, async () => {
  const finder = await newStudent('Finder', 'finder@g.bracu.ac.bd');
  const owner = await newStudent('Owner', 'owner@g.bracu.ac.bd');

  // Registration rules
  const outsider = await call('/auth/register', {
    method: 'POST',
    body: { name: 'Eve', email: 'eve@gmail.com', password: 'password123' },
  });
  assert.equal(outsider.status, 400);
  const dupe = await call('/auth/register', {
    method: 'POST',
    body: { name: 'Finder', email: 'FINDER@g.bracu.ac.bd', password: 'password123' },
  });
  assert.equal(dupe.status, 409);

  // Posting needs sign-in
  const anon = await call('/items', { method: 'POST', body: {} });
  assert.equal(anon.status, 401);

  // Finder posts a found wallet with a verification question
  const found = await call('/items', {
    method: 'POST',
    token: finder.token,
    body: {
      type: 'found',
      title: 'Black leather wallet',
      description: 'Black wallet with a student ID inside',
      category: 'ID / Cards',
      location: 'UB1 library',
      verificationQuestion: 'Which name is on the ID?',
    },
  });
  assert.equal(found.status, 201);
  assert.equal(found.data.item.hasQuestion, true);
  assert.equal(JSON.stringify(found.data).includes('Which name'), false, 'question is not leaked in item data');
  const itemId = found.data.item.id;

  // Owner posts the matching lost item -> both get notified
  const lost = await call('/items', {
    method: 'POST',
    token: owner.token,
    body: {
      type: 'lost',
      title: 'Lost black wallet',
      description: 'Black leather wallet with my student ID',
      category: 'ID / Cards',
      location: 'UB1 library',
    },
  });
  assert.equal(lost.status, 201);
  const ownerNotes = await call('/notifications', { token: owner.token });
  const finderNotes = await call('/notifications', { token: finder.token });
  assert.equal(ownerNotes.data.unread, 1);
  assert.equal(finderNotes.data.unread, 1);
  await call('/notifications/read-all', { method: 'PATCH', token: owner.token });
  assert.equal((await call('/notifications', { token: owner.token })).data.unread, 0);

  // Search and filter
  const search = await call('/items?q=wallet&type=found');
  assert.equal(search.data.items.length, 1);
  assert.equal(search.data.items[0].title, 'Black leather wallet');
  assert.equal((await call('/items?category=Keys')).data.items.length, 0);
  assert.equal(JSON.stringify(search.data).includes('@'), false, 'no email addresses in public lists');

  // Contact is locked behind sign-in and an approved claim
  assert.equal((await call(`/items/${itemId}/contact`)).status, 401);
  const locked = await call(`/items/${itemId}/contact`, { token: owner.token });
  assert.equal(locked.status, 403);
  assert.equal(locked.data.needsClaim, true);
  assert.equal(locked.data.question, 'Which name is on the ID?');

  // Only the finder can see or decide claims
  const claim = await call(`/items/${itemId}/claims`, { method: 'POST', token: owner.token, body: { answer: 'Owner' } });
  assert.equal(claim.status, 201);
  assert.equal((await call(`/items/${itemId}/claims`, { token: owner.token })).status, 403);
  const review = await call(`/items/${itemId}/claims`, { token: finder.token });
  assert.equal(review.data.claims.length, 1);
  assert.equal(review.data.claims[0].answer, 'Owner');

  const stillLocked = await call(`/items/${itemId}/contact`, { token: owner.token });
  assert.equal(stillLocked.status, 403, 'pending claim does not unlock contact');

  const selfApprove = await call(`/items/${itemId}/claims/${claim.data.claim.id}`, {
    method: 'PATCH',
    token: owner.token,
    body: { status: 'approved' },
  });
  assert.equal(selfApprove.status, 403);

  const approve = await call(`/items/${itemId}/claims/${claim.data.claim.id}`, {
    method: 'PATCH',
    token: finder.token,
    body: { status: 'approved' },
  });
  assert.equal(approve.status, 200);

  const unlocked = await call(`/items/${itemId}/contact`, { token: owner.token });
  assert.equal(unlocked.status, 200);
  assert.equal(unlocked.data.email, 'finder@g.bracu.ac.bd');

  // Only the reporter can resolve or delete
  assert.equal((await call(`/items/${itemId}/resolve`, { method: 'PATCH', token: owner.token })).status, 403);
  assert.equal((await call(`/items/${itemId}/resolve`, { method: 'PATCH', token: finder.token })).status, 200);
  assert.equal((await call('/items')).data.items.length, 1, 'resolved items drop out of the default list');
  assert.equal((await call(`/items/${itemId}`, { method: 'DELETE', token: owner.token })).status, 403);
  assert.equal((await call(`/items/${itemId}`, { method: 'DELETE', token: finder.token })).status, 204);
});

// A found item with a question, and one claim on it from `owner`.
async function claimedItem(finder, owner, reward) {
  const item = await call('/items', {
    method: 'POST',
    token: finder.token,
    body: {
      type: 'found',
      title: 'Blue water bottle',
      description: 'Steel bottle with stickers',
      category: 'Other',
      location: 'Cafeteria',
      verificationQuestion: 'Which sticker is on it?',
    },
  });
  const id = item.data.item.id;
  const claim = await call(`/items/${id}/claims`, {
    method: 'POST',
    token: owner.token,
    body: { answer: 'A cat', reward },
  });
  const decide = (status) =>
    call(`/items/${id}/claims/${claim.data.claim.id}`, { method: 'PATCH', token: finder.token, body: { status } });
  return { id, decide };
}

const points = async (student) => (await call('/auth/me', { token: student.token })).data.user.points;

test('rewards: finder earns points once, only when the approved owner confirms', { timeout: 120000 }, async () => {
  const finder = await newStudent('Rina', 'rina@g.bracu.ac.bd');
  const owner = await newStudent('Omar', 'omar@g.bracu.ac.bd');
  const stranger = await newStudent('Sam', 'sam@g.bracu.ac.bd');
  assert.equal(await points(finder), 0);

  const { id, decide } = await claimedItem(finder, owner, '  Coffee on me  ');
  const received = (student) => call(`/items/${id}/received`, { method: 'POST', token: student.token });

  assert.equal((await call(`/items/${id}/received`, { method: 'POST' })).status, 401);
  assert.equal((await received(owner)).status, 403, 'pending claim cannot confirm');
  assert.equal((await decide('approved')).status, 200);
  assert.equal(await points(finder), 0, 'approval alone gives nothing');
  assert.equal((await received(finder)).status, 403, 'finder cannot award themselves');
  assert.equal((await received(stranger)).status, 403, 'only the approved claimant can confirm');

  const seen = await call(`/items/${id}/claims`, { token: finder.token });
  assert.equal(seen.data.claims[0].reward, 'Coffee on me');
  assert.equal(JSON.stringify((await call(`/items/${id}`)).data).includes('Coffee'), false, 'claim reward is private');

  // Two confirmations at the same moment still award only once
  const results = await Promise.all([received(owner), received(owner)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal((await received(owner)).status, 409);
  assert.equal(await points(finder), 10);
  assert.equal(await points(owner), 0);

  const after = (await call(`/items/${id}`)).data.item;
  assert.equal(after.status, 'resolved');
  assert.equal(after.returned, true);
  assert.equal(after.reporter.points, 10);
  const note = (await call('/notifications', { token: finder.token })).data.notifications[0];
  assert.match(note.message, /earned 10 points.*Coffee on me/);

  // The claim is settled: no rejecting it or claiming again
  assert.equal((await decide('rejected')).status, 409);
  const again = await call(`/items/${id}/claims`, { method: 'POST', token: stranger.token, body: { answer: 'A dog' } });
  assert.equal(again.status, 409);

  // Points survive the post being deleted, and add up across returns
  assert.equal((await call(`/items/${id}`, { method: 'DELETE', token: finder.token })).status, 204);
  assert.equal(await points(finder), 10);
  const second = await claimedItem(finder, owner);
  await second.decide('approved');
  await call(`/items/${second.id}/resolve`, { method: 'PATCH', token: finder.token });
  const late = await call(`/items/${second.id}/received`, { method: 'POST', token: owner.token });
  assert.equal(late.status, 201, 'owner can still confirm after the finder marked it resolved');
  assert.equal(await points(finder), 20);
});

test('leaderboard: signed-in only, names and points, no emails', { timeout: 120000 }, async () => {
  assert.equal((await call('/leaderboard')).status, 401);
  const viewer = await newStudent('Vera', 'vera@g.bracu.ac.bd');
  const res = await call('/leaderboard', { token: viewer.token });
  assert.equal(res.status, 200);
  // Rina earned 20 points in the rewards test above
  assert.deepEqual(res.data.leaders, [{ name: 'Rina', points: 20, returns: 2, isMe: false }]);
  assert.equal(JSON.stringify(res.data).includes('@'), false);

  // The person who runs the site is left out
  const rina = await User.findOne({ name: 'Rina' });
  process.env.ADMIN_EMAILS = rina.email;
  assert.deepEqual((await call('/leaderboard', { token: viewer.token })).data.leaders, []);
  delete process.env.ADMIN_EMAILS;
});

test('rewards: a lost post can show an offered reward, a found post cannot', { timeout: 120000 }, async () => {
  const user = await newStudent('Lila', 'lila@g.bracu.ac.bd');
  const post = (type) =>
    call('/items', {
      method: 'POST',
      token: user.token,
      body: { type, title: 'Red umbrella', description: 'Folding umbrella', category: 'Other', location: 'Gate', reward: ' Snacks ' },
    });
  assert.equal((await post('lost')).data.item.reward, 'Snacks');
  assert.equal((await post('found')).data.item.reward, undefined);
});

test('bad or expired verification links are rejected', async () => {
  assert.equal((await call('/auth/verify?token=nope')).status, 400);
  assert.equal((await call('/auth/verify')).status, 400);
});

test('collection details are only shown to those allowed to see the contact', { timeout: 120000 }, async () => {
  const finder = await newStudent('Keeper', 'keeper@g.bracu.ac.bd');
  const owner = await newStudent('Loser', 'loser@g.bracu.ac.bd');
  const { id, decide } = await claimedItem(finder, owner);
  const save = (who, pickup, extra) =>
    call(`/items/${id}/contact`, { method: 'PATCH', token: who.token, body: { pickup, ...extra } });

  assert.equal((await save(owner, 'x')).status, 403, 'only the reporter can edit');
  assert.equal((await save(finder, 'Front desk, 2-4 pm')).status, 200);
  assert.equal(JSON.stringify((await call(`/items/${id}`)).data).includes('Front desk'), false);
  assert.equal(JSON.stringify((await call('/items')).data).includes('Front desk'), false);
  assert.equal((await call(`/items/${id}/contact`, { token: owner.token })).status, 403);

  for (const bad of [{ social: 'javascript:alert(1)' }, { social: 'not a link' }, { phone: 'call me' }]) {
    assert.equal((await save(finder, 'x', bad)).status, 400, JSON.stringify(bad));
  }
  const good = { phone: '+880 1700-000000', social: 'facebook.com/test.finder' };
  assert.equal((await save(finder, 'Front desk, 2-4 pm', good)).status, 200);

  await decide('approved');
  const seen = (await call(`/items/${id}/contact`, { token: owner.token })).data;
  assert.equal(seen.pickup, 'Front desk, 2-4 pm');
  assert.equal(seen.phone, '+880 1700-000000');
  assert.equal(seen.social, 'https://facebook.com/test.finder');
});

test('unclaimed found items go to the official desk after the time limit', { timeout: 120000 }, async () => {
  const finder = await newStudent('Holder', 'holder@g.bracu.ac.bd');
  const owner = await newStudent('Late', 'late@g.bracu.ac.bd');
  const made = await call('/items', {
    method: 'POST',
    token: finder.token,
    body: {
      type: 'found',
      title: 'Green notebook',
      description: 'A5 notebook with lecture notes',
      category: 'Other',
      location: 'UB2',
      verificationQuestion: 'What is on page one?',
      claimBy: new Date(Date.now() + 86400000).toISOString(),
      claimPlace: 'UB2 ground floor',
    },
  });
  const id = made.data.item.id;
  assert.equal(made.data.item.claimPlace, 'UB2 ground floor');
  assert.ok(Math.abs(new Date(made.data.item.claimBy) - Date.now() - 86400000) < 60000);

  for (const claimBy of [new Date(Date.now() - 1000).toISOString(), new Date(Date.now() + 3 * 86400000).toISOString(), 'soon']) {
    const bad = await call('/items', {
      method: 'POST',
      token: finder.token,
      body: { type: 'found', title: 'Pen', description: 'A blue pen', category: 'Other', location: 'UB2', claimBy },
    });
    assert.equal(bad.status, 400, claimBy);
  }

  const handover = (who) => call(`/items/${id}/handover`, { method: 'PATCH', token: who.token });
  assert.equal((await handover(finder)).status, 409, 'not before the deadline');

  await Item.updateOne({ _id: id }, { claimBy: new Date(Date.now() - 1000) });
  assert.equal((await call(`/items/${id}`)).data.item.unclaimed, true);
  const late = await call(`/items/${id}/claims`, { method: 'POST', token: owner.token, body: { answer: 'A map' } });
  assert.equal(late.status, 409);
  assert.equal((await handover(owner)).status, 403);
  assert.equal((await handover(finder)).status, 200);
  assert.ok((await call(`/items/${id}`)).data.item.handedOverAt);
});

test('a claim made in time stops the handover', { timeout: 120000 }, async () => {
  const finder = await newStudent('Holder Two', 'holder2@g.bracu.ac.bd');
  const owner = await newStudent('On Time', 'ontime@g.bracu.ac.bd');
  const { id } = await claimedItem(finder, owner);
  await Item.updateOne({ _id: id }, { claimBy: new Date(Date.now() - 1000) });
  assert.equal((await call(`/items/${id}`)).data.item.unclaimed, false);
  assert.equal((await call(`/items/${id}/handover`, { method: 'PATCH', token: finder.token })).status, 409);
});

test('forgotten password: emailed link works once and ends old sessions', { timeout: 120000 }, async () => {
  const email = 'forgetful@g.bracu.ac.bd';
  const student = await newStudent('Forgetful', email);
  const forgot = (address) => call('/auth/forgot', { method: 'POST', body: { email: address } });
  const reset = (token, password) => call('/auth/reset', { method: 'POST', body: { token, password } });
  const login = (password) => call('/auth/login', { method: 'POST', body: { email, password } });
  const lastToken = () => outbox.at(-1).text.match(/\/reset\?token=(\w+)/)[1];

  // An unknown address gets the same answer, and no email
  const before = outbox.length;
  const unknown = await forgot('nobody@g.bracu.ac.bd');
  assert.equal(outbox.length, before);
  const known = await forgot(email.toUpperCase());
  assert.equal(known.status, 200);
  assert.deepEqual(known.data, unknown.data);
  assert.equal(outbox.length, before + 1);
  assert.equal(outbox.at(-1).to, email);
  const token = lastToken();

  // Bad attempts change nothing and do not use up the link
  assert.equal((await reset(token, 'short')).status, 400);
  assert.equal((await reset('wrong', 'new-password-1')).status, 400);
  assert.equal((await reset(undefined, 'new-password-1')).status, 400);
  assert.equal((await login('password123')).status, 200);

  // A session from before the reset
  const { sub } = jwt.decode(student.token);
  const oldSession = jwt.sign({ sub, iat: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
  assert.equal((await call('/auth/me', { token: oldSession })).status, 200);

  assert.equal((await reset(token, 'new-password-1')).status, 200);
  assert.equal((await login('password123')).status, 401, 'the old password stops working');
  const fresh = await login('new-password-1');
  assert.equal(fresh.status, 200);
  assert.equal((await call('/auth/me', { token: fresh.data.token })).status, 200);
  assert.equal((await call('/auth/me', { token: oldSession })).status, 401);
  assert.equal((await call('/items/mine', { token: oldSession })).status, 401);
  assert.equal((await reset(token, 'new-password-2')).status, 400, 'a link works once');

  // Expired links are refused
  await forgot(email);
  const expired = lastToken();
  await User.updateOne({ email }, { resetExpires: new Date(Date.now() - 1000) });
  assert.equal((await reset(expired, 'new-password-2')).status, 400);
});

test('forgotten password: resetting also verifies an unverified account', { timeout: 120000 }, async () => {
  const email = 'unverified@g.bracu.ac.bd';
  await call('/auth/register', { method: 'POST', body: { name: 'Unverified', email, password: 'password123' } });
  await call('/auth/forgot', { method: 'POST', body: { email } });
  const token = outbox.at(-1).text.match(/\/reset\?token=(\w+)/)[1];
  assert.equal((await call('/auth/reset', { method: 'POST', body: { token, password: 'new-password-1' } })).status, 200);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email, password: 'new-password-1' } })).status, 200);
});

test('reviews: one each, private by default, shown after five', { timeout: 120000 }, async () => {
  visitorAddress = '192.0.2.2';
  process.env.ADMIN_EMAILS = 'Boss@g.bracu.ac.bd';
  const students = [];
  for (const name of ['Boss Admin', 'Asha Khan', 'Babu Roy', 'Chaya Das', 'Dipu Sen']) {
    students.push(await newStudent(name, `${name.split(' ')[0].toLowerCase()}@g.bracu.ac.bd`));
  }
  const [boss, asha, babu, chaya, dipu] = students.map((s) => s.token);
  const rate = (token, body) => call('/reviews/mine', { method: 'PUT', token, body });
  const home = async () => (await call('/reviews')).data;

  assert.equal((await rate(undefined, { stars: 5 })).status, 401);
  for (const stars of [0, 6, 4.5, '5', undefined]) assert.equal((await rate(asha, { stars })).status, 400);
  assert.equal((await rate(asha, { stars: 5, comment: 'x'.repeat(501) })).status, 400);
  assert.equal((await call('/reviews/mine', { token: asha })).data.review, null);

  await rate(asha, { stars: 5, comment: 'Got my ID back', showPublicly: true });
  await rate(babu, { stars: 1, comment: 'Too slow', showPublicly: true });
  await rate(chaya, { stars: 4, comment: 'secret thought' });
  await rate(dipu, { stars: 2 });
  // Rating again edits the same review
  await rate(dipu, { stars: 3 });
  assert.deepEqual(await home(), { summary: null, comments: [] }, 'nothing is shown with four reviews');

  await rate(boss, { stars: 5 });
  const shown = await home();
  assert.deepEqual(shown.summary, { count: 5, average: 3.6 });
  assert.deepEqual(
    shown.comments.map((c) => [c.name, c.stars, c.comment]),
    [['Babu', 1, 'Too slow'], ['Asha', 5, 'Got my ID back']],
    'low ratings are shown too, with first names only',
  );
  assert.equal(JSON.stringify(shown).includes('secret'), false);

  // Only an admin can read private comments or hide one
  assert.equal((await call('/auth/me', { token: boss })).data.user.isAdmin, true);
  assert.equal((await call('/auth/me', { token: asha })).data.user.isAdmin, false);
  assert.equal((await call('/reviews/all', { token: asha })).status, 403);
  const all = await call('/reviews/all', { token: boss });
  assert.equal(all.data.reviews.length, 5);
  assert.ok(all.data.reviews.some((r) => r.comment === 'secret thought'));

  const id = shown.comments[0].id;
  const hide = (token) => call(`/reviews/${id}`, { method: 'PATCH', token, body: { hidden: true } });
  assert.equal((await hide(asha)).status, 403);
  assert.equal((await hide(boss)).status, 200);
  await rate(babu, { stars: 1, comment: 'Edited', showPublicly: true });
  const after = await home();
  assert.deepEqual(after.comments.map((c) => c.name), ['Asha'], 'editing does not undo hiding');
  assert.equal(after.summary.average, 3.6, 'a hidden comment still counts in the average');

  // Taking back permission removes the comment
  await rate(asha, { stars: 5, comment: 'Got my ID back', showPublicly: false });
  assert.deepEqual((await home()).comments, []);
  delete process.env.ADMIN_EMAILS;
});
