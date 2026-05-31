import { describe, it, expect } from 'vitest';
import { validateArticle } from '../scripts/validator/quality-gates.js';

const longParagraph = 'Le marche des cartes Pokemon TCG continue de croitre de maniere significative en 2026. Les collectionneurs du monde entier sont toujours activement a la recherche des pieces les plus rares et les plus precieuses disponibles sur le marche secondaire. Les nouvelles extensions apportent regulierement des cartes interessantes qui captent attention des joueurs et investisseurs du monde entier chaque trimestre. ';
const goodArticle = {
  title: 'Les meilleures cartes Pokemon TCG de 2026',
  slug: 'meilleures-cartes-pokemon-tcg-2026',
  metaDescription: 'Decouvrez les cartes Pokemon TCG les plus rares et recherchees en 2026. Guide complet avec prix et analyses du marche.',
  bodyHtml: `
    <h2>Les cartes les plus rares</h2>
    <p>${longParagraph.repeat(8)}</p>
    <p>Parmi les cartes les plus recherchees, on trouve les editions speciales et les cartes gradees PSA 10 qui atteignent des sommets.</p>
    <img src="https://example.com/pikachu.webp" alt="Pikachu rare" />
    <h2>Comment evaluer une carte Pokemon</h2>
    <p>${longParagraph.repeat(8)}</p>
    <p>Les services de grading comme PSA et Beckett restent les references pour certifier l'etat des cartes de collection.</p>
    <a href="/collections/pokemon">Voir notre collection</a>
    <h2>Investir dans les cartes Pokemon</h2>
    <p>${longParagraph.repeat(8)}</p>
    <p>Consultez notre guide complet pour commencer votre collection strategique des maintenant et profiter des meilleures opportunites.</p>
  `,
  tags: ['Pokemon', 'TCG', 'investissement'],
};

describe('Quality Gates', () => {
  it('validates a good article as publishable', () => {
    const result = validateArticle(goodArticle);
    expect(result.publishable).toBe(true);
    expect(result.failed).toBe(0);
  });

  it('rejects article without title', () => {
    const result = validateArticle({ ...goodArticle, title: '' });
    expect(result.publishable).toBe(false);
  });

  it('rejects article without meta description', () => {
    const result = validateArticle({ ...goodArticle, metaDescription: '' });
    expect(result.publishable).toBe(false);
  });

  it('detects AI slop phrases', () => {
    const slopArticle = {
      ...goodArticle,
      bodyHtml: goodArticle.bodyHtml + '<p>Il est important de noter que dans le monde dynamique des cartes Pokemon, les prix evoluent.</p>',
    };
    const result = validateArticle(slopArticle);
    const aiCheck = result.checks.find(c => c.name === 'no_ai_slop');
    expect(aiCheck.pass).toBe(false);
  });

  it('rejects article with no H2 headings', () => {
    const noH2 = { ...goodArticle, bodyHtml: '<p>Just a paragraph without structure.</p>'.repeat(100) };
    const result = validateArticle(noH2);
    const h2Check = result.checks.find(c => c.name === 'headings_structure');
    expect(h2Check.pass).toBe(false);
  });

  it('detects empty HTML tags', () => {
    const emptyTags = { ...goodArticle, bodyHtml: goodArticle.bodyHtml + '<p></p><h2></h2>' };
    const result = validateArticle(emptyTags);
    const emptyCheck = result.checks.find(c => c.name === 'no_empty_tags');
    expect(emptyCheck.pass).toBe(false);
  });

  it('validates slug format', () => {
    const badSlug = { ...goodArticle, slug: 'BAD SLUG!!! @#$' };
    const result = validateArticle(badSlug);
    const slugCheck = result.checks.find(c => c.name === 'valid_slug');
    expect(slugCheck.pass).toBe(false);
  });
});
