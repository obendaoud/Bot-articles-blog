import { writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

export function generateSitemap(articles, siteConfig = {}) {
  const siteUrl = siteConfig.siteUrl || 'https://upcfrance.shop';
  const blogHandle = siteConfig.blogHandle || 'actualites';

  const urls = articles
    .filter(a => a.status === 'published')
    .map(a => ({
      loc: a.publishedUrl || `${siteUrl}/blogs/${blogHandle}/${a.slug}`,
      lastmod: (a.updatedAt || a.publishedAt || a.createdAt || new Date().toISOString()).slice(0, 10),
      changefreq: 'weekly',
      priority: a.isPillar ? '0.9' : '0.7',
    }));

  urls.unshift({
    loc: siteUrl,
    lastmod: new Date().toISOString().slice(0, 10),
    changefreq: 'daily',
    priority: '1.0',
  });

  urls.push({
    loc: `${siteUrl}/blogs/${blogHandle}`,
    lastmod: new Date().toISOString().slice(0, 10),
    changefreq: 'daily',
    priority: '0.8',
  });

  const urlEntries = urls
    .map(u => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;
}

export function generateSitemapFromPreviewDir(previewDir, siteConfig = {}) {
  if (!existsSync(previewDir)) return generateSitemap([], siteConfig);

  const articles = readdirSync(previewDir)
    .filter(f => f.endsWith('.json'))
    .map(f => {
      try {
        return JSON.parse(readFileSync(join(previewDir, f), 'utf-8'));
      } catch {
        return null;
      }
    })
    .filter(Boolean);

  return generateSitemap(articles, siteConfig);
}

export function writeSitemap(outputPath, articles, siteConfig = {}) {
  const xml = generateSitemap(articles, siteConfig);
  writeFileSync(outputPath, xml, 'utf-8');
  return { path: outputPath, urlCount: (xml.match(/<url>/g) || []).length };
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
