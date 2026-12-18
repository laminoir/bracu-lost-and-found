import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requireAuth, signToken } from '../src/middleware/auth.js';

process.env.JWT_SECRET = 'test-secret';

function run(headers) {
  const req = { headers };
  const res = {
    code: 200,
    status(c) {
      this.code = c;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let nextCalled = false;
  requireAuth(req, res, () => {
    nextCalled = true;
  });
  return { req, res, nextCalled };
}

test('rejects a request without a token', () => {
  const { res, nextCalled } = run({});
  assert.equal(res.code, 401);
  assert.equal(nextCalled, false);
});

test('rejects a bad token', () => {
  const { res } = run({ authorization: 'Bearer nonsense' });
  assert.equal(res.code, 401);
});

test('accepts a valid token and sets userId', () => {
  const token = signToken('abc123');
  const { req, nextCalled } = run({ authorization: `Bearer ${token}` });
  assert.equal(nextCalled, true);
  assert.equal(req.userId, 'abc123');
});
