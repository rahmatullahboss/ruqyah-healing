import type { APIRoute } from 'astro';
import { env } from 'cloudflare:workers';
import { createDb } from '../db/client.js';
import { posts, resources } from '../db/schema.js';
import { eq } from 'drizzle-orm';

export const prerender = false;
const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
export const GET: APIRoute = async ({ site }) => {
  const db = createDb(env.DB);
  const [articles, pdfs] = await Promise.all([
    db.select({ slug: posts.slug, category: posts.category }).from(posts).where(eq(posts.published, true)),
    db.select({ id: resources.id }).from(resources).where(eq(resources.published, true)),
  ]);
  const paths = new Set<string>();
  for (const post of articles) {
    for (const prefix of ['', '/en']) {
      paths.add(prefix + '/posts/' + encodeURIComponent(post.slug));
      paths.add(prefix + '/category/' + encodeURIComponent(post.category));
    }
  }
  for (const pdf of pdfs) for (const prefix of ['', '/en']) paths.add(prefix + '/pdf/' + encodeURIComponent(pdf.id));
  const base = site?.origin || 'https://ruqyahhealing.com';
  const body = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [...paths].sort().map(p => '<url><loc>' + escape(base + p) + '</loc></url>').join('') + '</urlset>';
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
};
