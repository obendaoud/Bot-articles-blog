function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function matchProducts(articleText, productsCache) {
  const matches = [];
  const textLower = articleText.toLowerCase();

  for (const product of productsCache) {
    const titleWords = product.title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const matchScore = titleWords.filter(w => textLower.includes(w)).length;

    if (matchScore >= 2) {
      matches.push({
        productId: product.shopify_product_id,
        title: product.title,
        handle: product.handle,
        url: `/products/${product.handle}`,
        imageUrl: product.image_url || '',
        priceMin: product.price_min,
        matchScore,
      });
    }
  }

  return matches.sort((a, b) => b.matchScore - a.matchScore);
}

export function buildProductCta(product) {
  return `<div class="product-cta"><a href="${escapeHtml(product.url)}" class="product-link"><img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.title)}" loading="lazy"/><span>Retrouvez ${escapeHtml(product.title)} sur notre boutique</span></a></div>`;
}

export function insertProductLinks(html, products, maxProducts = 2) {
  const topProducts = products.slice(0, maxProducts);
  if (topProducts.length === 0) return html;

  const ctaBlocks = topProducts.map(p => buildProductCta(p)).join('\n');

  const lastP = html.lastIndexOf('</p>');
  if (lastP === -1) return html + '\n' + ctaBlocks;

  return html.slice(0, lastP + 4) + '\n' + ctaBlocks + html.slice(lastP + 4);
}
