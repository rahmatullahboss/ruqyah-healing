import { isAnonymousGet, isCacheablePublicResponse } from './public-response-cache.js';

const FIXED_PATHS = new Set(['/', '/en/', '/en', '/blog', '/blog/', '/en/blog', '/en/blog/', '/courses', '/courses/', '/pdf', '/pdf/', '/en/pdf', '/en/pdf/', '/sitemap-content.xml']);
const DYNAMIC_PATH = /^\/(?:en\/)?(?:posts|pdf)\/[A-Za-z0-9_-]{1,160}\/?$/;
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_BYTES = 512 * 1024;
const HOSTS = new Set(['ruqyahhealing.com','www.ruqyahhealing.com','ruqyah-healing.rahmatullahzisan.workers.dev','127.0.0.1','localhost']);

export function sharedPublicKey(request, url = new URL(request.url)) {
  if (!HOSTS.has(url.hostname) || !isAnonymousGet(request,url)) return null;
  if (!FIXED_PATHS.has(url.pathname) && !DYNAMIC_PATH.test(url.pathname)) return null;
  return url.origin + url.pathname;
}

const READ = `SELECT r.revision AS generation, c.headers, c.body
FROM public_render_revision r LEFT JOIN public_render_cache c
ON c.cache_key=? AND c.version=? AND c.revision=r.revision AND c.expires_at>?
WHERE r.id=1`;
const WRITE = `INSERT INTO public_render_cache (cache_key,version,revision,expires_at,headers,body)
SELECT ?,?,revision,?,?,? FROM public_render_revision WHERE id=1 AND revision=?
ON CONFLICT(cache_key) DO UPDATE SET version=excluded.version,revision=excluded.revision,
expires_at=excluded.expires_at,headers=excluded.headers,body=excluded.body`;

function withMark(response,state) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control','private, no-store');
  headers.set('X-Ruqyah-Cache',state);
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
function snapshotHeaders(response) {
  const headers = new Headers(response.headers);
  for (const key of ['content-length','content-encoding','transfer-encoding','connection','date','age','cf-ray','server','x-ruqyah-cache']) headers.delete(key);
  return JSON.stringify([...headers]);
}

export async function sharedPublicRender(request, render, env, defer, url) {
  const key = sharedPublicKey(request,url);
  const version = env.CF_VERSION_METADATA?.id;
  // Missing binding or migration must never take the live website offline.
  if (!key || !version || !env.DB) return render();
  let row;
  try {
    row = await env.DB.prepare(READ).bind(key,version,Date.now()).first();
    if (row?.body != null && row.headers) {
      const cached = new Response(row.body,{headers:JSON.parse(row.headers)});
      if (isCacheablePublicResponse(cached)) return withMark(cached,'HIT');
    }
  } catch {
    return render();
  }
  const response = await render();
  if (row?.generation == null || !isCacheablePublicResponse(response)) return response;
  // Keep rendered payloads bounded; invalidation and guarded insertion are
  // atomic with the D1 generation. A concurrent content edit cannot publish
  // a stale snapshot into the new generation.
  const copy = response.clone();
  defer((async()=>{
    try {
      const reader=copy.body?.getReader();
      if (!reader) return;
      const decoder=new TextDecoder();
      let body='',bytes=0;
      for (;;) {
        const {done,value}=await reader.read();
        if(done)break;
        bytes+=value.byteLength;
        if(bytes>MAX_BYTES){await reader.cancel();return;}
        body+=decoder.decode(value,{stream:true});
      }
      body+=decoder.decode();
      await env.DB.prepare(WRITE).bind(key,version,Date.now()+TTL_MS,snapshotHeaders(response),body,row.generation).run();
    }catch{/* render remains authoritative if cache storage fails */}
  })());
  return withMark(response,'MISS');
}
