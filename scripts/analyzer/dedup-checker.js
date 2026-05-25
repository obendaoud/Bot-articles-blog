export function isDuplicate(newTitle, existingTitles, threshold = 0.6) {
  const newWords = tokenize(newTitle);
  for (const existing of existingTitles) {
    const existingWords = tokenize(existing);
    const similarity = jaccardSimilarity(newWords, existingWords);
    if (similarity >= threshold) return true;
  }
  return false;
}

export function filterDuplicates(items, existingTitles, threshold = 0.6) {
  return items.filter(item => !isDuplicate(item.title, existingTitles, threshold));
}

function tokenize(text) {
  return new Set(
    text.toLowerCase()
      .replace(/[^a-z0-9àâäéèêëïîôùûüÿçœæ\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2)
  );
}

function jaccardSimilarity(setA, setB) {
  const intersection = new Set([...setA].filter(x => setB.has(x)));
  const union = new Set([...setA, ...setB]);
  return union.size === 0 ? 0 : intersection.size / union.size;
}
