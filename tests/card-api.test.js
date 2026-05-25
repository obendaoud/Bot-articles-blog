import { describe, it, expect } from 'vitest';
import { searchSetFr, searchCardFr, buildCardImageUrl } from '../scripts/card-api/tcgdex-client.js';
import { searchCardByName, extractPrices, extractImageHd } from '../scripts/card-api/pokemontcg-client.js';
import { enrichArticleWithCards, detectCardNames, buildCardInsert } from '../scripts/card-api/card-enricher.js';
import tcgdexFixture from './fixtures/tcgdex-set-response.json';
import pokemontcgFixture from './fixtures/pokemontcg-card-response.json';

describe('TCGdex Client', () => {
  it('parses set response and extracts card list', () => {
    const cards = searchSetFr(tcgdexFixture);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toEqual({
      id: 'sv04-1',
      name: 'Chenipan',
      imageUrl: 'https://assets.tcgdex.net/fr/sv/sv04/001/high.png',
      set: 'Faille Paradoxe',
      lang: 'fr',
    });
  });

  it('builds correct image URL with extension', () => {
    const url = buildCardImageUrl('https://assets.tcgdex.net/fr/sv/sv04/001/high');
    expect(url).toBe('https://assets.tcgdex.net/fr/sv/sv04/001/high.png');
  });
});

describe('PokemonTCG Client', () => {
  it('extracts card data with prices', () => {
    const card = searchCardByName(pokemontcgFixture);
    expect(card).toEqual({
      id: 'sv4-100',
      name: 'Charizard ex',
      rarity: 'Double Rare',
      types: ['Fire'],
      hp: '330',
      set: 'Paradox Rift',
      imageUrl: 'https://images.pokemontcg.io/sv4/100_hires.png',
      prices: expect.objectContaining({
        cardmarket: expect.objectContaining({ trendPrice: 11.0 }),
      }),
    });
  });

  it('extracts Cardmarket prices', () => {
    const prices = extractPrices(pokemontcgFixture.data[0]);
    expect(prices.cardmarket.trendPrice).toBe(11.0);
    expect(prices.tcgplayer.market).toBe(11.5);
  });
});

describe('Card Enricher', () => {
  it('detects card names in text', () => {
    const text = 'Le nouveau Dracaufeu ex de Faille Paradoxe est incroyable. Chenipan aussi.';
    const cardNames = detectCardNames(text, [
      { name: 'Dracaufeu ex', id: 'sv04-100' },
      { name: 'Chenipan', id: 'sv04-1' },
      { name: 'Pikachu V', id: 'sv04-50' },
    ]);
    expect(cardNames).toEqual(['Dracaufeu ex', 'Chenipan']);
  });

  it('builds card insert with price data', () => {
    const insert = buildCardInsert(
      { name: 'Dracaufeu ex', imageUrl: 'https://example.com/card.png', set: 'Faille Paradoxe' },
      { cardmarket: { trendPrice: 11.0 }, tcgplayer: {} }
    );
    expect(insert.name).toBe('Dracaufeu ex');
    expect(insert.caption).toContain('11.00');
    expect(insert.alt).toContain('Dracaufeu ex');
  });

  it('enriches HTML with card images after first mention', () => {
    const html = '<p>Le Dracaufeu ex est puissant.</p>';
    const inserts = [{
      name: 'Dracaufeu ex',
      imageUrl: 'https://example.com/card.png',
      alt: 'Carte Dracaufeu ex - Faille Paradoxe',
      caption: 'Dracaufeu ex (Faille Paradoxe)',
      priceData: {},
    }];
    const enriched = enrichArticleWithCards(html, inserts);
    expect(enriched).toContain('<figure class="card-image">');
    expect(enriched).toContain('Dracaufeu ex');
    expect(enriched).toContain('example.com/card.png');
  });
});
