import { withLocalD1 } from './d1-local.mjs';
import { posts } from '../src/db/schema.js';
import fs from 'fs';
import path from 'path';


function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) return null;

  const frontmatter = {};
  const lines = match[1].split('\n');

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;

    const key = line.slice(0, colonIdx).trim();
    let value = line.slice(colonIdx + 1).trim();

    // Remove surrounding quotes
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    // Parse array values like ["tag1", "tag2"]
    if (value.startsWith('[')) {
      try {
        value = JSON.parse(value);
      } catch {
        value = [];
      }
    }

    frontmatter[key] = value;
  }

  return {
    data: frontmatter,
    body: match[2].trim(),
  };
}

async function main(db) {
  const postsDir = path.join(process.cwd(), 'src/content/posts');
  // Legacy Markdown import is optional: a clean D1 checkout has no source folder.
  if (!fs.existsSync(postsDir)) {
    console.log('No legacy Markdown posts directory; nothing to import.');
    return;
  }
  const files = fs.readdirSync(postsDir).filter(f => f.endsWith('.md'));

  console.log(`Found ${files.length} markdown files`);

  let inserted = 0;
  let skipped = 0;

  for (const file of files) {
    const slug = file.replace(/\.md$/, '');
    const content = fs.readFileSync(path.join(postsDir, file), 'utf-8');
    const parsed = parseFrontmatter(content);

    if (!parsed || !parsed.data.title) {
      console.warn(`Skipping ${file}: could not parse frontmatter`);
      skipped++;
      continue;
    }

    const { data, body } = parsed;
    const id = crypto.randomUUID();
    const tags = Array.isArray(data.tags) ? data.tags : [];

    try {
      const result = await db.insert(posts).values({ id, slug, title: data.title, excerpt: data.excerpt || '', category: data.category || '', tags, date: data.date || '', content: body, published: true }).onConflictDoNothing({ target: posts.slug });
      if (!result.meta.changes) { skipped++; continue; }
      inserted++;
      if (inserted % 20 === 0) console.log(`  Inserted ${inserted}/${files.length}...`);
    } catch (err) {
      console.error(`Failed to insert ${file}:`, err.message);
      skipped++;
    }
  }

  console.log(`\nDone! Inserted: ${inserted}, Skipped: ${skipped}`);
}

withLocalD1(main).catch(error => { console.error(error); process.exitCode = 1; });
