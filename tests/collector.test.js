import { describe, it, expect } from 'vitest';
import { normalizeRedditPosts, filterByScore, detectLeaks } from '../scripts/collector/reddit-collector.js';
import redditFixtures from './fixtures/reddit-posts.json';

describe('Reddit Collector', () => {
  describe('normalizeRedditPosts', () => {
    it('transforms reddit posts into standard source items', () => {
      const items = normalizeRedditPosts(redditFixtures);

      expect(items).toHaveLength(3);
      expect(items[0]).toEqual({
        title: 'New Pokemon TCG leak: Prismatic Evolutions alternate arts revealed',
        content: expect.stringContaining('alternate art cards'),
        url: 'https://reddit.com/r/PokemonTCG/abc123',
        source: 'reddit:PokemonTCG',
        score: 1250,
        comments: 342,
        publishedAt: expect.any(String),
        tags: ['Leak'],
        isLeak: true,
        images: [],
      });
    });
  });

  describe('filterByScore', () => {
    it('filters posts below minimum score', () => {
      const items = normalizeRedditPosts(redditFixtures);
      const filtered = filterByScore(items, 100);

      expect(filtered).toHaveLength(2);
      expect(filtered.every(i => i.score >= 100)).toBe(true);
    });
  });

  describe('detectLeaks', () => {
    it('identifies posts tagged as leaks', () => {
      const items = normalizeRedditPosts(redditFixtures);
      const leaks = detectLeaks(items);

      expect(leaks).toHaveLength(1);
      expect(leaks[0].title).toContain('leak');
    });
  });
});
