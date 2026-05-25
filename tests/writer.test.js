import { describe, it, expect } from 'vitest';
import { buildPrompt, parseAiResponse, generateSlug, buildArticleRecord } from '../scripts/writer/article-writer.js';

const sampleBrief = {
  title: 'Leak Pokemon TCG : Les nouvelles cartes Prismatic Evolutions revelees',
  angle: 'leak_analysis',
  keywords: ['Pokemon TCG', 'leak Pokemon', 'Prismatic Evolutions'],
  sources: [
    { title: 'Reddit post about leak', url: 'https://reddit.com/abc', source: 'reddit:PokemonTCG' },
    { title: 'PokeBeach article', url: 'https://pokebeach.com/xyz', source: 'rss:PokeBeach' },
  ],
  outline: [
    'Introduction : la leak et son contexte',
    'Analyse des cartes revelees',
    'Impact potentiel sur le meta',
    'Predictions de valeur marchande',
    'Conclusion : faut-il investir ?',
  ],
  wordCount: { min: 1200, max: 1800 },
  tone: 'passione, accessible',
  persona: 'Un fan de Pokemon TCG qui suit le marche de pres',
};

const nicheConfig = {
  writer: {
    persona: 'Un fan de Pokemon TCG qui suit le marche de pres',
    tone: 'passione, accessible',
    word_count_min: 1200,
    word_count_max: 1800,
  },
};

describe('Article Writer', () => {
  describe('buildPrompt', () => {
    it('builds a structured prompt from brief and config', () => {
      const prompt = buildPrompt(sampleBrief, nicheConfig);

      expect(prompt).toContain('Tu es Un fan de Pokemon TCG');
      expect(prompt).toContain('entre 1200 et 1800 mots');
      expect(prompt).toContain('leak_analysis');
      expect(prompt).toContain('Prismatic Evolutions');
      expect(prompt).toContain('Reddit post about leak');
      expect(prompt).toContain('[IMAGE:nom_carte]');
    });

    it('uses defaults when config is empty', () => {
      const prompt = buildPrompt(sampleBrief, {});
      expect(prompt).toContain('un redacteur SEO expert');
      expect(prompt).toContain('accessible et engage');
    });
  });

  describe('parseAiResponse', () => {
    it('extracts meta description and body', () => {
      const raw = `META: Decouvrez les nouvelles cartes Prismatic Evolutions Pokemon TCG - analyse complete et predictions.

<h2>Introduction</h2>
<p>Les dernieres fuites concernant [IMAGE:Dracaufeu ex] sont impressionnantes.</p>
<p>Le [IMAGE:Pikachu VSTAR] est egalement tres attendu.</p>`;

      const parsed = parseAiResponse(raw);

      expect(parsed.metaDescription).toBe('Decouvrez les nouvelles cartes Prismatic Evolutions Pokemon TCG - analyse complete et predictions.');
      expect(parsed.bodyHtml).toContain('<h2>Introduction</h2>');
      expect(parsed.imageMarkers).toEqual(['Dracaufeu ex', 'Pikachu VSTAR']);
    });

    it('handles response without META prefix', () => {
      const raw = '<h2>Title</h2><p>Content</p>';
      const parsed = parseAiResponse(raw);

      expect(parsed.metaDescription).toBe('');
      expect(parsed.bodyHtml).toBe(raw);
      expect(parsed.imageMarkers).toEqual([]);
    });
  });

  describe('generateSlug', () => {
    it('generates URL-safe slug from French title', () => {
      const slug = generateSlug('Leak Pokemon TCG : Les nouvelles cartes revelees');
      expect(slug).toBe('leak-pokemon-tcg-les-nouvelles-cartes-revelees');
    });

    it('handles accented characters', () => {
      const slug = generateSlug('Decouvrez les editions speciales du JCC');
      expect(slug).toBe('decouvrez-les-editions-speciales-du-jcc');
    });

    it('truncates long titles to 100 chars', () => {
      const longTitle = 'A'.repeat(200);
      expect(generateSlug(longTitle).length).toBeLessThanOrEqual(100);
    });
  });

  describe('buildArticleRecord', () => {
    it('creates a complete article record from brief and AI response', () => {
      const aiParsed = {
        metaDescription: 'Test meta',
        bodyHtml: '<p>Test body</p>',
        imageMarkers: ['Dracaufeu ex'],
      };

      const record = buildArticleRecord(sampleBrief, aiParsed, ['Pokemon', 'Leak']);

      expect(record.title).toBe(sampleBrief.title);
      expect(record.slug).toContain('leak-pokemon-tcg');
      expect(record.metaDescription).toBe('Test meta');
      expect(record.tags).toEqual(['Pokemon', 'Leak']);
      expect(record.sourcesUsed).toHaveLength(2);
      expect(record.status).toBe('draft');
    });
  });
});
