import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendMail } from '../src/mailer.js';

const message = { to: 'a@g.bracu.ac.bd', subject: 'Verify', text: 'link' };

test('sends through Brevo when configured, and reports a refusal', async (t) => {
  process.env.BREVO_API_KEY = 'test-key';
  process.env.MAIL_FROM = 'sender@example.com';
  t.after(() => {
    delete process.env.BREVO_API_KEY;
    delete process.env.MAIL_FROM;
  });
  const fake = t.mock.method(globalThis, 'fetch', async () => ({ ok: true, status: 201 }));
  await sendMail(message);
  const [url, options] = fake.mock.calls[0].arguments;
  assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
  assert.equal(options.headers['api-key'], 'test-key');
  assert.deepEqual(JSON.parse(options.body).to, [{ email: message.to }]);

  fake.mock.mockImplementation(async () => ({ ok: false, status: 401 }));
  await assert.rejects(sendMail(message), /401/);
});

test('prints to the console when email is not configured', async (t) => {
  const fake = t.mock.method(globalThis, 'fetch', async () => ({ ok: true }));
  const log = t.mock.method(console, 'log', () => {});
  await sendMail(message);
  assert.equal(fake.mock.callCount(), 0);
  assert.equal(log.mock.callCount(), 1);
});
