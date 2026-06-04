---
name: dedup-check
description: >
  Retire les sujets en doublon par rapport aux articles deja publies, via similarite
  Jaccard (titres) et cosine TF-IDF (contenu semantique). A utiliser apres collect-sources
  et avant le scoring, pour ne pas reecrire un article deja couvert.
---

# dedup-check

Remplace `scripts/analyzer/dedup-checker.js` + nœud Postgres "Fetch Articles Index".

## Procedure

1. Recuperer l'index des articles publies (titres + extraits) depuis la base
   (table `articles`) ou l'index fourni par l'orchestrateur.
2. Lancer la commande `dedup` :

   ```bash
   echo '{"items": [...], "existingTitles": ["..."], "existingTexts": ["..."]}' \
     | node scripts/cli/pipeline.js dedup
   ```

   - `existingTitles` -> filtre Jaccard (seuil 0.6).
   - `existingTexts` -> filtre cosine TF-IDF (seuil 0.85).

## Sortie

`{ items, kept }` — items uniques restants. Si `kept === 0`, signaler a l'orchestrateur
qu'il n'y a pas de sujet neuf (ne pas forcer la redaction d'un doublon).
