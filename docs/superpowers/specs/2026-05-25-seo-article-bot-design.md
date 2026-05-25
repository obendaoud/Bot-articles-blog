# SEO Article Bot - Design Specification

**Date:** 2026-05-25
**Status:** Draft v3 — Card API enrichment + product linking
**Auteur:** Ouahid

---

## 1. Objectif

Construire un workflow automatise de generation d'articles de blog pour ameliorer le SEO de sites e-commerce et sites vitrine. Le systeme s'appuie sur **n8n** comme orchestrateur de workflow et cible en premier un **site Shopify de cartes Pokemon**.

Le systeme doit :

- Collecter du contenu depuis au minimum 5 sources differentes par article (Reddit, sites specialises, flux RSS)
- Produire des articles au ton naturel, structures et illustres
- Permettre une revue humaine avant publication
- Publier automatiquement via les APIs des CMS cibles (Shopify en premier)
- Gerer le maillage interne entre les articles d'un meme site
- Monter en charge progressivement : 2-3 articles/semaine puis 1/jour par site
- Etre reproductible sur d'autres niches et d'autres clients

---

## 2. Client : UPC France — Deux niches (Pokemon TCG + One Piece TCG)

### 2.0 Vue d'ensemble

UPC France vend des cartes Pokemon et One Piece. Le blog (`/blogs/actualites/`) couvre les deux univers. Deux niches configurees dans le meme workflow n8n, publiant sur le meme blog Shopify avec des tags differents pour distinguer les contenus.

---

### Niche 1 : Pokemon TCG

### 2.1 Profil du site

- **Client** : UPC France (upcfrance.shop)
- **Plateforme** : Shopify (boutique e-commerce + blog integre)
- **Niche** : Cartes Pokemon TCG + One Piece (collection, investissement, scelles, grades)
- **Langue** : Francais
- **Blog existant** : `/blogs/actualites/` — 3 articles educatifs publies (guides WoTC, edition 1, histoire JCC)
- **Blog handle Shopify** : `actualites`
- **Produits** : boosters, displays, ETB, coffrets, cartes a l'unite (vintage a recent), cartes gradees (PSA, CGC, Beckett)
- **Gamme de prix** : de quelques euros a 49 999 EUR (Lugia Crystal grade)
- **Reseaux** : Instagram (@prof.iwoa), TikTok (@upc.france)
- **Localisation** : 1 rue Royale, Saint-Cloud (92210) — presente en conventions

### 2.2 Types de contenu cibles

| Type | Priorite | Description | Frequence |
|------|----------|-------------|-----------|
| **Analyse de leaks** | #1 | Analyse et speculation sur les fuites : impact sur le meta, predictions de valeur, comparaison avec extensions passees. Pas de reprise d'images leakees — contenu original d'analyse uniquement. | Des qu'une leak emerge (detection auto) |
| Hot topics Reddit | #2 | Sujets les plus discutes sur les subreddits Pokemon TCG | 2-3/semaine |
| Guides nouvelles sorties | #3 | Reviews d'extensions, meilleures cartes a ouvrir, rentabilite des boosters | A chaque nouvelle extension |
| Actualites TCG | #4 | Tournois, changements de meta, reglements, prix du marche | 2/semaine |

**Strategie leaks** : Les leaks sont le contenu a plus fort potentiel de trafic dans la niche Pokemon. L'approche n'est pas de relayer la leak brute, mais d'offrir une **analyse experte** : que signifie cette carte pour le meta ? Quel impact sur les prix ? Quelles predictions pour l'extension ? Ce positionnement analytique donne un contenu unique (meilleur SEO), evite les problemes DMCA (pas de reproduction d'images leakees), et construit une autorite editoriale.

### 2.3 Sources pour la niche Pokemon

1. **Reddit** : r/PokemonTCG, r/pokemoncardcollectors, r/PokeInvesting, r/POKEMON (detection rapide des leaks via posts flaires "Leak" ou "Rumor")
2. **RSS/Blogs** : PokeBeach (source majeure de leaks verifiees), PokemonBlog, Pokeplace
3. **Sites specialises** : Bulbapedia, TCGPlayer (tendances prix), Serebii (news officielles et leaks)
4. **YouTube/Social** : chaines Pokemon TCG (titres et descriptions pour capter les tendances, leakers reconnus)
5. **Twitter/X** : comptes leakers Pokemon reconnus (PokeLeaks, CentroPokemon) — detection de mots-cles "leak", "revealed", "new card"

Le Collector priorise les contenus tagges "leak" ou "rumor" pour declencher le pipeline d'analyse en priorite.

---

### Niche 2 : One Piece TCG

#### Profil

- **Etat du catalogue** : encore restreint (1 display PRB01, en rupture) — le blog sert a construire l'audience SEO en avance du catalogue
- **Opportunite** : le One Piece TCG est en pleine croissance, moins de concurrence SEO francophone que Pokemon

#### Types de contenu cibles

| Type | Priorite | Description | Frequence |
|------|----------|-------------|-----------|
| **Leaks et previews** | #1 | Analyse des nouvelles cartes leakees, impact sur le meta, speculation | Des qu'une leak emerge |
| Guides de sets | #2 | Reviews d'extensions, meilleures cartes a pull, tier lists | A chaque nouvelle extension |
| Meta et strategies | #3 | Decks meta, combos, conseils pour les tournois | 1-2/semaine |
| Actualites One Piece TCG | #4 | Tournois, annonces Bandai, prix du marche | 1/semaine |

#### Sources pour la niche One Piece

1. **Reddit** : r/OnePieceTCG, r/OnePieceCard
2. **RSS/Blogs** : OnePieceTopDecks, nakama.network
3. **Sites specialises** : onepiece-cardgame.dev (base de donnees cartes), TCGPlayer (prix One Piece)
4. **YouTube** : chaines One Piece TCG (Tama, etc.)
5. **Twitter/X** : comptes leakers One Piece TCG, compte officiel @oneabordbandai

#### Configuration niche One Piece

```yaml
niche:
  name: "one-piece-tcg"
  language: "fr"
  keywords:
    - "carte One Piece"
    - "One Piece TCG"
    - "booster One Piece"
    - "deck One Piece meta"
    - "extension One Piece"
    - "leak One Piece TCG"
  sources:
    reddit:
      subreddits:
        - "OnePieceTCG"
        - "OnePieceCard"
      sort: "hot"
      time_filter: "day"
      min_score: 30
    rss:
      - "https://onepiece-cardgame.dev/feed"
    sites:
      - url: "https://www.tcgplayer.com/categories/trading-and-collectible-card-games/one-piece-card-game"
        type: "price_trends"
      - url: "https://nakama.network"
        type: "deck_lists"
    youtube:
      query: "One Piece TCG news FR"
      max_results: 10
      published_after: "24h"
  writer:
    model: "claude-sonnet-4-6"
    tone: "passione, accessible, communautaire"
    word_count_min: 1000
    word_count_max: 1500
    persona: "Un joueur competitif One Piece TCG qui suit le meta de pres"
  illustrations:
    card_images: "extract_from_sources"
    card_image_priority: true
    hero: "ai_generated"
    hero_style: "illustration One Piece style manga, couleurs vives"
    fallback: "stock_photos"
    max_images: 4
  publishing:
    platform: "shopify"
    shop_url: "https://upcfrance.shop"
    blog_handle: "actualites"
    frequency: "2_per_week"
    publish_days: ["mardi", "jeudi"]
    publish_time: "10:00"
    tags: ["One Piece", "One Piece TCG"]
  seo:
    internal_linking: true
    max_internal_links: 4
    link_to_products: true
    link_to_collections: true
    collections_to_link:
      - "/collections/one-piece"
      - "/collections/cartes-gradees-one-piece"
```

---

### Planning de publication combine

| Jour | Pokemon TCG | One Piece TCG |
|------|-------------|---------------|
| Lundi | 1 article | - |
| Mardi | - | 1 article |
| Mercredi | 1 article | - |
| Jeudi | - | 1 article |
| Vendredi | 1 article | - |
| **Total/semaine** | **3 articles** | **2 articles** |

Les leaks sont hors planning : un article d'analyse est declenche en priorite des qu'une leak est detectee, quel que soit le jour.

---

## 3. Architecture : n8n comme orchestrateur

### 3.1 Pourquoi n8n

n8n remplace l'architecture custom (queue + modules Node.js) par un workflow visuel :

- **Scheduling natif** : triggers cron integres
- **Gestion d'erreurs** : retries, error workflows, notifications natives
- **Integrations** : nodes Shopify, HTTP, RSS, Slack, email deja disponibles
- **Dashboard visuel** : suivi des executions en temps reel
- **Extensible** : nodes custom en JS/Python pour la logique metier

### 3.2 Hebergement

- **Self-hosted** sur VPS avec Docker
- Stack : Docker Compose (n8n + PostgreSQL pour la persistence n8n)
- Backup automatique de la base et des workflows

### 3.3 Workflow principal

```
┌──────────────┐
│ CRON TRIGGER │  (1x/jour ou selon frequence niche)
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  COLLECTOR   │  Node HTTP/RSS : interroge 5+ sources
│  (multi-src) │  Reddit API + RSS Parser + HTTP Scraper
└──────┬───────┘
       │  {raw_content[], sources[]}
       ▼
┌──────────────┐
│  ANALYZER    │  Node Code (JS) + Node IA
│  (brief SEO) │  Score sujets, anti-doublon, genere brief
└──────┬───────┘
       │  {brief: titre, plan, keywords, angle}
       ▼
┌──────────────┐
│   WRITER     │  Node HTTP (API Claude/OpenAI)
│  (redaction) │  Genere article HTML depuis le brief
└──────┬───────┘
       │  {article: html, meta, tags}
       ▼
┌──────────────┐
│ ILLUSTRATOR  │  Node HTTP (DALL-E) + Node HTTP (Unsplash/Pexels)
│  (images)    │  Hero IA + 2-3 stock photos
└──────┬───────┘
       │  {article + images[]}
       ▼
┌──────────────┐
│ INT. LINKER  │  Node Code (JS) : lit l'index, insere liens
│  (maillage)  │  + programme retro-liens
└──────┬───────┘
       │  {article enrichi}
       ▼
┌──────────────┐
│  REVIEWER    │  Node Wait + Webhook
│  (validation)│  Notification Slack/email → attend approbation
└──────┬───────┘
       │  approbation recue
       ▼
┌──────────────┐
│  PUBLISHER   │  Node Shopify (API Blog Articles)
│  (Shopify)   │  Cree article + upload images + tags
└──────┬───────┘
       │
       ▼
┌──────────────┐
│  POST-PUB    │  Node Code : maj index maillage
│  (index MAJ) │  + retro-liens sur anciens articles
└──────────────┘
```

### 3.4 Workflows secondaires

- **Error Workflow** : notifie par Slack/email quand un workflow echoue, avec le detail de l'etape et le payload
- **Retro-linking Workflow** : declenche apres publication, met a jour les anciens articles Shopify avec des liens vers le nouvel article
- **Review Webhook** : endpoint que le reviewer appelle pour approuver/rejeter (lien dans la notification Slack)

---

## 4. Detail des nodes n8n

### 4.1 Collector

**Sous-workflow** avec branches paralleles :

```
[Cron Trigger]
      │
      ├──▶ [Reddit API] ──▶ r/PokemonTCG, r/pokemoncardcollectors, r/PokeInvesting
      │         hot posts des 24h, filtres par score/comments
      │
      ├──▶ [RSS Feed Reader] ──▶ PokeBeach, PokemonBlog feeds
      │         derniers articles publies
      │
      ├──▶ [HTTP Request] ──▶ Sites specialises (Bulbapedia news, TCGPlayer trends)
      │         scraping leger des pages news
      │
      └──▶ [HTTP Request] ──▶ YouTube Data API (trending Pokemon TCG videos)
               titres + descriptions des videos recentes
      │
      ▼
[Merge Node] ──▶ Normalise et deduplique le contenu brut
      │
      ▼
[Code Node] ──▶ Filtre via sources_index (evite les doublons)
               Verifie minimum 5 sources distinctes
               Extrait les URLs d'images de cartes (format portrait, domaines connus)
```

### 4.2 Analyzer

- **Node Code (JS)** : score chaque contenu brut selon les mots-cles de la niche, la fraicheur, le nombre d'interactions (upvotes Reddit, vues YouTube)
- **Node IA (HTTP vers Claude/OpenAI)** : a partir des contenus scores, genere le brief :
  - Titre optimise SEO
  - Plan (H2/H3)
  - Mots-cles principaux et secondaires
  - Angle editorial (leak, guide, actus, top list)
  - Sources a citer
- **Anti-doublon** : interroge la base pour verifier qu'un sujet similaire n'a pas ete publie dans les 30 derniers jours

### 4.3 Writer

- **Node HTTP** vers l'API du modele IA configure (Claude ou OpenAI)
- Prompt structure :
  - Role : redacteur specialise Pokemon TCG
  - Brief : le plan genere par l'Analyzer
  - Contraintes : ton naturel, pas de repetitions, citations de sources, longueur 1200-1800 mots
  - Format : HTML structure (H1, H2, paragraphes, listes)
  - SEO : meta description, suggestions de tags, textes alt pour les emplacements d'images
- Le prompt est template et configurable par niche dans n8n (variables d'environnement ou credentials)

### 4.4 Illustrator

Quatre strategies d'images, par ordre de priorite :

- **Branche 1 — Images de cartes (APIs)** : Node HTTP vers TCGdex et PokemonTCG API pour recuperer les images HD officielles des cartes mentionnees dans l'article. Priorite absolue : ces images sont de haute qualite, libres, et directement pertinentes.
- **Branche 2 — Images de cartes (sources)** : le Collector extrait les images de cartes depuis les articles sources (PokeBeach, Serebii, Pokemon.com). Fallback quand la carte n'est pas encore dans les APIs (leaks, previews).
- **Branche 3 — Image hero (IA)** : Node HTTP vers DALL-E 3 / Stability AI pour generer une illustration hero thematique (banniere de l'article, pas une reproduction de carte).
- **Branche 4 — Photos stock (fallback)** : Node HTTP vers Unsplash/Pexels si pas assez d'images disponibles.
- **Merge** : associe chaque image a sa position dans l'article et genere le texte alt SEO. Les images de cartes (API puis sources) ont priorite sur le stock.

### 4.5 Internal Linker

- **Node Code (JS)** :
  - Lit l'index des articles publies (depuis PostgreSQL ou une Google Sheet simple au debut)
  - Identifie les correspondances mot-cle entre le nouvel article et les existants
  - Insere max 5 liens internes naturellement dans le HTML
  - Enregistre les retro-liens a effectuer sur les anciens articles

### 4.6 Reviewer (Wait + Webhook)

- **Node Slack/Email** : envoie une notification avec :
  - Titre de l'article
  - Apercu (premiers 200 mots)
  - Lien de preview (article en brouillon sur Shopify ou page HTML temporaire)
  - Boutons : Approuver / Rejeter
- **Node Wait for Webhook** : met le workflow en pause jusqu'a reception du webhook d'approbation
- Sur approbation : continue vers Publisher
- Sur rejet : archive l'article avec le motif et notifie

### 4.7 Publisher (Shopify)

- **Node Shopify** (API Admin REST ou GraphQL) :
  - Cree un article de blog sur le blog configure
  - Upload des images dans Shopify Files
  - Applique les tags, categories, meta SEO
  - Planifie la date de publication si configuree
- **Node Code** : met a jour l'index de maillage avec le nouvel article

---

## 4bis. Enrichissement par APIs Cartes

### APIs utilisees

Deux APIs open-source complementaires pour enrichir les articles avec des donnees de cartes :

| API | URL | Donnees | Langue | Limite |
|-----|-----|---------|--------|--------|
| **PokemonTCG API** | `api.pokemontcg.io/v2` | Images HD, prix (TCGPlayer + Cardmarket), stats, rarete, types | EN | 250 req/jour (free), 20k avec cle |
| **TCGdex** | `api.tcgdex.net/v2` | Images, noms FR, sets FR, categories | FR (multi) | Illimitee, open-source |

### Strategie d'enrichissement

Pour chaque article genere, le pipeline detecte les noms de cartes et de sets mentionnes, puis :

1. **TCGdex** (priorite FR) : recherche par set (`/v2/fr/sets/{id}`) pour obtenir les noms francais des cartes et les images
2. **PokemonTCG API** (complement) : recherche par nom (`/v2/cards?q=name:{name}`) pour les prix Cardmarket/TCGPlayer et images HD
3. **Fusion** : combine les donnees FR (TCGdex) avec les prix (PokemonTCG) pour un encart enrichi dans l'article

### Donnees injectees dans l'article

- **Image HD de la carte** (depuis les APIs, pas de scraping) avec texte alt SEO
- **Prix marche** : fourchette Cardmarket (min/avg/trend) quand disponible
- **Rarete et type** : badges visuels dans l'article
- **Lien produit** : si la carte est en vente sur upcfrance.shop, lien direct vers le produit Shopify

### Endpoints cles

```
# TCGdex — sets en francais
GET https://api.tcgdex.net/v2/fr/sets
GET https://api.tcgdex.net/v2/fr/sets/{setId}
GET https://api.tcgdex.net/v2/fr/cards/{cardId}

# PokemonTCG — recherche cartes + prix
GET https://api.pokemontcg.io/v2/cards?q=name:{name}
GET https://api.pokemontcg.io/v2/cards/{id}
GET https://api.pokemontcg.io/v2/sets/{setId}
```

### Impact sur les modules

- **Collector** : pas de changement (collecte toujours depuis Reddit, RSS, Scrapy)
- **Analyzer** : extrait les noms de cartes/sets du contenu brut et les ajoute au brief
- **Writer** : le prompt inclut les donnees de cartes (prix, rarete) pour un contenu plus riche
- **Illustrator** : images de cartes depuis les APIs (priorite #1), puis images sources, puis stock
- **Internal Linker** : enrichi avec le lien carte → produit Shopify exact

---

## 4ter. Liens produits specifiques (article → produit Shopify)

Au-dela du maillage par collections, le linker identifie les produits exacts a lier :

### Strategie de matching

1. **Par nom de set/extension** : si l'article parle de "Prismatic Evolutions", chercher les produits Shopify contenant "Prismatic Evolutions" dans le titre
2. **Par nom de carte** : si une carte specifique est mentionnee (ex: "Dracaufeu VSTAR"), chercher le produit exact
3. **Par tag produit** : utiliser les tags Shopify pour matcher (tag "SV04" = set Surging Sparks)

### Implementation

- **Node HTTP** : `GET /admin/api/2024-01/products.json?title={search}` pour chercher des produits
- **Cache local** : les produits sont indexes periodiquement dans une table PostgreSQL `products_cache` pour eviter de surcharger l'API Shopify
- **Insertion** : le linker insere des liens CTA naturels ("Retrouvez ce produit sur notre boutique") dans le HTML

### Table additionnelle

```sql
CREATE TABLE IF NOT EXISTS products_cache (
    id SERIAL PRIMARY KEY,
    niche_id INTEGER REFERENCES niches(id),
    shopify_product_id VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(500),
    handle VARCHAR(500),
    tags JSONB DEFAULT '[]',
    product_type VARCHAR(200),
    price_min DECIMAL(10,2),
    price_max DECIMAL(10,2),
    image_url VARCHAR(1000),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_products_niche ON products_cache(niche_id);
CREATE INDEX idx_products_title ON products_cache USING gin(to_tsvector('french', title));
```

---

## 5. Stockage

### 5.1 Base n8n (PostgreSQL)

n8n utilise sa propre base PostgreSQL pour stocker workflows, executions, credentials. On l'utilise aussi pour nos tables metier.

### 5.2 Tables metier

**niches**
- id, name, language, keywords (JSON), sources_config (JSON), writer_config (JSON), illustration_config (JSON), shopify_config (JSON), seo_config (JSON), created_at, updated_at

**articles**
- id, niche_id, title, slug, body_html, meta_description, tags (JSON), images (JSON), internal_links (JSON), status (draft/pending_review/approved/published/rejected), review_notes, shopify_article_id, published_url, created_at, published_at

**sources_index**
- id, url, niche_id, title, content_hash, used_in_article_id, collected_at

**links_index**
- id, niche_id, article_id, shopify_article_id, url, title, keywords (JSON)

**publish_log**
- id, article_id, platform (shopify/wordpress/...), shop_url, published_url, status, published_at

---

## 6. Configuration niche Pokemon (dans n8n)

Stockee comme variables d'environnement n8n ou dans un fichier JSON/YAML reference par le workflow :

```yaml
niche:
  name: "pokemon-tcg"
  language: "fr"
  keywords:
    - "carte Pokemon"
    - "Pokemon TCG"
    - "booster Pokemon"
    - "carte rare Pokemon"
    - "extension Pokemon"
    - "leak Pokemon"
  sources:
    reddit:
      subreddits:
        - "PokemonTCG"
        - "pokemoncardcollectors"
        - "PokeInvesting"
      sort: "hot"
      time_filter: "day"
      min_score: 50
    rss:
      - "https://www.pokebeach.com/feed"
    sites:
      - url: "https://www.pokemon.com/fr/nouvelles-pokemon"
        selector: ".news-list a"
      - url: "https://www.tcgplayer.com/categories/trading-and-collectible-card-games/pokemon"
        type: "price_trends"
    youtube:
      query: "Pokemon TCG news"
      max_results: 10
      published_after: "24h"
  writer:
    model: "claude-sonnet-4-6"
    tone: "passione, accessible, communautaire"
    word_count_min: 1200
    word_count_max: 1800
    persona: "Un fan de Pokemon TCG qui suit le marche de pres"
  illustrations:
    card_images: "extract_from_sources"
    card_image_priority: true
    hero: "ai_generated"
    hero_style: "illustration Pokemon coloree, style digital art"
    fallback: "stock_photos"
    max_images: 5
  publishing:
    platform: "shopify"
    shop_url: "https://upcfrance.shop"
    blog_handle: "actualites"
    frequency: "3_per_week"
    publish_days: ["lundi", "mercredi", "vendredi"]
    publish_time: "09:00"
  seo:
    internal_linking: true
    max_internal_links: 5
    link_to_products: true
    link_to_collections: true
    collections_to_link:
      - "/collections/pokemon"
      - "/collections/one-piece"
      - "/collections/cartes-gradees"
      - "/collections/cartes-a-l-unite"
```

---

## 7. Integration Shopify

### 7.1 API utilisee

- **Shopify Admin API (REST ou GraphQL)** via le node Shopify natif de n8n ou des nodes HTTP
- Endpoints principaux :
  - `POST /admin/api/2024-01/blogs/{blog_id}/articles.json` — creer un article
  - `PUT /admin/api/2024-01/blogs/{blog_id}/articles/{id}.json` — mettre a jour (retro-liens)
  - `POST /admin/api/2024-01/files.json` — upload images
  - `GET /admin/api/2024-01/blogs/{blog_id}/articles.json` — lister (pour l'index maillage)

### 7.2 Authentification

- App Shopify custom (ou app privee) avec les scopes :
  - `read_content`, `write_content` (articles de blog)
  - `read_files`, `write_files` (images)
  - `read_products` (pour lier articles aux produits dans le maillage)

### 7.3 Lien articles-produits-collections

Le maillage est triple pour UPC France :
- **Article -> Article** : liens entre articles du blog `/blogs/actualites/`
- **Article -> Produit** : si un article parle de l'extension ME04, lien vers les boosters/displays ME04 en vente
- **Article -> Collection** : liens vers les pages collections pertinentes (`/collections/pokemon`, `/collections/cartes-gradees`, etc.)

Exemple concret : un article "Leak de la prochaine extension Pokemon" peut lier vers :
- L'article existant "Guide complet des sets WoTC" (maillage interne)
- Les produits de l'extension precedente (maillage produit, incitation a l'achat)
- La collection Pokemon scellees (maillage collection)

---

## 8. Gestion d'erreurs et robustesse

- **Retries n8n** : chaque node configure avec 3 retries et backoff exponentiel
- **Error workflow** : workflow dedie declenche sur erreur, envoie notification Slack avec contexte
- **Source fallback** : si une source echoue (Reddit down), le Collector continue avec les autres tant que 5 sources minimum sont atteintes
- **Rate limiting** : delais entre les appels API (Reddit: 60 req/min, Shopify: 2 req/s, Unsplash: 50 req/h)
- **Anti-doublon** : hash du contenu source + verification titre similaire sur les 30 derniers jours
- **Idempotence** : chaque execution n8n a un ID unique ; un article en doublon est detecte avant publication

---

## 9. Stack technique

| Composant | Technologie | Justification |
|-----------|-------------|---------------|
| Orchestrateur | n8n (self-hosted, Docker) | Workflow visuel, integrations natives, retry, monitoring |
| Infra | VPS + Docker Compose | n8n + PostgreSQL dans des containers |
| Base | PostgreSQL | Persistence n8n + tables metier |
| Reddit | API Reddit v2 (OAuth) via node HTTP | Posts et commentaires trending |
| RSS | Node RSS Feed Reader (natif n8n) | Blogs Pokemon de reference |
| Scraping | Scrapy (Python/Docker) + FastAPI HTTP | Sites specialises |
| Cartes Pokemon | PokemonTCG API (api.pokemontcg.io/v2) | Images HD, prix, stats (EN) |
| Cartes FR | TCGdex API (api.tcgdex.net/v2) | Noms FR, images, sets (open-source) |
| IA Redaction | API Claude (Anthropic) / API OpenAI via node HTTP | Configurable par niche |
| IA Images | DALL-E 3 API / Stability AI via node HTTP | Image hero generee |
| Stock photos | Unsplash API + Pexels API via node HTTP | Photos complementaires |
| CMS | Shopify Admin API (node natif n8n ou HTTP) | Publication articles + images |
| Notifications | Slack webhook (node natif n8n) | Revue, erreurs, confirmations |
| Review | Webhook n8n + Slack interactive messages | Approuver/rejeter depuis Slack |

---

## 10. Phases de deploiement

### Phase 1 : MVP Pokemon (semaine 1-2)
- n8n installe sur VPS (Docker Compose)
- Workflow basique : Collector (Reddit + 1 RSS) -> Writer (Claude) -> notification Slack
- Publication manuelle sur Shopify apres revue
- 1 niche : Pokemon TCG
- Pas d'images generees (photos stock uniquement)

### Phase 2 : Pipeline complet Pokemon (semaine 3-4)
- Tous les nodes operationnels (Collector 5 sources, Analyzer, Writer, Illustrator, Linker)
- Publication automatique sur Shopify via API
- Review via Slack (boutons approuver/rejeter)
- Maillage interne basique (liens entre articles)
- 3 articles/semaine

### Phase 3 : Niche One Piece + maillage avance (semaine 5-6)
- Dupliquer le workflow pour la niche One Piece TCG
- Maillage bidirectionnel (retro-liens sur anciens articles)
- Liens articles -> produits et articles -> collections Shopify
- Anti-doublon avance cross-niches
- Planning combine : 3 articles Pokemon + 2 articles One Piece par semaine

### Phase 4 : Robustesse et scaling (semaine 7+)
- Montee a 1 article/jour par niche
- Monitoring des executions et alertes
- Ajout de nouveaux clients (autres shops)
- Connecteurs supplementaires (WordPress, sites custom)
- Templates de prompts optimises par type de contenu

---

## 11. Contraintes et limites connues

- **Qualite du contenu** : la revue humaine reste essentielle au debut pour affiner les prompts
- **Couts API** : environ 0.10-0.30 EUR par article (LLM) + 0.04 EUR par image (DALL-E) a monitorer
- **Rate limits** : Reddit (60 req/min), Shopify (2 req/s), Unsplash (50 req/h)
- **Leaks Pokemon** : approche analytique uniquement (pas de reproduction d'images leakees). Le contenu est de l'analyse originale (impact meta, predictions, comparaisons), ce qui reduit fortement le risque DMCA tout en maximisant la valeur SEO
- **SEO Google** : Google peut penaliser le contenu IA de faible qualite ; la qualite et l'originalite de l'angle priment sur la quantite
- **Shopify blog** : les blogs Shopify sont basiques (pas de categories, tags limites) — prevoir des workarounds avec les tags
- **n8n self-hosted** : necessite maintenance du VPS (mises a jour, backups, monitoring uptime)
