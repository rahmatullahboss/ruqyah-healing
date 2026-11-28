import { mkdir, stat, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { parseEnv } from 'node:util';
import { neon } from '@neondatabase/serverless';

process.umask(0o077);
const config = {};
for (const path of ['.env', '.dev.vars']) {
  try { Object.assign(config, parseEnv(await readFile(path, 'utf8'))); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}
const url = process.env.DATABASE_URL || config.DATABASE_URL;
if (!url) { console.error('Database connection is not configured locally'); process.exit(1); }
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const dir = 'private-backups/ruqyah-' + stamp;
await mkdir(dir, { recursive: true, mode: 0o700 });
const archive = dir + '/neon.dump';
const dump = spawnSync('pg_dump', ['--format=custom', '--no-owner', '--no-acl', '--file=' + archive], {
  env: { ...process.env, PGHOST: new URL(url).hostname.replace('-pooler.', '.'), PGPORT: new URL(url).port || '5432', PGUSER: decodeURIComponent(new URL(url).username), PGPASSWORD: decodeURIComponent(new URL(url).password), PGDATABASE: decodeURIComponent(new URL(url).pathname.slice(1)), PGSSLMODE: 'require' }, encoding: 'utf8', stdio: ['ignore','pipe','pipe']
});
if (dump.status !== 0) {
  console.error('pg_dump failed; exit:', dump.status, 'connection or provider availability must be checked');
  process.exitCode = 1;
} else {
  const toc = spawnSync('pg_restore', ['--list', archive], { encoding: 'utf8' });
  if (toc.status !== 0) throw new Error('Archive verification failed');
  const bytes = await readFile(archive);
  const hash = createHash('sha256').update(bytes).digest('hex');
  await writeFile(dir + '/neon.dump.sha256', hash + '  neon.dump\n', { mode: 0o600 });
  console.log(JSON.stringify({ archive, bytes: bytes.length, sha256: hash, tableDataEntries: toc.stdout.split('\n').filter(x => / TABLE DATA public /.test(x)).length }));
}
try {
  const db = neon(url);
  const tables = (await db`select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by table_name`).map(x => x.table_name);
  if (tables.length !== 22 || tables.some(x => !/^[a-z_][a-z0-9_]*$/.test(x))) throw new Error('Unexpected schema; export stopped');
  const query = tables.map(t => "SELECT '"+t+"' AS table_name, coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS rows FROM public.\""+t+"\" t").join(' UNION ALL ');
  const all = await db.query(query);
  const backup = { format: 'ruqyah-neon-export-v1', exportedAt: new Date().toISOString(), tables: Object.fromEntries(all.map(x => [x.table_name, x.rows])) };
  const body = JSON.stringify(backup);
  const counts = Object.fromEntries(Object.entries(backup.tables).map(([t,rows]) => [t,rows.length]));
  const hash = createHash('sha256').update(body).digest('hex');
  await writeFile(dir + '/rows.json', body, { mode: 0o600 });
  await writeFile(dir + '/manifest.json', JSON.stringify({ counts, total: Object.values(counts).reduce((a,b)=>a+b,0), sha256: hash }, null, 2), { mode: 0o600 });
  const check = await readFile(dir + '/rows.json');
  if (createHash('sha256').update(check).digest('hex') !== hash) throw new Error('Export verification failed');
  console.log(JSON.stringify({ export: dir + '/rows.json', bytes: check.length, tableCount: tables.length, total: Object.values(counts).reduce((a,b)=>a+b,0), counts, sha256: hash }));
} catch (e) {
  console.error('JSON export unavailable:', e.name || 'error');
  process.exitCode = 1;
}
