#!/usr/bin/env node
/**
 * scripts/backfill-content-html.mjs
 *
 * One-time script: converts all existing Markdown posts to HTML and writes
 * the result to the content_html column, so they load instantly in TipTap
 * without the "Markdown→HTML on open" round-trip.
 *
 * Usage:
 *   node scripts/backfill-content-html.mjs (local D1 only)
 *
 * Safe to run multiple times — it only updates rows where content_html IS NULL.
 */

import { createRequire } from 'module';
import { marked } from 'marked';

const require = createRequire(import.meta.url);

// ── Inline sanitizer (mirrors src/lib/markdown.js, no import needed) ───────
function sanitizeHtml(html) {
  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  html = html.replace(/\s+on\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  html = html.replace(/(href|src)\s*=\s*(?:"javascript:[^"]*"|'javascript:[^']*')/gi, '$1=""');
  html = html.replace(/(href|src)\s*=\s*(?:"data:[^"]*"|'data:[^']*')/gi, '$1=""');
  html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  html = html.replace(/<\/?(?:iframe|object|embed|form|input|textarea|button|select|option)\b[^>]*>/gi, '');
  html = html.replace(/\s+style\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  html = html.replace(/<a\s+([^>]*href\s*=\s*"https?:\/\/[^"]*"[^>]*)>/gi, (match, attrs) => {
    if (!attrs.includes('rel=')) attrs += ' rel="noopener noreferrer"';
    if (!attrs.includes('target=')) attrs += ' target="_blank"';
    return `<a ${attrs}>`;
  });
  return html;
}

marked.setOptions({ gfm: true, breaks: true });
marked.use({ hooks: { postprocess: (html) => sanitizeHtml(html) } });

function renderMarkdown(content) {
  if (!content) return '';
  return marked.parse(content);
}

import { withLocalD1 } from './d1-local.mjs';
import { posts as postsTable } from '../src/db/schema.js';
import { eq, isNull, desc, and } from 'drizzle-orm';
await withLocalD1(async db => {

// ── Backfill ────────────────────────────────────────────────────────────────
console.log('🔍  Fetching posts where content_html IS NULL...');

const posts = await db.select({ id: postsTable.id, content: postsTable.content }).from(postsTable).where(isNull(postsTable.contentHtml)).orderBy(desc(postsTable.createdAt));

console.log(`📝  Found ${posts.length} post(s) to backfill.`);

if (posts.length === 0) {
  console.log('✅  Nothing to do.');
  return;
}

let updated = 0;
let errored = 0;

for (const post of posts) {
  try {
    const html = renderMarkdown(post.content ?? '');
    await db.update(postsTable).set({ contentHtml: html }).where(and(eq(postsTable.id, post.id), isNull(postsTable.contentHtml)));
    updated++;
    process.stdout.write(`  ✓ ${post.id}\n`);
  } catch (err) {
    errored++;
    console.error(`  ✗ ${post.id}: ${err.message}`);
  }
}

console.log(`\n✅  Done. Updated: ${updated}  Errors: ${errored}`);

  if (errored) process.exitCode = 1;
});
