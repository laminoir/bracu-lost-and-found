const STOP = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'with', 'my', 'is', 'it', 'to', 'for', 'i', 'was', 'found', 'lost',
]);

export function tokenize(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 1 && !STOP.has(w)),
  );
}

// 0..1 similarity between a lost and a found post. Different type and the
// same category are required; the rest is word overlap (Jaccard).
export function scoreMatch(a, b) {
  if (!a || !b || a.type === b.type || a.category !== b.category) return 0;
  const wa = tokenize(`${a.title} ${a.description} ${a.location}`);
  const wb = tokenize(`${b.title} ${b.description} ${b.location}`);
  if (!wa.size || !wb.size) return 0;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared += 1;
  return shared / (wa.size + wb.size - shared);
}

export const MATCH_THRESHOLD = 0.2;
