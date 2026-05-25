export function normalizeRedditPosts(posts) {
  return posts.map(post => ({
    title: post.title,
    content: post.selftext || '',
    url: post.url,
    source: `reddit:${post.subreddit}`,
    score: post.score,
    comments: post.num_comments,
    publishedAt: new Date(post.created_utc * 1000).toISOString(),
    tags: post.link_flair_text ? [post.link_flair_text] : [],
    isLeak: isLeakPost(post),
    images: [],
  }));
}

function isLeakPost(post) {
  const leakKeywords = ['leak', 'leaked', 'rumor', 'rumour', 'revealed', 'spoiler'];
  const titleLower = post.title.toLowerCase();
  const flairLower = (post.link_flair_text || '').toLowerCase();
  return leakKeywords.some(kw => titleLower.includes(kw) || flairLower.includes(kw));
}

export function filterByScore(items, minScore) {
  return items.filter(item => item.score >= minScore);
}

export function detectLeaks(items) {
  return items.filter(item => item.isLeak);
}

export function buildRedditUrl(subreddit, sort, timeFilter) {
  return `https://oauth.reddit.com/r/${subreddit}/${sort}?t=${timeFilter}&limit=25`;
}
