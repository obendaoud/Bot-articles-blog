CREATE TABLE IF NOT EXISTS niches (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    language VARCHAR(10) DEFAULT 'fr',
    keywords JSONB NOT NULL DEFAULT '[]',
    sources_config JSONB NOT NULL DEFAULT '{}',
    writer_config JSONB NOT NULL DEFAULT '{}',
    illustration_config JSONB NOT NULL DEFAULT '{}',
    publishing_config JSONB NOT NULL DEFAULT '{}',
    seo_config JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS articles (
    id SERIAL PRIMARY KEY,
    niche_id INTEGER REFERENCES niches(id),
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500),
    body_html TEXT,
    meta_description VARCHAR(320),
    tags JSONB DEFAULT '[]',
    images JSONB DEFAULT '[]',
    internal_links JSONB DEFAULT '[]',
    sources_used JSONB DEFAULT '[]',
    status VARCHAR(30) DEFAULT 'draft'
        CHECK (status IN ('draft','pending_review','approved','published','rejected')),
    review_notes TEXT,
    shopify_article_id VARCHAR(100),
    published_url VARCHAR(1000),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    published_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sources_index (
    id SERIAL PRIMARY KEY,
    url VARCHAR(2000) UNIQUE NOT NULL,
    niche_id INTEGER REFERENCES niches(id),
    title VARCHAR(500),
    content_hash VARCHAR(64),
    used_in_article_id INTEGER REFERENCES articles(id),
    collected_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS links_index (
    id SERIAL PRIMARY KEY,
    niche_id INTEGER REFERENCES niches(id),
    article_id INTEGER REFERENCES articles(id),
    shopify_article_id VARCHAR(100),
    url VARCHAR(1000) NOT NULL,
    title VARCHAR(500),
    keywords JSONB DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS publish_log (
    id SERIAL PRIMARY KEY,
    article_id INTEGER REFERENCES articles(id),
    platform VARCHAR(50) NOT NULL,
    shop_url VARCHAR(500),
    published_url VARCHAR(1000),
    status VARCHAR(30),
    published_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_articles_niche_status ON articles(niche_id, status);
CREATE INDEX idx_articles_created ON articles(created_at DESC);
CREATE INDEX idx_sources_url ON sources_index(url);
CREATE INDEX idx_sources_niche ON sources_index(niche_id, collected_at DESC);
CREATE INDEX idx_links_niche ON links_index(niche_id);

CREATE TABLE IF NOT EXISTS products_cache (
    id SERIAL PRIMARY KEY,
    niche_id INTEGER REFERENCES niches(id),
    shopify_product_id VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(500),
    handle VARCHAR(500),
    tags JSONB DEFAULT '[]',
    product_type VARCHAR(200),
    price_min DECIMAL(10,2),
    price_max DECIMAL(10,2),
    image_url VARCHAR(1000),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_products_niche ON products_cache(niche_id);
CREATE INDEX idx_products_title ON products_cache USING gin(to_tsvector('french', title));
