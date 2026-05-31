const BANNED_AI_PHRASES = [
  'en tant qu\'ia',
  'je suis un modele',
  'il est important de noter',
  'il convient de souligner',
  'dans le monde dynamique',
  'plongeons dans',
  'dans le paysage',
  'sans plus attendre',
  'en conclusion, nous pouvons dire',
  'il est essentiel de comprendre',
];

export function validateArticle(article, nicheConfig = {}) {
  const checks = [];
  const html = article.bodyHtml || '';
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = text.split(' ').filter(w => w.length > 0).length;
  const minWords = nicheConfig.writer?.word_count_min || 1200;
  const maxWords = nicheConfig.writer?.word_count_max || 1800;

  checks.push({
    name: 'title_present',
    pass: !!(article.title && article.title.length > 10),
    message: article.title ? `Title: ${article.title.length} chars` : 'Missing title',
  });

  checks.push({
    name: 'title_length',
    pass: article.title && article.title.length <= 70,
    message: `Title ${article.title?.length || 0}/70 chars`,
    severity: 'warning',
  });

  checks.push({
    name: 'meta_description',
    pass: !!(article.metaDescription && article.metaDescription.length >= 50 && article.metaDescription.length <= 160),
    message: `Meta: ${article.metaDescription?.length || 0} chars (50-160 range)`,
  });

  checks.push({
    name: 'word_count',
    pass: wordCount >= minWords && wordCount <= maxWords,
    message: `${wordCount} words (target: ${minWords}-${maxWords})`,
  });

  const h2Count = (html.match(/<h2[\s>]/gi) || []).length;
  checks.push({
    name: 'headings_structure',
    pass: h2Count >= 2,
    message: `${h2Count} H2 headings found (min 2)`,
  });

  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  checks.push({
    name: 'no_h1_in_body',
    pass: h1Count === 0,
    message: h1Count > 0 ? `${h1Count} H1 found in body (should be 0)` : 'No H1 in body',
  });

  const imgCount = (html.match(/<img[\s>]/gi) || []).length;
  checks.push({
    name: 'has_images',
    pass: imgCount >= 1,
    message: `${imgCount} images`,
    severity: 'warning',
  });

  const linkCount = (html.match(/<a[\s>]/gi) || []).length;
  checks.push({
    name: 'has_links',
    pass: linkCount >= 1,
    message: `${linkCount} links`,
    severity: 'warning',
  });

  const paragraphs = html.match(/<p[\s>]/gi) || [];
  checks.push({
    name: 'paragraph_count',
    pass: paragraphs.length >= 3,
    message: `${paragraphs.length} paragraphs (min 3)`,
  });

  const aiPhrases = BANNED_AI_PHRASES.filter(phrase => text.toLowerCase().includes(phrase));
  checks.push({
    name: 'no_ai_slop',
    pass: aiPhrases.length === 0,
    message: aiPhrases.length > 0 ? `AI phrases detected: ${aiPhrases.join(', ')}` : 'No AI slop detected',
  });

  const emptyTags = html.match(/<(p|h2|h3|div|span)>\s*<\/\1>/gi) || [];
  checks.push({
    name: 'no_empty_tags',
    pass: emptyTags.length === 0,
    message: emptyTags.length > 0 ? `${emptyTags.length} empty HTML tags` : 'No empty tags',
  });

  const brokenImages = (html.match(/<img[^>]*>/gi) || [])
    .filter(img => !img.match(/src=["'][^"']+["']/i));
  checks.push({
    name: 'no_broken_images',
    pass: brokenImages.length === 0,
    message: brokenImages.length > 0 ? `${brokenImages.length} images with empty src` : 'All images have src',
  });

  const slug = article.slug || '';
  checks.push({
    name: 'valid_slug',
    pass: slug.length > 0 && slug.length <= 100 && /^[a-z0-9-]+$/.test(slug),
    message: slug ? `Slug: "${slug}" (${slug.length} chars)` : 'Missing slug',
  });

  const passed = checks.filter(c => c.pass).length;
  const failed = checks.filter(c => !c.pass && c.severity !== 'warning').length;
  const warnings = checks.filter(c => !c.pass && c.severity === 'warning').length;

  return {
    passed,
    failed,
    warnings,
    total: checks.length,
    publishable: failed === 0,
    checks,
  };
}
