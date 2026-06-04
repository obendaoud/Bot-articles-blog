---
name: quality-gates
description: >
  Valide un article via les 13 quality gates HTML/SEO (longueur, structure Hn, meta, liens,
  images, mots-cles, etc.). A utiliser apres write-article. Si un check bloquant echoue,
  corriger l'article et re-valider avant de continuer.
---

# quality-gates

Remplace `scripts/validator/quality-gates.js` + nœud "Validate Article".

## Procedure

```bash
echo '{"article": {"title": "...", "bodyHtml": "...", "metaDescription": "...", "slug": "..."}}' \
  | node scripts/cli/pipeline.js validate --config config/<niche>.yml
```

Renvoie le rapport de validation : statut global + detail des 13 checks (bloquants vs
avertissements).

## Regles

- **Check bloquant en echec** -> ne pas continuer le pipeline. Demander a `write-article`
  de corriger le point precis (ex: meta trop longue, manque de H2, mots-cles absents),
  puis re-valider. Boucler jusqu'au pass.
- **Avertissements** -> signaler mais ne pas bloquer.

## Sortie

`{ valid: bool, checks: [...], blockers: [...] }`. Si `valid`, passer a l'illustration.
