// The people who run the site, set with ADMIN_EMAILS (comma separated).
export const isAdmin = (user) =>
  (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
    .includes(user?.email);
