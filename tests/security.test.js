import { describe, it, expect } from 'vitest';
import { buildProductCta, matchProducts } from '../scripts/linker/product-linker.js';
import { insertInternalLinks } from '../scripts/linker/internal-linker.js';
import { enrichArticleWithCards } from '../scripts/card-api/card-enricher.js';
import { generateStructuredDataScript } from '../scripts/seo/structured-data.js';
import { scoreItem } from '../scripts/analyzer/content-scorer.js';

describe('Security — XSS Prevention', () => {
  it('product-linker: échappe les caractères HTML dans les CTA', () => {
    const maliciousProduct = {
      url: '/products/test"><script>alert(1)</script>',
      imageUrl: 'x" onerror="alert(1)',
      title: '<img src=x onerror=alert(1)>',
    };

    const cta = buildProductCta(maliciousProduct);
    // Les guillemets sont échappés → l'attribut ne peut pas être cassé
    expect(cta).not.toContain('<script>');
    expect(cta).toContain('&lt;script&gt;');
    expect(cta).toContain('&quot;');
    // Vérifie que le src ne peut pas être cassé par un guillemet non échappé
    expect(cta).not.toMatch(/src="[^"]*"[^"]*onerror/);
  });

  it('internal-linker: échappe les URLs et titres dans les liens', () => {
    const html = '<p>Un texte avec Pokemon TCG dedans.</p>';
    const opportunities = [{
      keyword: 'Pokemon TCG',
      url: '/test"><script>alert(1)</script>',
      title: 'Titre" onclick="alert(1)',
    }];

    const { html: result } = insertInternalLinks(html, opportunities);
    // Les guillemets sont échappés → pas de sortie d'attribut possible
    expect(result).not.toContain('"><script>');
    expect(result).toContain('&quot;');
    // Le href contient l'URL échappée en un seul attribut
    expect(result).not.toMatch(/href="[^"]*"[^"]*onclick/);
  });

  it('card-enricher: échappe les données de carte dans le HTML', () => {
    const cardInserts = [{
      name: 'Dracaufeu',
      imageUrl: 'x" onerror="alert(1)',
      alt: '<script>alert(1)</script>',
      caption: '"><img src=x onerror=alert(1)>',
    }];

    const html = '<p>Le Dracaufeu est populaire.</p>';
    const result = enrichArticleWithCards(html, cardInserts);
    // Les balises script sont échappées
    expect(result).not.toContain('<script>alert');
    expect(result).toContain('&lt;script&gt;');
    // Les guillemets sont échappés → les attributs ne peuvent pas être cassés
    expect(result).toContain('&quot;');
    expect(result).not.toMatch(/src="[^"]*"[^"]*onerror/);
  });
});

describe('Security — JSON Injection in Structured Data', () => {
  it('échappe </script> dans les données JSON-LD', () => {
    const article = {
      title: 'Test</script><script>alert(1)</script>',
      slug: 'test-xss',
      bodyHtml: '<h2>Test</h2><p>Content.</p>',
      metaDescription: 'Test article.',
      niche: 'pokemon-tcg',
    };

    const script = generateStructuredDataScript(article, {});
    expect(script).not.toContain('</script><script>');
    expect(script).toContain('<\\/');
  });
});

describe('Security — Input Validation', () => {
  it('content-scorer: gère les dates invalides sans NaN', () => {
    const item = {
      title: 'Test',
      content: '',
      score: 10,
      isLeak: false,
      publishedAt: 'not-a-date',
    };

    const scored = scoreItem(item, ['test']);
    expect(Number.isFinite(scored.seoScore)).toBe(true);
    expect(scored.seoScore).toBe(60); // 10 base + 50 keyword in title
  });
});
