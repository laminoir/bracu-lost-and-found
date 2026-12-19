import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { perEmail, perVisitor } from '../src/middleware/limits.js';

test('limits repeated requests per email and per visitor', async (t) => {
  const app = express();
  app.use(express.json());
  app.post('/resend', perEmail, (_req, res) => res.json({}));
  app.post('/register', perVisitor, (_req, res) => res.json({}));
  const server = app.listen(0);
  t.after(() => server.close());
  const post = (path, email, ip) =>
    fetch(`http://localhost:${server.address().port}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(ip && { 'CF-Connecting-IP': ip }) },
      body: JSON.stringify({ email }),
    });

  for (let i = 0; i < 3; i++) assert.equal((await post('/resend', 'a@g.bracu.ac.bd')).status, 200);
  const blocked = await post('/resend', ' A@G.BRACU.AC.BD ');
  assert.equal(blocked.status, 429);
  assert.match((await blocked.json()).error, /Too many/);
  assert.equal((await post('/resend', 'b@g.bracu.ac.bd')).status, 200);

  for (let i = 0; i < 30; i++) assert.equal((await post('/register', 'x', '203.0.113.1')).status, 200);
  assert.equal((await post('/register', 'x', '203.0.113.1')).status, 429);
  assert.equal((await post('/register', 'x', '203.0.113.2')).status, 200);
});
