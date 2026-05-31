# CLAUDE.md - Bot Articles Blog

## Projet

Workflow automatise de generation d'articles SEO orchestre par n8n (Docker). Cible des sites Shopify (premier client : UPC France - cartes Pokemon/One Piece).

## Structure

- `docker-compose.yml` : n8n + PostgreSQL + Scrapy
- `config/` : fichiers YAML de configuration par niche
- `workflows/` : exports JSON des workflows n8n
- `scripts/` : modules Node.js du pipeline
  - `analyzer/` : scoring, dedup (Jaccard + cosine TF-IDF), brief
  - `budget/` : suivi et plafonnement des couts API
  - `card-api/` : clients PokemonTCG + TCGDex
  - `collector/` : Reddit RSS, RSS generique, merge
  - `db/` : schema + migrations SQL
  - `images/` : compression WebP
  - `linker/` : liens internes + produits Shopify
  - `preview/` : serveur HTTP de preview (port 3000)
  - `seo/` : IndexNow, JSON-LD, sitemap XML, topical authority
  - `validator/` : quality gates (13 checks HTML/SEO)
  - `writer/` : prompt IA, parsing, slugs
- `scrapy-service/` : spiders Python (PokeBeach, Pokemon.com, One Piece)
- `tests/` : 74 tests Vitest
- `docs/superpowers/specs/` : specifications de design

## Conventions

- Toute modification doit etre commitee et pushee sur GitHub
- Les specs sont dans `docs/superpowers/specs/`
- Les configs niches sont en YAML dans `config/`
- Les workflows n8n exportes vont dans `workflows/`
- Ne jamais commiter `.env` (contient les cles API)
- Les modules sont en ESM (type: module dans package.json)
- Les tests sont dans `tests/` avec Vitest

## Client actuel : UPC France

- Site : upcfrance.shop (Shopify)
- Blog handle : `actualites`
- Niches : Pokemon TCG, One Piece TCG
- Publication : Pokemon lun/mer/ven, One Piece mar/jeu

## Stack

- n8n (self-hosted Docker) pour l'orchestration
- PostgreSQL pour la persistence
- NVIDIA NIM (Mistral Large 675B, endpoint gratuit) pour la redaction
- Shopify Admin API pour la publication
- Reddit RSS, RSS, Scrapy pour la collecte
- IndexNow pour la notification moteurs de recherche
- JSON-LD pour les donnees structurees (BlogPosting, BreadcrumbList, FAQPage)

## Pipeline complet

```
CRON → COLLECTOR → DEDUP (Jaccard+cosine) → BUDGET CHECK → WRITER (IA)
     → QUALITY GATES → ILLUSTRATOR → IMAGE OPTIMIZER (WebP)
     → LINKER (interne+produit) → STRUCTURED DATA (JSON-LD)
     → PREVIEW/REVIEW → PUBLISHER (Shopify) → INDEXNOW → SITEMAP
```

## Vault Obsidian

Le projet est synchronise avec le vault Obsidian : /Users/ouahid/project/Vault-OB-merged/Bot-articles-blog
