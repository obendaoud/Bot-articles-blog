---
name: collect-sources
description: >
  Collecte le contenu source pour un article (Reddit RSS, flux RSS, sites specialises),
  normalise et fusionne les items, et priorise les leaks/rumors. A utiliser au debut du
  pipeline ou pour la routine de veille leaks. Utilise le MCP Chrome pour les sources
  loginees ou en JavaScript (TCGPlayer, X/Twitter, YouTube).
---

# collect-sources

Remplace les modules `scripts/collector/` + nœuds Reddit/RSS/Scrapy du workflow n8n.

## Entree

Config niche `config/<niche>.yml`, section `sources` (reddit, rss, sites).

## Procedure

1. **Reddit** : recuperer les flux RSS des subreddits (`reddit-collector.js`), filtrer par
   `min_score`. Detecter les posts flaires `Leak`/`Rumor` -> marquer `priority: leak`.
2. **RSS** : parser les flux (`rss-collector.js`) — PokeBeach, etc.
3. **Sites JS / loginees** (MCP Chrome) : TCGPlayer (tendances prix), X/Twitter (comptes
   leakers), YouTube (titres/descriptions). Utiliser la session Chrome connectee du Mac.
   Extraire titre, url, resume, date.
4. **Fusion + normalisation** : passer tous les tableaux a la commande `merge` :

   ```bash
   echo '{"sourceArrays": [[...reddit], [...rss], [...sites]], "minSources": 5}' \
     | node scripts/cli/pipeline.js merge
   ```

   Renvoie `{ ok, items }`. `ok=false` => moins de `minSources` sources, signaler.

## Sortie

Tableau d'items normalises `{ title, url, summary, source, score, priority }`, trie par
pertinence. Les items `priority: leak` passent en tete (contenu a plus fort trafic SEO).

## Notes

- Pas de reprise d'images leakees (DMCA) — on collecte le texte pour analyse uniquement.
- Respecter les robots.txt / CGU des sites scrapes via Chrome.
