# CLAUDE.md - Bot Articles Blog

## Projet

Workflow automatise de generation d'articles SEO orchestre par n8n (Docker). Cible des sites Shopify (premier client : UPC France - cartes Pokemon/One Piece).

## Structure

- `docker-compose.yml` : n8n + PostgreSQL
- `config/` : fichiers YAML de configuration par niche
- `workflows/` : exports JSON des workflows n8n
- `docs/superpowers/specs/` : specifications de design

## Conventions

- Toute modification doit etre commitee et pushee sur GitHub
- Les specs sont dans `docs/superpowers/specs/`
- Les configs niches sont en YAML dans `config/`
- Les workflows n8n exportes vont dans `workflows/`
- Ne jamais commiter `.env` (contient les cles API)

## Client actuel : UPC France

- Site : upcfrance.shop (Shopify)
- Blog handle : `actualites`
- Niches : Pokemon TCG, One Piece TCG
- Publication : Pokemon lun/mer/ven, One Piece mar/jeu

## Stack

- n8n (self-hosted Docker) pour l'orchestration
- PostgreSQL pour la persistence
- Claude / OpenAI pour la redaction (configurable par niche)
- Shopify Admin API pour la publication
- Reddit API, RSS, scraping pour la collecte

## Vault Obsidian

Le projet est synchronise avec le vault Obsidian : /Users/ouahid/project/Vault-OB-merged/Bot-articles-blog
