-- scripts/db/seed-niches.sql
-- Seed niche configurations and existing article references

INSERT INTO niches (name, language, keywords, sources_config, writer_config, publishing_config, seo_config)
VALUES (
  'pokemon-tcg',
  'fr',
  '["carte Pokemon", "Pokemon TCG", "booster Pokemon", "carte rare Pokemon", "extension Pokemon", "leak Pokemon"]',
  '{"reddit": ["PokemonTCG", "pokemoncardcollectors", "PokeInvesting"], "rss": ["pokebeach.com"]}',
  '{"model": "claude-sonnet-4-6", "tone": "passione, accessible"}',
  '{"platform": "shopify", "shop_url": "https://upcfrance.shop", "blog_handle": "actualites"}',
  '{"internal_linking": true, "max_internal_links": 5}'
), (
  'one-piece-tcg',
  'fr',
  '["carte One Piece", "One Piece TCG", "booster One Piece", "deck One Piece meta"]',
  '{"reddit": ["OnePieceTCG", "OnePieceCard"], "rss": ["onepiece-cardgame.dev"]}',
  '{"model": "claude-sonnet-4-6", "tone": "passione, accessible"}',
  '{"platform": "shopify", "shop_url": "https://upcfrance.shop", "blog_handle": "actualites"}',
  '{"internal_linking": true, "max_internal_links": 4}'
)
ON CONFLICT (name) DO NOTHING;

-- Seed existing UPC France articles into links_index for internal linking
INSERT INTO links_index (niche_id, url, title, keywords)
VALUES
  (1, '/blogs/actualites/guide-complet-des-sets-pokemon-wotc-francais-1999-2003',
   'Guide complet des sets Pokemon WoTC francais', '["WoTC", "sets Pokemon", "vintage", "edition 1"]'),
  (1, '/blogs/actualites/comment-reconnaitre-une-carte-pokemon-edition-1-francaise',
   'Comment reconnaitre une carte Pokemon edition 1', '["edition 1", "authentification", "carte Pokemon"]'),
  (1, '/blogs/actualites/histoire-du-jeu-de-cartes-pokemon-des-origines-a-aujourdhui',
   'Histoire du Jeu de Cartes Pokemon', '["histoire", "Pokemon TCG", "origines"]');
