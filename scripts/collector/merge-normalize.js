export function mergeSourceItems(sourceArrays) {
  return sourceArrays.flat();
}

export function deduplicateByUrl(items) {
  const byUrl = new Map();
  for (const item of items) {
    const existing = byUrl.get(item.url);
    if (!existing || item.score > existing.score) {
      byUrl.set(item.url, item);
    }
  }
  return Array.from(byUrl.values());
}

export function ensureMinSources(items, minSources) {
  const distinctSources = new Set(items.map(i => i.source));
  if (distinctSources.size < minSources) {
    throw new Error(
      `Not enough distinct sources: got ${distinctSources.size}, need ${minSources}`
    );
  }
  return items;
}

export function sortByRelevance(items) {
  return [...items].sort((a, b) => {
    if (a.isLeak && !b.isLeak) return -1;
    if (!a.isLeak && b.isLeak) return 1;
    return b.score - a.score;
  });
}
