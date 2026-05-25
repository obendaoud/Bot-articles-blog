export function generateBrief(topItem, allItems, nicheConfig) {
  const angle = detectAngle(topItem);
  const supportingSources = allItems
    .filter(item => item !== topItem)
    .slice(0, 4)
    .map(item => ({ title: item.title, url: item.url, source: item.source }));

  return {
    title: topItem.title,
    angle,
    keywords: extractKeywords(topItem, nicheConfig.keywords || []),
    sources: [
      { title: topItem.title, url: topItem.url, source: topItem.source },
      ...supportingSources,
    ],
    outline: buildOutline(angle, topItem),
    wordCount: {
      min: nicheConfig.writer?.word_count_min || 1200,
      max: nicheConfig.writer?.word_count_max || 1800,
    },
    tone: nicheConfig.writer?.tone || 'accessible',
    persona: nicheConfig.writer?.persona || '',
  };
}

export function detectAngle(item) {
  if (item.isLeak) return 'leak_analysis';
  const titleLower = item.title.toLowerCase();
  if (titleLower.includes('guide') || titleLower.includes('review')) return 'guide';
  if (titleLower.includes('invest') || titleLower.includes('price') || titleLower.includes('market')) return 'market_analysis';
  if (titleLower.includes('tournament') || titleLower.includes('meta') || titleLower.includes('deck')) return 'meta_strategy';
  return 'news';
}

export function extractKeywords(item, nicheKeywords) {
  const titleLower = item.title.toLowerCase();
  const matched = nicheKeywords.filter(kw => titleLower.includes(kw.toLowerCase()));
  const titleWords = item.title.split(/\s+/).filter(w => w.length > 4);
  return [...new Set([...matched, ...titleWords.slice(0, 3)])];
}

function buildOutline(angle, item) {
  switch (angle) {
    case 'leak_analysis':
      return [
        'Introduction : la leak et son contexte',
        'Analyse des cartes reveles',
        'Impact potentiel sur le meta',
        'Predictions de valeur marchande',
        'Conclusion : faut-il investir ?',
      ];
    case 'guide':
      return [
        'Introduction',
        'Les points cles a retenir',
        'Analyse detaillee',
        'Conseils pratiques',
        'Conclusion',
      ];
    case 'market_analysis':
      return [
        'Situation actuelle du marche',
        'Analyse des tendances',
        'Les cartes/produits a surveiller',
        'Perspectives et predictions',
      ];
    default:
      return [
        'Introduction',
        'Les faits',
        'Analyse et implications',
        'Ce que ca signifie pour les joueurs/collectionneurs',
      ];
  }
}
