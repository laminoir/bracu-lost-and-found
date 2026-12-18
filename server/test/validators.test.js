import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBracuEmail, validateRegistration, validateItem } from '../src/validators.js';

test('accepts BRACU student and staff emails', () => {
  assert.equal(isBracuEmail('lamia@g.bracu.ac.bd'), true);
  assert.equal(isBracuEmail('teacher@bracu.ac.bd'), true);
  assert.equal(isBracuEmail('  Lamia@G.BRACU.AC.BD '), true);
});

test('rejects non-BRACU and malformed emails', () => {
  assert.equal(isBracuEmail('me@gmail.com'), false);
  assert.equal(isBracuEmail('me@bracu.ac.bd.evil.com'), false);
  assert.equal(isBracuEmail('me@@bracu.ac.bd'), false);
  assert.equal(isBracuEmail(undefined), false);
});

test('registration needs name, BRACU email and 8+ char password', () => {
  assert.deepEqual(
    validateRegistration({ name: 'Lamia', email: 'l@g.bracu.ac.bd', password: 'longenough' }),
    [],
  );
  assert.equal(validateRegistration({ name: 'L', email: 'x@gmail.com', password: 'short' }).length, 3);
  assert.equal(validateRegistration().length, 3);
});

test('item validation checks type, category and required text', () => {
  const ok = {
    type: 'lost',
    title: 'Black wallet',
    description: 'Black leather wallet with student ID',
    category: 'ID / Cards',
    location: 'UB1 library',
  };
  assert.deepEqual(validateItem(ok), []);
  assert.ok(validateItem({ ...ok, type: 'stolen' }).length > 0);
  assert.ok(validateItem({ ...ok, category: 'Pets' }).length > 0);
  assert.ok(validateItem({ ...ok, date: 'not-a-date' }).length > 0);
  assert.ok(validateItem({}).length >= 5);
});
