export const CATEGORIES = [
  'ID / Cards',
  'Electronics',
  'Books & Notes',
  'Bags',
  'Clothing',
  'Keys',
  'Other',
];

export const ITEM_TYPES = ['lost', 'found'];

// Only BRAC University addresses may register.
export function isBracuEmail(email) {
  if (typeof email !== 'string') return false;
  return /^[^\s@]+@(g\.)?bracu\.ac\.bd$/i.test(email.trim());
}

export const PASSWORD_RULE = 'Password must be at least 8 characters.';
export const isValidPassword = (password) => typeof password === 'string' && password.length >= 8;

export function validateRegistration({ name, email, password } = {}) {
  const errors = [];
  if (typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Name must be at least 2 characters.');
  }
  if (!isBracuEmail(email)) {
    errors.push('Use your BRACU email (@bracu.ac.bd or @g.bracu.ac.bd).');
  }
  if (!isValidPassword(password)) errors.push(PASSWORD_RULE);
  return errors;
}

export function validateItem({ type, title, description, category, location, date } = {}) {
  const errors = [];
  if (!ITEM_TYPES.includes(type)) errors.push('Type must be "lost" or "found".');
  if (typeof title !== 'string' || title.trim().length < 3) {
    errors.push('Title must be at least 3 characters.');
  }
  if (typeof description !== 'string' || description.trim().length < 5) {
    errors.push('Description must be at least 5 characters.');
  }
  if (!CATEGORIES.includes(category)) errors.push('Pick a valid category.');
  if (typeof location !== 'string' || location.trim().length < 2) {
    errors.push('Location is required.');
  }
  if (date !== undefined && Number.isNaN(Date.parse(date))) {
    errors.push('Date is not valid.');
  }
  return errors;
}

export function validateReview({ stars, comment, showPublicly } = {}) {
  const errors = [];
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) errors.push('Choose from 1 to 5 stars.');
  const text = typeof comment === 'string' ? comment.trim() : '';
  if (text.length > 500) errors.push('Keep your comment under 500 characters.');
  return { errors, values: { stars, comment: text, showPublicly: showPublicly === true } };
}

// Optional contact details on a post. Only http(s) links are accepted, because
// the link is shown as something other students can click.
export function cleanContact(body = {}) {
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  const phone = text(body.phone);
  let social = text(body.social);
  const pickup = text(body.pickup).slice(0, 300);
  const errors = [];

  if (phone && !(/^\+?[\d\s\-()]{7,20}$/.test(phone) && phone.replace(/\D/g, '').length >= 7)) {
    errors.push('Enter a valid phone number.');
  }
  if (social) {
    if (!/^https?:\/\//i.test(social)) social = `https://${social}`;
    let url = null;
    try {
      url = new URL(social);
    } catch {
      // Reported below.
    }
    if (!url || !url.hostname.includes('.') || url.username || url.password || social.length > 200) {
      errors.push('Enter a valid social media link, like facebook.com/your.name.');
    } else {
      social = url.href;
    }
  }
  return {
    errors,
    values: { phone: phone || undefined, social: social || undefined, pickup: pickup || undefined },
  };
}
