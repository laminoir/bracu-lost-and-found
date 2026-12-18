// Development mailer: prints the email to the server console.
// Replace the default transport with nodemailer (or any provider) to send real email.
const consoleTransport = async ({ to, subject, text }) => {
  console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n${text}\n--- end email ---\n`);
};

let transport = consoleTransport;

// Tests (or production setup) can swap the transport.
export function setTransport(fn) {
  transport = fn || consoleTransport;
}

export const sendMail = (message) => transport(message);
