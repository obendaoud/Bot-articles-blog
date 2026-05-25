export function detectCardNames(text, knownCards) {
  return knownCards
    .filter(card => text.includes(card.name))
    .map(card => card.name);
}

export function buildCardInsert(card, prices) {
  const priceText = prices?.cardmarket?.trendPrice
    ? ` — Prix Cardmarket : ~${prices.cardmarket.trendPrice.toFixed(2)} EUR`
    : '';
  return {
    name: card.name,
    imageUrl: card.imageUrl,
    alt: `Carte ${card.name} - ${card.set}`,
    caption: `${card.name} (${card.set})${priceText}`,
    priceData: prices,
  };
}

export function enrichArticleWithCards(html, cardInserts) {
  let enriched = html;
  for (const card of cardInserts) {
    const mention = new RegExp(`(${escapeRegex(card.name)})`, 'i');
    const imgTag = `<figure class="card-image"><img src="${card.imageUrl}" alt="${card.alt}" loading="lazy"/><figcaption>${card.caption}</figcaption></figure>`;
    enriched = enriched.replace(mention, `$1\n${imgTag}`);
  }
  return enriched;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
