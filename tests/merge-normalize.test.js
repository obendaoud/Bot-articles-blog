import { describe, it, expect } from 'vitest';
import { mergeSourceItems, deduplicateByUrl, ensureMinSources, sortByRelevance } from '../scripts/collector/merge-normalize.js';

describe('Merge & Normalize', () => {
  const redditItems = [
    { title: 'A', url: 'https://reddit.com/a', source: 'reddit:PokemonTCG', score: 100, isLeak: false },
    { title: 'B', url: 'https://reddit.com/b', source: 'reddit:PokeInvesting', score: 50, isLeak: false },
  ];

  const rssItems = [
    { title: 'C', url: 'https://pokebeach.com/c', source: 'rss:PokeBeach', score: 0, isLeak: false },
    { title: 'A duplicate', url: 'https://reddit.com/a', source: 'rss:Other', score: 0, isLeak: false },
  ];

  describe('mergeSourceItems', () => {
    it('combines items from multiple sources', () => {
      const merged = mergeSourceItems([redditItems, rssItems]);
      expect(merged).toHaveLength(4);
    });
  });

  describe('deduplicateByUrl', () => {
    it('removes items with duplicate URLs keeping highest score', () => {
      const merged = mergeSourceItems([redditItems, rssItems]);
      const deduped = deduplicateByUrl(merged);

      expect(deduped).toHaveLength(3);
      const urlA = deduped.find(i => i.url === 'https://reddit.com/a');
      expect(urlA.score).toBe(100);
    });
  });

  describe('ensureMinSources', () => {
    it('returns items when minimum distinct sources met', () => {
      const items = deduplicateByUrl(mergeSourceItems([redditItems, rssItems]));
      const result = ensureMinSources(items, 2);
      expect(result).toHaveLength(3);
    });

    it('throws when not enough distinct sources', () => {
      const items = [{ source: 'reddit:PokemonTCG', url: 'a' }];
      expect(() => ensureMinSources(items, 5)).toThrow('Not enough distinct sources');
    });
  });

  describe('sortByRelevance', () => {
    it('puts leaks first then sorts by score', () => {
      const items = [
        { title: 'Low', score: 10, isLeak: false },
        { title: 'Leak', score: 5, isLeak: true },
        { title: 'High', score: 200, isLeak: false },
      ];
      const sorted = sortByRelevance(items);
      expect(sorted[0].title).toBe('Leak');
      expect(sorted[1].title).toBe('High');
      expect(sorted[2].title).toBe('Low');
    });
  });
});
