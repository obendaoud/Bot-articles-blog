---
name: structured-data
description: >
  Genere les donnees structurees JSON-LD de l'article (BlogPosting, BreadcrumbList, FAQPage)
  pour les rich results Google. A utiliser apres le maillage, avant la revue/publication.
---

# structured-data

Remplace `scripts/seo/structured-data.js`.

## Procedure

Generer le JSON-LD via le module `structured-data.js` :

- **BlogPosting** : titre, auteur, dates, image, description, url.
- **BreadcrumbList** : Accueil > Blog actualites > Article.
- **FAQPage** : si l'article contient une section Q/R (sinon omettre).

## Sortie

Bloc(s) `<script type="application/ld+json">` a injecter dans le `<head>`/corps lors de la
publication Shopify. Verifier que les champs obligatoires de chaque schema sont remplis.
