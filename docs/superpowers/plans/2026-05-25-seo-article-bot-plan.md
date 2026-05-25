# SEO Article Bot — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a n8n-orchestrated pipeline that collects content from 5+ sources, generates SEO-optimized articles via AI, and publishes to Shopify for UPC France (Pokemon TCG + One Piece TCG).

**Architecture:** Self-hosted n8n (Docker) orchestrates a linear pipeline: Collector → Analyzer → Writer → Illustrator → Internal Linker → Reviewer → Publisher. Each step is a n8n node or sub-workflow. Code-heavy logic lives in Code nodes whose scripts are versioned in `scripts/`. PostgreSQL stores article index and metadata.

**Tech Stack:** n8n, Docker Compose, PostgreSQL, Node.js (Code nodes), Scrapy/Python (site scraping), Claude/OpenAI APIs, Reddit API, Shopify Admin API, Unsplash/Pexels APIs, Slack webhooks.

---

## File Structure

```
.
├── docker-compose.yml                  # EXISTS - n8n + PostgreSQL
├── .env.example                        # EXISTS - env vars template
├── config/
│   ├── pokemon-tcg.yml                 # CREATE - Pokemon niche config
│   └── one-piece-tcg.yml              # CREATE - One Piece niche config (Phase 3)
├── scripts/
│   ├── db/
│   │   └── schema.sql                 # CREATE - PostgreSQL schema
│   ├── card-api/
│   │   ├── tcgdex-client.js           # CREATE - TCGdex API wrapper (FR cards, sets)
│   │   ├── pokemontcg-client.js       # CREATE - PokemonTCG API wrapper (prices, images HD)
│   │   └── card-enricher.js           # CREATE - Combine both APIs, match cards in text
│   ├── collector/
│   │   ├── reddit-collector.js        # CREATE - Reddit API fetcher
│   │   ├── rss-collector.js           # CREATE - RSS feed parser
│   │   ├── site-scraper.js            # CREATE - Specialized site scraper
│   │   └── merge-normalize.js         # CREATE - Merge + dedup + normalize
│   ├── analyzer/
│   │   ├── content-scorer.js          # CREATE - Score content by SEO relevance
│   │   ├── dedup-checker.js           # CREATE - Anti-duplicate article check
│   │   └── brief-generator.js         # CREATE - Generate article brief via AI
│   ├── writer/
│   │   └── article-writer.js          # CREATE - Build prompt + call AI + format HTML
│   ├── illustrator/
│   │   ├── card-image-extractor.js    # CREATE - Extract card images from sources
│   │   └── stock-image-fetcher.js     # CREATE - Fetch from Unsplash/Pexels
│   ├── linker/
│   │   ├── internal-linker.js         # CREATE - Insert internal links in HTML
│   │   └── product-linker.js          # CREATE - Match articles to Shopify products
│   └── publisher/
│       └── shopify-publisher.js       # CREATE - Format + publish to Shopify
├── tests/
│   ├── collector.test.js              # CREATE - Collector unit tests
│   ├── analyzer.test.js               # CREATE - Analyzer unit tests
│   ├── writer.test.js                 # CREATE - Writer unit tests
│   ├── linker.test.js                 # CREATE - Linker unit tests
│   └── fixtures/                      # CREATE - Test fixtures (sample data)
│       ├── reddit-posts.json
│       ├── rss-items.json
│       ├── tcgdex-set-response.json   # CREATE - Sample TCGdex API response
│       ├── pokemontcg-card-response.json # CREATE - Sample PokemonTCG API response
│       └── sample-article.json
├── workflows/
│   ├── mvp-pokemon-pipeline.json      # CREATE - Main n8n workflow export
│   ├── error-handler.json             # CREATE - Error notification workflow
│   └── retro-linker.json             # CREATE - Retro-linking workflow (Phase 2)
├── scrapy-service/
│   ├── Dockerfile                      # CREATE - Python + Scrapy + FastAPI
│   ├── requirements.txt                # CREATE - scrapy, fastapi, uvicorn
│   ├── app.py                          # CREATE - HTTP API wrapper for Scrapy
│   └── spiders/
│       ├── pokemon_news.py             # CREATE - Pokemon.com news spider
│       ├── pokebeach.py                # CREATE - PokeBeach articles spider
│       └── onepiece_tcg.py             # CREATE - One Piece TCG sites spider
├── package.json                        # CREATE - For test deps + script runner
└── docs/
```

---

## Phase 1 : MVP Pokemon (Tasks 1-11)

---

### Task 1: Infrastructure — Start n8n + PostgreSQL

**Files:**
- Modify: `docker-compose.yml` (already exists, verify)
- Create: `.env` (from `.env.example`, local only)

- [ ] **Step 1: Copy env file and set basic credentials**

```bash
cp .env.example .env
```

Edit `.env` with real values:
```
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=<generate-strong-password>
N8N_ENCRYPTION_KEY=<generate-random-32-char-string>
POSTGRES_PASSWORD=<generate-strong-password>
```

- [ ] **Step 2: Start Docker containers**

```bash
docker compose up -d
```

Expected: Two containers running (`n8n`, `n8n-postgres`).

```bash
docker compose ps
```

Expected output:
```
NAME           SERVICE    STATUS
n8n            n8n        running
n8n-postgres   postgres   running (healthy)
```

- [ ] **Step 3: Verify n8n is accessible**

Open `http://localhost:5678` in browser. You should see the n8n login page. Log in with the credentials from `.env`.

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "chore: verify docker-compose setup for n8n + PostgreSQL"
```

---

### Task 2: Database Schema

**Files:**
- Create: `scripts/db/schema.sql`

- [ ] **Step 1: Write the schema SQL**

```sql
-- scripts/db/schema.sql
-- SEO Article Bot - Database Schema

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
```

- [ ] **Step 2: Apply schema to the running PostgreSQL**

```bash
docker compose exec -T postgres psql -U n8n -d n8n < scripts/db/schema.sql
```

Expected: `CREATE TABLE` x5, `CREATE INDEX` x5, no errors.

- [ ] **Step 3: Verify tables exist**

```bash
docker compose exec postgres psql -U n8n -d n8n -c "\dt"
```

Expected: Tables `niches`, `articles`, `sources_index`, `links_index`, `publish_log` listed.

- [ ] **Step 4: Commit**

```bash
git add scripts/db/schema.sql
git commit -m "feat: add PostgreSQL schema for articles, sources, links index"
```

---

### Task 3: Niche Config — Pokemon TCG

**Files:**
- Create: `config/pokemon-tcg.yml`

- [ ] **Step 1: Write the Pokemon niche config**

```yaml
# config/pokemon-tcg.yml
niche:
  name: "pokemon-tcg"
  language: "fr"
  keywords:
    - "carte Pokemon"
    - "Pokemon TCG"
    - "booster Pokemon"
    - "carte rare Pokemon"
    - "extension Pokemon"
    - "leak Pokemon"
    - "Pokemon edition 1"
    - "carte gradee Pokemon"

  sources:
    reddit:
      subreddits:
        - "PokemonTCG"
        - "pokemoncardcollectors"
        - "PokeInvesting"
      sort: "hot"
      time_filter: "day"
      min_score: 50
    rss:
      - url: "https://www.pokebeach.com/feed"
        name: "PokeBeach"
    sites:
      - url: "https://www.pokemon.com/fr/nouvelles-pokemon"
        name: "Pokemon.com FR"
        selector: ".news-list a"
      - url: "https://www.tcgplayer.com/categories/trading-and-collectible-card-games/pokemon"
        name: "TCGPlayer"
        type: "price_trends"

  writer:
    model: "claude-sonnet-4-6"
    tone: "passione, accessible, communautaire"
    word_count_min: 1200
    word_count_max: 1800
    persona: >
      Tu es un redacteur specialise dans les cartes Pokemon TCG.
      Tu suis le marche de pres, tu connais les extensions, les cotes,
      et tu parles comme un vrai fan qui partage ses connaissances.
      Ton style est naturel, engage, avec des opinions argumentees.

  illustrations:
    card_images: "extract_from_sources"
    card_image_priority: true
    hero: "ai_generated"
    hero_style: "illustration Pokemon coloree, style digital art, banniere blog"
    fallback: "stock_photos"
    max_images: 5

  publishing:
    platform: "shopify"
    shop_url: "https://upcfrance.shop"
    blog_handle: "actualites"
    frequency: "3_per_week"
    publish_days:
      - "lundi"
      - "mercredi"
      - "vendredi"
    publish_time: "09:00"
    default_tags:
      - "Pokemon"
      - "Pokemon TCG"

  seo:
    internal_linking: true
    max_internal_links: 5
    link_to_products: true
    link_to_collections: true
    collections_to_link:
      - "/collections/pokemon"
      - "/collections/cartes-gradees"
      - "/collections/cartes-a-l-unite"
    dedup_window_days: 30
```

- [ ] **Step 2: Commit**

```bash
git add config/pokemon-tcg.yml
git commit -m "feat: add Pokemon TCG niche configuration"
```

---

### Task 4: Project Setup — Node.js + Test Framework

**Files:**
- Create: `package.json`
- Create: `tests/fixtures/reddit-posts.json`
- Create: `tests/fixtures/rss-items.json`

- [ ] **Step 1: Initialize Node.js project**

```bash
npm init -y
```

- [ ] **Step 2: Install test dependencies**

```bash
npm install --save-dev vitest
npm install yaml node-fetch cheerio
```

- [ ] **Step 3: Update package.json scripts**

Edit `package.json` to set the test script:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest"
  }
}
```

- [ ] **Step 4: Create test fixture — Reddit posts**

```json
// tests/fixtures/reddit-posts.json
[
  {
    "title": "New Pokemon TCG leak: Prismatic Evolutions alternate arts revealed",
    "selftext": "Multiple new alternate art cards have been leaked for the upcoming Prismatic Evolutions set. The Umbreon and Eevee cards look incredible. Expected release date Q3 2026.",
    "url": "https://reddit.com/r/PokemonTCG/abc123",
    "permalink": "/r/PokemonTCG/comments/abc123/new_pokemon_tcg_leak/",
    "score": 1250,
    "num_comments": 342,
    "created_utc": 1748131200,
    "subreddit": "PokemonTCG",
    "link_flair_text": "Leak",
    "author": "poke_leaker_42"
  },
  {
    "title": "Is it worth investing in Japanese booster boxes right now?",
    "selftext": "With the yen being weak, Japanese boxes are cheaper than ever. The SV7 set has some amazing cards. What do you think about buying sealed Japanese product for long-term investment?",
    "url": "https://reddit.com/r/PokeInvesting/def456",
    "permalink": "/r/PokeInvesting/comments/def456/is_it_worth_investing/",
    "score": 89,
    "num_comments": 67,
    "created_utc": 1748044800,
    "subreddit": "PokeInvesting",
    "link_flair_text": "Discussion",
    "author": "collector_steve"
  },
  {
    "title": "PSA 10 Charizard Base Set sold for $42,000 yesterday",
    "selftext": "Another record sale for the iconic Charizard. The graded card market continues to show strong demand for vintage holos in gem mint condition.",
    "url": "https://reddit.com/r/pokemoncardcollectors/ghi789",
    "permalink": "/r/pokemoncardcollectors/comments/ghi789/psa_10_charizard/",
    "score": 567,
    "num_comments": 123,
    "created_utc": 1748044800,
    "subreddit": "pokemoncardcollectors",
    "link_flair_text": "Market",
    "author": "grading_guru"
  }
]
```

- [ ] **Step 5: Create test fixture — RSS items**

```json
// tests/fixtures/rss-items.json
[
  {
    "title": "Prismatic Evolutions: Full Set List and Card Gallery",
    "link": "https://www.pokebeach.com/2026/05/prismatic-evolutions-full-set-list",
    "description": "The complete card list for Prismatic Evolutions has been revealed. The set features 180 cards including 15 alternate art rares.",
    "pubDate": "2026-05-24T10:00:00Z",
    "source": "PokeBeach",
    "images": [
      "https://www.pokebeach.com/news/0526/prismatic-umbreon.jpg",
      "https://www.pokebeach.com/news/0526/prismatic-eevee.jpg"
    ]
  },
  {
    "title": "Pokemon TCG Pocket: New Expansion Coming June 2026",
    "link": "https://www.pokebeach.com/2026/05/pokemon-tcg-pocket-expansion",
    "description": "A new expansion for Pokemon TCG Pocket has been announced, featuring cards from the Prismatic Evolutions set.",
    "pubDate": "2026-05-23T14:30:00Z",
    "source": "PokeBeach",
    "images": []
  }
]
```

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tests/fixtures/
git commit -m "chore: init Node.js project with vitest and test fixtures"
```

---

### Task 5: Card API Wrapper — TCGdex + PokemonTCG

**Files:**
- Create: `scripts/card-api/tcgdex-client.js`
- Create: `scripts/card-api/pokemontcg-client.js`
- Create: `scripts/card-api/card-enricher.js`
- Create: `tests/card-api.test.js`
- Create: `tests/fixtures/tcgdex-set-response.json`
- Create: `tests/fixtures/pokemontcg-card-response.json`

- [ ] **Step 1: Create test fixtures from real API responses**

```json
// tests/fixtures/tcgdex-set-response.json
{
  "id": "sv04",
  "name": "Faille Paradoxe",
  "logo": "https://assets.tcgdex.net/fr/sv/sv04/logo",
  "symbol": "https://assets.tcgdex.net/univ/sv/sv04/symbol",
  "cardCount": { "total": 182, "official": 182 },
  "cards": [
    {
      "id": "sv04-1",
      "localId": "1",
      "name": "Chenipan",
      "image": "https://assets.tcgdex.net/fr/sv/sv04/001/high"
    },
    {
      "id": "sv04-100",
      "localId": "100",
      "name": "Dracaufeu ex",
      "image": "https://assets.tcgdex.net/fr/sv/sv04/100/high"
    }
  ]
}
```

```json
// tests/fixtures/pokemontcg-card-response.json
{
  "data": [
    {
      "id": "sv4-100",
      "name": "Charizard ex",
      "supertype": "Pokemon",
      "subtypes": ["Stage 2", "ex"],
      "hp": "330",
      "types": ["Fire"],
      "set": {
        "id": "sv4",
        "name": "Paradox Rift",
        "series": "Scarlet & Violet"
      },
      "number": "100",
      "rarity": "Double Rare",
      "images": {
        "small": "https://images.pokemontcg.io/sv4/100.png",
        "large": "https://images.pokemontcg.io/sv4/100_hires.png"
      },
      "tcgplayer": {
        "url": "https://prices.pokemontcg.io/tcgplayer/sv4-100",
        "prices": {
          "holofoil": { "low": 8.5, "mid": 12.0, "high": 18.0, "market": 11.5 }
        }
      },
      "cardmarket": {
        "url": "https://prices.pokemontcg.io/cardmarket/sv4-100",
        "prices": {
          "averageSellPrice": 10.25,
          "lowPrice": 7.5,
          "trendPrice": 11.0
        }
      }
    }
  ]
}
```

- [ ] **Step 2: Write the failing tests**

```js
// tests/card-api.test.js
import { describe, it, expect } from 'vitest';
import { searchSetFr, searchCardFr, buildCardImageUrl } from '../scripts/card-api/tcgdex-client.js';
import { searchCardByName, extractPrices, extractImageHd } from '../scripts/card-api/pokemontcg-client.js';
import { enrichArticleWithCards, detectCardNames } from '../scripts/card-api/card-enricher.js';
import tcgdexFixture from './fixtures/tcgdex-set-response.json';
import pokemontcgFixture from './fixtures/pokemontcg-card-response.json';

describe('TCGdex Client', () => {
  it('parses set response and extracts card list', () => {
    const cards = searchSetFr(tcgdexFixture);
    expect(cards).toHaveLength(2);
    expect(cards[0]).toEqual({
      id: 'sv04-1',
      name: 'Chenipan',
      imageUrl: 'https://assets.tcgdex.net/fr/sv/sv04/001/high.png',
      set: 'Faille Paradoxe',
      lang: 'fr',
    });
  });

  it('builds correct image URL with extension', () => {
    const url = buildCardImageUrl('https://assets.tcgdex.net/fr/sv/sv04/001/high');
    expect(url).toBe('https://assets.tcgdex.net/fr/sv/sv04/001/high.png');
  });
});

describe('PokemonTCG Client', () => {
  it('extracts card data with prices', () => {
    const card = searchCardByName(pokemontcgFixture);
    expect(card).toEqual({
      id: 'sv4-100',
      name: 'Charizard ex',
      rarity: 'Double Rare',
      types: ['Fire'],
      hp: '330',
      set: 'Paradox Rift',
      imageUrl: 'https://images.pokemontcg.io/sv4/100_hires.png',
      prices: expect.objectContaining({
        cardmarket: expect.objectContaining({ trendPrice: 11.0 }),
      }),
    });
  });

  it('extracts Cardmarket prices', () => {
    const prices = extractPrices(pokemontcgFixture.data[0]);
    expect(prices.cardmarket.trendPrice).toBe(11.0);
    expect(prices.tcgplayer.market).toBe(11.5);
  });
});

describe('Card Enricher', () => {
  it('detects card names in text', () => {
    const text = 'Le nouveau Dracaufeu ex de Faille Paradoxe est incroyable. Chenipan aussi.';
    const cardNames = detectCardNames(text, [
      { name: 'Dracaufeu ex', id: 'sv04-100' },
      { name: 'Chenipan', id: 'sv04-1' },
      { name: 'Pikachu V', id: 'sv04-50' },
    ]);
    expect(cardNames).toEqual(['Dracaufeu ex', 'Chenipan']);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npm test -- tests/card-api.test.js
```

Expected: FAIL — modules not found.

- [ ] **Step 4: Implement TCGdex client**

```js
// scripts/card-api/tcgdex-client.js

const TCGDEX_BASE = 'https://api.tcgdex.net/v2/fr';

export function searchSetFr(setResponse) {
  return (setResponse.cards || []).map(card => ({
    id: card.id,
    name: card.name,
    imageUrl: buildCardImageUrl(card.image),
    set: setResponse.name,
    lang: 'fr',
  }));
}

export function searchCardFr(cardResponse) {
  return {
    id: cardResponse.id,
    name: cardResponse.name,
    imageUrl: buildCardImageUrl(cardResponse.image),
    set: cardResponse.set?.name || '',
    lang: 'fr',
  };
}

export function buildCardImageUrl(baseUrl) {
  if (!baseUrl) return '';
  return baseUrl.endsWith('.png') ? baseUrl : `${baseUrl}.png`;
}

export function buildSetUrl(setId) {
  return `${TCGDEX_BASE}/sets/${setId}`;
}

export function buildCardUrl(cardId) {
  return `${TCGDEX_BASE}/cards/${cardId}`;
}
```

- [ ] **Step 5: Implement PokemonTCG client**

```js
// scripts/card-api/pokemontcg-client.js

const POKEMONTCG_BASE = 'https://api.pokemontcg.io/v2';

export function searchCardByName(response) {
  const card = response.data?.[0];
  if (!card) return null;
  return {
    id: card.id,
    name: card.name,
    rarity: card.rarity || 'Unknown',
    types: card.types || [],
    hp: card.hp || '',
    set: card.set?.name || '',
    imageUrl: extractImageHd(card),
    prices: extractPrices(card),
  };
}

export function extractPrices(card) {
  return {
    tcgplayer: card.tcgplayer?.prices?.holofoil || card.tcgplayer?.prices?.normal || {},
    cardmarket: card.cardmarket?.prices || {},
  };
}

export function extractImageHd(card) {
  return card.images?.large || card.images?.small || '';
}

export function buildSearchUrl(cardName) {
  return `${POKEMONTCG_BASE}/cards?q=name:"${encodeURIComponent(cardName)}"&pageSize=1`;
}
```

- [ ] **Step 6: Implement Card Enricher**

```js
// scripts/card-api/card-enricher.js

export function detectCardNames(text, knownCards) {
  return knownCards
    .filter(card => text.includes(card.name))
    .map(card => card.name);
}

export function buildCardInsert(card, prices) {
  const priceText = prices?.cardmarket?.trendPrice
    ? ` — Prix Cardmarket : ~${prices.cardmarket.trendPrice.toFixed(2)} EUR`
    : '';
  return {
    name: card.name,
    imageUrl: card.imageUrl,
    alt: `Carte ${card.name} - ${card.set}`,
    caption: `${card.name} (${card.set})${priceText}`,
    priceData: prices,
  };
}

export function enrichArticleWithCards(html, cardInserts) {
  let enriched = html;
  for (const card of cardInserts) {
    const mention = new RegExp(`(${escapeRegex(card.name)})`, 'i');
    const imgTag = `<figure class="card-image"><img src="${card.imageUrl}" alt="${card.alt}" loading="lazy"/><figcaption>${card.caption}</figcaption></figure>`;
    enriched = enriched.replace(mention, `$1\n${imgTag}`);
  }
  return enriched;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
```

- [ ] **Step 7: Run tests to verify they pass**

```bash
npm test -- tests/card-api.test.js
```

Expected: All tests PASS.

- [ ] **Step 8: Commit**

```bash
git add scripts/card-api/ tests/card-api.test.js tests/fixtures/tcgdex-set-response.json tests/fixtures/pokemontcg-card-response.json
git commit -m "feat: add card API wrapper (TCGdex + PokemonTCG) with enricher"
```

---

### Task 6: Collector — Reddit Source

**Files:**
- Create: `scripts/collector/reddit-collector.js`
- Create: `tests/collector.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/collector.test.js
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
        publishedAt: '2025-05-25T00:00:00.000Z',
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/collector.test.js
```

Expected: FAIL — module not found.

- [ ] **Step 3: Write the implementation**

```js
// scripts/collector/reddit-collector.js

export function normalizeRedditPosts(posts) {
  return posts.map(post => ({
    title: post.title,
    content: post.selftext || '',
    url: post.url,
    source: `reddit:${post.subreddit}`,
    score: post.score,
    comments: post.num_comments,
    publishedAt: new Date(post.created_utc * 1000).toISOString(),
    tags: post.link_flair_text ? [post.link_flair_text] : [],
    isLeak: isLeakPost(post),
    images: [],
  }));
}

function isLeakPost(post) {
  const leakKeywords = ['leak', 'leaked', 'rumor', 'rumour', 'revealed', 'spoiler'];
  const titleLower = post.title.toLowerCase();
  const flairLower = (post.link_flair_text || '').toLowerCase();
  return leakKeywords.some(kw => titleLower.includes(kw) || flairLower.includes(kw));
}

export function filterByScore(items, minScore) {
  return items.filter(item => item.score >= minScore);
}

export function detectLeaks(items) {
  return items.filter(item => item.isLeak);
}

export function buildRedditUrl(subreddit, sort, timeFilter) {
  return `https://oauth.reddit.com/r/${subreddit}/${sort}?t=${timeFilter}&limit=25`;
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/collector.test.js
```

Expected: 3 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/collector/reddit-collector.js tests/collector.test.js
git commit -m "feat: add Reddit collector with normalize, filter, leak detection"
```

---

### Task 7: Collector — RSS Source

**Files:**
- Create: `scripts/collector/rss-collector.js`
- Modify: `tests/collector.test.js`

- [ ] **Step 1: Write the failing test**

Append to `tests/collector.test.js`:

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/collector.test.js
```

Expected: FAIL — rss-collector module not found.

- [ ] **Step 3: Write the implementation**

```js
// scripts/collector/rss-collector.js

export function normalizeRssItems(items) {
  return items.map(item => ({
    title: item.title,
    content: item.description || '',
    url: item.link,
    source: `rss:${item.source}`,
    score: 0,
    comments: 0,
    publishedAt: new Date(item.pubDate).toISOString(),
    tags: [],
    isLeak: false,
    images: item.images || [],
  }));
}

export function extractImagesFromRss(items) {
  return items.flatMap(item => item.images);
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/collector.test.js
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/collector/rss-collector.js tests/collector.test.js
git commit -m "feat: add RSS collector with normalize and image extraction"
```

---

### Task 8: Collector — Merge, Normalize & Dedup

**Files:**
- Create: `scripts/collector/merge-normalize.js`
- Modify: `tests/collector.test.js`

- [ ] **Step 1: Write the failing test**

Append to `tests/collector.test.js`:

```js
import { mergeSourceItems, deduplicateByUrl, ensureMinSources } from '../scripts/collector/merge-normalize.js';

describe('Merge & Normalize', () => {
  const redditItems = [
    { title: 'A', url: 'https://reddit.com/a', source: 'reddit:PokemonTCG', score: 100 },
    { title: 'B', url: 'https://reddit.com/b', source: 'reddit:PokeInvesting', score: 50 },
  ];

  const rssItems = [
    { title: 'C', url: 'https://pokebeach.com/c', source: 'rss:PokeBeach', score: 0 },
    { title: 'A duplicate', url: 'https://reddit.com/a', source: 'rss:Other', score: 0 },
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
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/collector.test.js
```

Expected: FAIL — merge-normalize module not found.

- [ ] **Step 3: Write the implementation**

```js
// scripts/collector/merge-normalize.js

export function mergeSourceItems(sourceArrays) {
  return sourceArrays.flat();
}

export function deduplicateByUrl(items) {
  const byUrl = new Map();
  for (const item of items) {
    const existing = byUrl.get(item.url);
    if (!existing || item.score > existing.score) {
      byUrl.set(item.url, item);
    }
  }
  return Array.from(byUrl.values());
}

export function ensureMinSources(items, minSources) {
  const distinctSources = new Set(items.map(i => i.source));
  if (distinctSources.size < minSources) {
    throw new Error(
      `Not enough distinct sources: got ${distinctSources.size}, need ${minSources}`
    );
  }
  return items;
}

export function sortByRelevance(items) {
  return [...items].sort((a, b) => {
    if (a.isLeak && !b.isLeak) return -1;
    if (!a.isLeak && b.isLeak) return 1;
    return b.score - a.score;
  });
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/collector.test.js
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/collector/merge-normalize.js tests/collector.test.js
git commit -m "feat: add merge, dedup, min-source validation for collector"
```

---

### Task 9: Analyzer — Content Scoring & Brief Generation

**Files:**
- Create: `scripts/analyzer/content-scorer.js`
- Create: `scripts/analyzer/brief-generator.js`
- Create: `tests/analyzer.test.js`

- [ ] **Step 1: Write the failing test for content scorer**

```js
// tests/analyzer.test.js
import { describe, it, expect } from 'vitest';
import { scoreItem, rankItems } from '../scripts/analyzer/content-scorer.js';

describe('Content Scorer', () => {
  const keywords = ['carte Pokemon', 'leak Pokemon', 'extension Pokemon'];

  describe('scoreItem', () => {
    it('scores higher for keyword matches in title', () => {
      const item = { title: 'Nouvelle leak Pokemon: extension confirmee', content: '', score: 100, isLeak: true };
      const result = scoreItem(item, keywords);
      expect(result.seoScore).toBeGreaterThan(0);
      expect(result.seoScore).toBeGreaterThan(50);
    });

    it('scores higher for leaks', () => {
      const leak = { title: 'Leak Pokemon', content: '', score: 50, isLeak: true };
      const normal = { title: 'News Pokemon', content: '', score: 50, isLeak: false };
      expect(scoreItem(leak, keywords).seoScore).toBeGreaterThan(scoreItem(normal, keywords).seoScore);
    });
  });

  describe('rankItems', () => {
    it('returns items sorted by seoScore descending', () => {
      const items = [
        { title: 'Low relevance post', content: '', score: 10, isLeak: false },
        { title: 'leak Pokemon extension carte Pokemon', content: '', score: 500, isLeak: true },
        { title: 'carte Pokemon news', content: '', score: 200, isLeak: false },
      ];
      const ranked = rankItems(items, keywords);
      expect(ranked[0].seoScore).toBeGreaterThanOrEqual(ranked[1].seoScore);
      expect(ranked[1].seoScore).toBeGreaterThanOrEqual(ranked[2].seoScore);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/analyzer.test.js
```

Expected: FAIL — content-scorer module not found.

- [ ] **Step 3: Write content scorer implementation**

```js
// scripts/analyzer/content-scorer.js

export function scoreItem(item, keywords) {
  let seoScore = 0;
  const titleLower = item.title.toLowerCase();
  const contentLower = (item.content || '').toLowerCase();

  for (const kw of keywords) {
    const kwLower = kw.toLowerCase();
    if (titleLower.includes(kwLower)) seoScore += 30;
    if (contentLower.includes(kwLower)) seoScore += 10;
  }

  if (item.isLeak) seoScore += 50;

  seoScore += Math.min(item.score / 10, 20);

  return { ...item, seoScore };
}

export function rankItems(items, keywords) {
  return items
    .map(item => scoreItem(item, keywords))
    .sort((a, b) => b.seoScore - a.seoScore);
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/analyzer.test.js
```

Expected: All tests PASS.

- [ ] **Step 5: Write the brief generator**

```js
// scripts/analyzer/brief-generator.js

export function buildBriefPrompt(topItems, nicheConfig) {
  const sourceSummaries = topItems.slice(0, 8).map((item, i) =>
    `Source ${i + 1} [${item.source}]: "${item.title}"\n${item.content.slice(0, 500)}`
  ).join('\n\n');

  const isLeakArticle = topItems.some(item => item.isLeak);
  const articleType = isLeakArticle ? 'analyse de leak' : 'article informatif';

  return `Tu es un planificateur de contenu SEO pour un blog sur les ${nicheConfig.name}.

Voici les sources collectees aujourd'hui :

${sourceSummaries}

A partir de ces sources, genere un brief d'article de type "${articleType}" au format JSON strict :

{
  "titre": "Titre optimise SEO (60-70 caracteres)",
  "meta_description": "Meta description SEO (150-160 caracteres)",
  "plan": [
    {"h2": "Titre de section", "points": ["point 1", "point 2"]},
    {"h2": "Autre section", "points": ["point 1"]}
  ],
  "mots_cles_principaux": ["mot1", "mot2", "mot3"],
  "mots_cles_secondaires": ["mot4", "mot5"],
  "angle": "Description de l'angle editorial en 1 phrase",
  "sources_a_citer": ["url1", "url2"],
  "type": "${articleType}"
}

Mots-cles de la niche a cibler : ${nicheConfig.keywords.join(', ')}
Ton : ${nicheConfig.writer?.tone || 'professionnel et accessible'}`;
}

export function parseBriefResponse(responseText) {
  const jsonMatch = responseText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON found in brief response');
  return JSON.parse(jsonMatch[0]);
}
```

- [ ] **Step 6: Commit**

```bash
git add scripts/analyzer/ tests/analyzer.test.js
git commit -m "feat: add content scorer and brief generator for analyzer"
```

---

### Task 10: Writer — Article Generation

**Files:**
- Create: `scripts/writer/article-writer.js`
- Create: `tests/writer.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/writer.test.js
import { describe, it, expect } from 'vitest';
import { buildWritingPrompt, validateArticleOutput } from '../scripts/writer/article-writer.js';

describe('Article Writer', () => {
  const brief = {
    titre: 'Leak Pokemon: les arts alternatifs de Evolutions Prismatiques revelees',
    meta_description: 'Decouvrez les nouvelles cartes leakees de Evolutions Prismatiques.',
    plan: [
      { h2: 'Les cartes revelees', points: ['Umbreon alt art', 'Eevee alt art'] },
      { h2: 'Impact sur le marche', points: ['Prix attendus', 'Comparaison'] },
    ],
    mots_cles_principaux: ['leak Pokemon', 'Evolutions Prismatiques', 'carte Pokemon'],
    angle: 'Analyse des leaks avec predictions de valeur',
    sources_a_citer: ['https://reddit.com/r/PokemonTCG/abc123'],
    type: 'analyse de leak',
  };

  const nicheConfig = {
    writer: {
      model: 'claude-sonnet-4-6',
      tone: 'passione, accessible, communautaire',
      word_count_min: 1200,
      word_count_max: 1800,
      persona: 'Tu es un redacteur specialise Pokemon TCG.',
    },
  };

  describe('buildWritingPrompt', () => {
    it('includes the brief title in the prompt', () => {
      const prompt = buildWritingPrompt(brief, nicheConfig);
      expect(prompt).toContain(brief.titre);
    });

    it('includes word count constraints', () => {
      const prompt = buildWritingPrompt(brief, nicheConfig);
      expect(prompt).toContain('1200');
      expect(prompt).toContain('1800');
    });

    it('includes the persona', () => {
      const prompt = buildWritingPrompt(brief, nicheConfig);
      expect(prompt).toContain('redacteur specialise');
    });
  });

  describe('validateArticleOutput', () => {
    it('accepts valid HTML article', () => {
      const html = '<h1>Title</h1><h2>Section</h2><p>Content here with enough words to pass validation. '.repeat(50) + '</p>';
      expect(() => validateArticleOutput(html, 200, 5000)).not.toThrow();
    });

    it('rejects article that is too short', () => {
      const html = '<h1>Title</h1><p>Too short</p>';
      expect(() => validateArticleOutput(html, 200, 5000)).toThrow('too short');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/writer.test.js
```

Expected: FAIL — article-writer module not found.

- [ ] **Step 3: Write the implementation**

```js
// scripts/writer/article-writer.js

export function buildWritingPrompt(brief, nicheConfig) {
  const wc = nicheConfig.writer;
  const plan = brief.plan.map(s =>
    `## ${s.h2}\n${s.points.map(p => `- ${p}`).join('\n')}`
  ).join('\n\n');

  return `${wc.persona}

Ton style : ${wc.tone}

Redige un article de blog complet en HTML en suivant ce brief :

**Titre** : ${brief.titre}
**Type** : ${brief.type}
**Angle** : ${brief.angle}

**Plan a suivre** :
${plan}

**Mots-cles a integrer naturellement** : ${brief.mots_cles_principaux.join(', ')}

**Contraintes** :
- Entre ${wc.word_count_min} et ${wc.word_count_max} mots
- HTML structure : utilise <h1> pour le titre, <h2> pour les sections, <p> pour les paragraphes, <ul>/<li> pour les listes
- Ton naturel : pas de phrases generiques type "Dans cet article nous allons voir..."
- Cite les sources naturellement dans le texte
- Ajoute des emplacements pour les images avec la balise <!-- IMAGE: description de l'image souhaitee -->
- Termine par une section de conclusion engageante

**Sources a citer** : ${brief.sources_a_citer.join(', ')}

**Format de sortie** : HTML uniquement, pas de markdown, pas de blocs de code.`;
}

export function validateArticleOutput(html, minWords, maxWords) {
  const textContent = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = textContent.split(' ').length;

  if (wordCount < minWords) {
    throw new Error(`Article too short: ${wordCount} words (min: ${minWords})`);
  }
  if (wordCount > maxWords) {
    throw new Error(`Article too long: ${wordCount} words (max: ${maxWords})`);
  }

  return { wordCount, isValid: true };
}

export function extractMetaFromArticle(html, brief) {
  return {
    title: brief.titre,
    meta_description: brief.meta_description,
    tags: brief.mots_cles_principaux,
    slug: brief.titre
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/writer.test.js
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/writer/article-writer.js tests/writer.test.js
git commit -m "feat: add article writer with prompt builder and validation"
```

---

### Task 11: Internal Linker + Product Linker

**Files:**
- Create: `scripts/linker/internal-linker.js`
- Create: `tests/linker.test.js`

- [ ] **Step 1: Write the failing test**

```js
// tests/linker.test.js
import { describe, it, expect } from 'vitest';
import { findLinkOpportunities, insertLinks } from '../scripts/linker/internal-linker.js';

describe('Internal Linker', () => {
  const existingArticles = [
    {
      id: 1,
      title: 'Guide complet des sets Pokemon WoTC francais',
      url: '/blogs/actualites/guide-complet-des-sets-pokemon-wotc-francais-1999-2003',
      keywords: ['WoTC', 'sets Pokemon', 'edition 1', 'vintage'],
    },
    {
      id: 2,
      title: 'Comment reconnaitre une carte Pokemon edition 1',
      url: '/blogs/actualites/comment-reconnaitre-une-carte-pokemon-edition-1-francaise',
      keywords: ['edition 1', 'carte Pokemon', 'authentification'],
    },
  ];

  const collections = [
    { title: 'Cartes gradees', url: '/collections/cartes-gradees', keywords: ['gradee', 'PSA', 'CGC', 'grade'] },
    { title: 'Pokemon', url: '/collections/pokemon', keywords: ['Pokemon', 'booster', 'display'] },
  ];

  describe('findLinkOpportunities', () => {
    it('finds matching articles based on keywords in text', () => {
      const html = '<p>Cette carte vintage edition 1 WoTC est une merveille pour les collectionneurs.</p>';
      const links = findLinkOpportunities(html, existingArticles, collections, 5);

      expect(links.length).toBeGreaterThan(0);
      expect(links.some(l => l.url.includes('wotc'))).toBe(true);
    });

    it('respects max links limit', () => {
      const html = '<p>Pokemon edition 1 WoTC vintage gradee PSA booster display carte Pokemon authentification.</p>';
      const links = findLinkOpportunities(html, existingArticles, collections, 2);

      expect(links.length).toBeLessThanOrEqual(2);
    });
  });

  describe('insertLinks', () => {
    it('inserts anchor tags into HTML at keyword positions', () => {
      const html = '<p>Les cartes WoTC sont tres recherchees par les collectionneurs de cartes gradees.</p>';
      const links = [
        { keyword: 'WoTC', url: '/blogs/actualites/guide-wotc', title: 'Guide WoTC' },
        { keyword: 'cartes gradees', url: '/collections/cartes-gradees', title: 'Cartes gradees' },
      ];
      const result = insertLinks(html, links);

      expect(result).toContain('<a href="/blogs/actualites/guide-wotc"');
      expect(result).toContain('<a href="/collections/cartes-gradees"');
    });

    it('does not insert links inside existing anchor tags', () => {
      const html = '<p>Voir <a href="/test">WoTC cards</a> et aussi WoTC vintage.</p>';
      const links = [{ keyword: 'WoTC', url: '/guide', title: 'Guide' }];
      const result = insertLinks(html, links);

      const anchorCount = (result.match(/<a /g) || []).length;
      expect(anchorCount).toBe(2);
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npm test -- tests/linker.test.js
```

Expected: FAIL — internal-linker module not found.

- [ ] **Step 3: Write the implementation**

```js
// scripts/linker/internal-linker.js

export function findLinkOpportunities(html, existingArticles, collections, maxLinks) {
  const textContent = html.replace(/<[^>]*>/g, ' ').toLowerCase();
  const opportunities = [];

  for (const article of existingArticles) {
    for (const kw of article.keywords) {
      if (textContent.includes(kw.toLowerCase())) {
        opportunities.push({
          keyword: kw,
          url: article.url,
          title: article.title,
          type: 'article',
          relevance: countOccurrences(textContent, kw.toLowerCase()),
        });
        break;
      }
    }
  }

  for (const col of collections) {
    for (const kw of col.keywords) {
      if (textContent.includes(kw.toLowerCase())) {
        opportunities.push({
          keyword: kw,
          url: col.url,
          title: col.title,
          type: 'collection',
          relevance: countOccurrences(textContent, kw.toLowerCase()),
        });
        break;
      }
    }
  }

  return opportunities
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, maxLinks);
}

function countOccurrences(text, keyword) {
  let count = 0;
  let pos = 0;
  while ((pos = text.indexOf(keyword, pos)) !== -1) {
    count++;
    pos += keyword.length;
  }
  return count;
}

export function insertLinks(html, links) {
  let result = html;

  for (const link of links) {
    const regex = new RegExp(
      `(?<!<a[^>]*>.*?)\\b(${escapeRegex(link.keyword)})\\b(?![^<]*<\\/a>)`,
      'i'
    );
    result = result.replace(
      regex,
      `<a href="${link.url}" title="${link.title}">$1</a>`
    );
  }

  return result;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npm test -- tests/linker.test.js
```

Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/linker/internal-linker.js tests/linker.test.js
git commit -m "feat: add internal linker with keyword matching and HTML injection"
```

---

## Phase 2 : Pipeline Complet dans n8n (Tasks 11-16)

---

### Task 12: Build the n8n MVP Workflow — Collector Nodes

This task and the following tasks (12-15) are built directly in the n8n UI. After each is wired up, export the workflow JSON to `workflows/`.

**Files:**
- Create: `workflows/mvp-pokemon-pipeline.json` (exported from n8n)

**Prerequisites:** n8n running at `http://localhost:5678`, API keys in n8n credentials.

- [ ] **Step 1: Set up n8n credentials**

In the n8n UI (`http://localhost:5678`), go to **Credentials** and create:

1. **Reddit OAuth** — Type: "HTTP Request (OAuth2)"
   - Authorization URL: `https://www.reddit.com/api/v1/authorize`
   - Access Token URL: `https://www.reddit.com/api/v1/access_token`
   - Client ID: from `.env` `REDDIT_CLIENT_ID`
   - Client Secret: from `.env` `REDDIT_CLIENT_SECRET`
   - Scope: `read`

2. **Anthropic API** — Type: "HTTP Request (Header Auth)"
   - Header Name: `x-api-key`
   - Header Value: from `.env` `ANTHROPIC_API_KEY`

3. **Shopify Admin** — Type: "Shopify API"
   - Shop URL: `upcfrance.shop`
   - Admin API Token: from `.env` `SHOPIFY_ADMIN_API_TOKEN`

4. **Unsplash API** — Type: "HTTP Request (Header Auth)"
   - Header Name: `Authorization`
   - Header Value: `Client-ID <UNSPLASH_ACCESS_KEY>`

- [ ] **Step 2: Create new workflow "MVP Pokemon Pipeline"**

In n8n, create a new workflow named "MVP Pokemon Pipeline".

- [ ] **Step 3: Add Cron trigger node**

- Node: **Schedule Trigger**
- Settings: Monday/Wednesday/Friday at 09:00 (Europe/Paris)
- Output: `{ "niche": "pokemon-tcg", "date": "{{$now.format('yyyy-MM-dd')}}" }`

- [ ] **Step 4: Add Reddit collector nodes (3 parallel HTTP Request nodes)**

For each subreddit (PokemonTCG, pokemoncardcollectors, PokeInvesting):
- Node: **HTTP Request**
- Method: GET
- URL: `https://oauth.reddit.com/r/{subreddit}/hot?t=day&limit=25`
- Authentication: Reddit OAuth credential
- Header: `User-Agent: n8n-seo-bot/1.0`

- [ ] **Step 5: Add RSS Feed Reader node**

- Node: **RSS Feed Read**
- URL: `https://www.pokebeach.com/feed`

- [ ] **Step 6: Add HTTP Request nodes — Scrapy spiders (Pokemon.com + PokeBeach)**

The Scrapy service runs as a Docker container (`scrapy-service:8000`) on the same Docker network as n8n.

Spider 1 — Pokemon.com news:
- Node: **HTTP Request**
- Method: POST
- URL: `http://scrapy:8000/scrape`
- Body: `{ "spider": "pokemon_news" }`

Spider 2 — PokeBeach articles:
- Node: **HTTP Request**
- Method: POST
- URL: `http://scrapy:8000/scrape`
- Body: `{ "spider": "pokebeach" }`

Both return `{ "items": [...], "count": N }`. Each item has `title`, `url`, `content`, `source`, `images`, `isLeak`, `score`.

- [ ] **Step 7: Add Code node — Merge & Normalize (all 5+ sources)**

- Node: **Code**
- Paste the content from `scripts/collector/merge-normalize.js` adapted for n8n.
- This node receives items from Reddit (3 subreddits), RSS (PokeBeach), and Pokemon.com scraper = 5 distinct sources.

```js
// Receives items from all collector branches
const allItems = [];

// Reddit items (from branches 1-3)
for (const branch of $input.all()) {
  const data = branch.json;
  if (data.data?.children) {
    for (const child of data.data.children) {
      const post = child.data;
      allItems.push({
        title: post.title,
        content: post.selftext || '',
        url: `https://reddit.com${post.permalink}`,
        source: `reddit:${post.subreddit}`,
        score: post.score,
        isLeak: /leak|rumor|revealed|spoiler/i.test(post.title + (post.link_flair_text || '')),
        images: [],
        publishedAt: new Date(post.created_utc * 1000).toISOString(),
      });
    }
  }
  // RSS items
  if (data.title && data.link) {
    allItems.push({
      title: data.title,
      content: data.contentSnippet || data.content || '',
      url: data.link,
      source: 'rss:PokeBeach',
      score: 0,
      isLeak: false,
      images: [],
      publishedAt: data.isoDate || new Date().toISOString(),
    });
  }
}

// Deduplicate
const seen = new Map();
for (const item of allItems) {
  if (!seen.has(item.url) || item.score > seen.get(item.url).score) {
    seen.set(item.url, item);
  }
}

const deduped = Array.from(seen.values())
  .sort((a, b) => {
    if (a.isLeak && !b.isLeak) return -1;
    if (!a.isLeak && b.isLeak) return 1;
    return b.score - a.score;
  });

return [{ json: { items: deduped, sourceCount: new Set(deduped.map(i => i.source)).size } }];
```

- [ ] **Step 8: Export workflow and commit**

In n8n: **Menu → Download** → save as `workflows/mvp-pokemon-pipeline.json`.

```bash
git add workflows/mvp-pokemon-pipeline.json
git commit -m "feat: add n8n MVP workflow — collector nodes (Reddit + RSS)"
```

---

### Task 13: Build n8n Workflow — Analyzer + Writer Nodes

**Files:**
- Modify: `workflows/mvp-pokemon-pipeline.json` (re-export)

- [ ] **Step 1: Add Code node — Content Scorer**

After the Merge node, add a **Code** node:

```js
const items = $input.first().json.items;
const keywords = ['carte Pokemon', 'Pokemon TCG', 'booster Pokemon', 'carte rare Pokemon',
                   'extension Pokemon', 'leak Pokemon'];

const scored = items.map(item => {
  let seoScore = 0;
  const titleLower = item.title.toLowerCase();
  const contentLower = item.content.toLowerCase();
  for (const kw of keywords) {
    if (titleLower.includes(kw.toLowerCase())) seoScore += 30;
    if (contentLower.includes(kw.toLowerCase())) seoScore += 10;
  }
  if (item.isLeak) seoScore += 50;
  seoScore += Math.min(item.score / 10, 20);
  return { ...item, seoScore };
});

const topItems = scored.sort((a, b) => b.seoScore - a.seoScore).slice(0, 8);
const isLeakArticle = topItems.some(i => i.isLeak);

return [{ json: { topItems, isLeakArticle, type: isLeakArticle ? 'analyse de leak' : 'article informatif' } }];
```

- [ ] **Step 2: Add HTTP Request node — Brief Generation (Claude API)**

- Node: **HTTP Request**
- Method: POST
- URL: `https://api.anthropic.com/v1/messages`
- Authentication: Anthropic credential
- Headers: `anthropic-version: 2023-06-01`, `content-type: application/json`
- Body (JSON):

```json
{
  "model": "claude-sonnet-4-6",
  "max_tokens": 2000,
  "messages": [{
    "role": "user",
    "content": "{{ $json.briefPrompt }}"
  }]
}
```

Add a **Code** node before this to build the prompt using the logic from `scripts/analyzer/brief-generator.js`.

- [ ] **Step 3: Add Code node — Parse Brief Response**

```js
const response = $input.first().json;
const text = response.content[0].text;
const jsonMatch = text.match(/\{[\s\S]*\}/);
if (!jsonMatch) throw new Error('No JSON in brief response');
const brief = JSON.parse(jsonMatch[0]);
return [{ json: { brief } }];
```

- [ ] **Step 4: Add HTTP Request node — Article Writing (Claude API)**

Same setup as Step 2 but with the writing prompt built from the brief using `scripts/writer/article-writer.js` logic.

- [ ] **Step 5: Add Code node — Validate Article**

```js
const response = $input.first().json;
const html = response.content[0].text;
const textContent = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const wordCount = textContent.split(' ').length;

if (wordCount < 800) throw new Error(`Article too short: ${wordCount} words`);

const brief = $('Parse Brief').first().json.brief;
const slug = brief.titre
  .toLowerCase()
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

return [{ json: {
  title: brief.titre,
  body_html: html,
  meta_description: brief.meta_description,
  tags: brief.mots_cles_principaux,
  slug,
  wordCount,
  brief,
} }];
```

- [ ] **Step 6: Export and commit**

```bash
git add workflows/mvp-pokemon-pipeline.json
git commit -m "feat: add analyzer + writer nodes to n8n pipeline"
```

---

### Task 14: Build n8n Workflow — Illustrator + Card API Nodes

**Files:**
- Modify: `workflows/mvp-pokemon-pipeline.json` (re-export)

Card images extracted from sources are **priority #1**. Unsplash is the fallback.

- [ ] **Step 1: Add Code node — Extract card images from collected sources**

After the Writer output, add a Code node that extracts images found during collection:

```js
// Card images were collected by the Collector from RSS and scraper sources
const collectorOutput = $('Merge & Normalize').first().json;
const article = $('Validate Article').first().json;

// Extract images from source items (RSS items carry images array)
const cardImages = collectorOutput.items
  .flatMap(item => (item.images || []).map(url => ({
    url,
    alt: `${article.title} - carte`,
    credit: `Source: ${item.source}`,
    position: 'body',
    type: 'card',
  })))
  .slice(0, 4);

return [{ json: { cardImages } }];
```

- [ ] **Step 2: Add HTTP Request node — Unsplash fallback images**

- Node: **HTTP Request**
- Method: GET
- URL: `https://api.unsplash.com/search/photos?query={{ encodeURIComponent($json.title) }}&per_page=3&orientation=portrait`
- Authentication: Unsplash credential

- [ ] **Step 3: Add Code node — Merge images and insert into article**

```js
const cardImages = $('Extract Card Images').first().json.cardImages || [];
const unsplashResults = $input.first().json.results || [];
const article = $('Validate Article').first().json;

// Card images first (priority), then Unsplash fallback
const stockImages = unsplashResults.slice(0, 3).map((img, i) => ({
  url: img.urls.regular,
  alt: `${article.title} - illustration ${i + 1}`,
  credit: `Photo by ${img.user.name} on Unsplash`,
  position: i === 0 && cardImages.length === 0 ? 'hero' : 'body',
  type: 'stock',
}));

const allImages = [...cardImages, ...stockImages].slice(0, 5);

let bodyHtml = article.body_html;

// Insert hero image after h1 (prefer card image if available)
const heroImg = allImages[0];
if (heroImg) {
  bodyHtml = bodyHtml.replace(
    /(<\/h1>)/i,
    `$1\n<img src="${heroImg.url}" alt="${heroImg.alt}" />\n<small>${heroImg.credit}</small>`
  );
}

// Insert remaining images at <!-- IMAGE: --> placeholders
let imgIdx = 1;
bodyHtml = bodyHtml.replace(/<!-- IMAGE:.*?-->/g, () => {
  if (imgIdx < allImages.length) {
    const img = allImages[imgIdx++];
    return `<img src="${img.url}" alt="${img.alt}" />\n<small>${img.credit}</small>`;
  }
  return '';
});

return [{ json: { ...article, body_html: bodyHtml, images: allImages } }];
```

- [ ] **Step 4: Export and commit**

```bash
git add workflows/mvp-pokemon-pipeline.json
git commit -m "feat: add illustrator nodes (card images from sources + Unsplash fallback)"
```

---

### Task 15: Build n8n Workflow — Reviewer (Slack Notification + Webhook Wait)

**Files:**
- Modify: `workflows/mvp-pokemon-pipeline.json` (re-export)

- [ ] **Step 1: Add Slack node — Send review notification**

- Node: **HTTP Request** (Slack webhook)
- Method: POST
- URL: `{{ $env.SLACK_WEBHOOK_URL }}`
- Body:

```json
{
  "blocks": [
    {
      "type": "header",
      "text": { "type": "plain_text", "text": "Nouvel article a valider" }
    },
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*{{ $json.title }}*\n\n{{ $json.meta_description }}\n\nMots: {{ $json.wordCount }} | Tags: {{ $json.tags.join(', ') }}"
      }
    },
    {
      "type": "actions",
      "elements": [
        {
          "type": "button",
          "text": { "type": "plain_text", "text": "Approuver" },
          "style": "primary",
          "url": "{{ $env.WEBHOOK_URL }}webhook/approve-article?id={{ $json.slug }}"
        },
        {
          "type": "button",
          "text": { "type": "plain_text", "text": "Rejeter" },
          "style": "danger",
          "url": "{{ $env.WEBHOOK_URL }}webhook/reject-article?id={{ $json.slug }}"
        }
      ]
    }
  ]
}
```

- [ ] **Step 2: Add Wait node**

- Node: **Wait**
- Resume: On webhook call
- This pauses the workflow until the approve/reject webhook is triggered.

- [ ] **Step 3: Add IF node — Route approve/reject**

- Node: **IF**
- Condition: `{{ $json.query.action }}` equals `approve`
- True → continues to Publisher
- False → ends workflow (article archived)

- [ ] **Step 4: Export and commit**

```bash
git add workflows/mvp-pokemon-pipeline.json
git commit -m "feat: add reviewer nodes (Slack notification + webhook approval)"
```

---

### Task 16: Build n8n Workflow — Publisher (Shopify)

**Files:**
- Modify: `workflows/mvp-pokemon-pipeline.json` (re-export)

- [ ] **Step 1: Add HTTP Request node — Create Shopify Article**

- Node: **HTTP Request**
- Method: POST
- URL: `https://upcfrance.shop/admin/api/2024-01/blogs/{{ $env.SHOPIFY_BLOG_ID }}/articles.json`
- Authentication: Shopify Admin credential
- Body:

```json
{
  "article": {
    "title": "{{ $json.title }}",
    "body_html": "{{ $json.body_html }}",
    "tags": "{{ $json.tags.join(', ') }}",
    "published": true,
    "metafields": [
      {
        "namespace": "seo",
        "key": "description",
        "value": "{{ $json.meta_description }}",
        "type": "single_line_text_field"
      }
    ]
  }
}
```

- [ ] **Step 2: Add Code node — Log publication**

```js
const shopifyResponse = $input.first().json;
const article = $('Validate Article').first().json;

return [{ json: {
  status: 'published',
  shopify_article_id: shopifyResponse.article.id,
  published_url: `https://upcfrance.shop/blogs/actualites/${article.slug}`,
  published_at: new Date().toISOString(),
  title: article.title,
} }];
```

- [ ] **Step 3: Add Slack node — Publication confirmation**

- Node: **HTTP Request** (Slack webhook)
- Message: `Article publie : *{{ $json.title }}*\n{{ $json.published_url }}`

- [ ] **Step 4: Export and commit**

```bash
git add workflows/mvp-pokemon-pipeline.json
git commit -m "feat: add Shopify publisher + publication confirmation"
```

---

### Task 17: n8n Error Workflow

**Files:**
- Create: `workflows/error-handler.json`

- [ ] **Step 1: Create new workflow "Error Handler"**

In n8n, create a new workflow named "Error Handler".

- [ ] **Step 2: Add Error Trigger node**

- Node: **Error Trigger**
- This fires when any workflow it's linked to fails.

- [ ] **Step 3: Add Slack notification node**

- Node: **HTTP Request** (Slack webhook)
- Body:

```json
{
  "blocks": [
    {
      "type": "header",
      "text": { "type": "plain_text", "text": "Pipeline SEO - Erreur" }
    },
    {
      "type": "section",
      "text": {
        "type": "mrkdwn",
        "text": "*Workflow:* {{ $json.workflow.name }}\n*Node:* {{ $json.execution.error.node.name }}\n*Erreur:* {{ $json.execution.error.message }}\n*Date:* {{ $now.format('dd/MM/yyyy HH:mm') }}"
      }
    }
  ]
}
```

- [ ] **Step 4: Link error workflow to MVP pipeline**

In the MVP Pokemon Pipeline workflow settings, set **Error Workflow** to "Error Handler".

- [ ] **Step 5: Export and commit**

```bash
git add workflows/error-handler.json
git commit -m "feat: add error handler workflow with Slack notifications"
```

---

## Phase 3 : One Piece Niche + Maillage Avance (Tasks 17-19)

---

### Task 18: One Piece Niche Config

**Files:**
- Create: `config/one-piece-tcg.yml`

- [ ] **Step 1: Write the One Piece niche config**

```yaml
# config/one-piece-tcg.yml
niche:
  name: "one-piece-tcg"
  language: "fr"
  keywords:
    - "carte One Piece"
    - "One Piece TCG"
    - "booster One Piece"
    - "deck One Piece meta"
    - "extension One Piece"
    - "leak One Piece TCG"

  sources:
    reddit:
      subreddits:
        - "OnePieceTCG"
        - "OnePieceCard"
      sort: "hot"
      time_filter: "day"
      min_score: 30
    rss:
      - url: "https://onepiece-cardgame.dev/feed"
        name: "OnePieceCardGame.dev"
    sites:
      - url: "https://www.tcgplayer.com/categories/trading-and-collectible-card-games/one-piece-card-game"
        name: "TCGPlayer One Piece"
        type: "price_trends"
      - url: "https://nakama.network"
        name: "Nakama Network"
        type: "deck_lists"

  writer:
    model: "claude-sonnet-4-6"
    tone: "passione, accessible, communautaire"
    word_count_min: 1000
    word_count_max: 1500
    persona: >
      Tu es un redacteur specialise dans le One Piece TCG.
      Tu connais le meta, les combos, et tu parles comme un joueur
      competitif qui partage ses analyses avec la communaute.

  illustrations:
    card_images: "extract_from_sources"
    card_image_priority: true
    hero: "ai_generated"
    hero_style: "illustration One Piece style manga, couleurs vives, banniere blog"
    fallback: "stock_photos"
    max_images: 4

  publishing:
    platform: "shopify"
    shop_url: "https://upcfrance.shop"
    blog_handle: "actualites"
    frequency: "2_per_week"
    publish_days:
      - "mardi"
      - "jeudi"
    publish_time: "10:00"
    default_tags:
      - "One Piece"
      - "One Piece TCG"

  seo:
    internal_linking: true
    max_internal_links: 4
    link_to_products: true
    link_to_collections: true
    collections_to_link:
      - "/collections/one-piece"
      - "/collections/cartes-gradees-one-piece"
    dedup_window_days: 30
```

- [ ] **Step 2: Commit**

```bash
git add config/one-piece-tcg.yml
git commit -m "feat: add One Piece TCG niche configuration"
```

---

### Task 19: Duplicate n8n Workflow for One Piece

**Files:**
- Create: `workflows/one-piece-pipeline.json`

- [ ] **Step 1: Duplicate the MVP Pokemon Pipeline in n8n**

In n8n, duplicate the "MVP Pokemon Pipeline" workflow. Rename to "One Piece Pipeline".

- [ ] **Step 2: Update the Cron trigger**

- Schedule: Tuesday/Thursday at 10:00 (Europe/Paris)

- [ ] **Step 3: Update Reddit collector nodes**

- Change subreddits to: `OnePieceTCG`, `OnePieceCard`
- Update min_score filter to 30

- [ ] **Step 4: Update RSS feed**

- URL: `https://onepiece-cardgame.dev/feed`

- [ ] **Step 5: Update keywords in Scorer code node**

```js
const keywords = ['carte One Piece', 'One Piece TCG', 'booster One Piece',
                   'deck One Piece meta', 'extension One Piece', 'leak One Piece TCG'];
```

- [ ] **Step 6: Update writer persona in prompt**

Replace Pokemon persona with One Piece persona from the config.

- [ ] **Step 7: Update Shopify publisher tags**

Default tags: `One Piece, One Piece TCG`

- [ ] **Step 8: Link Error Workflow**

Set Error Workflow to "Error Handler".

- [ ] **Step 9: Export and commit**

```bash
git add workflows/one-piece-pipeline.json
git commit -m "feat: add One Piece TCG pipeline workflow"
```

---

### Task 20: Internal Linker + Product Linker Integration in n8n

**Files:**
- Modify: `workflows/mvp-pokemon-pipeline.json` (re-export)
- Modify: `workflows/one-piece-pipeline.json` (re-export)

- [ ] **Step 1: Add PostgreSQL node — Fetch existing articles index**

In both pipelines, after the Illustrator node, add:

- Node: **Postgres**
- Operation: Execute Query
- Query:

```sql
SELECT id, title, url, keywords
FROM links_index
WHERE niche_id = (SELECT id FROM niches WHERE name = '{{ $json.niche }}')
ORDER BY id DESC
LIMIT 50
```

- [ ] **Step 2: Add Code node — Internal Linker**

Paste adapted logic from `scripts/linker/internal-linker.js`:

```js
const existingArticles = $('Fetch Articles Index').first().json;
const article = $('Format Images').first().json;

const collections = [
  { title: 'Pokemon', url: '/collections/pokemon', keywords: ['Pokemon', 'booster', 'display'] },
  { title: 'Cartes gradees', url: '/collections/cartes-gradees', keywords: ['gradee', 'PSA', 'CGC'] },
  { title: 'One Piece', url: '/collections/one-piece', keywords: ['One Piece', 'Bandai'] },
];

// findLinkOpportunities + insertLinks logic (from scripts/linker/internal-linker.js)
// ... paste full functions here ...

const links = findLinkOpportunities(article.body_html, existingArticles, collections, 5);
const enrichedHtml = insertLinks(article.body_html, links);

return [{ json: { ...article, body_html: enrichedHtml, internal_links: links } }];
```

- [ ] **Step 3: Add PostgreSQL node — Update index after publish**

After the Publisher node, add:

- Node: **Postgres**
- Operation: Execute Query
- Query:

```sql
INSERT INTO links_index (niche_id, article_id, shopify_article_id, url, title, keywords)
VALUES (
  (SELECT id FROM niches WHERE name = '{{ $json.niche }}'),
  {{ $json.article_db_id }},
  '{{ $json.shopify_article_id }}',
  '{{ $json.published_url }}',
  '{{ $json.title }}',
  '{{ JSON.stringify($json.tags) }}'
)
```

- [ ] **Step 4: Export both workflows and commit**

```bash
git add workflows/mvp-pokemon-pipeline.json workflows/one-piece-pipeline.json
git commit -m "feat: integrate internal linker with PostgreSQL index in both pipelines"
```

---

## Phase 4 : Seed Data & First Run (Task 20)

---

### Task 21: Seed Database + First Test Run

**Files:**
- Create: `scripts/db/seed-niches.sql`

- [ ] **Step 1: Write seed SQL for niches**

```sql
-- scripts/db/seed-niches.sql
INSERT INTO niches (name, language, keywords, sources_config, writer_config, publishing_config, seo_config)
VALUES (
  'pokemon-tcg',
  'fr',
  '["carte Pokemon", "Pokemon TCG", "booster Pokemon", "carte rare Pokemon", "extension Pokemon", "leak Pokemon"]',
  '{"reddit": ["PokemonTCG", "pokemoncardcollectors", "PokeInvesting"], "rss": ["pokebeach.com"]}',
  '{"model": "claude-sonnet-4-6", "tone": "passione, accessible"}',
  '{"platform": "shopify", "shop_url": "https://upcfrance.shop", "blog_handle": "actualites"}',
  '{"internal_linking": true, "max_internal_links": 5}'
), (
  'one-piece-tcg',
  'fr',
  '["carte One Piece", "One Piece TCG", "booster One Piece", "deck One Piece meta"]',
  '{"reddit": ["OnePieceTCG", "OnePieceCard"], "rss": ["onepiece-cardgame.dev"]}',
  '{"model": "claude-sonnet-4-6", "tone": "passione, accessible"}',
  '{"platform": "shopify", "shop_url": "https://upcfrance.shop", "blog_handle": "actualites"}',
  '{"internal_linking": true, "max_internal_links": 4}'
);

-- Seed existing UPC France articles into links_index
INSERT INTO links_index (niche_id, url, title, keywords)
VALUES
  (1, '/blogs/actualites/guide-complet-des-sets-pokemon-wotc-francais-1999-2003',
   'Guide complet des sets Pokemon WoTC francais', '["WoTC", "sets Pokemon", "vintage", "edition 1"]'),
  (1, '/blogs/actualites/comment-reconnaitre-une-carte-pokemon-edition-1-francaise',
   'Comment reconnaitre une carte Pokemon edition 1', '["edition 1", "authentification", "carte Pokemon"]'),
  (1, '/blogs/actualites/histoire-du-jeu-de-cartes-pokemon-des-origines-a-aujourdhui',
   'Histoire du Jeu de Cartes Pokemon', '["histoire", "Pokemon TCG", "origines"]');
```

- [ ] **Step 2: Apply seed data**

```bash
docker compose exec -T postgres psql -U n8n -d n8n < scripts/db/seed-niches.sql
```

Expected: `INSERT 0 2` + `INSERT 0 3`, no errors.

- [ ] **Step 3: Run the Pokemon pipeline manually in n8n**

In the n8n UI, open "MVP Pokemon Pipeline" and click **Execute Workflow**. Watch each node execute. Verify:
- Collector fetches posts from Reddit + RSS
- Analyzer scores and generates a brief
- Writer produces an HTML article
- Illustrator adds images
- Reviewer sends Slack notification

- [ ] **Step 4: Approve via Slack and verify Shopify publication**

Click the "Approve" button in Slack. Verify the article appears on `https://upcfrance.shop/blogs/actualites/`.

- [ ] **Step 5: Commit seed data**

```bash
git add scripts/db/seed-niches.sql
git commit -m "feat: add niche seed data with existing UPC France articles"
```

---

## Summary

| Phase | Tasks | What's Delivered |
|-------|-------|-----------------|
| Phase 1 | Tasks 1-10 | Infrastructure + tested scripts (collector, analyzer, writer, linker) |
| Phase 2 | Tasks 11-16 | Complete n8n pipeline for Pokemon TCG with Shopify publishing |
| Phase 3 | Tasks 17-19 | One Piece niche + internal linking with PostgreSQL |
| Phase 4 | Task 20 | Seed data + first real article published on UPC France |

**Total: 20 tasks.** After Task 20, UPC France has a working pipeline publishing Pokemon + One Piece TCG articles 5x/week with AI-generated content, images, internal linking, and Slack-based review.
