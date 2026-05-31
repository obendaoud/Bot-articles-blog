-- Migration 002: Add SEO features (IndexNow, Quality Gates, Budget, Topical Authority)

ALTER TABLE articles ADD COLUMN IF NOT EXISTS quality_score JSONB;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS structured_data JSONB;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS silo VARCHAR(200);
ALTER TABLE articles ADD COLUMN IF NOT EXISTS is_pillar BOOLEAN DEFAULT FALSE;
ALTER TABLE articles ADD COLUMN IF NOT EXISTS indexnow_submitted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS budget_log (
    id SERIAL PRIMARY KEY,
    niche_id INTEGER REFERENCES niches(id),
    model VARCHAR(100) NOT NULL,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cost_usd DECIMAL(10,6) NOT NULL,
    purpose VARCHAR(50) DEFAULT 'article',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seo_submissions (
    id SERIAL PRIMARY KEY,
    article_id INTEGER REFERENCES articles(id),
    url VARCHAR(1000) NOT NULL,
    engine VARCHAR(50) NOT NULL,
    status_code INTEGER,
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS topical_silos (
    id SERIAL PRIMARY KEY,
    niche_id INTEGER REFERENCES niches(id),
    name VARCHAR(200) NOT NULL,
    keywords JSONB DEFAULT '[]',
    target_count INTEGER DEFAULT 5,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(niche_id, name)
);

CREATE INDEX idx_budget_niche_date ON budget_log(niche_id, created_at DESC);
CREATE INDEX idx_budget_monthly ON budget_log(date_trunc('month', created_at));
CREATE INDEX idx_seo_submissions_article ON seo_submissions(article_id);
CREATE INDEX idx_articles_silo ON articles(silo);
CREATE INDEX idx_topical_silos_niche ON topical_silos(niche_id);
