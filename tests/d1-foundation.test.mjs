import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { getTableName, getTableColumns, eq } from 'drizzle-orm';
import { Miniflare } from 'miniflare';
import * as pg from '../src/db/schema.pg.js';
import * as sqlite from '../src/db/schema.d1.js';
import { createD1Db } from '../src/db/client.d1.js';

test('D1 preserves every PostgreSQL table, column and core constraint flag', () => {
  assert.deepEqual(Object.keys(sqlite).sort(), Object.keys(pg).sort());
  assert.equal(Object.keys(pg).length, 22);
  for (const key of Object.keys(pg)) {
    assert.equal(getTableName(sqlite[key]), getTableName(pg[key]));
    const old = getTableColumns(pg[key]);
    const next = getTableColumns(sqlite[key]);
    assert.deepEqual(Object.keys(next).sort(), Object.keys(old).sort(), key);
    for (const column of Object.keys(old)) {
      for (const attr of ['name', 'notNull', 'primary', 'hasDefault', 'isUnique']) {
        assert.equal(BooleanOrValue(next[column][attr]), BooleanOrValue(old[column][attr]), key + '.' + column + '.' + attr);
      }
    }
  }
});
function BooleanOrValue(value) {
  return value === undefined ? false : value;
}

test('native local D1: schema, codecs, uniqueness, atomic rollback', async () => {
  const mf = new Miniflare({
    modules: true,
    script: "export default { fetch() { return new Response('ok') } }",
    d1Databases: { DB: 'ruqyah-isolated-schema-test' },
  });
  try {
    const binding = await mf.getD1Database('DB');
    const sql = await readFile(new URL('../migrations-d1/0000_fresh_romulus.sql', import.meta.url), 'utf8');
    const statements = sql.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean);
    await binding.batch(statements.map(s => binding.prepare(s)));
    const { results } = await binding.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all();
    assert.equal(results.length, 22);
    const db = createD1Db(binding);
    const at = new Date('2026-11-28T08:00:00.123Z');
    await db.insert(sqlite.users).values({id:'u1',fullName:'পরীক্ষা',email:'test@example.invalid',createdAt:at});
    const [user] = await db.select().from(sqlite.users).where(eq(sqlite.users.id,'u1'));
    assert.equal(user.fullName,'পরীক্ষা');
    assert.equal(user.createdAt.getTime(),at.getTime());
    await assert.rejects(db.insert(sqlite.users).values({id:'u2',fullName:'duplicate',email:'test@example.invalid'}));
    await db.insert(sqlite.posts).values({id:'p1',slug:'test',title:'বাংলা',excerpt:'text',category:'test',date:'2026-11-28'});
    const [post] = await db.select().from(sqlite.posts);
    assert.deepEqual(post.tags,[]);
    assert.equal(post.published,true);
    assert.ok(Number.isFinite(post.createdAt.getTime()));
    await db.insert(sqlite.siteSettings).values({key:'test',value:{array:['বাংলা',1],enabled:false}});
    assert.deepEqual((await db.select().from(sqlite.siteSettings))[0].value,{array:['বাংলা',1],enabled:false});
    await assert.rejects(db.batch([
      db.insert(sqlite.users).values({id:'u3',fullName:'rolled back'}),
      db.insert(sqlite.users).values({id:'u4',fullName:'duplicate',email:'test@example.invalid'}),
    ]));
    assert.equal((await db.select().from(sqlite.users).where(eq(sqlite.users.id,'u3'))).length,0);
  } finally {
    await mf.dispose();
  }
});
