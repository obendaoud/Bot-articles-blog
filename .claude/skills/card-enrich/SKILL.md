---
name: card-enrich
description: >
  Enrichit un brief ou un article avec les donnees officielles des cartes (nom, set, rarete,
  image, cote) via les APIs PokemonTCG et TCGDex. A utiliser pour les niches TCG entre le
  brief et la redaction, ou pour resoudre les marqueurs [IMAGE:nom_carte].
---

# card-enrich

Remplace `scripts/card-api/` (pokemontcg-client, tcgdex-client, card-enricher).

## Procedure

1. Identifier les cartes mentionnees dans le brief / les sources (noms, sets).
2. Interroger les clients API (modules ESM `scripts/card-api/`) :
   - **PokemonTCG** pour les cartes Pokemon (image officielle, set, rarete, prix marche).
   - **TCGDex** en complement / pour la localisation FR.
3. Attacher a chaque carte : `{ name, set, rarity, imageUrl, marketPrice }`.

## Sortie

Brief enrichi avec un bloc `cards[]`. Ces images officielles sont **prioritaires** sur les
stock photos (cf. `illustrations.card_image_priority: true` dans la config niche), et
remplacent les marqueurs `[IMAGE:nom_carte]` poses par le redacteur.

## Note

Ne jamais utiliser d'images de cartes leakees (DMCA) — uniquement les visuels officiels
renvoyes par les APIs.
