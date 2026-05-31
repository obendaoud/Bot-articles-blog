import { describe, it, expect } from 'vitest';
import { isDuplicateSemantic, findNearDuplicates, isDuplicate, filterDuplicates } from '../scripts/analyzer/dedup-checker.js';

describe('Semantic Deduplication', () => {
  it('detects near-identical content as duplicate', () => {
    const text = 'Nouvelle extension Pokemon Ecarlate et Violet avec des cartes ultra rares Pokemon TCG booster collection';
    const existing = ['Nouvelle extension Pokemon Ecarlate Violet cartes ultra rares Pokemon TCG booster collection disponibles'];
    const result = isDuplicateSemantic(text, existing, 0.5);
    expect(result.duplicate).toBe(true);
  });

  it('does not flag different topics as duplicate', () => {
    const text = 'Guide complet pour debuter dans le grading de cartes PSA';
    const existing = ['Analyse du marche One Piece TCG en mars 2026'];
    const result = isDuplicateSemantic(text, existing, 0.7);
    expect(result.duplicate).toBe(false);
  });

  it('finds near-duplicates in a batch', () => {
    const items = [
      { title: 'Top 10 cartes Pokemon rares 2026', content: 'Les cartes les plus rares du marche Pokemon TCG' },
      { title: 'Les 10 meilleures cartes Pokemon rares', content: 'Classement des cartes Pokemon TCG les plus rares' },
      { title: 'Guide investissement One Piece TCG', content: 'Comment investir dans les cartes One Piece' },
    ];
    const results = findNearDuplicates(items, 0.5);
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].itemA).toContain('Pokemon');
    expect(results[0].itemB).toContain('Pokemon');
  });
});

describe('Original Jaccard Dedup (backward compat)', () => {
  it('still detects title-level duplicates', () => {
    expect(isDuplicate('Carte Pokemon rare 2026', ['Carte Pokemon rare 2026 guide'], 0.5)).toBe(true);
  });

  it('still filters duplicate items', () => {
    const items = [
      { title: 'Unique article about One Piece TCG' },
      { title: 'Carte Pokemon rare 2026 complete' },
    ];
    const existing = ['Carte Pokemon rare 2026'];
    const filtered = filterDuplicates(items, existing, 0.5);
    expect(filtered).toHaveLength(1);
    expect(filtered[0].title).toContain('One Piece');
  });
});
