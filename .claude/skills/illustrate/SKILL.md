---
name: illustrate
description: >
  Selectionne et prepare les illustrations de l'article : images officielles de cartes
  (prioritaires), image hero, et fallback stock photos. Resout les marqueurs [IMAGE:...].
  A utiliser apres quality-gates et avant optimize-images.
---

# illustrate

Remplace les nœuds "Extract Card Images" / "Unsplash Fallback" / "Merge Images".

## Procedure (ordre de priorite, cf. config `illustrations`)

1. **Images de cartes** (prioritaire) : utiliser les visuels officiels fournis par
   `card-enrich`. Mapper chaque marqueur `[IMAGE:nom_carte]` -> URL image carte.
2. **Image hero** : selon `illustrations.hero` (`ai_generated` avec `hero_style`, ou stock).
3. **Fallback stock photos** (MCP Chrome -> Unsplash) si un marqueur n'a pas de carte
   correspondante et qu'une illustration generique convient. Respecter `max_images`.

## Sortie

Liste d'images `{ marker, url, alt, role: card|hero|stock }`, avec textes alt SEO en FR.
Passe a `optimize-images`.

## Note

Toujours un `alt` descriptif et localise (SEO + accessibilite). Ne pas depasser
`illustrations.max_images`.
