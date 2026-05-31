const INDEXNOW_ENDPOINTS = [
  'https://api.indexnow.org/indexnow',
  'https://www.bing.com/indexnow',
  'https://yandex.com/indexnow',
];

export async function submitUrl(articleUrl, siteHost, apiKey) {
  const payload = {
    host: siteHost,
    key: apiKey,
    urlList: [articleUrl],
  };

  const results = [];
  for (const endpoint of INDEXNOW_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      results.push({ endpoint, status: res.status, ok: res.status >= 200 && res.status < 300 });
    } catch (err) {
      results.push({ endpoint, status: 0, ok: false, error: err.message });
    }
  }
  return results;
}

export async function submitBatch(urls, siteHost, apiKey) {
  const payload = {
    host: siteHost,
    key: apiKey,
    urlList: urls.slice(0, 10000),
  };

  const results = [];
  for (const endpoint of INDEXNOW_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      results.push({ endpoint, status: res.status, ok: res.status >= 200 && res.status < 300 });
    } catch (err) {
      results.push({ endpoint, status: 0, ok: false, error: err.message });
    }
  }
  return results;
}

export function generateKeyFile(apiKey) {
  return apiKey;
}
