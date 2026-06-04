---
name: publish-shopify
description: >
  Publie l'article valide sur le blog Shopify (upcfrance.shop, handle "actualites") avec
  ses images, meta, tags de niche et JSON-LD. Methode preferee : MCP Chrome sur la session
  admin Shopify deja connectee du Mac. A utiliser uniquement apres editorial-review approuve.
---

# publish-shopify

Remplace le nœud de publication Shopify + "Log Publication".

## Pre-requis

- `editorial-review` **approuve** (sinon refuser de publier).
- `budget-guard` OK pour les operations externes.

## Procedure (MCP Chrome — methode preferee)

1. Via le MCP Chrome, ouvrir l'admin Shopify (session connectee du Mac — pas de gestion de
   token API).
2. Aller dans Blog `actualites` > Ajouter un article.
3. Renseigner : titre, contenu HTML (avec images WebP uploadees, liens internes/produits),
   meta description, **tags de niche** (`pokemon` ou `one-piece` pour distinguer les flux),
   image a la une (hero), et injecter le JSON-LD.
4. Publier (ou planifier selon `publishing.publish_days`).
5. Recuperer l'URL publiee.

### Fallback : Shopify Admin API

Si le MCP Chrome est indisponible, utiliser l'Admin API (REST `/blogs/{id}/articles.json`)
avec le token en variable d'env. Memes champs.

## Post-publication

- Journaliser dans la table `articles` (titre, url, niche, date, sources) pour le dedup futur.
- Declencher `seo-publish-notify`.

## Sortie

`{ articleUrl, publishedAt, niche }`.
