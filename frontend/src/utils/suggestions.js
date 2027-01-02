export function collectSuggestions(items, extractors) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (!item) continue;
    for (const fn of extractors) {
      const val = fn(item);
      if (typeof val === 'string') {
        const trimmed = val.trim();
        if (trimmed && trimmed !== '-' && !seen.has(trimmed.toLowerCase())) {
          seen.add(trimmed.toLowerCase());
          out.push(trimmed);
        }
      }
    }
  }
  return out;
}
