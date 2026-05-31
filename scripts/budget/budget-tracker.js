const MODEL_COSTS = {
  // NVIDIA NIM — Free Endpoints (pas de cout API)
  'mistralai/mistral-large-3-675b-instruct-2512': { input: 0, output: 0 },
  'mistralai/mistral-nemotron': { input: 0, output: 0 },
  // Anthropic (si utilise en fallback)
  'claude-sonnet-4-6': { input: 3.0, output: 15.0 },
  'claude-haiku-4-5': { input: 0.80, output: 4.0 },
  'claude-opus-4-6': { input: 15.0, output: 75.0 },
  // OpenAI (reference)
  'gpt-4o': { input: 2.50, output: 10.0 },
  'gpt-4o-mini': { input: 0.15, output: 0.60 },
};

export function createTracker(limits = {}) {
  const state = {
    dailySpend: 0,
    monthlySpend: 0,
    dailyArticles: 0,
    totalCalls: 0,
    lastResetDay: new Date().toISOString().slice(0, 10),
    lastResetMonth: new Date().toISOString().slice(0, 7),
    history: [],
  };

  const maxDaily = limits.maxDailyUsd || 10;
  const maxMonthly = limits.maxMonthlyUsd || 200;
  const maxDailyArticles = limits.maxDailyArticles || 5;
  const maxCallsPerRun = limits.maxCallsPerRun || 10;

  function resetIfNeeded() {
    const today = new Date().toISOString().slice(0, 10);
    const thisMonth = new Date().toISOString().slice(0, 7);
    if (state.lastResetDay !== today) {
      state.dailySpend = 0;
      state.dailyArticles = 0;
      state.lastResetDay = today;
    }
    if (state.lastResetMonth !== thisMonth) {
      state.monthlySpend = 0;
      state.lastResetMonth = thisMonth;
    }
  }

  function estimateCost(model, inputTokens, outputTokens) {
    const costs = MODEL_COSTS[model] || MODEL_COSTS['claude-sonnet-4-6'];
    return (inputTokens / 1_000_000) * costs.input + (outputTokens / 1_000_000) * costs.output;
  }

  function canProceed() {
    resetIfNeeded();
    return {
      allowed: state.dailySpend < maxDaily
        && state.monthlySpend < maxMonthly
        && state.dailyArticles < maxDailyArticles,
      reason: state.dailySpend >= maxDaily ? 'daily_budget_exceeded'
        : state.monthlySpend >= maxMonthly ? 'monthly_budget_exceeded'
        : state.dailyArticles >= maxDailyArticles ? 'daily_article_limit'
        : null,
      budget: {
        dailySpend: state.dailySpend,
        dailyRemaining: maxDaily - state.dailySpend,
        monthlySpend: state.monthlySpend,
        monthlyRemaining: maxMonthly - state.monthlySpend,
        articlesToday: state.dailyArticles,
        articlesRemaining: maxDailyArticles - state.dailyArticles,
      },
    };
  }

  function recordUsage(model, inputTokens, outputTokens, purpose = 'article') {
    resetIfNeeded();
    const cost = estimateCost(model, inputTokens, outputTokens);
    state.dailySpend += cost;
    state.monthlySpend += cost;
    state.totalCalls += 1;
    if (purpose === 'article') state.dailyArticles += 1;
    state.history.push({
      timestamp: new Date().toISOString(),
      model,
      inputTokens,
      outputTokens,
      cost,
      purpose,
    });
    return { cost, totalDaily: state.dailySpend, totalMonthly: state.monthlySpend };
  }

  function getReport() {
    resetIfNeeded();
    return { ...state, limits: { maxDaily, maxMonthly, maxDailyArticles, maxCallsPerRun } };
  }

  return { canProceed, recordUsage, estimateCost, getReport };
}
