---
name: seo-publish-notify
description: >
  Apres publication, notifie les moteurs de recherche via IndexNow et met a jour le sitemap
  XML. A utiliser comme derniere etape du pipeline, juste apres publish-shopify.
---

# seo-publish-notify

Remplace `scripts/seo/indexnow.js` + `sitemap-generator.js`.

## Procedure

1. **IndexNow** : soumettre l'URL fraichement publiee (`submitUrl`) — ou un batch
   (`submitBatch`) en fin de routine SEO hebdo. Necessite la cle IndexNow + le host.
2. **Sitemap** : regenerer / mettre a jour le sitemap XML avec la nouvelle URL
   (`sitemap-generator.js`).
3. Verifier que le fichier de cle IndexNow est bien servi a la racine du site
   (`generateKeyFile`).

## Sortie

`{ indexnowStatus, sitemapUpdated }`. Fin du pipeline pour l'article.
