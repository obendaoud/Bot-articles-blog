import { describe, it, expect } from 'vitest';
import { scoreItem, rankItems } from '../scripts/analyzer/content-scorer.js';
import { isDuplicate, filterDuplicates } from '../scripts/analyzer/dedup-checker.js';
import { generateBrief, detectAngle, extractKeywords } from '../scripts/analyzer/brief-generator.js';

const nicheKeywords = ['Pokemon TCG', 'carte Pokemon', 'booster', 'leak Pokemon'];

describe('Content Scorer', () => {
  it('gives high score to leak posts with keyword matches', () => {
    const item = {
      title: 'New Pokemon TCG leak revealed',
      content: 'Amazing new carte Pokemon from the latest booster set',
      score: 100,
      isLeak: true,
      publishedAt: new Date().toISOString(),
    };
    const scored = scoreItem(item, nicheKeywords);
    expect(scored.seoScore).toBeGreaterThan(600);
  });

  it('gives lower score to old posts without keywords', () => {
    const item = {
      title: 'Random discussion thread',
      content: 'Nothing special here',
      score: 10,
      isLeak: false,
      publishedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString(),
    };
    const scored = scoreItem(item, nicheKeywords);
    expect(scored.seoScore).toBeLessThan(50);
  });

  it('ranks items by computed SEO score', () => {
    const items = [
      { title: 'Low post', content: '', score: 5, isLeak: false, publishedAt: new Date(Date.now() - 72 * 3600 * 1000).toISOString() },
      { title: 'Pokemon TCG leak analysis', content: 'carte Pokemon booster', score: 200, isLeak: true, publishedAt: new Date().toISOString() },
      { title: 'Medium post about Pokemon', content: '', score: 50, isLeak: false, publishedAt: new Date().toISOString() },
    ];
    const ranked = rankItems(items, nicheKeywords, 2);
    expect(ranked).toHaveLength(2);
    expect(ranked[0].title).toContain('leak');
  });
});

describe('Dedup Checker', () => {
  it('detects similar titles', () => {
    const result = isDuplicate(
      'New Pokemon TCG Prismatic Evolutions leak revealed',
      ['Pokemon TCG Prismatic Evolutions leak analysis and predictions'],
      0.45
    );
    expect(result).toBe(true);
  });

  it('allows sufficiently different titles', () => {
    const result = isDuplicate(
      'Best investment cards for 2026 Pokemon market',
      ['New Pokemon TCG Prismatic Evolutions leak revealed']
    );
    expect(result).toBe(false);
  });

  it('filters duplicate items from list', () => {
    const items = [
      { title: 'Pokemon TCG new leak Prismatic Evolutions' },
      { title: 'Best Pokemon booster boxes to buy in 2026' },
    ];
    const existing = ['Prismatic Evolutions Pokemon TCG leak analysis'];
    const filtered = filterDuplicates(items, existing);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toContain('booster');
  });
});

describe('Brief Generator', () => {
  it('detects leak_analysis angle for leak items', () => {
    expect(detectAngle({ isLeak: true, title: 'Some leak' })).toBe('leak_analysis');
  });

  it('detects guide angle', () => {
    expect(detectAngle({ isLeak: false, title: 'Complete guide to Pokemon' })).toBe('guide');
  });

  it('detects market_analysis angle', () => {
    expect(detectAngle({ isLeak: false, title: 'Pokemon card market prices rising' })).toBe('market_analysis');
  });

  it('defaults to news angle', () => {
    expect(detectAngle({ isLeak: false, title: 'New announcement from Bandai' })).toBe('news');
  });

  it('generates a complete brief from top item', () => {
    const topItem = {
      title: 'Pokemon TCG leak: new cards revealed',
      url: 'https://reddit.com/abc',
      source: 'reddit:PokemonTCG',
      content: 'Amazing new carte Pokemon',
      isLeak: true,
      score: 500,
    };
    const allItems = [
      topItem,
      { title: 'Another post', url: 'https://pokebeach.com/x', source: 'rss:PokeBeach' },
    ];
    const config = {
      keywords: nicheKeywords,
      writer: { word_count_min: 1200, word_count_max: 1800, tone: 'passione', persona: 'Expert Pokemon' },
    };
    const brief = generateBrief(topItem, allItems, config);

    expect(brief.angle).toBe('leak_analysis');
    expect(brief.sources).toHaveLength(2);
    expect(brief.outline.length).toBeGreaterThan(3);
    expect(brief.wordCount.min).toBe(1200);
    expect(brief.tone).toBe('passione');
  });
});
