---
name: topical-authority
description: >
  Analyse la couverture thematique du blog et propose le prochain sujet/cluster a couvrir
  pour renforcer l'autorite topicale. A utiliser pour la routine SEO hebdomadaire ou pour
  guider le choix de sujet quand la collecte ne fait pas ressortir de leak prioritaire.
---

# topical-authority

Remplace `scripts/seo/topical-authority.js`.

## Procedure

1. Recuperer l'index des articles publies par niche (clusters/mots-cles couverts).
2. Identifier les trous de couverture (sous-sujets manquants d'un cluster, intentions de
   recherche non traitees).
3. Proposer une liste priorisee de prochains sujets, avec mots-cles cibles et liens
   internes potentiels.

## Sortie

Plan editorial priorise. Sert d'entree a `score-and-brief` quand aucun leak chaud n'emerge,
et alimente la planification des routines.
