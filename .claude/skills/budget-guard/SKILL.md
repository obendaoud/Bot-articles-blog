---
name: budget-guard
description: >
  Verifie et plafonne les operations a cout externe (Unsplash, Shopify, IndexNow, scraping)
  avant de les lancer. A utiliser par l'orchestrateur avant les etapes couteuses. Sans
  NVIDIA NIM, le cout IA est inclus dans l'abonnement Claude : ce garde sert surtout de
  rate-limiting.
---

# budget-guard

Remplace `scripts/budget/budget-tracker.js`. Adapte au modele Claude.

## Procedure

1. Charger l'etat du compteur (table budget / fichier) : nb d'appels/jour par service.
2. Avant une operation externe (Unsplash fetch, publication Shopify, soumission IndexNow,
   scraping Chrome), verifier le plafond configure.
3. Si plafond atteint -> bloquer l'operation et signaler a l'orchestrateur (reporter
   l'article ou degrader gracieusement, ex: pas de stock photo).
4. Incrementer le compteur apres operation reussie.

## Difference vs n8n

Le poste de cout principal n'est plus l'IA de redaction (NVIDIA NIM gratuit -> Claude inclus
dans l'abo). On surveille donc surtout : quotas API tierces, frequence de scraping (pour
rester dans les CGU), et volume de publications.

## Sortie

`{ allowed: bool, service, remaining }`.
