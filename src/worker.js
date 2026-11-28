import { handle } from '@astrojs/cloudflare/handler';
import { isAnonymousGet } from './lib/public-response-cache.js';
import { sharedPublicRender } from './lib/shared-public-render.js';
import { publicSettingsResponse } from './lib/public-settings-response.js';
import { validateEnv } from './lib/env.js';

// Static assets are served by Cloudflare first. Versioned D1 public HTML
// snapshots bypass Astro across edge locations; other requests use normal middleware.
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
    return sharedPublicRender(request, () => handle(request, env, ctx), env, promise => ctx.waitUntil(promise), url);
  },
};
