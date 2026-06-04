---
name: score-and-brief
description: >
  Score et classe les items collectes par pertinence SEO, puis genere un brief editorial
  (titre, angle, plan, mots-cles, sources) pour le meilleur sujet. A utiliser apres
  dedup-check et avant write-article.
---

# score-and-brief

Remplace `scripts/analyzer/content-scorer.js` + `brief-generator.js` + nœud "Build Brief".

## Procedure

1. **Scoring + classement** :

   ```bash
   echo '{"items": [...], "topN": 5}' \
     | node scripts/cli/pipeline.js score --config config/<niche>.yml
   ```

   Renvoie `{ ranked }` — items avec `seoScore`, tries. Les leaks/keywords niche scorent haut.

2. **Brief** sur le top item :

   ```bash
   echo '{"topItem": {...}, "items": [...]}' \
     | node scripts/cli/pipeline.js brief --config config/<niche>.yml
   ```

   Renvoie `{ brief }` : `{ title, angle, outline, keywords, sources, wordCount }`.

## Sortie

Le `brief` complet, transmis a `card-enrich` (niches TCG) puis `write-article`.

## Note

Tu peux enrichir le brief genere avec ton jugement editorial (angle plus fin, sous-sujets)
avant de le passer a la redaction — le CLI fournit une base, pas une contrainte rigide.
