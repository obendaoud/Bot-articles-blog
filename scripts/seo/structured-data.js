export function buildBlogPosting(article, siteConfig = {}) {
  const siteName = siteConfig.siteName || 'UPC France';
  const siteUrl = siteConfig.siteUrl || 'https://upcfrance.shop';
  const authorName = siteConfig.authorName || siteName;
  const logoUrl = siteConfig.logoUrl || `${siteUrl}/logo.png`;

  const text = (article.bodyHtml || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = text.split(' ').filter(w => w.length > 0).length;
  const readingMinutes = Math.ceil(wordCount / 200);

  const images = [];
  const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
  let match;
  while ((match = imgRegex.exec(article.bodyHtml || '')) !== null) {
    images.push(match[1]);
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: article.title,
    description: article.metaDescription || text.slice(0, 160),
    url: article.publishedUrl || `${siteUrl}/blogs/actualites/${article.slug}`,
    datePublished: article.publishedAt || article.createdAt || new Date().toISOString(),
    dateModified: article.updatedAt || article.publishedAt || new Date().toISOString(),
    author: {
      '@type': 'Organization',
      name: authorName,
      url: siteUrl,
    },
    publisher: {
      '@type': 'Organization',
      name: siteName,
      logo: { '@type': 'ImageObject', url: logoUrl },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${siteUrl}/blogs/actualites/${article.slug}`,
    },
    wordCount,
    timeRequired: `PT${readingMinutes}M`,
    image: images.length > 0 ? images : undefined,
    keywords: (article.tags || []).join(', '),
    inLanguage: 'fr-FR',
    articleSection: article.niche || 'TCG',
  };
}

export function buildBreadcrumbs(article, siteConfig = {}) {
  const siteUrl = siteConfig.siteUrl || 'https://upcfrance.shop';
  const nicheName = article.niche === 'one-piece-tcg' ? 'One Piece TCG' : 'Pokemon TCG';

  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Accueil', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: `${siteUrl}/blogs/actualites` },
      { '@type': 'ListItem', position: 3, name: nicheName, item: `${siteUrl}/blogs/actualites/tagged/${article.niche}` },
      { '@type': 'ListItem', position: 4, name: article.title },
    ],
  };
}

export function buildFAQPage(questions) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map(q => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: q.answer,
      },
    })),
  };
}

export function extractFAQFromHtml(html) {
  const questions = [];
  const h2Regex = /<h2[^>]*>(.*?)<\/h2>([\s\S]*?)(?=<h2|$)/gi;
  let match;
  while ((match = h2Regex.exec(html)) !== null) {
    const heading = match[1].replace(/<[^>]*>/g, '').trim();
    if (heading.includes('?')) {
      const answerHtml = match[2].trim();
      const answerText = answerHtml.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      if (answerText.length > 20) {
        questions.push({ question: heading, answer: answerText.slice(0, 500) });
      }
    }
  }
  return questions;
}

export function generateStructuredDataScript(article, siteConfig) {
  const schemas = [buildBlogPosting(article, siteConfig), buildBreadcrumbs(article, siteConfig)];
  const faqs = extractFAQFromHtml(article.bodyHtml || '');
  if (faqs.length >= 2) schemas.push(buildFAQPage(faqs));

  return schemas
    .map(s => `<script type="application/ld+json">${JSON.stringify(s).replace(/<\//g, '<\\/')}</script>`)
    .join('\n');
}
