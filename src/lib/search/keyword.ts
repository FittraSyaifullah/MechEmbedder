export function keywordScore(query: string, content: string): number {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9._-]+/i)
    .map((term) => term.trim())
    .filter((term) => term.length > 1);

  if (terms.length === 0) return 0;

  const haystack = content.toLowerCase();
  let hits = 0;

  for (const term of terms) {
    if (haystack.includes(term)) hits += 1;
  }

  return hits / terms.length;
}
