// The people who run the site, set with ADMIN_EMAILS (comma separated).
export const adminEmails = () =>
  (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

export const isAdmin = (user) => adminEmails().includes(user?.email);
