const TCGDEX_BASE = 'https://api.tcgdex.net/v2/fr';

export function searchSetFr(setResponse) {
  return (setResponse.cards || []).map(card => ({
    id: card.id,
    name: card.name,
    imageUrl: buildCardImageUrl(card.image),
    set: setResponse.name,
    lang: 'fr',
  }));
}

export function searchCardFr(cardResponse) {
  return {
    id: cardResponse.id,
    name: cardResponse.name,
    imageUrl: buildCardImageUrl(cardResponse.image),
    set: cardResponse.set?.name || '',
    lang: 'fr',
  };
}

export function buildCardImageUrl(baseUrl) {
  if (!baseUrl) return '';
  return baseUrl.endsWith('.png') ? baseUrl : `${baseUrl}.png`;
}

export function buildSetUrl(setId) {
  return `${TCGDEX_BASE}/sets/${setId}`;
}

export function buildCardUrl(cardId) {
  return `${TCGDEX_BASE}/cards/${cardId}`;
}
