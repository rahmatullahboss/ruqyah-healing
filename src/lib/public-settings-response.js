import { buildPublicSiteSettings } from './public-site-settings.js';

// Public DTO: select only fields needed by the public response. Always read
// the latest values, especially payment details. Never cache this endpoint.
export async function publicSettingsResponse(env) {
  const { results } = await env.DB.prepare(
    'SELECT key, value FROM site_settings WHERE key IN (?, ?, ?, ?, ?)'
  ).bind('clinic_phones', 'clinic_schedule', 'payment_details', 'social_links', 'floating_whatsapp').all();
  const settings = Object.fromEntries(results.map(row => [row.key, JSON.parse(row.value)]));
  return Response.json(buildPublicSiteSettings(settings), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
