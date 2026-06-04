---
name: internal-product-link
description: >
  Ajoute le maillage interne (liens vers d'autres articles du blog) et les liens produits
  Shopify pertinents dans le corps de l'article. A utiliser apres la validation, avant les
  donnees structurees.
---

# internal-product-link

Remplace `scripts/linker/` (internal-linker, product-linker) + nœuds "Internal Links" /
"Update Links Index".

## Procedure

1. **Liens internes** : recuperer l'index des articles publies, trouver les articles
   thematiquement proches (`internal-linker.js`), inserer 2-4 liens contextuels.
2. **Liens produits** : matcher les mots-cles de l'article avec le catalogue Shopify
   (`product-linker.js`) — boosters, displays, ETB, cartes gradees. Inserer des liens
   produits naturels (sans sur-optimiser).
3. Mettre a jour l'index des liens en base (table de liaison) pour le maillage futur.

## Sortie

`bodyHtml` enrichi de liens internes + produits, et l'index des liens mis a jour.

## Note

Liens contextuels uniquement, ancres descriptives. Ne pas casser la lecture naturelle.
