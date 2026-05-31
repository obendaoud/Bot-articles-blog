import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PREVIEW_PORT || 3000;
const OUTPUT_DIR = join(__dirname, '..', '..', 'preview-output');
const TEMPLATE = readFileSync(join(__dirname, 'template.html'), 'utf-8');

function renderArticle(article) {
  const tagsHtml = (article.tags || [])
    .map(t => `<span class="tag">${t}</span>`)
    .join('');
  const sourcesHtml = (article.sourcesUsed || [])
    .map(s => `<li>${s}</li>`)
    .join('');
  const wordCount = (article.bodyHtml || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ').length;
  const imageCount = ((article.bodyHtml || '').match(/<img /g) || []).length;
  const linkCount = ((article.bodyHtml || '').match(/<a /g) || []).length;

  return TEMPLATE
    .replace(/\{\{TITLE\}\}/g, article.title || 'Sans titre')
    .replace(/\{\{META_DESCRIPTION\}\}/g, article.metaDescription || '')
    .replace(/\{\{NICHE\}\}/g, article.niche || 'pokemon-tcg')
    .replace(/\{\{TAGS_HTML\}\}/g, tagsHtml)
    .replace(/\{\{DATE\}\}/g, new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))
    .replace(/\{\{BODY_HTML\}\}/g, article.bodyHtml || '<p>Aucun contenu</p>')
    .replace(/\{\{WORD_COUNT\}\}/g, wordCount)
    .replace(/\{\{IMAGE_COUNT\}\}/g, imageCount)
    .replace(/\{\{LINK_COUNT\}\}/g, linkCount)
    .replace(/\{\{SOURCE_COUNT\}\}/g, (article.sourcesUsed || []).length)
    .replace(/\{\{SOURCES_HTML\}\}/g, sourcesHtml || '<li>Aucune source</li>')
    .replace(/\{\{SLUG\}\}/g, article.slug || 'draft');
}

function renderIndex(articles) {
  const rows = articles.map(a => `
    <tr>
      <td><a href="/article/${a.slug}">${a.title}</a></td>
      <td><span class="tag niche">${a.niche || '?'}</span></td>
      <td>${a.status || 'draft'}</td>
      <td>${a.date || '-'}</td>
    </tr>`).join('');

  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="UTF-8"><title>Preview — Articles SEO Bot</title>
<style>
  body { font-family: -apple-system, sans-serif; max-width: 900px; margin: 40px auto; padding: 0 20px; background: #f5f5f5; }
  h1 { margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
  th, td { padding: 12px 16px; text-align: left; border-bottom: 1px solid #f0f0f0; }
  th { background: #1a1a1a; color: #fff; font-size: 13px; text-transform: uppercase; }
  a { color: #ff6b00; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .tag { background: #e8e8e8; border-radius: 4px; padding: 2px 8px; font-size: 12px; }
  .tag.niche { background: #ff6b00; color: #fff; }
  .empty { text-align: center; padding: 40px; color: #999; }
  .api-info { background: #fff; border-radius: 8px; padding: 20px; margin-top: 24px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); font-size: 14px; }
  code { background: #f0f0f0; padding: 2px 6px; border-radius: 3px; font-size: 13px; }
</style></head><body>
  <h1>Preview — Articles SEO Bot</h1>
  ${articles.length > 0 ? `<table><thead><tr><th>Titre</th><th>Niche</th><th>Status</th><th>Date</th></tr></thead><tbody>${rows}</tbody></table>` : '<div class="empty">Aucun article en preview.<br>Utilisez l\'API POST /article pour ajouter un article.</div>'}
  <div class="api-info">
    <strong>API Preview</strong><br>
    <code>POST /article</code> — Envoyer un article (JSON body)<br>
    <code>GET /article/{slug}</code> — Voir un article<br>
    <code>GET /approve/{slug}</code> — Approuver<br>
    <code>GET /reject/{slug}</code> — Rejeter
  </div>
</body></html>`;
}

function loadArticles() {
  if (!existsSync(OUTPUT_DIR)) return [];
  return readdirSync(OUTPUT_DIR)
    .filter(f => f.endsWith('.json'))
    .map(f => {
      const data = JSON.parse(readFileSync(join(OUTPUT_DIR, f), 'utf-8'));
      return { ...data, date: data.createdAt || '-' };
    })
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'POST' && url.pathname === '/article') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const article = JSON.parse(body);
        article.slug = article.slug || article.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80);
        article.createdAt = new Date().toISOString();
        article.status = 'pending_review';
        writeFileSync(join(OUTPUT_DIR, `${article.slug}.json`), JSON.stringify(article, null, 2));
        const previewUrl = `http://localhost:${PORT}/article/${article.slug}`;
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, slug: article.slug, previewUrl }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/article/')) {
    const slug = url.pathname.replace('/article/', '').replace(/[^a-z0-9-]/gi, '');
    const file = join(OUTPUT_DIR, `${slug}.json`);
    if (!existsSync(file)) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Article not found');
      return;
    }
    const article = JSON.parse(readFileSync(file, 'utf-8'));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderArticle(article));
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/approve/')) {
    const slug = url.pathname.replace('/approve/', '').replace(/[^a-z0-9-]/gi, '');
    const file = join(OUTPUT_DIR, `${slug}.json`);
    if (existsSync(file)) {
      const article = JSON.parse(readFileSync(file, 'utf-8'));
      article.status = 'approved';
      article.approvedAt = new Date().toISOString();
      writeFileSync(file, JSON.stringify(article, null, 2));
    }
    res.writeHead(302, { Location: '/' });
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname.startsWith('/reject/')) {
    const slug = url.pathname.replace('/reject/', '').replace(/[^a-z0-9-]/gi, '');
    const file = join(OUTPUT_DIR, `${slug}.json`);
    if (existsSync(file)) {
      const article = JSON.parse(readFileSync(file, 'utf-8'));
      article.status = 'rejected';
      article.rejectedAt = new Date().toISOString();
      writeFileSync(file, JSON.stringify(article, null, 2));
    }
    res.writeHead(302, { Location: '/' });
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname === '/') {
    const articles = loadArticles();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderIndex(articles));
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Preview server running at http://localhost:${PORT}`);
  console.log(`Articles stored in: ${OUTPUT_DIR}`);
});
