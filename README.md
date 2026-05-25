# Bot Articles Blog - SEO Article Generator

Workflow automatise de generation d'articles de blog pour ameliorer le SEO de sites e-commerce. Orchestre par **n8n**, il collecte du contenu depuis 5+ sources, redige des articles au ton naturel via IA, ajoute des illustrations et publie sur Shopify.

## Premier client : UPC France

- **Site** : [upcfrance.shop](https://upcfrance.shop)
- **Niches** : Pokemon TCG + One Piece TCG
- **Blog** : `/blogs/actualites/`

## Architecture

```
n8n (workflow visuel) → Docker Compose (n8n + PostgreSQL)
```

Pipeline par article :
```
CRON → COLLECTOR (5+ sources) → ANALYZER (brief SEO) → WRITER (IA) → ILLUSTRATOR → INTERNAL LINKER → REVIEWER → PUBLISHER (Shopify)
```

## Stack

| Composant | Technologie |
|-----------|-------------|
| Orchestrateur | n8n (self-hosted, Docker) |
| Base | PostgreSQL |
| IA Redaction | Claude / OpenAI (configurable) |
| IA Images | DALL-E 3 / Stability AI |
| Stock photos | Unsplash + Pexels |
| CMS | Shopify Admin API |
| Notifications | Slack webhook |

## Demarrage rapide

```bash
# Copier et configurer les variables d'environnement
cp .env.example .env
# Editer .env avec vos cles API

# Lancer n8n + PostgreSQL
docker compose up -d

# Acceder a n8n
open http://localhost:5678
```

## Structure du projet

```
.
├── docker-compose.yml          # n8n + PostgreSQL
├── .env.example                # Variables d'environnement template
├── config/                     # Configurations niches (YAML)
├── workflows/                  # Exports JSON des workflows n8n
├── docs/
│   └── superpowers/
│       └── specs/              # Specifications de design
└── README.md
```

## Documentation

- [Specification de design](docs/superpowers/specs/2026-05-25-seo-article-bot-design.md)
