---
name: write-article
description: >
  Redige l'article de blog HTML en francais a partir d'un brief editorial. C'est Claude qui
  redige directement (remplace l'appel NVIDIA NIM / Mistral Nemotron). A utiliser apres
  score-and-brief / card-enrich et avant quality-gates.
---

# write-article

Remplace le nœud "Claude - Write Article" + `scripts/writer/article-writer.js` (la partie
appel IA ; on reutilise le parsing et les slugs).

## Procedure

1. Construire le prompt de reference a partir du brief :

   ```bash
   echo '{"brief": {...}}' \
     | node scripts/cli/pipeline.js prompt --config config/<niche>.yml
   ```

   Renvoie `{ prompt }` (persona, ton, plan, mots-cles, contraintes de la niche).

2. **Rediger l'article toi-meme** (Claude) en suivant ce prompt. Contraintes cles :
   - HTML structure : H2/H3, paragraphes, listes. **Pas de H1** (titre gere a part).
   - Ton naturel de la niche, sources citees, pas de phrases generiques.
   - Marqueurs `[IMAGE:nom_carte]` aux endroits pertinents (resolus par card-enrich/illustrate).
   - Premiere ligne `META: <meta description <=160 car>`.
   - Appel a l'action vers la boutique en conclusion.

3. Parser ta sortie via `parseAiResponse()` de `article-writer.js` pour extraire
   `metaDescription`, `bodyHtml`, et generer le `slug`.

## Sortie

`{ title, slug, metaDescription, bodyHtml, imageMarkers[] }` -> passe a quality-gates.

## Avantage vs n8n

Plus de dependance NVIDIA NIM ni de cle API externe pour la redaction : meilleure qualite,
controle du style en langage naturel, iteration directe si quality-gates echoue.
