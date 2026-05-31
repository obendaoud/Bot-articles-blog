# Bot Articles Blog - SEO Article Generator

Workflow automatise de generation d'articles de blog pour ameliorer le SEO de sites e-commerce. Orchestre par **n8n**, il collecte du contenu depuis 5+ sources, redige des articles au ton naturel via IA, valide la qualite, ajoute des illustrations optimisees et publie sur Shopify avec donnees structurees et notification aux moteurs de recherche.

## Premier client : UPC France

- **Site** : [upcfrance.shop](https://upcfrance.shop)
- **Niches** : Pokemon TCG + One Piece TCG
- **Blog** : `/blogs/actualites/`

## Architecture

```
n8n (workflow visuel) → Docker Compose (n8n + PostgreSQL + Scrapy)
```

Pipeline par article :
```
CRON → COLLECTOR (5+ sources)
     → ANALYZER (brief SEO + dedup semantique)
     → BUDGET CHECK (limites quotidiennes/mensuelles)
     → WRITER (IA)
     → QUALITY GATES (13 checks avant publication)
     → ILLUSTRATOR + IMAGE OPTIMIZER (WebP)
     → INTERNAL LINKER + PRODUCT LINKER
     → STRUCTURED DATA (JSON-LD)
     → REVIEWER (Slack + preview web)
     → PUBLISHER (Shopify)
     → INDEXNOW (notification moteurs de recherche)
     → SITEMAP (mise a jour XML)
```

## Stack

| Composant | Technologie |
|-----------|-------------|
| Orchestrateur | n8n (self-hosted, Docker) |
| Base | PostgreSQL |
| IA Redaction | NVIDIA NIM — Mistral Large 675B (endpoint gratuit) |
| IA Images | DALL-E 3 / Stability AI |
| Stock photos | Unsplash + Pexels |
| CMS | Shopify Admin API |
| Scraping | Scrapy (Python, Docker) |
| Notifications | Slack webhook |
| Preview | Serveur HTTP Node.js (port 3000) |

## Modules

### Pipeline core

| Module | Fichier | Description |
|--------|---------|-------------|
| Collector Reddit | `scripts/collector/reddit-collector.js` | Collecte RSS Reddit, detection de leaks |
| Collector RSS | `scripts/collector/rss-collector.js` | Collecte RSS generique |
| Merge & Normalize | `scripts/collector/merge-normalize.js` | Fusion multi-sources |
| Content Scorer | `scripts/analyzer/content-scorer.js` | Scoring par pertinence et fraicheur |
| Brief Generator | `scripts/analyzer/brief-generator.js` | Detection d'angle, plan editorial |
| Dedup Checker | `scripts/analyzer/dedup-checker.js` | Jaccard + TF-IDF cosine semantique |
| Article Writer | `scripts/writer/article-writer.js` | Prompt building, parsing IA, slugs |
| Internal Linker | `scripts/linker/internal-linker.js` | Liens internes + retrolinks |
| Product Linker | `scripts/linker/product-linker.js` | Liens produits Shopify |
| Card APIs | `scripts/card-api/` | PokemonTCG + TCGDex clients |

### SEO & Qualite

| Module | Fichier | Description |
|--------|---------|-------------|
| IndexNow | `scripts/seo/indexnow.js` | Notification Bing/Yandex apres publication |
| JSON-LD | `scripts/seo/structured-data.js` | BlogPosting, BreadcrumbList, FAQPage |
| Sitemap XML | `scripts/seo/sitemap-generator.js` | Sitemap avec priorites pillar/cluster |
| Topical Authority | `scripts/seo/topical-authority.js` | Mapping pilier/silos, suggestions de sujets |
| Quality Gates | `scripts/validator/quality-gates.js` | 13 checks HTML/SEO + detection AI slop |
| Budget Control | `scripts/budget/budget-tracker.js` | Plafonds API quotidiens/mensuels |
| Image Optimizer | `scripts/images/image-optimizer.js` | Compression WebP < 150KB |

### Infrastructure

| Module | Fichier | Description |
|--------|---------|-------------|
| Preview Server | `scripts/preview/server.js` | UI web approve/reject (port 3000) |
| DB Schema | `scripts/db/schema.sql` | 6 tables PostgreSQL |
| DB Migration 002 | `scripts/db/migration-002-seo-features.sql` | Tables budget, SEO, silos |
| Scrapy Spiders | `scrapy-service/spiders/` | PokeBeach, Pokemon.com, One Piece |

## Demarrage rapide

```bash
# Copier et configurer les variables d'environnement
cp .env.example .env
# Editer .env avec vos cles API

# Lancer n8n + PostgreSQL + Scrapy
docker compose up -d

# Acceder a n8n
open http://localhost:5678

# Lancer le serveur de preview (optionnel)
npm run preview

# Lancer les tests
npm test
```

## Structure du projet

```
.
├── docker-compose.yml          # n8n + PostgreSQL + Scrapy
├── .env.example                # Variables d'environnement template
├── config/                     # Configurations niches (YAML)
│   └── pokemon-tcg.yml         # Config Pokemon TCG (sources, IA, SEO, budget, topics)
├── scripts/
│   ├── analyzer/               # Scoring, dedup (Jaccard + cosine), brief
│   ├── budget/                 # Suivi et plafonnement des couts API
│   ├── card-api/               # Clients PokemonTCG + TCGDex
│   ├── collector/              # Reddit, RSS, merge
│   ├── db/                     # Schema + migrations SQL
│   ├── images/                 # Compression WebP
│   ├── linker/                 # Liens internes + produits
│   ├── preview/                # Serveur HTTP de preview
│   ├── seo/                    # IndexNow, JSON-LD, sitemap, topical authority
│   ├── validator/              # Quality gates (13 checks)
│   └── writer/                 # Prompt IA, parsing, slugs
├── scrapy-service/             # Spiders Python (Docker)
├── tests/                      # 74 tests Vitest
├── workflows/                  # Exports JSON des workflows n8n
└── preview-output/             # Articles en review
```

## Tests

```bash
npm test          # 74 tests couvrant tous les modules
npm run test:watch  # Mode watch
```

## Documentation

- [Specification de design](docs/superpowers/specs/2026-05-25-seo-article-bot-design.md)
