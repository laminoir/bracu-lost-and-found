import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { setTransport } from '../src/mailer.js';

process.env.JWT_SECRET = 'integration-secret';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

let mongod;
let server;
let base;
const outbox = [];

async function call(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json();
  return { status: res.status, data };
}

// Register, read the emailed link, verify, sign in. Returns { token, user }.
async function newStudent(name, email) {
  const reg = await call('/auth/register', { method: 'POST', body: { name, email, password: 'password123' } });
  assert.equal(reg.status, 201);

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

test('bad or expired verification links are rejected', async () => {
  assert.equal((await call('/auth/verify?token=nope')).status, 400);
  assert.equal((await call('/auth/verify')).status, 400);
});
