// Sends from a Gmail account through a small Google Apps Script (gmail-relay.gs)
// when GMAIL_RELAY_URL and GMAIL_RELAY_SECRET are set. It goes over HTTPS
// because free hosts often block SMTP ports.
// Without them, the email is printed to the server console for development.
const consoleTransport = async ({ to, subject, text }) => {
  console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n${text}\n--- end email ---\n`);
};

const gmailTransport = async ({ to, subject, text }) => {
  const res = await fetch(process.env.GMAIL_RELAY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: process.env.GMAIL_RELAY_SECRET, to, subject, text }),
  });
  // The script answers 200 even when it refuses, so the body is what counts.
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.ok) throw new Error(`Email was not sent (relay answered ${res.status}).`);
};

// Read the settings at send time, so they are picked up after .env has loaded.
const defaultTransport = (message) =>
  (process.env.GMAIL_RELAY_URL && process.env.GMAIL_RELAY_SECRET ? gmailTransport : consoleTransport)(message);

let transport = defaultTransport;

// Tests can swap the transport.
export function setTransport(fn) {
  transport = fn || defaultTransport;
}

export const sendMail = (message) => transport(message);
