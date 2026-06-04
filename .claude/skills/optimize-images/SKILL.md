---
name: optimize-images
description: >
  Compresse et convertit les images de l'article au format WebP pour le poids/Core Web Vitals.
  A utiliser apres illustrate et avant la publication.
---

# optimize-images

Remplace `scripts/images/image-optimizer.js`.

## Procedure

1. Pour chaque image selectionnee par `illustrate`, telecharger puis convertir en WebP
   (via le module `image-optimizer.js`).
2. Conserver des dimensions raisonnables (hero plus large, cartes plus petites).
3. Garder le mapping `marker -> chemin/URL WebP optimise`.

## Sortie

Liste d'images optimisees prete pour l'upload/insertion dans le HTML lors de la publication.
