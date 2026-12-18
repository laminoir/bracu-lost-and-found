import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MATCH_THRESHOLD, scoreMatch, tokenize } from '../src/matching.js';

const lost = {
  type: 'lost',
  category: 'ID / Cards',
  title: 'Black leather wallet',
  description: 'Black wallet with my student ID inside',
  location: 'UB1 library',
};

test('tokenize drops stop words and short tokens', () => {
  const t = tokenize('The Black wallet, in UB1!');
  assert.ok(t.has('black') && t.has('wallet') && t.has('ub1'));
  assert.ok(!t.has('the') && !t.has('in'));
});

test('a similar found post in the same category matches', () => {
  const found = {
    type: 'found',
    category: 'ID / Cards',
    title: 'Black wallet',
    description: 'Found a black leather wallet with a student ID near the library',
    location: 'UB1 library',
  };
  assert.ok(scoreMatch(lost, found) >= MATCH_THRESHOLD);
});

test('different category, same type, or unrelated words do not match', () => {
  const base = { type: 'found', category: 'ID / Cards', title: 'Black wallet', description: 'leather wallet', location: 'UB1' };
  assert.equal(scoreMatch(lost, { ...base, category: 'Keys' }), 0);
  assert.equal(scoreMatch(lost, { ...base, type: 'lost' }), 0);
  const unrelated = { type: 'found', category: 'ID / Cards', title: 'Umbrella', description: 'red umbrella', location: 'canteen' };
  assert.ok(scoreMatch(lost, unrelated) < MATCH_THRESHOLD);
});
