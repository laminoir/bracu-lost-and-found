import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashToken, makeVerificationToken } from '../src/tokens.js';

test('the stored hash matches the emailed token and is not the token itself', () => {
  const { token, hash, expires } = makeVerificationToken();
  assert.equal(hashToken(token), hash);
  assert.notEqual(token, hash);
  assert.ok(expires > new Date());
});

test('tokens are unique and a different token has a different hash', () => {
  const a = makeVerificationToken();
  const b = makeVerificationToken();
  assert.notEqual(a.token, b.token);
  assert.notEqual(hashToken(b.token), a.hash);
});
