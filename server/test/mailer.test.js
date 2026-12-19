import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendMail } from '../src/mailer.js';

const message = { to: 'a@g.bracu.ac.bd', subject: 'Verify', text: 'link' };

test('sends through the Gmail relay when configured, and reports a refusal', async (t) => {
  process.env.GMAIL_RELAY_URL = 'https://script.example/exec';
  process.env.GMAIL_RELAY_SECRET = 'test-secret';
  t.after(() => {
    delete process.env.GMAIL_RELAY_URL;
    delete process.env.GMAIL_RELAY_SECRET;
  });
  const fake = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  await sendMail(message);
  const [url, options] = fake.mock.calls[0].arguments;
  assert.equal(url, 'https://script.example/exec');
  assert.deepEqual(JSON.parse(options.body), { secret: 'test-secret', ...message });

  fake.mock.mockImplementation(async () => Response.json({ ok: false }));
  await assert.rejects(sendMail(message), /not sent/);
  fake.mock.mockImplementation(async () => new Response('<html>sign in</html>'));
  await assert.rejects(sendMail(message), /not sent/);
});

test('prints to the console when email is not configured', async (t) => {
  const fake = t.mock.method(globalThis, 'fetch', async () => Response.json({ ok: true }));
  const log = t.mock.method(console, 'log', () => {});
  await sendMail(message);
  assert.equal(fake.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 1);
});
