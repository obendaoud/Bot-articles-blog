import { describe, it, expect } from 'vitest';
import { createTracker } from '../scripts/budget/budget-tracker.js';

describe('Budget Tracker', () => {
  it('allows proceeding within budget', () => {
    const tracker = createTracker({ maxDailyUsd: 10, maxMonthlyUsd: 200 });
    const { allowed } = tracker.canProceed();
    expect(allowed).toBe(true);
  });

  it('blocks when daily budget exceeded', () => {
    const tracker = createTracker({ maxDailyUsd: 0.01 });
    tracker.recordUsage('gpt-4o', 100000, 10000, 'article'); // modele payant pour depasser le budget
    const { allowed, reason } = tracker.canProceed();
    expect(allowed).toBe(false);
    expect(reason).toBe('daily_budget_exceeded');
  });

  it('blocks when daily article limit reached', () => {
    const tracker = createTracker({ maxDailyArticles: 2, maxDailyUsd: 1000 });
    tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 100, 100, 'article');
    tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 100, 100, 'article');
    const { allowed, reason } = tracker.canProceed();
    expect(allowed).toBe(false);
    expect(reason).toBe('daily_article_limit');
  });

  it('estimates costs correctly', () => {
    const tracker = createTracker();
    // NVIDIA NIM = gratuit
    const costFree = tracker.estimateCost('mistralai/mistral-large-3-675b-instruct-2512', 1_000_000, 1_000_000);
    expect(costFree).toBe(0);
    // GPT-4o = payant
    const costPaid = tracker.estimateCost('gpt-4o', 1_000_000, 1_000_000);
    expect(costPaid).toBe(12.5);
  });

  it('tracks usage history', () => {
    const tracker = createTracker();
    tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 5000, 2000, 'article');
    const report = tracker.getReport();
    expect(report.history).toHaveLength(1);
    expect(report.totalCalls).toBe(1);
    expect(report.dailyArticles).toBe(1);
  });

  it('reports remaining budget', () => {
    const tracker = createTracker({ maxDailyUsd: 10 });
    tracker.recordUsage('gpt-4o', 500000, 100000); // modele payant pour tester le suivi
    const { budget } = tracker.canProceed();
    expect(budget.dailyRemaining).toBeLessThan(10);
    expect(budget.dailySpend).toBeGreaterThan(0);
  });
});
