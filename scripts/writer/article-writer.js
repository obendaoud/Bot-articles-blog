export function buildPrompt(brief, nicheConfig) {
  const persona = nicheConfig.writer?.persona || 'un redacteur SEO expert';
  const tone = nicheConfig.writer?.tone || 'accessible et engage';
  const wordMin = brief.wordCount?.min || 1200;
  const wordMax = brief.wordCount?.max || 1800;

  const outlineSection = brief.outline
    .map((section, i) => `  ${i + 1}. ${section}`)
    .join('\n');

  const sourcesSection = brief.sources
    .map(s => `- ${s.title} (${s.source})`)
    .join('\n');

  return `Tu es ${persona}.
Ton style est ${tone}.

Ecris un article de blog en francais entre ${wordMin} et ${wordMax} mots.

## Sujet
${brief.title}

## Angle editorial
${brief.angle}

## Plan a suivre
${outlineSection}

## Sources a citer
${sourcesSection}

## Mots-cles a integrer naturellement
${brief.keywords.join(', ')}

## Contraintes
- Format HTML structure (utilise H2, H3, paragraphes, listes)
- Pas de H1 (le titre est gere separement)
- Ton naturel, pas de repetitions, pas de phrases generiques
- Cite les sources quand tu utilises des informations specifiques
- Ajoute des marqueurs [IMAGE:nom_carte] la ou une image de carte serait pertinente
- Termine par un appel a l'action vers la boutique
- Meta description SEO de maximum 160 caracteres en debut de reponse, sur une ligne separee prefixee par META:`;
}

export function parseAiResponse(rawResponse) {
  let metaDescription = '';
  let bodyHtml = rawResponse;

  const metaMatch = rawResponse.match(/^META:\s*(.+?)$/m);
  if (metaMatch) {
    metaDescription = metaMatch[1].trim().slice(0, 160);
    bodyHtml = rawResponse.replace(metaMatch[0], '').trim();
  }

  const imageMarkers = [];
  const markerRegex = /\[IMAGE:([^\]]+)\]/g;
  let match;
  while ((match = markerRegex.exec(bodyHtml)) !== null) {
    imageMarkers.push(match[1].trim());
  }

  return {
    metaDescription,
    bodyHtml,
    imageMarkers,
  };
}

export function generateSlug(title) {
  return title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
}

export function buildArticleRecord(brief, aiParsed, tags) {
  return {
    title: brief.title,
    slug: generateSlug(brief.title),
    bodyHtml: aiParsed.bodyHtml,
    metaDescription: aiParsed.metaDescription,
    tags: tags || [],
    images: [],
    internalLinks: [],
    sourcesUsed: brief.sources.map(s => s.url),
    status: 'draft',
  };
}
