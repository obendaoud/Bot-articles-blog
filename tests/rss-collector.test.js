import { describe, it, expect } from 'vitest';
import { normalizeRssItems, extractImagesFromRss } from '../scripts/collector/rss-collector.js';
import rssFixtures from './fixtures/rss-items.json';

describe('RSS Collector', () => {
  describe('normalizeRssItems', () => {
    it('transforms RSS items into standard source items', () => {
      const items = normalizeRssItems(rssFixtures);

      expect(items).toHaveLength(2);
      expect(items[0]).toEqual({
        title: 'Prismatic Evolutions: Full Set List and Card Gallery',
        content: expect.stringContaining('180 cards'),
        url: 'https://www.pokebeach.com/2026/05/prismatic-evolutions-full-set-list',
        source: 'rss:PokeBeach',
        score: 0,
        comments: 0,
        publishedAt: '2026-05-24T10:00:00.000Z',
        tags: [],
        isLeak: false,
        images: [
          'https://www.pokebeach.com/news/0526/prismatic-umbreon.jpg',
          'https://www.pokebeach.com/news/0526/prismatic-eevee.jpg',
        ],
      });
    });
  });

  describe('extractImagesFromRss', () => {
    it('extracts card images from RSS items', () => {
      const items = normalizeRssItems(rssFixtures);
      const images = extractImagesFromRss(items);

      expect(images).toHaveLength(2);
      expect(images[0]).toContain('pokebeach.com');
    });
  });
});
