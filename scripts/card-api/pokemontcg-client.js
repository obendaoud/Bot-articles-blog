const POKEMONTCG_BASE = 'https://api.pokemontcg.io/v2';

export function searchCardByName(response) {
  const card = response.data?.[0];
  if (!card) return null;
  return {
    id: card.id,
    name: card.name,
    rarity: card.rarity || 'Unknown',
    types: card.types || [],
    hp: card.hp || '',
    set: card.set?.name || '',
    imageUrl: extractImageHd(card),
    prices: extractPrices(card),
  };
}

export function extractPrices(card) {
  return {
    tcgplayer: card.tcgplayer?.prices?.holofoil || card.tcgplayer?.prices?.normal || {},
    cardmarket: card.cardmarket?.prices || {},
  };
}

export function extractImageHd(card) {
  return card.images?.large || card.images?.small || '';
}

export function buildSearchUrl(cardName) {
  return `${POKEMONTCG_BASE}/cards?q=name:"${encodeURIComponent(cardName)}"&pageSize=1`;
}
