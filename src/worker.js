import { handle } from '@astrojs/cloudflare/handler';
import { isAnonymousGet, publicResponseCache } from './lib/public-response-cache.js';
import { publicSettingsResponse } from './lib/public-settings-response.js';
import { validateEnv } from './lib/env.js';

// Static assets are served by Cloudflare first. Eligible cached public HTML
// bypasses the Astro handler entirely; everything else uses normal middleware.
export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET') return handle(request, env, ctx);
    const url = new URL(request.url);
    if (url.pathname === '/api/settings/public' && isAnonymousGet(request, url)) {
      if (!validateEnv(env).valid) {
        return Response.json({ error: 'Server configuration error. Please contact administrator.' }, { status: 500 });
      }
      try {
        return await publicSettingsResponse(env);
      } catch {
        console.error('Public settings read failed');
        return Response.json({ error: 'Server error' }, { status: 500 });
      }
    }
    return publicResponseCache(request, () => handle(request, env, ctx), globalThis.caches?.default, promise => ctx.waitUntil(promise), url);
  },
};
