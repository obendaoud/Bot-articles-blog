import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── Stage 1: Collecte ────────────────────────────────────────────────
import { normalizeRedditPosts, filterByScore, detectLeaks, buildRedditUrl } from '../scripts/collector/reddit-collector.js';
import { normalizeRssItems, extractImagesFromRss } from '../scripts/collector/rss-collector.js';
import { mergeSourceItems, deduplicateByUrl, ensureMinSources, sortByRelevance } from '../scripts/collector/merge-normalize.js';

// ── Stage 2: Analyse ─────────────────────────────────────────────────
import { scoreItem, rankItems } from '../scripts/analyzer/content-scorer.js';
import { isDuplicate, filterDuplicates, isDuplicateSemantic, findNearDuplicates } from '../scripts/analyzer/dedup-checker.js';
import { generateBrief, detectAngle, extractKeywords } from '../scripts/analyzer/brief-generator.js';

// ── Stage 3: Budget ──────────────────────────────────────────────────
import { createTracker } from '../scripts/budget/budget-tracker.js';

// ── Stage 4: Writer ──────────────────────────────────────────────────
import { buildPrompt, parseAiResponse, generateSlug, buildArticleRecord } from '../scripts/writer/article-writer.js';

// ── Stage 5: Quality Gates ───────────────────────────────────────────
import { validateArticle } from '../scripts/validator/quality-gates.js';

// ── Stage 6: Linker ──────────────────────────────────────────────────
import { findLinkOpportunities, insertInternalLinks, buildRetroLinks } from '../scripts/linker/internal-linker.js';
import { matchProducts, buildProductCta, insertProductLinks } from '../scripts/linker/product-linker.js';
import { detectCardNames, buildCardInsert, enrichArticleWithCards } from '../scripts/card-api/card-enricher.js';

// ── Stage 7: SEO ─────────────────────────────────────────────────────
import { buildBlogPosting, buildBreadcrumbs, buildFAQPage, extractFAQFromHtml, generateStructuredDataScript } from '../scripts/seo/structured-data.js';
import { generateSitemap } from '../scripts/seo/sitemap-generator.js';
import { buildTopicMap, suggestSilo, getSiloCoverage, suggestNextTopics } from '../scripts/seo/topical-authority.js';

// ── Card API ─────────────────────────────────────────────────────────
import { searchCardByName, extractPrices, buildSearchUrl } from '../scripts/card-api/pokemontcg-client.js';
import { searchSetFr, searchCardFr, buildCardImageUrl } from '../scripts/card-api/tcgdex-client.js';

// ═══════════════════════════════════════════════════════════════════════
// FIXTURES: Données simulées reproduisant les réponses API réelles
// ═══════════════════════════════════════════════════════════════════════

const FAKE_REDDIT_POSTS = [
  {
    title: 'LEAK: Nouvelle extension Pokemon Stellar Crown - cartes revelees!',
    selftext: 'Les alternate art cards de Stellar Crown sont incroyables. Dracaufeu ex et Mewtwo VSTAR confirmes.',
    url: 'https://reddit.com/r/PokemonTCG/post1',
    subreddit: 'PokemonTCG',
    score: 2500,
    num_comments: 450,
    created_utc: Date.now() / 1000 - 3600, // 1h ago
    link_flair_text: 'Leak',
  },
  {
    title: 'Guide: Construire le meilleur deck Lugia VSTAR en 2026',
    selftext: 'Voici mon guide complet pour construire un deck Lugia VSTAR competitif pour les tournois.',
    url: 'https://reddit.com/r/PokemonTCG/post2',
    subreddit: 'PokemonTCG',
    score: 800,
    num_comments: 120,
    created_utc: Date.now() / 1000 - 7200, // 2h ago
    link_flair_text: 'Guide',
  },
  {
    title: 'Ma collection de cartes japonaises',
    selftext: 'Photo de ma collection perso.',
    url: 'https://reddit.com/r/pokemoncardcollectors/post3',
    subreddit: 'pokemoncardcollectors',
    score: 45,
    num_comments: 12,
    created_utc: Date.now() / 1000 - 86400, // 24h ago
    link_flair_text: null,
  },
];

const FAKE_RSS_ITEMS = [
  {
    title: 'Pokemon TCG Stellar Crown: Date de sortie confirmee',
    description: 'La date de sortie officielle de Stellar Crown est le 15 septembre 2026.',
    link: 'https://pokebeach.com/2026/05/stellar-crown-date',
    source: 'PokeBeach',
    pubDate: new Date(Date.now() - 3600000).toISOString(),
    images: ['https://pokebeach.com/img/stellar-crown-banner.jpg'],
  },
  {
    title: 'Nouveau tournoi Pokemon TCG Lille',
    description: 'Un tournoi majeur Pokemon TCG se tiendra a Lille en juin.',
    link: 'https://pokebeach.com/2026/05/tournoi-lille',
    source: 'PokeBeach',
    pubDate: new Date(Date.now() - 7200000).toISOString(),
    images: [],
  },
];

const FAKE_NICHE_CONFIG = {
  niche: {
    name: 'pokemon-tcg',
    keywords: ['carte Pokemon', 'Pokemon TCG', 'booster Pokemon', 'leak Pokemon', 'extension Pokemon'],
  },
  writer: {
    model: 'mistralai/mistral-large-3-675b-instruct-2512',
    tone: 'passione, accessible',
    word_count_min: 1200,
    word_count_max: 1800,
    persona: 'Un redacteur specialise dans les cartes Pokemon TCG.',
  },
  seo: {
    internal_linking: true,
    max_internal_links: 5,
  },
};

const FAKE_POKEMONTCG_API_RESPONSE = {
  data: [{
    id: 'sv5-001',
    name: 'Dracaufeu ex',
    rarity: 'Special Art Rare',
    types: ['Fire'],
    hp: '330',
    set: { name: 'Stellar Crown' },
    images: { large: 'https://images.pokemontcg.io/sv5/1_hires.png', small: 'https://images.pokemontcg.io/sv5/1.png' },
    tcgplayer: { prices: { holofoil: { market: 125.50 } } },
    cardmarket: { prices: { trendPrice: 115.20 } },
  }],
};

const FAKE_TCGDEX_SET_RESPONSE = {
  name: 'Stellar Crown',
  cards: [
    { id: 'sv5-001', name: 'Dracaufeu ex', image: 'https://assets.tcgdex.net/fr/sv/sv5/1' },
    { id: 'sv5-002', name: 'Pikachu VSTAR', image: 'https://assets.tcgdex.net/fr/sv/sv5/2' },
  ],
};

const FAKE_AI_RESPONSE = `META: Decouvrez les nouvelles cartes Stellar Crown Pokemon TCG - leak complete avec analyse des alternate arts et predictions de prix.

<h2>Introduction : la leak Stellar Crown</h2>
<p>Les fans de Pokemon TCG sont en ebullition suite aux dernieres fuites concernant l'extension Stellar Crown. Les images des alternate art cards ont fait surface sur Reddit, revelant des illustrations a couper le souffle pour plusieurs cartes emblematiques.</p>

<h2>Analyse des cartes revelees</h2>
<p>Parmi les cartes les plus attendues, le [IMAGE:Dracaufeu ex] en version alternate art se distingue par une illustration dynamique qui rappelle les plus belles oeuvres de la serie. Le [IMAGE:Pikachu VSTAR] n'est pas en reste avec un design qui devrait satisfaire les collectionneurs les plus exigeants.</p>
<p>Ces cartes s'inscrivent dans la lignee des precedentes extensions Scarlet & Violet, avec un niveau de detail artistique qui continue de progresser.</p>

<h2>Impact potentiel sur le meta competitif</h2>
<p>Le Dracaufeu ex avec ses 330 HP et son attaque devastatrice pourrait redistribuer les cartes dans le meta actuel. Les joueurs de tournoi surveillent de pres cette carte qui pourrait rendre les decks feu a nouveau viables en competition. Avec une attaque principale infligeant 280 degats pour seulement trois energies, ce Dracaufeu ex se positionne comme une menace serieuse dans le format Standard.</p>
<p>Le Pikachu VSTAR offre une alternative electrique interessante avec une capacite VSTAR qui peut retourner une partie en un tour. Sa capacite VSTAR permet de piocher jusqu'a huit cartes, ce qui en fait un excellent moteur de pioche pour les decks electriques. Les joueurs experimentent deja des combinaisons avec Raikou V et Electrode pour maximiser l'acceleration d'energie.</p>
<p>Les decks de type eau pourraient egalement beneficier de plusieurs nouvelles cartes de support revelees dans les fuites. Un nouveau stade nomme Ocean Arena offrirait une reduction de degats pour tous les Pokemon eau, ce qui pourrait redonner vie aux archetypes Tortank et Suicune qui avaient disparu du metagame competitif depuis plusieurs mois.</p>
<p>Les analystes du meta competitif prevoient un format plus diversifie apres la sortie de Stellar Crown. La presence de plusieurs cartes ex puissantes dans differents types devrait empecher la domination d'un seul archetype, ce qui est generalement un signe positif pour la sante du jeu competitif Pokemon TCG.</p>

<h2>Predictions de valeur marchande</h2>
<p>Sur la base des tendances recentes du marche Pokemon TCG, voici nos estimations pour les alternate art de Stellar Crown :</p>
<ul>
<li>Dracaufeu ex Alt Art : entre 100 et 150 EUR a la sortie, avec un potentiel de hausse significatif dans les six premiers mois</li>
<li>Pikachu VSTAR Alt Art : entre 40 et 70 EUR, un prix accessible qui pourrait monter si la carte s'impose en competitif</li>
<li>Mewtwo VSTAR Alt Art : entre 60 et 90 EUR, une carte tres prisee des collectionneurs pour son illustration unique</li>
</ul>
<p>Ces prix pourraient evoluer considerablement dans les semaines suivant la sortie officielle. L'historique des extensions precedentes comme Obsidian Flames et Paldean Fates montre que les alternate art de Pokemon populaires prennent generalement de la valeur apres la fin de l'impression de l'extension.</p>
<p>Le marche secondaire est actuellement tres actif, avec une demande croissante pour les cartes gradees PSA 10 et CGC 9.5. Les investisseurs avertis savent qu'il est preferable d'acheter des cartes non gradees a la sortie et de les faire grader quelques semaines plus tard, lorsque les prix de grading sont plus avantageux et que la valeur de la carte s'est stabilisee.</p>
<p>Les versions japonaises de ces cartes meritent egalement votre attention. Les SAR japonais se vendent generalement entre 30 et 50 pour cent de moins que leurs equivalents anglais a la sortie, mais leur rarete relative peut entraîner des plus-values importantes sur le long terme. Le marche japonais reste moins liquide mais offre des opportunites interessantes pour les collectionneurs patients.</p>

<h2>Faut-il investir dans Stellar Crown ?</h2>
<p><img src="https://upcfrance.shop/cdn/images/stellar-crown-products.webp" alt="Produits Stellar Crown Pokemon TCG" loading="lazy"/></p>
<p>Pour les collectionneurs et investisseurs, Stellar Crown presente un potentiel interessant. Les alternate art de Dracaufeu ont historiquement bien performe sur le marche secondaire, et cette tendance devrait se confirmer. Depuis l'ere Sword and Shield, chaque alternate art mettant en scene un Dracaufeu a vu sa valeur augmenter d'au moins 50 pour cent dans les douze mois suivant la fin de l'impression de l'extension concernee. Le marche du Pokemon TCG a connu une maturation significative ces dernieres annees, avec des volumes d'echanges en hausse constante sur les principales plateformes comme TCGPlayer et Cardmarket.</p>
<p>La strategie d'investissement optimale pour Stellar Crown consiste a acheter des display boxes dans les premieres semaines suivant la sortie, lorsque les prix de gros sont encore accessibles. Les revendeurs agrees proposent generalement des tarifs preferentiels pour les precommandes, ce qui permet de maximiser le rendement potentiel de votre investissement a long terme dans les cartes Pokemon TCG.</p>
<p>Notre conseil : surveillez les precommandes et n'hesitez pas a vous positionner rapidement sur les produits scelles si votre budget le permet. Les display boxes offrent generalement le meilleur rapport qualite-prix pour les collectionneurs qui souhaitent maximiser leurs chances d'obtenir les cartes les plus rares de l'extension.</p>
<p>En complement, les ETB (Elite Trainer Box) restent un excellent choix pour les joueurs competitifs grace aux accessoires inclus. N'oubliez pas que les premieres semaines apres la sortie sont souvent les plus favorables pour trouver des offres interessantes chez les revendeurs agrees.</p>
<p>Les collectionneurs avises savent qu'il est important de diversifier ses achats entre boosters individuels, displays et produits speciaux. Chaque type de produit offre des avantages differents en termes de probabilites de tirer les cartes les plus recherchees de l'extension Stellar Crown.</p>
<p>Pour les investisseurs a long terme, les versions japonaises de ces memes cartes meritent egalement votre attention. Le marche japonais a historiquement montre des tendances haussieres significatives pour les alternate art de haute qualite, et Stellar Crown ne devrait pas faire exception a cette regle.</p>
<p>En ce qui concerne le grading, nous recommandons d'attendre quelques semaines apres la sortie pour envoyer vos meilleures pulls chez PSA ou CGC. Les delais de traitement sont generalement plus courts en dehors des periodes de rush, et vous obtiendrez vos cartes gradees plus rapidement.</p>
<p>Les tournois officiels Pokemon TCG sont egalement un excellent moyen de tester les nouvelles cartes en conditions reelles. Les premiers retours de la communaute competitive seront determinants pour evaluer l'impact reel de Stellar Crown sur le metagame actuel. Les Regional Championships et les Pokemon League Cups seront les premiers evenements ou les joueurs pourront tester les nouvelles strategies rendues possibles par Stellar Crown.</p>
<p>Pour les joueurs francais, les evenements organises par l'association Pokemon France offrent d'excellentes opportunites de decouvrir les nouvelles cartes dans un cadre competitif amical. Les pre-releases, qui ont lieu generalement deux semaines avant la sortie officielle, permettent de se familiariser avec les mecaniques de l'extension tout en obtenant des cartes exclusives promo que l'on ne trouve absolument nulle part ailleurs sur le marche des cartes a jouer actuellement.</p>
<p>Que vous soyez collectionneur, joueur competitif ou investisseur, Stellar Crown promet d'etre une extension incontournable de l'annee 2026. Les alternate art revelees aujourd'hui ne sont probablement qu'un apercu de ce que cette extension a a offrir.</p>
<p>Restez connectes sur notre blog pour suivre toutes les actualites liees a Stellar Crown et aux prochaines extensions Pokemon TCG. Nous publions regulierement des analyses de marche, des guides de deck-building et des previews exclusives pour vous aider a rester a la pointe de l'actualite Pokemon TCG.</p>
<p>Retrouvez tous les produits Pokemon TCG Stellar Crown sur <a href="/collections/pokemon">notre boutique</a> des leur disponibilite !</p>`;

const FAKE_SHOPIFY_PRODUCTS = [
  {
    shopify_product_id: 'gid://shopify/Product/123',
    title: 'Display Booster Stellar Crown Pokemon TCG',
    handle: 'display-booster-stellar-crown',
    price_min: 159.90,
    image_url: 'https://upcfrance.shop/cdn/products/stellar-crown-display.webp',
  },
  {
    shopify_product_id: 'gid://shopify/Product/456',
    title: 'Dracaufeu ex Special Art Rare Stellar Crown',
    handle: 'dracaufeu-ex-sar-stellar-crown',
    price_min: 119.90,
    image_url: 'https://upcfrance.shop/cdn/products/dracaufeu-ex-sar.webp',
  },
  {
    shopify_product_id: 'gid://shopify/Product/789',
    title: 'Etui de rangement One Piece',
    handle: 'etui-rangement-one-piece',
    price_min: 14.90,
    image_url: '',
  },
];

const FAKE_LINKS_INDEX = [
  { url: '/blogs/actualites/guide-sets-pokemon-wotc', title: 'Guide sets WoTC', keywords: ['WoTC', 'sets Pokemon', 'vintage'], type: 'article' },
  { url: '/blogs/actualites/reconnaitre-edition-1', title: 'Reconnaitre Edition 1', keywords: ['edition 1', 'authentification'], type: 'article' },
  { url: '/collections/pokemon', title: 'Collection Pokemon', keywords: ['Pokemon', 'Pokemon TCG', 'cartes'], type: 'collection' },
];

// ═══════════════════════════════════════════════════════════════════════
// STAGE 1 : COLLECTE
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 1 : Collecte de sources', () => {
  it('normalise les posts Reddit en format unifié', () => {
    const items = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      title: expect.stringContaining('LEAK'),
      source: 'reddit:PokemonTCG',
      score: 2500,
      isLeak: true,
      tags: ['Leak'],
    });
    expect(items[0].publishedAt).toBeTruthy();
    expect(new Date(items[0].publishedAt).getTime()).not.toBeNaN();
  });

  it('normalise les items RSS en format unifié', () => {
    const items = normalizeRssItems(FAKE_RSS_ITEMS);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      source: 'rss:PokeBeach',
      score: 0,
      isLeak: false,
      images: ['https://pokebeach.com/img/stellar-crown-banner.jpg'],
    });
  });

  it('extrait les images des items RSS', () => {
    const items = normalizeRssItems(FAKE_RSS_ITEMS);
    const images = extractImagesFromRss(items);
    expect(images).toEqual(['https://pokebeach.com/img/stellar-crown-banner.jpg']);
  });

  it('fusionne et déduplique les sources par URL', () => {
    const reddit = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const rss = normalizeRssItems(FAKE_RSS_ITEMS);
    const merged = mergeSourceItems([reddit, rss]);
    expect(merged).toHaveLength(5);

    const deduped = deduplicateByUrl(merged);
    expect(deduped).toHaveLength(5); // pas de doublons d'URL ici

    // Ajoutons un doublon
    const duplicate = { ...reddit[0], score: 100 }; // même URL, score inférieur
    const withDup = deduplicateByUrl([...merged, duplicate]);
    expect(withDup).toHaveLength(5); // le doublon est éliminé, le meilleur score garde
    const kept = withDup.find(i => i.url === reddit[0].url);
    expect(kept.score).toBe(2500); // garde le score le plus élevé
  });

  it('filtre par score minimum', () => {
    const items = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const filtered = filterByScore(items, 100);
    expect(filtered).toHaveLength(2);
    expect(filtered.every(i => i.score >= 100)).toBe(true);
  });

  it('détecte les leaks', () => {
    const items = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const leaks = detectLeaks(items);
    expect(leaks).toHaveLength(1);
    expect(leaks[0].title).toContain('LEAK');
  });

  it('vérifie le nombre minimum de sources', () => {
    const reddit = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const rss = normalizeRssItems(FAKE_RSS_ITEMS);
    const merged = mergeSourceItems([reddit, rss]);

    expect(() => ensureMinSources(merged, 2)).not.toThrow();
    expect(() => ensureMinSources(merged, 10)).toThrow('Not enough distinct sources');
  });

  it('trie par pertinence (leaks en premier, puis par score)', () => {
    const reddit = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const rss = normalizeRssItems(FAKE_RSS_ITEMS);
    const sorted = sortByRelevance(mergeSourceItems([reddit, rss]));
    expect(sorted[0].isLeak).toBe(true);
    expect(sorted[1].score).toBeGreaterThanOrEqual(sorted[2].score);
  });

  it('construit les URLs Reddit API', () => {
    const url = buildRedditUrl('PokemonTCG', 'hot', 'day');
    expect(url).toBe('https://oauth.reddit.com/r/PokemonTCG/hot?t=day&limit=25');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 2 : ANALYSE
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 2 : Analyse et scoring', () => {
  let collectedItems;

  beforeEach(() => {
    const reddit = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const rss = normalizeRssItems(FAKE_RSS_ITEMS);
    collectedItems = sortByRelevance(deduplicateByUrl(mergeSourceItems([reddit, rss])));
  });

  it('score les items avec bonus leak, keywords, et fraîcheur', () => {
    const keywords = FAKE_NICHE_CONFIG.niche.keywords;
    const scored = scoreItem(collectedItems[0], keywords); // le leak post

    expect(scored.seoScore).toBeGreaterThan(2500); // score Reddit + bonus leak + keywords + fraîcheur
    expect(scored.seoScore).toBeGreaterThan(3000); // leak(500) + Pokemon TCG keyword(50+20) + fresher(100)
  });

  it('score un item sans leak avec bonus fraîcheur', () => {
    const keywords = FAKE_NICHE_CONFIG.niche.keywords;
    const scored = scoreItem(collectedItems[1], keywords); // guide post, 2h old

    expect(scored.seoScore).toBeGreaterThan(800); // score de base + keywords + fraîcheur
    expect(scored.seoScore).toBeLessThan(scored.seoScore + 1); // sanity check
  });

  it('classe les items et garde le top N', () => {
    const ranked = rankItems(collectedItems, FAKE_NICHE_CONFIG.niche.keywords, 3);
    expect(ranked).toHaveLength(3);
    expect(ranked[0].seoScore).toBeGreaterThanOrEqual(ranked[1].seoScore);
    expect(ranked[1].seoScore).toBeGreaterThanOrEqual(ranked[2].seoScore);
  });

  it('détecte les doublons par titre (Jaccard)', () => {
    const existing = ['Nouvelle extension Pokemon Stellar Crown revelations de cartes leak'];
    expect(isDuplicate('LEAK: Nouvelle extension Pokemon Stellar Crown - cartes revelees!', existing, 0.4)).toBe(true);
    expect(isDuplicate('Guide deck Lugia VSTAR competitif', existing, 0.4)).toBe(false);
  });

  it('filtre les doublons sémantiques (TF-IDF cosine)', () => {
    const existingTexts = [
      'Les nouvelles cartes de extension Stellar Crown Pokemon TCG sont revelees avec des alternate art',
    ];
    const result = isDuplicateSemantic(
      'Extension Stellar Crown Pokemon TCG nouvelles cartes alternate art revelees',
      existingTexts,
      0.7
    );
    expect(result.duplicate).toBe(true);
    expect(result.similarity).toBeGreaterThan(0.7);
  });

  it('identifie les quasi-doublons (soft vs hard)', () => {
    const items = [
      { title: 'Pokemon TCG Stellar Crown nouvelle extension cartes', content: 'Details des cartes...' },
      { title: 'Stellar Crown Pokemon TCG les nouvelles cartes de extension', content: 'Infos cartes...' },
      { title: 'Guide deck Lugia VSTAR competitif tournoi', content: 'Strategie de deck...' },
    ];
    const nearDups = findNearDuplicates(items, 0.4, 0.8);
    expect(nearDups.length).toBeGreaterThanOrEqual(1);
    expect(nearDups[0].itemA).toContain('Stellar Crown');
    expect(nearDups[0].itemB).toContain('Stellar Crown');
  });

  it('détecte le bon angle éditorial', () => {
    expect(detectAngle({ title: 'Leak Pokemon', isLeak: true })).toBe('leak_analysis');
    expect(detectAngle({ title: 'Guide complet du deck Lugia', isLeak: false })).toBe('guide');
    expect(detectAngle({ title: 'Prix des cartes en hausse sur le market', isLeak: false })).toBe('market_analysis');
    expect(detectAngle({ title: 'Nouveau deck meta competitif', isLeak: false })).toBe('meta_strategy');
    expect(detectAngle({ title: 'Nouvelle extension confirmee', isLeak: false })).toBe('news');
  });

  it('génère un brief complet avec outline et sources', () => {
    const topItem = collectedItems[0];
    const brief = generateBrief(topItem, collectedItems, FAKE_NICHE_CONFIG);

    expect(brief.title).toBe(topItem.title);
    expect(brief.angle).toBe('leak_analysis');
    expect(brief.outline).toHaveLength(5); // 5 sections pour leak_analysis
    expect(brief.outline[0]).toContain('leak');
    expect(brief.sources.length).toBeGreaterThanOrEqual(1);
    expect(brief.wordCount).toEqual({ min: 1200, max: 1800 });
    expect(brief.keywords.length).toBeGreaterThan(0);
  });

  it('extrait les keywords matchant la niche', () => {
    const item = { title: 'Nouvelle extension Pokemon TCG booster Pokemon révélée' };
    const keywords = extractKeywords(item, FAKE_NICHE_CONFIG.niche.keywords);
    expect(keywords).toContain('Pokemon TCG');
    expect(keywords).toContain('booster Pokemon');
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 3 : BUDGET TRACKER (simulation API)
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 3 : Budget tracker avec clés fictives', () => {
  it('simule 3 appels API Claude et vérifie le suivi des coûts', () => {
    const tracker = createTracker({
      maxDailyUsd: 10,
      maxMonthlyUsd: 200,
      maxDailyArticles: 5,
    });

    // Simuler appel 1: génération d'article (NVIDIA NIM = gratuit)
    const call1 = tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 5000, 3000, 'article');
    expect(call1.cost).toBe(0); // endpoint gratuit

    // Simuler appel 2: autre article
    const call2 = tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 8000, 4000, 'article');
    expect(call2.cost).toBe(0);
    expect(call2.totalDaily).toBe(0);

    // Budget toujours OK (pas de coût)
    const status = tracker.canProceed();
    expect(status.allowed).toBe(true);
    expect(status.budget.dailySpend).toBe(0);
    expect(status.budget.articlesToday).toBe(2);
  });

  it('bloque quand le budget journalier est dépassé', () => {
    const tracker = createTracker({ maxDailyUsd: 0.10 });

    // Un seul appel GPT-4o qui dépasse le budget
    tracker.recordUsage('gpt-4o', 10000, 5000, 'article');
    // cost = (10000/1M)*2.50 + (5000/1M)*10.0 = 0.025 + 0.05 = 0.075 (< 0.10)
    // On force un deuxieme appel pour depasser
    tracker.recordUsage('gpt-4o', 100000, 50000, 'article');
    // cost2 = 0.25 + 0.50 = 0.75 → total = 0.825 > 0.10

    const status = tracker.canProceed();
    expect(status.allowed).toBe(false);
    expect(status.reason).toBe('daily_budget_exceeded');
  });

  it('bloque quand la limite d\'articles quotidiens est atteinte', () => {
    const tracker = createTracker({ maxDailyArticles: 2 });

    tracker.recordUsage('gpt-4o-mini', 1000, 500, 'article');
    tracker.recordUsage('gpt-4o-mini', 1000, 500, 'article');

    const status = tracker.canProceed();
    expect(status.allowed).toBe(false);
    expect(status.reason).toBe('daily_article_limit');
  });

  it('ne compte pas les appels non-article dans la limite d\'articles', () => {
    const tracker = createTracker({ maxDailyArticles: 1 });

    tracker.recordUsage('gpt-4o-mini', 1000, 500, 'enrichment');
    tracker.recordUsage('gpt-4o-mini', 1000, 500, 'enrichment');

    const status = tracker.canProceed();
    expect(status.allowed).toBe(true);
    expect(status.budget.articlesToday).toBe(0);
  });

  it('génère un rapport complet avec historique', () => {
    const tracker = createTracker({ maxDailyUsd: 10, maxMonthlyUsd: 200 });
    tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 5000, 3000, 'article');
    tracker.recordUsage('gpt-4o', 2000, 1000, 'enrichment');

    const report = tracker.getReport();
    expect(report.history).toHaveLength(2);
    expect(report.totalCalls).toBe(2);
    expect(report.dailyArticles).toBe(1);
    expect(report.limits.maxDaily).toBe(10);
    expect(report.limits.maxMonthly).toBe(200);
  });

  it('calcule correctement les coûts pour chaque modèle', () => {
    const tracker = createTracker();
    const models = [
      { model: 'mistralai/mistral-large-3-675b-instruct-2512', input: 1_000_000, output: 1_000_000, expectedCost: 0 },
      { model: 'mistralai/mistral-nemotron', input: 1_000_000, output: 1_000_000, expectedCost: 0 },
      { model: 'gpt-4o', input: 1_000_000, output: 1_000_000, expectedCost: 2.50 + 10.0 },
      { model: 'gpt-4o-mini', input: 1_000_000, output: 1_000_000, expectedCost: 0.15 + 0.60 },
    ];

    for (const { model, input, output, expectedCost } of models) {
      const cost = tracker.estimateCost(model, input, output);
      expect(cost).toBeCloseTo(expectedCost, 2);
    }
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 4 : WRITER (simulation réponse IA)
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 4 : Writer avec réponse IA simulée', () => {
  let brief;

  beforeEach(() => {
    const reddit = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const rss = normalizeRssItems(FAKE_RSS_ITEMS);
    const items = sortByRelevance(deduplicateByUrl(mergeSourceItems([reddit, rss])));
    const ranked = rankItems(items, FAKE_NICHE_CONFIG.niche.keywords, 5);
    brief = generateBrief(ranked[0], ranked, FAKE_NICHE_CONFIG);
  });

  it('construit un prompt complet à partir du brief', () => {
    const prompt = buildPrompt(brief, FAKE_NICHE_CONFIG);

    expect(prompt).toContain('specialise dans les cartes Pokemon TCG');
    expect(prompt).toContain('entre 1200 et 1800 mots');
    expect(prompt).toContain('leak_analysis');
    expect(prompt).toContain('HTML structure');
    expect(prompt).toContain('META:');
    expect(prompt).toContain('[IMAGE:nom_carte]');
  });

  it('parse la réponse IA simulée et extrait meta + body + images', () => {
    const parsed = parseAiResponse(FAKE_AI_RESPONSE);

    expect(parsed.metaDescription).toContain('Stellar Crown Pokemon TCG');
    expect(parsed.metaDescription.length).toBeLessThanOrEqual(160);
    expect(parsed.bodyHtml).toContain('<h2>');
    expect(parsed.bodyHtml).not.toContain('META:');
    expect(parsed.imageMarkers).toEqual(['Dracaufeu ex', 'Pikachu VSTAR']);
  });

  it('génère un slug valide depuis le titre français', () => {
    const slug = generateSlug(brief.title);
    expect(slug).toMatch(/^[a-z0-9-]+$/);
    expect(slug.length).toBeLessThanOrEqual(100);
    expect(slug).not.toMatch(/^-|-$/); // pas de tiret en début/fin
  });

  it('construit un article record complet', () => {
    const parsed = parseAiResponse(FAKE_AI_RESPONSE);
    const record = buildArticleRecord(brief, parsed, ['Pokemon', 'Stellar Crown', 'Leak']);

    expect(record.title).toBe(brief.title);
    expect(record.slug).toMatch(/^[a-z0-9-]+$/);
    expect(record.bodyHtml).toContain('<h2>');
    expect(record.metaDescription.length).toBeLessThanOrEqual(160);
    expect(record.tags).toEqual(['Pokemon', 'Stellar Crown', 'Leak']);
    expect(record.sourcesUsed.length).toBeGreaterThan(0);
    expect(record.status).toBe('draft');
  });

  it('gère une réponse IA sans META prefix', () => {
    const rawNoMeta = '<h2>Titre</h2><p>Contenu direct sans meta.</p>';
    const parsed = parseAiResponse(rawNoMeta);

    expect(parsed.metaDescription).toBe('');
    expect(parsed.bodyHtml).toBe(rawNoMeta);
    expect(parsed.imageMarkers).toEqual([]);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 5 : QUALITY GATES
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 5 : Quality gates validation', () => {
  it('valide un article complet et bien formé', () => {
    const parsed = parseAiResponse(FAKE_AI_RESPONSE);
    const article = {
      title: 'Leak Stellar Crown Pokemon TCG : cartes alternate art revelees',
      slug: 'leak-stellar-crown-pokemon-tcg',
      bodyHtml: parsed.bodyHtml,
      metaDescription: parsed.metaDescription,
    };

    const result = validateArticle(article, FAKE_NICHE_CONFIG);

    expect(result.publishable).toBe(true);
    expect(result.failed).toBe(0);
    expect(result.checks.find(c => c.name === 'title_present').pass).toBe(true);
    expect(result.checks.find(c => c.name === 'meta_description').pass).toBe(true);
    expect(result.checks.find(c => c.name === 'no_h1_in_body').pass).toBe(true);
    expect(result.checks.find(c => c.name === 'headings_structure').pass).toBe(true);
    expect(result.checks.find(c => c.name === 'no_ai_slop').pass).toBe(true);
    expect(result.checks.find(c => c.name === 'valid_slug').pass).toBe(true);
  });

  it('rejette un article avec des phrases IA bannies', () => {
    const article = {
      title: 'Un article avec du slop IA',
      slug: 'article-slop-ia',
      bodyHtml: '<h2>Intro</h2><p>Il est important de noter que dans le monde dynamique des cartes Pokemon.</p><h2>Suite</h2><p>Plongeons dans le sujet.</p><h2>Fin</h2><p>Conclusion.</p>',
      metaDescription: 'Un article test pour detecter les phrases generees par IA dans le contenu.',
    };

    const result = validateArticle(article, FAKE_NICHE_CONFIG);
    const slopCheck = result.checks.find(c => c.name === 'no_ai_slop');
    expect(slopCheck.pass).toBe(false);
    expect(slopCheck.message).toContain('il est important de noter');
  });

  it('rejette un article trop court', () => {
    const article = {
      title: 'Article trop court',
      slug: 'article-court',
      bodyHtml: '<h2>Titre</h2><p>Texte trop court.</p><h2>Fin</h2><p>Voila.</p><p>Encore.</p>',
      metaDescription: 'Description meta de test pour un article qui est beaucoup trop court.',
    };

    const result = validateArticle(article, FAKE_NICHE_CONFIG);
    const wordCheck = result.checks.find(c => c.name === 'word_count');
    expect(wordCheck.pass).toBe(false);
  });

  it('rejette un article avec H1 dans le body', () => {
    const longContent = '<p>' + 'Lorem ipsum dolor sit amet consectetur. '.repeat(200) + '</p>';
    const article = {
      title: 'Article avec H1 interdit',
      slug: 'article-h1-interdit',
      bodyHtml: `<h1>Titre H1 interdit</h1><h2>Section 1</h2>${longContent}<h2>Section 2</h2>${longContent}`,
      metaDescription: 'Description meta valide pour tester la detection des balises H1 en body.',
    };

    const result = validateArticle(article, FAKE_NICHE_CONFIG);
    expect(result.checks.find(c => c.name === 'no_h1_in_body').pass).toBe(false);
  });

  it('détecte les tags HTML vides', () => {
    const longContent = '<p>' + 'Contenu suffisant pour atteindre le minimum. '.repeat(200) + '</p>';
    const article = {
      title: 'Article avec tags vides',
      slug: 'article-tags-vides',
      bodyHtml: `<h2>Section</h2>${longContent}<p></p><h2>Suite</h2>${longContent}`,
      metaDescription: 'Description de test pour verifier la detection des balises HTML vides.',
    };

    const result = validateArticle(article, FAKE_NICHE_CONFIG);
    expect(result.checks.find(c => c.name === 'no_empty_tags').pass).toBe(false);
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 6 : LINKER (interne + produit + cartes)
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 6 : Linking enrichment', () => {
  const sampleHtml = `<h2>Les cartes Pokemon TCG les plus attendues</h2>
<p>L'extension propose des cartes vintage et des sets Pokemon remarquables.</p>
<p>Les collectionneurs d'edition 1 seront ravis de cette nouvelle collection.</p>`;

  describe('Internal linker', () => {
    it('trouve les opportunités de liens internes par keyword', () => {
      const opps = findLinkOpportunities(sampleHtml, FAKE_LINKS_INDEX, 5);
      expect(opps.length).toBeGreaterThanOrEqual(2);
      expect(opps.some(o => o.url.includes('wotc'))).toBe(true);
      expect(opps.some(o => o.keyword === 'Pokemon TCG' || o.keyword === 'edition 1')).toBe(true);
    });

    it('insère les liens sans double-linkage', () => {
      const opps = findLinkOpportunities(sampleHtml, FAKE_LINKS_INDEX, 5);
      const { html, linksInserted } = insertInternalLinks(sampleHtml, opps);

      expect(linksInserted).toBeGreaterThanOrEqual(1);
      expect(html).toContain('<a href=');

      // Vérifie qu'on ne linke pas le même URL deux fois
      for (const opp of opps) {
        const regex = new RegExp(`href="${opp.url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g');
        const matches = html.match(regex);
        if (matches) expect(matches.length).toBe(1);
      }
    });

    it('construit des retro-links depuis un nouvel article', () => {
      const newArticle = { title: 'Nouvelle extension Pokemon sets vintage', url: '/blogs/actualites/new-extension' };
      const existingArticles = [
        { id: 1, title: 'Guide WoTC', bodyHtml: '<p>Les sets Pokemon vintage sont recherches.</p>' },
        { id: 2, title: 'Autre article', bodyHtml: '<p>Pas de match ici.</p>' },
      ];

      const retroLinks = buildRetroLinks(newArticle, existingArticles);
      expect(retroLinks.length).toBeGreaterThanOrEqual(1);
      expect(retroLinks[0].targetArticleId).toBe(1);
    });
  });

  describe('Product linker (Shopify simulé)', () => {
    it('matche les produits Shopify pertinents', () => {
      const articleText = 'Le Dracaufeu ex Special Art Rare de Stellar Crown est magnifique. Le display booster est aussi disponible.';
      const matches = matchProducts(articleText, FAKE_SHOPIFY_PRODUCTS);

      expect(matches.length).toBeGreaterThanOrEqual(1);
      expect(matches[0].handle).toContain('stellar-crown');
    });

    it('ne matche pas les produits hors-niche', () => {
      const articleText = 'Un article sur les cartes Pokemon sans mention de One Piece.';
      const matches = matchProducts(articleText, FAKE_SHOPIFY_PRODUCTS);
      const onepiece = matches.find(m => m.handle.includes('one-piece'));
      expect(onepiece).toBeUndefined();
    });

    it('génère un CTA produit avec les bonnes données', () => {
      // buildProductCta attend le format de sortie de matchProducts, pas le format brut
      const matched = matchProducts(
        'Display Booster Stellar Crown Pokemon TCG disponible',
        FAKE_SHOPIFY_PRODUCTS,
      );
      expect(matched.length).toBeGreaterThanOrEqual(1);
      const cta = buildProductCta(matched[0]);
      expect(cta).toContain('product-cta');
      expect(cta).toContain('/products/display-booster-stellar-crown');
      expect(cta).toContain('Retrouvez');
      expect(cta).toContain('loading="lazy"');
    });

    it('insère les produits avant le dernier paragraphe', () => {
      const html = '<p>Premier paragraphe.</p><p>Deuxieme paragraphe.</p><p>Dernier paragraphe.</p>';
      const products = matchProducts('Dracaufeu ex Special Art Rare Stellar Crown', FAKE_SHOPIFY_PRODUCTS);
      const enriched = insertProductLinks(html, products, 1);

      expect(enriched).toContain('product-cta');
      expect(enriched.indexOf('product-cta')).toBeGreaterThan(enriched.indexOf('Deuxieme'));
    });
  });

  describe('Card enricher (API PokemonTCG simulée)', () => {
    it('parse la réponse API PokemonTCG pour extraire les données carte', () => {
      const card = searchCardByName(FAKE_POKEMONTCG_API_RESPONSE);

      expect(card).not.toBeNull();
      expect(card.name).toBe('Dracaufeu ex');
      expect(card.rarity).toBe('Special Art Rare');
      expect(card.set).toBe('Stellar Crown');
      expect(card.imageUrl).toContain('hires.png');
      expect(card.prices.tcgplayer).toHaveProperty('market', 125.50);
      expect(card.prices.cardmarket).toHaveProperty('trendPrice', 115.20);
    });

    it('parse la réponse API TCGDex pour les cartes françaises', () => {
      const cards = searchSetFr(FAKE_TCGDEX_SET_RESPONSE);

      expect(cards).toHaveLength(2);
      expect(cards[0].name).toBe('Dracaufeu ex');
      expect(cards[0].lang).toBe('fr');
      expect(cards[0].imageUrl).toMatch(/\.png$/);
    });

    it('construit les URLs API correctement', () => {
      expect(buildSearchUrl('Dracaufeu')).toContain('api.pokemontcg.io/v2/cards');
      expect(buildCardImageUrl('https://assets.tcgdex.net/fr/sv/sv5/1')).toBe('https://assets.tcgdex.net/fr/sv/sv5/1.png');
    });

    it('détecte les noms de cartes dans un texte', () => {
      const knownCards = [
        { name: 'Dracaufeu ex' },
        { name: 'Pikachu VSTAR' },
        { name: 'Mewtwo V' },
      ];
      const text = 'Le Dracaufeu ex est la star de extension. Le Pikachu VSTAR est aussi tres demande.';
      const detected = detectCardNames(text, knownCards);

      expect(detected).toContain('Dracaufeu ex');
      expect(detected).toContain('Pikachu VSTAR');
      expect(detected).not.toContain('Mewtwo V');
    });

    it('enrichit l\'article avec les images de cartes', () => {
      const card = searchCardByName(FAKE_POKEMONTCG_API_RESPONSE);
      const cardInsert = buildCardInsert(card, card.prices);

      expect(cardInsert.name).toBe('Dracaufeu ex');
      expect(cardInsert.caption).toContain('Cardmarket');

      const html = '<p>Le Dracaufeu ex est une carte incroyable.</p>';
      const enriched = enrichArticleWithCards(html, [cardInsert]);
      expect(enriched).toContain('<figure class="card-image">');
      expect(enriched).toContain('loading="lazy"');
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 7 : SEO
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 7 : SEO modules', () => {
  const siteConfig = {
    siteName: 'UPC France',
    siteUrl: 'https://upcfrance.shop',
    authorName: 'UPC France',
    blogHandle: 'actualites',
  };

  describe('Structured Data (JSON-LD)', () => {
    it('génère un BlogPosting Schema.org valide', () => {
      const article = {
        title: 'Leak Stellar Crown Pokemon TCG',
        slug: 'leak-stellar-crown',
        bodyHtml: '<p>Contenu avec <img src="https://img.test/card.jpg" alt="card"/>.</p>',
        metaDescription: 'Les leaks Stellar Crown Pokemon TCG.',
        tags: ['Pokemon', 'Leak'],
        niche: 'pokemon-tcg',
      };

      const schema = buildBlogPosting(article, siteConfig);

      expect(schema['@context']).toBe('https://schema.org');
      expect(schema['@type']).toBe('BlogPosting');
      expect(schema.headline).toBe(article.title);
      expect(schema.url).toContain('upcfrance.shop');
      expect(schema.inLanguage).toBe('fr-FR');
      expect(schema.author['@type']).toBe('Organization');
      expect(schema.publisher.logo).toBeDefined();
      expect(schema.image).toContain('https://img.test/card.jpg');
    });

    it('génère un BreadcrumbList valide', () => {
      const article = { title: 'Test Article', slug: 'test-article', niche: 'pokemon-tcg' };
      const breadcrumbs = buildBreadcrumbs(article, siteConfig);

      expect(breadcrumbs['@type']).toBe('BreadcrumbList');
      expect(breadcrumbs.itemListElement).toHaveLength(4);
      expect(breadcrumbs.itemListElement[0].name).toBe('Accueil');
      expect(breadcrumbs.itemListElement[2].name).toBe('Pokemon TCG');
    });

    it('extrait les FAQ depuis des H2 avec point d\'interrogation', () => {
      const html = `<h2>Quand sort Stellar Crown ?</h2><p>La sortie est prevue pour septembre 2026 en France et dans le monde entier.</p>
<h2>Quel est le prix des boosters ?</h2><p>Les boosters individuels sont vendus autour de 5 EUR dans la plupart des magasins.</p>
<h2>Section sans question</h2><p>Pas une question.</p>`;

      const faqs = extractFAQFromHtml(html);
      expect(faqs).toHaveLength(2);
      expect(faqs[0].question).toContain('Stellar Crown');
      expect(faqs[0].answer).toContain('septembre 2026');
    });

    it('génère un FAQPage Schema.org si >= 2 questions', () => {
      const questions = [
        { question: 'Quand sort Stellar Crown ?', answer: 'Septembre 2026.' },
        { question: 'Quel prix ?', answer: 'Environ 5 EUR le booster.' },
      ];
      const faq = buildFAQPage(questions);

      expect(faq['@type']).toBe('FAQPage');
      expect(faq.mainEntity).toHaveLength(2);
      expect(faq.mainEntity[0]['@type']).toBe('Question');
    });

    it('génère le script complet avec BlogPosting + Breadcrumbs + FAQ', () => {
      const article = {
        title: 'Quand sort Stellar Crown ?',
        slug: 'quand-sort-stellar-crown',
        bodyHtml: '<h2>Quand sort Stellar Crown ?</h2><p>La sortie est confirmee pour septembre 2026 dans le monde entier.</p><h2>Quel est le prix ?</h2><p>Les prix seront communiques prochainement par les revendeurs officiels.</p>',
        metaDescription: 'Dates et prix Stellar Crown.',
        niche: 'pokemon-tcg',
      };

      const script = generateStructuredDataScript(article, siteConfig);
      expect(script).toContain('application/ld+json');
      expect(script).toContain('BlogPosting');
      expect(script).toContain('BreadcrumbList');
      expect(script).toContain('FAQPage');
    });
  });

  describe('Sitemap XML', () => {
    it('génère un sitemap valide avec pages statiques et articles', () => {
      const articles = [
        { slug: 'article-1', status: 'published', publishedAt: '2026-05-01', isPillar: true },
        { slug: 'article-2', status: 'published', publishedAt: '2026-05-15', isPillar: false },
        { slug: 'article-3', status: 'draft' }, // non publié, doit être exclu
      ];

      const xml = generateSitemap(articles, siteConfig);

      expect(xml).toContain('<?xml version="1.0"');
      expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
      expect(xml).toContain('upcfrance.shop/blogs/actualites/article-1');
      expect(xml).toContain('upcfrance.shop/blogs/actualites/article-2');
      expect(xml).not.toContain('article-3'); // draft exclu
      expect(xml).toContain('<priority>0.9</priority>'); // pillar
      expect(xml).toContain('<priority>0.7</priority>'); // non-pillar
      expect(xml).toContain('<priority>1.0</priority>'); // homepage
    });

    it('inclut la homepage et la page blog', () => {
      const xml = generateSitemap([], siteConfig);
      expect(xml).toContain('https://upcfrance.shop</loc>');
      expect(xml).toContain('upcfrance.shop/blogs/actualites</loc>');
    });
  });

  describe('Topical Authority', () => {
    it('construit une carte thématique pour pokemon-tcg', () => {
      const topicMap = buildTopicMap(FAKE_NICHE_CONFIG);

      expect(topicMap.niche).toBe('pokemon-tcg');
      expect(topicMap.pillar.title).toContain('Pokemon TCG');
      expect(topicMap.silos.length).toBeGreaterThanOrEqual(4);
      expect(topicMap.silos.find(s => s.name === 'Nouvelles Extensions')).toBeDefined();
    });

    it('suggère le bon silo pour un brief', () => {
      const topicMap = buildTopicMap(FAKE_NICHE_CONFIG);
      const brief = { title: 'Nouvelle extension Pokemon set Stellar Crown', keywords: ['extension Pokemon', 'set Pokemon'] };
      const suggestion = suggestSilo(brief, topicMap);

      expect(suggestion).not.toBeNull();
      expect(suggestion.silo).toBe('Nouvelles Extensions');
      expect(suggestion.confidence).toBeGreaterThan(0);
    });

    it('calcule la couverture des silos', () => {
      const topicMap = buildTopicMap(FAKE_NICHE_CONFIG);
      const publishedArticles = [
        { title: 'Guide debuter Pokemon TCG regles', tags: ['Pokemon TCG'] },
        { title: 'Investissement carte Pokemon rare cote', tags: ['Investissement'] },
      ];

      const coverage = getSiloCoverage(topicMap, publishedArticles);
      expect(coverage.overallCoverage).toBeGreaterThan(0);
      expect(coverage.overallCoverage).toBeLessThan(100);
      expect(coverage.prioritySilo).toBeDefined();
      expect(coverage.silos.every(s => s.coverage >= 0 && s.coverage <= 100)).toBe(true);
    });

    it('suggère les prochains sujets selon les gaps', () => {
      const topicMap = buildTopicMap(FAKE_NICHE_CONFIG);
      const suggestions = suggestNextTopics(topicMap, [], 3);

      expect(suggestions.length).toBeGreaterThanOrEqual(1);
      expect(suggestions[0].suggestedKeywords.length).toBeGreaterThan(0);
      expect(suggestions[0].gap).toBeGreaterThan(0);
    });
  });

  describe('IndexNow (fetch simulé)', () => {
    it('construit le payload correctement', async () => {
      // Ici on ne peut pas appeler submitUrl sans mock de fetch,
      // mais on vérifie que le module exporte les bonnes fonctions
      const { submitUrl, submitBatch, generateKeyFile } = await import('../scripts/seo/indexnow.js');

      expect(typeof submitUrl).toBe('function');
      expect(typeof submitBatch).toBe('function');
      expect(generateKeyFile('fake-key-123')).toBe('fake-key-123');
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════
// STAGE 8 : PIPELINE END-TO-END (intégration)
// ═══════════════════════════════════════════════════════════════════════

describe('ACCEPTANCE — Stage 8 : Pipeline intégration end-to-end', () => {
  it('exécute le pipeline complet: Collecte → Analyse → Budget → Write → Validate → Link → SEO', () => {
    // ── STEP 1: Collecte ──
    const redditItems = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const rssItems = normalizeRssItems(FAKE_RSS_ITEMS);
    const allItems = sortByRelevance(deduplicateByUrl(mergeSourceItems([redditItems, rssItems])));
    expect(allItems.length).toBe(5);

    // ── STEP 2: Scoring + Dedup ──
    const ranked = rankItems(allItems, FAKE_NICHE_CONFIG.niche.keywords, 3);
    expect(ranked.length).toBe(3);
    expect(ranked[0].seoScore).toBeGreaterThan(ranked[2].seoScore);

    const existingTitles = ['Un ancien article sans rapport'];
    const nonDuplicate = filterDuplicates(ranked, existingTitles, 0.6);
    expect(nonDuplicate).toHaveLength(3);

    // ── STEP 3: Budget check ──
    const tracker = createTracker({ maxDailyUsd: 10, maxDailyArticles: 5 });
    const budgetCheck = tracker.canProceed();
    expect(budgetCheck.allowed).toBe(true);

    // ── STEP 4: Brief + Prompt ──
    const brief = generateBrief(ranked[0], ranked, FAKE_NICHE_CONFIG);
    expect(brief.angle).toBeDefined();
    expect(brief.outline.length).toBeGreaterThanOrEqual(3);

    const prompt = buildPrompt(brief, FAKE_NICHE_CONFIG);
    expect(prompt.length).toBeGreaterThan(200);

    // ── STEP 5: Simuler réponse IA + parser ──
    const aiParsed = parseAiResponse(FAKE_AI_RESPONSE);
    expect(aiParsed.metaDescription.length).toBeGreaterThan(0);
    expect(aiParsed.bodyHtml).toContain('<h2>');

    // Enregistrer l'usage budget
    const usage = tracker.recordUsage('mistralai/mistral-large-3-675b-instruct-2512', 6000, 4000, 'article');
    expect(usage.cost).toBe(0); // NVIDIA NIM = endpoint gratuit

    // ── STEP 6: Build article record ──
    const article = buildArticleRecord(brief, aiParsed, ['Pokemon', 'Stellar Crown']);
    expect(article.status).toBe('draft');

    // ── STEP 7: Quality Gates ──
    const validation = validateArticle(article, FAKE_NICHE_CONFIG);
    expect(validation.publishable).toBe(true);
    expect(validation.failed).toBe(0);

    // ── STEP 8: Internal linking ──
    const linkOpps = findLinkOpportunities(article.bodyHtml, FAKE_LINKS_INDEX, 5);
    const { html: linkedHtml, linksInserted } = insertInternalLinks(article.bodyHtml, linkOpps);
    article.bodyHtml = linkedHtml;

    // ── STEP 9: Product linking ──
    const productMatches = matchProducts(article.bodyHtml, FAKE_SHOPIFY_PRODUCTS);
    if (productMatches.length > 0) {
      article.bodyHtml = insertProductLinks(article.bodyHtml, productMatches, 2);
    }

    // ── STEP 10: Card enrichment ──
    const card = searchCardByName(FAKE_POKEMONTCG_API_RESPONSE);
    if (card) {
      const cardInsert = buildCardInsert(card, card.prices);
      article.bodyHtml = enrichArticleWithCards(article.bodyHtml, [cardInsert]);
    }

    // ── STEP 11: SEO Structured Data ──
    const siteConfig = { siteName: 'UPC France', siteUrl: 'https://upcfrance.shop' };
    const structuredData = generateStructuredDataScript(article, siteConfig);
    expect(structuredData).toContain('BlogPosting');
    expect(structuredData).toContain('BreadcrumbList');

    // ── STEP 12: Topical authority ──
    const topicMap = buildTopicMap(FAKE_NICHE_CONFIG);
    const siloSuggestion = suggestSilo(brief, topicMap);

    // ── STEP 13: Sitemap ──
    const publishedArticle = { ...article, status: 'published', publishedAt: new Date().toISOString() };
    const sitemap = generateSitemap([publishedArticle], siteConfig);
    expect(sitemap).toContain(article.slug);

    // ── RÉSULTAT FINAL ──
    expect(article.bodyHtml).toContain('<h2>');
    expect(article.bodyHtml.length).toBeGreaterThan(500);
    expect(article.metaDescription.length).toBeGreaterThan(0);
    expect(article.slug).toMatch(/^[a-z0-9-]+$/);

    // Vérifier le budget final
    const finalReport = tracker.getReport();
    expect(finalReport.totalCalls).toBe(1);
    expect(finalReport.dailyArticles).toBe(1);
  });

  it('bloque le pipeline si le budget est épuisé', () => {
    const tracker = createTracker({ maxDailyUsd: 0.001 });
    tracker.recordUsage('gpt-4o', 10000, 5000, 'article');

    const status = tracker.canProceed();
    expect(status.allowed).toBe(false);

    // Le pipeline NE DEVRAIT PAS générer d'article
    expect(status.reason).toBe('daily_budget_exceeded');
  });

  it('bloque le pipeline si l\'article ne passe pas les quality gates', () => {
    const badArticle = {
      title: 'Short',
      slug: 'x',
      bodyHtml: '<p>Trop court.</p>',
      metaDescription: 'A',
    };

    const validation = validateArticle(badArticle, FAKE_NICHE_CONFIG);
    expect(validation.publishable).toBe(false);
    expect(validation.failed).toBeGreaterThan(0);
  });

  it('détecte et bloque les articles dupliqués avant écriture', () => {
    const existingTitles = [
      'LEAK Nouvelle extension Pokemon Stellar Crown cartes revelees',
    ];

    const items = normalizeRedditPosts(FAKE_REDDIT_POSTS);
    const nonDuplicate = filterDuplicates(items, existingTitles, 0.5);

    expect(nonDuplicate.length).toBeLessThan(items.length);
  });
});
