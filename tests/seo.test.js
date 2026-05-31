import { describe, it, expect } from 'vitest';
import { buildBlogPosting, buildBreadcrumbs, extractFAQFromHtml, buildFAQPage, generateStructuredDataScript } from '../scripts/seo/structured-data.js';
import { generateSitemap } from '../scripts/seo/sitemap-generator.js';
import { submitUrl, generateKeyFile } from '../scripts/seo/indexnow.js';
import { buildTopicMap, suggestSilo, getSiloCoverage, suggestNextTopics } from '../scripts/seo/topical-authority.js';

const sampleArticle = {
  title: 'Nouvelle extension Pokemon Ecarlate et Violet',
  slug: 'nouvelle-extension-pokemon-ecarlate-violet',
  metaDescription: 'Toutes les infos sur la nouvelle extension Pokemon.',
  bodyHtml: '<h2>Les cartes a surveiller</h2><p>Analyse des nouvelles cartes rares.</p><h2>Quels sont les meilleurs investissements ?</h2><p>Les cartes holographiques restent des valeurs sures sur le marche secondaire. Les editions limitees prennent de la valeur rapidement.</p>',
  tags: ['Pokemon', 'extension', 'TCG'],
  niche: 'pokemon-tcg',
  publishedAt: '2026-05-31T09:00:00Z',
  createdAt: '2026-05-31T08:00:00Z',
};

describe('JSON-LD Structured Data', () => {
  it('builds valid BlogPosting schema', () => {
    const schema = buildBlogPosting(sampleArticle);
    expect(schema['@type']).toBe('BlogPosting');
    expect(schema.headline).toBe(sampleArticle.title);
    expect(schema.inLanguage).toBe('fr-FR');
    expect(schema.wordCount).toBeGreaterThan(0);
  });

  it('builds breadcrumbs with niche', () => {
    const breadcrumbs = buildBreadcrumbs(sampleArticle);
    expect(breadcrumbs['@type']).toBe('BreadcrumbList');
    expect(breadcrumbs.itemListElement).toHaveLength(4);
    expect(breadcrumbs.itemListElement[2].name).toBe('Pokemon TCG');
  });

  it('extracts FAQ from H2 questions', () => {
    const faqs = extractFAQFromHtml(sampleArticle.bodyHtml);
    expect(faqs).toHaveLength(1);
    expect(faqs[0].question).toContain('?');
  });

  it('generates script tags', () => {
    const script = generateStructuredDataScript(sampleArticle);
    expect(script).toContain('application/ld+json');
    expect(script).toContain('BlogPosting');
    expect(script).toContain('BreadcrumbList');
  });
});

describe('Sitemap Generator', () => {
  it('generates valid XML with published articles', () => {
    const articles = [
      { ...sampleArticle, status: 'published' },
      { ...sampleArticle, slug: 'autre-article', status: 'published' },
      { ...sampleArticle, slug: 'draft-article', status: 'draft' },
    ];
    const xml = generateSitemap(articles);
    expect(xml).toContain('<?xml version="1.0"');
    expect(xml).toContain('nouvelle-extension-pokemon-ecarlate-violet');
    expect(xml).toContain('autre-article');
    expect(xml).not.toContain('draft-article');
  });

  it('always includes homepage and blog index', () => {
    const xml = generateSitemap([]);
    expect(xml).toContain('upcfrance.shop</loc>');
    expect(xml).toContain('blogs/actualites</loc>');
  });

  it('sets higher priority for pillar articles', () => {
    const articles = [{ ...sampleArticle, status: 'published', isPillar: true }];
    const xml = generateSitemap(articles);
    expect(xml).toContain('<priority>0.9</priority>');
  });
});

describe('IndexNow', () => {
  it('generates key file content', () => {
    const key = generateKeyFile('my-api-key-123');
    expect(key).toBe('my-api-key-123');
  });
});

describe('Topical Authority', () => {
  const nicheConfig = { niche: { name: 'pokemon-tcg', keywords: ['Pokemon TCG', 'carte Pokemon'] } };

  it('builds topic map with default Pokemon clusters', () => {
    const map = buildTopicMap(nicheConfig);
    expect(map.niche).toBe('pokemon-tcg');
    expect(map.silos.length).toBeGreaterThan(0);
    expect(map.pillar.title).toContain('Pokemon TCG');
  });

  it('suggests silo for a brief', () => {
    const map = buildTopicMap(nicheConfig);
    const result = suggestSilo({ title: 'Investissement carte Pokemon rare', keywords: ['investissement', 'carte rare'] }, map);
    expect(result).not.toBeNull();
    expect(result.silo).toContain('Investissement');
  });

  it('calculates silo coverage', () => {
    const map = buildTopicMap(nicheConfig);
    const published = [
      { title: 'Nouvelle extension Pokemon set', tags: ['Pokemon', 'extension'] },
      { title: 'Investissement cartes Pokemon rares', tags: ['Pokemon', 'investissement'] },
    ];
    const coverage = getSiloCoverage(map, published);
    expect(coverage.overallCoverage).toBeGreaterThan(0);
    expect(coverage.silos.length).toBeGreaterThan(0);
  });

  it('suggests next topics based on gaps', () => {
    const map = buildTopicMap(nicheConfig);
    const suggestions = suggestNextTopics(map, []);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions[0].gap).toBeGreaterThan(0);
  });
});
