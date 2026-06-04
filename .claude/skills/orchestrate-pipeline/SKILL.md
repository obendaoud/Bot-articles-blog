---
name: orchestrate-pipeline
description: >
  Chef d'orchestre du pipeline d'articles SEO (alternative Claude a n8n). A invoquer
  quand on veut produire un article complet pour une niche (pokemon-tcg ou one-piece-tcg),
  ou quand une routine planifiee se declenche. Enchaine collecte -> dedup -> brief ->
  redaction -> qualite -> illustration -> maillage -> donnees structurees -> revue ->
  publication -> notification SEO.
---

# orchestrate-pipeline

Remplace le workflow n8n (`workflows/*.json`). Lance le pipeline complet pour une niche.

## Argument

`niche` : `pokemon-tcg` | `one-piece-tcg`. La config est dans `config/<niche>.yml`.

## Etapes (chaque etape = un skill dedie)

1. **collect-sources** — collecte Reddit/RSS/sites, priorise les leaks. -> liste d'items normalises.
2. **dedup-check** — retire les doublons vs l'index existant. -> items uniques.
3. **score-and-brief** — score, classe, genere le brief editorial du meilleur item.
4. **card-enrich** *(niches TCG)* — enrichit le brief avec les donnees cartes (PokemonTCG/TCGDex).
5. **write-article** — Claude redige l'article HTML a partir du brief (remplace NVIDIA NIM).
6. **quality-gates** — 13 checks HTML/SEO. Si echec bloquant -> corriger et re-valider.
7. **illustrate** + **optimize-images** — images de cartes / hero, conversion WebP.
8. **internal-product-link** — maillage interne + liens produits Shopify.
9. **structured-data** — JSON-LD (BlogPosting, BreadcrumbList, FAQPage).
10. **editorial-review** — preview + validation humaine (Notion MCP ou in-chat). **Bloquant.**
11. **publish-shopify** — publication (Chrome MCP sur session connectee, ou Admin API).
12. **seo-publish-notify** — IndexNow + mise a jour sitemap.

## Regles d'orchestration

- Charger `config/<niche>.yml` au depart ; transmettre la config a chaque skill.
- **Gestion d'erreur** (remplace `workflows/error-handler.json`) : si une etape echoue,
  s'arreter, resumer l'etat atteint, et notifier (ne pas publier un article incomplet).
- Verifier `budget-guard` avant les etapes a cout externe (Unsplash, Shopify, IndexNow).
- Ne JAMAIS publier sans passage par `editorial-review` valide.
- Journaliser l'article publie dans l'index (table `articles`) pour le dedup futur.

## Pont CLI

Les etapes deterministes appellent `scripts/cli/pipeline.js` (merge, dedup, score, brief,
prompt, validate). Voir chaque skill pour la commande exacte.
