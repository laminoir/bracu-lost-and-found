// Sends through Brevo's HTTPS API when BREVO_API_KEY and MAIL_FROM are set.
// (HTTPS rather than SMTP, because free hosts often block SMTP ports.)
// Without them, the email is printed to the server console for development.
const consoleTransport = async ({ to, subject, text }) => {
  console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n${text}\n--- end email ---\n`);
};

const brevoTransport = async ({ to, subject, text }) => {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: { name: 'BRACU Lost & Found', email: process.env.MAIL_FROM },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
  });
  if (!res.ok) throw new Error(`Email was not sent (Brevo answered ${res.status}).`);
};

// Read the settings at send time, so they are picked up after .env has loaded.
const defaultTransport = (message) =>
  (process.env.BREVO_API_KEY && process.env.MAIL_FROM ? brevoTransport : consoleTransport)(message);

let transport = defaultTransport;

// Tests can swap the transport.
export function setTransport(fn) {
  transport = fn || defaultTransport;
}

export const sendMail = (message) => transport(message);
