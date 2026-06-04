# Alternative Claude (routines + skills) au pipeline n8n

Cette arborescence `.claude/skills/` propose une reimplementation du pipeline d'articles
SEO **sans n8n** : l'orchestration est portee par Claude (skills + routines planifiees),
et les modules `scripts/` existants sont reutilises via le pont CLI `scripts/cli/pipeline.js`.

## Pourquoi

| Role n8n | Equivalent Claude |
|----------|-------------------|
| Cron Trigger | **Routine** (declencheur planifie Claude Code) |
| Orchestration des nœuds | Skill `orchestrate-pipeline` |
| Modules Node.js | **Skills** (un par etape) + pont CLI |
| Writer (NVIDIA NIM) | **Claude redige directement** (`write-article`) |
| Slack review + Wait | `editorial-review` (Notion MCP ou in-chat) |
| Publication Shopify (API) | `publish-shopify` via **MCP Chrome** (session connectee) |
| PostgreSQL | Conserve (ou Supabase via MCP) |

## Pre-requis d'execution

> Le **MCP Chrome utilise la session connectee de ton Mac** (Shopify admin, X/Twitter,
> TCGPlayer, YouTube). Cette alternative tourne donc en **Claude Code desktop avec routines
> locales**, et le Mac doit etre allume aux horaires de publication. Le conteneur web
> ephemere n'a pas acces a ta session Chrome.

Installer les deps une fois : `npm install`.

## Les skills

**Orchestration** : `orchestrate-pipeline` (chef d'orchestre, lit `config/<niche>.yml`).

**Collecte & analyse** : `collect-sources` -> `dedup-check` -> `score-and-brief` -> `card-enrich`.

**Redaction & qualite** : `write-article` -> `quality-gates`.

**Medias** : `illustrate` -> `optimize-images`.

**SEO & maillage** : `internal-product-link` -> `structured-data` -> `seo-publish-notify` ; `topical-authority`.

**Revue & publication** : `editorial-review` (bloquant) -> `publish-shopify`.

**Transverse** : `budget-guard`.

## Pont CLI

`scripts/cli/pipeline.js` expose les fonctions deterministes deja testees :

```bash
node scripts/cli/pipeline.js merge      # fusion + normalisation des sources
node scripts/cli/pipeline.js dedup      # Jaccard + cosine TF-IDF
node scripts/cli/pipeline.js score   --config config/<niche>.yml
node scripts/cli/pipeline.js brief   --config config/<niche>.yml
node scripts/cli/pipeline.js prompt  --config config/<niche>.yml
node scripts/cli/pipeline.js validate --config config/<niche>.yml
```

Entree JSON sur stdin ou via `--in fichier.json`, sortie JSON sur stdout.

## Routines a configurer (declencheurs planifies)

Calees sur le calendrier editorial UPC France :

| Routine | Cadence | Action |
|---------|---------|--------|
| Veille leaks | toutes les 1-2 h | `collect-sources` rapide, detecte Leak/Rumor, declenche le pipeline en priorite |
| Pipeline Pokemon | lun/mer/ven matin | `orchestrate-pipeline pokemon-tcg` |
| Pipeline One Piece | mar/jeu matin | `orchestrate-pipeline one-piece-tcg` |
| SEO hebdo | dimanche | `topical-authority` + sitemap + IndexNow batch (`seo-publish-notify`) |

Chaque routine se contente d'invoquer l'orchestrateur avec la niche en argument ;
toute la logique vit dans les skills.

## Flux complet

```
ROUTINE -> orchestrate-pipeline
  -> collect-sources -> dedup-check -> score-and-brief -> card-enrich
  -> write-article -> quality-gates (boucle si echec)
  -> illustrate -> optimize-images
  -> internal-product-link -> structured-data
  -> editorial-review (BLOQUANT, validation humaine)
  -> publish-shopify (MCP Chrome) -> seo-publish-notify
```
