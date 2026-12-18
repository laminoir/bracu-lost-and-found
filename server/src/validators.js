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

export function validateRegistration({ name, email, password } = {}) {
  const errors = [];
  if (typeof name !== 'string' || name.trim().length < 2) {
    errors.push('Name must be at least 2 characters.');
  }
  if (!isBracuEmail(email)) {
    errors.push('Use your BRACU email (@bracu.ac.bd or @g.bracu.ac.bd).');
  }
  if (typeof password !== 'string' || password.length < 8) {
    errors.push('Password must be at least 8 characters.');
  }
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
