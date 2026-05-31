export function buildTopicMap(nicheConfig) {
  const niche = nicheConfig.niche?.name || 'unknown';
  const keywords = nicheConfig.niche?.keywords || [];
  const clusters = nicheConfig.niche?.topical_authority?.clusters || getDefaultClusters(niche);

  return {
    niche,
    pillar: clusters.pillar || { title: niche, keywords: keywords.slice(0, 5) },
    silos: (clusters.silos || []).map(silo => ({
      name: silo.name,
      keywords: silo.keywords || [],
      articles: silo.articles || [],
      targetCount: silo.target_count || 5,
    })),
  };
}

function getDefaultClusters(niche) {
  if (niche === 'pokemon-tcg') {
    return {
      pillar: {
        title: 'Guide Complet Pokemon TCG',
        keywords: ['Pokemon TCG', 'carte Pokemon', 'jeu de cartes Pokemon'],
      },
      silos: [
        {
          name: 'Nouvelles Extensions',
          keywords: ['nouvelle extension Pokemon', 'set Pokemon', 'spoiler Pokemon', 'leak extension'],
          target_count: 8,
        },
        {
          name: 'Investissement & Cotes',
          keywords: ['carte Pokemon rare', 'investissement Pokemon', 'cote Pokemon', 'prix carte Pokemon', 'grading Pokemon'],
          target_count: 6,
        },
        {
          name: 'Strategies & Meta',
          keywords: ['deck Pokemon TCG', 'strategie Pokemon', 'meta Pokemon', 'tournoi Pokemon'],
          target_count: 6,
        },
        {
          name: 'Guides Debutant',
          keywords: ['debuter Pokemon TCG', 'regles Pokemon', 'construire deck Pokemon', 'apprendre Pokemon TCG'],
          target_count: 4,
        },
        {
          name: 'Collection & Grading',
          keywords: ['collection Pokemon', 'carte gradee', 'PSA Pokemon', 'conservation carte'],
          target_count: 5,
        },
      ],
    };
  }

  if (niche === 'one-piece-tcg') {
    return {
      pillar: {
        title: 'Guide Complet One Piece TCG',
        keywords: ['One Piece TCG', 'carte One Piece', 'jeu de cartes One Piece'],
      },
      silos: [
        {
          name: 'Nouvelles Extensions',
          keywords: ['nouvelle extension One Piece', 'set One Piece', 'spoiler One Piece', 'OP cards'],
          target_count: 8,
        },
        {
          name: 'Marche & Valeur',
          keywords: ['carte One Piece rare', 'prix One Piece', 'cote One Piece', 'investissement One Piece'],
          target_count: 5,
        },
        {
          name: 'Decks & Strategies',
          keywords: ['deck One Piece', 'leader One Piece', 'strategie One Piece', 'meta One Piece'],
          target_count: 6,
        },
        {
          name: 'Guides Debutant',
          keywords: ['debuter One Piece TCG', 'regles One Piece', 'starter deck One Piece'],
          target_count: 4,
        },
      ],
    };
  }

  return { pillar: { title: niche, keywords: [] }, silos: [] };
}

export function suggestSilo(brief, topicMap) {
  const text = (brief.title + ' ' + brief.keywords.join(' ')).toLowerCase();
  let bestSilo = null;
  let bestScore = 0;

  for (const silo of topicMap.silos) {
    let score = 0;
    for (const kw of silo.keywords) {
      if (text.includes(kw.toLowerCase())) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestSilo = silo;
    }
  }

  return bestSilo ? { silo: bestSilo.name, confidence: Math.min(bestScore / 3, 1) } : null;
}

export function getSiloCoverage(topicMap, publishedArticles) {
  const coverage = topicMap.silos.map(silo => {
    const matched = publishedArticles.filter(article => {
      const text = (article.title + ' ' + (article.tags || []).join(' ')).toLowerCase();
      return silo.keywords.some(kw => text.includes(kw.toLowerCase()));
    });

    return {
      silo: silo.name,
      target: silo.targetCount,
      current: matched.length,
      coverage: Math.min(Math.round((matched.length / silo.targetCount) * 100), 100),
      gap: Math.max(silo.targetCount - matched.length, 0),
    };
  });

  const totalTarget = coverage.reduce((s, c) => s + c.target, 0);
  const totalCurrent = coverage.reduce((s, c) => s + c.current, 0);

  return {
    silos: coverage,
    overallCoverage: totalTarget > 0 ? Math.round((totalCurrent / totalTarget) * 100) : 0,
    prioritySilo: [...coverage].sort((a, b) => b.gap - a.gap)[0]?.silo || null,
  };
}

export function suggestNextTopics(topicMap, publishedArticles, count = 3) {
  const coverage = getSiloCoverage(topicMap, publishedArticles);
  const suggestions = [];

  for (const siloCov of coverage.silos.sort((a, b) => b.gap - a.gap)) {
    if (suggestions.length >= count) break;
    const silo = topicMap.silos.find(s => s.name === siloCov.silo);
    if (!silo || siloCov.gap <= 0) continue;

    const unusedKeywords = silo.keywords.filter(kw => {
      return !publishedArticles.some(a =>
        (a.title + ' ' + (a.tags || []).join(' ')).toLowerCase().includes(kw.toLowerCase())
      );
    });

    if (unusedKeywords.length > 0) {
      suggestions.push({
        silo: silo.name,
        suggestedKeywords: unusedKeywords.slice(0, 3),
        gap: siloCov.gap,
        priority: siloCov.gap >= 3 ? 'high' : 'medium',
      });
    }
  }

  return suggestions;
}
