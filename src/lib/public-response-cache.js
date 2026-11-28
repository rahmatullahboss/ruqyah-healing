// Only explicitly reviewed, anonymous public responses are eligible.
const PUBLIC_PATHS = new Set(['/', '/en/', '/en', '/blog', '/en/blog', '/pdf', '/en/pdf', '/sitemap-content.xml']);
const TTL = 60;
export function isAnonymousGet(request, url = new URL(request.url)) {
  if (request.method !== 'GET' || url.search) return false;
  // Only known analytics cookies are harmless; all auth or unknown cookies bypass.
  const cookie = request.headers.get('cookie');
  if (cookie && cookie.split(';').some(part => !/^(?:_ga(?:_[A-Za-z0-9]+)?|_gid|_fbp|_fbc)$/.test(part.split('=', 1)[0].trim()))) return false;
  for (const name of ['authorization', 'range', 'if-none-match', 'if-modified-since', 'cache-control', 'pragma', 'x-astro-rewrite', 'x-astro-transition']) {
    if (request.headers.has(name)) return false;
  }
  return true;
}
export function publicCacheKey(request, url = new URL(request.url)) {
  if (!PUBLIC_PATHS.has(url.pathname) || !isAnonymousGet(request, url)) return null;
  // Do not mutate the URL shared by the calling request handler.
  url = new URL(url.href);
  // Versioned, host-specific key; never mix locales or request query parameters.
  url.searchParams.set('__public_cache', 'v2');
  return new Request(url.href);
}
export function isCacheablePublicResponse(response) {
  if (response.status !== 200 || response.headers.has('set-cookie') || response.headers.has('location')) return false;
  if (/private|no-store|no-cache/i.test(response.headers.get('cache-control') || '')) return false;
  if ((response.headers.get('vary') || '').split(',').some(v => v.trim() && v.trim().toLowerCase() !== 'accept-encoding')) return false;
  const type = response.headers.get('content-type') || '';
  return /^(text\/html|application\/json|application\/xml|text\/xml)(;|$)/i.test(type);
}
function mark(response, state, store = false) {
  const headers = new Headers(response.headers);
  headers.set('X-Ruqyah-Cache', state);
  // Do not allow a browser or intermediary to reuse anonymous HTML for a signed-in request.
  headers.set('Cache-Control', store ? 'public, max-age=' + TTL : 'private, no-store');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
export async function publicResponseCache(request, render, cache, defer, url) {
  const key = publicCacheKey(request, url);
  if (!key || !cache) return render();
  try {
    const hit = await cache.match(key);
    if (hit && isCacheablePublicResponse(hit)) return mark(hit, 'HIT');
  } catch { /* cache outage must never break the page */ }
  const response = await render();
  if (!isCacheablePublicResponse(response)) return response;
  const stored = mark(response.clone(), 'HIT', true);
  defer(cache.put(key, stored).catch(() => {}));
  return mark(response, 'MISS');
}
