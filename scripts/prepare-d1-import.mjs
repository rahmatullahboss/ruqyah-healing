import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getTableColumns, getTableName } from 'drizzle-orm';
import { Miniflare } from 'miniflare';
import * as schema from '../src/db/schema.d1.js';

const dir = process.argv[2];
if (!dir || !/^private-backups\/ruqyah-[\w-]+$/.test(dir)) throw new Error('Specify a private backup directory');
const bytes = await readFile(dir + '/rows.json');
const manifest = JSON.parse(await readFile(dir + '/manifest.json', 'utf8'));
if (createHash('sha256').update(bytes).digest('hex') !== manifest.sha256) throw new Error('Invalid backup checksum');
const backup = JSON.parse(bytes);
const tables = Object.values(schema).map(t => [getTableName(t), getTableColumns(t)]);
if (tables.length !== Object.keys(backup.tables).length) throw new Error('Schema table mismatch');
const quote = s => '"' + s.replaceAll('"','""') + '"';
const literal = v => v === null ? 'NULL' : typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'string' ? "'" + v.replaceAll("'","''") + "'" : (()=>{throw new Error('Unexpected SQLite value type')})();
function encode(col, value) {
  if (value === null) return null;
  if (col.columnType === 'SQLiteTimestamp') {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) throw new Error('Invalid timestamp');
    return col.mapToDriverValue(date);
  }
  return col.mapToDriverValue(value);
}
const inserts = [];
const expected = {};
for (const [name,cols] of tables) {
  const rows = backup.tables[name];
  if (!Array.isArray(rows) || rows.length !== manifest.counts[name]) throw new Error('Row count mismatch: '+name);
  const columns = Object.values(cols);
  const names = columns.map(c => c.name);
  expected[name] = rows.map(row => {
    if (Object.keys(row).sort().join(',') !== [...names].sort().join(',')) throw new Error('Column mismatch: '+name);
    return Object.fromEntries(columns.map(c => [c.name, encode(c,row[c.name])]));
  });
  for (const row of expected[name]) {
    inserts.push('INSERT INTO '+quote(name)+' ('+names.map(quote).join(',')+') VALUES ('+names.map(n=>literal(row[n])).join(',')+');');
  }
}
const baseline = await readFile('migrations-d1/0000_fresh_romulus.sql','utf8');
const guards = await readFile('migrations-d1/0001_atomic_guards.sql','utf8');
const statements = text => text.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean);
const mf = new Miniflare({modules:true, script:"export default {fetch(){return new Response('ok')}}",d1Databases:{DB:'ruqyah-import-rehearsal'}});
try {
  const db = await mf.getD1Database('DB');
  await db.batch(statements(baseline).map(s=>db.prepare(s)));
  for(let i=0;i<inserts.length;i+=25) await db.batch(inserts.slice(i,i+25).map(s=>db.prepare(s)));
  await db.batch(statements(guards).map(s=>db.prepare(s)));
  function canonical(row) {return JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b))));}
  for(const [name] of tables) {
    const result = await db.prepare('SELECT * FROM '+quote(name)).all();
    const a = result.results.map(canonical).sort(), b=expected[name].map(canonical).sort();
    if(JSON.stringify(a)!==JSON.stringify(b)) throw new Error('Data parity mismatch: '+name);
  }
  await writeFile(dir+'/d1-import.sql',baseline+'\n'+inserts.join('\n')+'\n'+guards,{mode:0o600});
  await writeFile(dir+'/d1-expected.json',JSON.stringify(expected),{mode:0o600});
  console.log(JSON.stringify({tableCount:tables.length,rowCount:inserts.length,fullRowParity:true,sql:dir+'/d1-import.sql'}));
} finally { await mf.dispose(); }
