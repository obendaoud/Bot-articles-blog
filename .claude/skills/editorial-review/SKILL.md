---
name: editorial-review
description: >
  Genere une preview de l'article et obtient la validation humaine AVANT publication. Etape
  bloquante du pipeline. A utiliser apres les donnees structurees et avant publish-shopify.
---

# editorial-review

Remplace le serveur de preview (`scripts/preview/`) + nœuds Slack "Review Notification" /
"Wait for Approval" / "Check Approval".

## Procedure

1. **Preview** : rendre l'article complet (titre, meta, HTML, images, liens, JSON-LD) au
   format lisible. Options :
   - Lancer le serveur de preview local : `npm run preview` (port 3000), ou
   - Creer une page de revue dans **Notion** (MCP) avec le rendu + une case "Approuver".
2. **Validation** : demander explicitement l'aval humain. Resumer les points cles
   (sujet, angle, sources, nb de mots, score qualite, liens produits).
3. **Decision** :
   - Approuve -> passer a `publish-shopify`.
   - Modifications demandees -> renvoyer les corrections a `write-article`/`illustrate`,
     puis re-valider.
   - Rejete -> arreter le pipeline, journaliser la raison.

## Regle

**Etape bloquante.** Ne JAMAIS publier sans approbation explicite. C'est le garde-fou
equivalent au `Wait for Approval` de n8n.
