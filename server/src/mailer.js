// Development mailer: prints the email to the server console.
// Swap this one function for nodemailer (or any provider) to send real email.
export async function sendMail({ to, subject, text }) {
  console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n${text}\n--- end email ---\n`);
}
