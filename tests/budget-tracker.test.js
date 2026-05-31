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
    tracker.recordUsage('claude-sonnet-4-6', 100000, 10000, 'article');
    const { allowed, reason } = tracker.canProceed();
    expect(allowed).toBe(false);
    expect(reason).toBe('daily_budget_exceeded');
  });

  it('blocks when daily article limit reached', () => {
    const tracker = createTracker({ maxDailyArticles: 2, maxDailyUsd: 1000 });
    tracker.recordUsage('claude-sonnet-4-6', 100, 100, 'article');
    tracker.recordUsage('claude-sonnet-4-6', 100, 100, 'article');
    const { allowed, reason } = tracker.canProceed();
    expect(allowed).toBe(false);
    expect(reason).toBe('daily_article_limit');
  });

  it('estimates costs correctly', () => {
    const tracker = createTracker();
    const cost = tracker.estimateCost('claude-sonnet-4-6', 1_000_000, 1_000_000);
    expect(cost).toBe(18.0);
  });

  it('tracks usage history', () => {
    const tracker = createTracker();
    tracker.recordUsage('claude-sonnet-4-6', 5000, 2000, 'article');
    const report = tracker.getReport();
    expect(report.history).toHaveLength(1);
    expect(report.totalCalls).toBe(1);
    expect(report.dailyArticles).toBe(1);
  });

  it('reports remaining budget', () => {
    const tracker = createTracker({ maxDailyUsd: 10 });
    tracker.recordUsage('claude-sonnet-4-6', 500000, 100000);
    const { budget } = tracker.canProceed();
    expect(budget.dailyRemaining).toBeLessThan(10);
    expect(budget.dailySpend).toBeGreaterThan(0);
  });
});
