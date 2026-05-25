export function scoreItem(item, nicheKeywords) {
  let score = item.score || 0;

  if (item.isLeak) score += 500;

  const titleLower = item.title.toLowerCase();
  const contentLower = (item.content || '').toLowerCase();

  for (const keyword of nicheKeywords) {
    const kwLower = keyword.toLowerCase();
    if (titleLower.includes(kwLower)) score += 50;
    if (contentLower.includes(kwLower)) score += 20;
  }

  const ageHours = (Date.now() - new Date(item.publishedAt).getTime()) / (1000 * 60 * 60);
  if (ageHours < 6) score += 100;
  else if (ageHours < 24) score += 50;
  else if (ageHours < 48) score += 20;

  return { ...item, seoScore: score };
}

export function rankItems(items, nicheKeywords, topN = 5) {
  return items
    .map(item => scoreItem(item, nicheKeywords))
    .sort((a, b) => b.seoScore - a.seoScore)
    .slice(0, topN);
}
