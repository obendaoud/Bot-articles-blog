import { describe, it, expect } from 'vitest';
import { findLinkOpportunities, insertInternalLinks, buildRetroLinks } from '../scripts/linker/internal-linker.js';
import { matchProducts, buildProductCta, insertProductLinks } from '../scripts/linker/product-linker.js';

describe('Internal Linker', () => {
  const linksIndex = [
    {
      url: '/blogs/actualites/guide-wotc',
      title: 'Guide complet des sets WoTC',
      keywords: ['WoTC', 'Wizards of the Coast', 'sets vintage'],
      type: 'article',
    },
    {
      url: '/collections/pokemon',
      title: 'Collection Pokemon',
      keywords: ['cartes Pokemon', 'Pokemon TCG'],
      type: 'collection',
    },
    {
      url: '/blogs/actualites/edition-1-guide',
      title: 'Guide Edition 1',
      keywords: ['edition 1', 'premiere edition'],
      type: 'article',
    },
  ];

  describe('findLinkOpportunities', () => {
    it('finds matching keywords in article HTML', () => {
      const html = '<p>Les cartes Pokemon de WoTC sont les plus recherchees en edition 1.</p>';
      const opps = findLinkOpportunities(html, linksIndex);

      expect(opps.length).toBeGreaterThanOrEqual(2);
      expect(opps.some(o => o.url.includes('wotc'))).toBe(true);
    });

    it('respects maxLinks limit', () => {
      const html = '<p>Les cartes Pokemon WoTC edition 1 sont geniales.</p>';
      const opps = findLinkOpportunities(html, linksIndex, 1);
      expect(opps).toHaveLength(1);
    });
  });

  describe('insertInternalLinks', () => {
    it('inserts links into HTML without duplicates', () => {
      const html = '<p>Les WoTC sont rares. Les sets WoTC valent cher.</p>';
      const opps = [{ keyword: 'WoTC', url: '/blogs/actualites/guide-wotc', title: 'Guide WoTC' }];
      const result = insertInternalLinks(html, opps);

      expect(result.html).toContain('<a href="/blogs/actualites/guide-wotc"');
      expect(result.linksInserted).toBe(1);
      const linkCount = (result.html.match(/<a /g) || []).length;
      expect(linkCount).toBe(1);
    });
  });

  describe('buildRetroLinks', () => {
    it('identifies existing articles that could link to new article', () => {
      const newArticle = {
        title: 'Analyse leak Prismatic Evolutions',
        url: '/blogs/actualites/leak-prismatic-evolutions',
      };
      const existing = [
        { id: 1, bodyHtml: '<p>La derniere extension Prismatic est tres attendue.</p>' },
        { id: 2, bodyHtml: '<p>Guide pour debuter dans le Pokemon TCG.</p>' },
      ];
      const retro = buildRetroLinks(newArticle, existing);

      expect(retro).toHaveLength(1);
      expect(retro[0].targetArticleId).toBe(1);
    });
  });
});

describe('Product Linker', () => {
  const productsCache = [
    {
      shopify_product_id: 'prod_001',
      title: 'Display Prismatic Evolutions Pokemon',
      handle: 'display-prismatic-evolutions',
      tags: ['Pokemon', 'SV04'],
      price_min: 179.99,
      image_url: 'https://upcfrance.shop/images/display-prismatic.jpg',
    },
    {
      shopify_product_id: 'prod_002',
      title: 'Booster Pack One Piece OP-07',
      handle: 'booster-one-piece-op07',
      tags: ['One Piece'],
      price_min: 4.99,
      image_url: 'https://upcfrance.shop/images/booster-op07.jpg',
    },
    {
      shopify_product_id: 'prod_003',
      title: 'ETB Prismatic Evolutions',
      handle: 'etb-prismatic-evolutions',
      tags: ['Pokemon', 'SV04'],
      price_min: 59.99,
      image_url: 'https://upcfrance.shop/images/etb-prismatic.jpg',
    },
  ];

  describe('matchProducts', () => {
    it('matches products by title keyword overlap', () => {
      const text = 'Le display Prismatic Evolutions est le produit le plus attendu de la saison Pokemon.';
      const matches = matchProducts(text, productsCache);

      expect(matches.length).toBeGreaterThanOrEqual(1);
      expect(matches[0].handle).toContain('prismatic');
    });

    it('returns empty for unrelated text', () => {
      const text = 'Le tournoi regional de Magic the Gathering a lieu ce weekend.';
      const matches = matchProducts(text, productsCache);
      expect(matches).toHaveLength(0);
    });
  });

  describe('buildProductCta', () => {
    it('generates HTML CTA block', () => {
      const product = {
        ...productsCache[0],
        url: `/products/${productsCache[0].handle}`,
        imageUrl: productsCache[0].image_url,
      };
      const cta = buildProductCta(product);
      expect(cta).toContain('product-cta');
      expect(cta).toContain('display-prismatic-evolutions');
      expect(cta).toContain('Retrouvez');
    });
  });

  describe('insertProductLinks', () => {
    it('inserts CTA before last paragraph', () => {
      const html = '<p>First paragraph.</p><p>Last paragraph.</p>';
      const products = [{ ...productsCache[0], url: '/products/display-prismatic-evolutions' }];
      const result = insertProductLinks(html, products);

      expect(result).toContain('product-cta');
      expect(result.indexOf('product-cta')).toBeGreaterThan(html.indexOf('Last paragraph'));
    });
  });
});
