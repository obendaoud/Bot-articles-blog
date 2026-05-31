export function findLinkOpportunities(articleHtml, linksIndex, maxLinks = 5) {
  const opportunities = [];

  for (const entry of linksIndex) {
    for (const keyword of entry.keywords) {
      const regex = new RegExp(`\\b(${escapeRegex(keyword)})\\b`, 'gi');
      if (regex.test(articleHtml)) {
        opportunities.push({
          keyword,
          url: entry.url,
          title: entry.title,
          type: entry.type || 'article',
        });
        break;
      }
    }
  }

  return opportunities.slice(0, maxLinks);
}

export function insertInternalLinks(html, opportunities) {
  let enriched = html;
  const inserted = new Set();

  for (const opp of opportunities) {
    if (inserted.has(opp.url)) continue;

    const regex = new RegExp(`(?<!<a[^>]*>)\\b(${escapeRegex(opp.keyword)})\\b(?![^<]*<\\/a>)`, 'i');
    const link = `<a href="${escapeHtml(opp.url)}" title="${escapeHtml(opp.title)}">${escapeHtml(opp.keyword)}</a>`;
    const newHtml = enriched.replace(regex, link);

    if (newHtml !== enriched) {
      enriched = newHtml;
      inserted.add(opp.url);
    }
  }

  return { html: enriched, linksInserted: inserted.size };
}

export function buildRetroLinks(newArticle, existingArticles) {
  const retroLinks = [];
  const newKeywords = extractKeywordsFromTitle(newArticle.title);

  for (const existing of existingArticles) {
    const existingText = (existing.bodyHtml || '').toLowerCase();
    for (const kw of newKeywords) {
      if (existingText.includes(kw.toLowerCase())) {
        retroLinks.push({
          targetArticleId: existing.id,
          keyword: kw,
          linkUrl: newArticle.url,
          linkTitle: newArticle.title,
        });
        break;
      }
    }
  }

  return retroLinks;
}

function extractKeywordsFromTitle(title) {
  return title
    .split(/[\s:,\-—]+/)
    .filter(w => w.length > 3)
    .slice(0, 5);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
