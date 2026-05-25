export function normalizeRssItems(items) {
  return items.map(item => ({
    title: item.title,
    content: item.description || '',
    url: item.link,
    source: `rss:${item.source}`,
    score: 0,
    comments: 0,
    publishedAt: new Date(item.pubDate).toISOString(),
    tags: [],
    isLeak: false,
    images: item.images || [],
  }));
}

export function extractImagesFromRss(items) {
  return items.flatMap(item => item.images);
}
