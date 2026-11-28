import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Miniflare} from 'miniflare';
import {sharedPublicKey,sharedPublicRender} from '../src/lib/shared-public-render.js';
const req=(path='/',init)=>new Request('https://ruqyahhealing.com'+path,init);
test('shared render key excludes auth, private routes, queries, and arbitrary hosts',()=>{
  for(const path of ['/','/en/','/courses','/posts/published-post','/en/pdf/file-id'])assert.ok(sharedPublicKey(req(path)),path);
  for(const path of ['/admin','/profile','/my-courses','/api/settings/public','/api/appointments','/courses/id/learn','/category/nonexistent','/?utm_source=example'])assert.equal(sharedPublicKey(req(path)),null,path);
  assert.equal(sharedPublicKey(req('/',{headers:{cookie:'auth_token=fixture'}})),null);
  assert.equal(sharedPublicKey(req('/',{headers:{authorization:'Bearer fixture'}})),null);
  assert.equal(sharedPublicKey(new Request('https://untrusted.invalid/')),null);
});
test('native D1 snapshot versioning and generation guards',async()=>{
 const mf=new Miniflare({modules:true,script:"export default {fetch(){return new Response('ok')}}",d1Databases:{DB:'shared-render-test'}});
 try{
  const DB=await mf.getD1Database('DB');
  const baseline=await readFile(new URL('../migrations-d1/0000_fresh_romulus.sql',import.meta.url),'utf8');
  await DB.batch(baseline.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(s=>DB.prepare(s)));
  const migration=await readFile(new URL('../migrations-d1/0002_public_render_cache.sql',import.meta.url),'utf8');
  await DB.batch(migration.split(/;\n(?=(?:CREATE|INSERT))/).map(s=>s.trim()).filter(Boolean).map(s=>DB.prepare(s)));
  const tasks=[];let renders=0;
  const env={DB,CF_VERSION_METADATA:{id:'release-a'}};
  const render=async()=>new Response('render '+ ++renders,{headers:{'content-type':'text/html'}});
  const run=(request=req(),fn=render)=>sharedPublicRender(request,fn,env,p=>tasks.push(p));
  const drain=async()=>{await Promise.all(tasks.splice(0))};
  const first=await run();assert.equal(first.headers.get('x-ruqyah-cache'),'MISS');assert.equal(await first.text(),'render 1');await drain();
  const hit=await run();assert.equal(hit.headers.get('x-ruqyah-cache'),'HIT');assert.equal(await hit.text(),'render 1');
  env.CF_VERSION_METADATA.id='release-b';
  const fresh=await run();assert.equal(fresh.headers.get('x-ruqyah-cache'),'MISS');await fresh.text();await drain();
  await DB.prepare("INSERT INTO posts(id,slug,title,excerpt,category,date) VALUES ('p','p','p','p','p','2026-11-28')").run();
  const changed=await run();assert.equal(changed.headers.get('x-ruqyah-cache'),'MISS');await changed.text();await drain();
  const raced=await run(req('/en/'),async()=>{
   await DB.prepare("UPDATE posts SET published=0 WHERE id='p'").run();
   return new Response('old generation',{headers:{'content-type':'text/html'}});
  });await raced.text();await drain();
  const check=await DB.prepare("SELECT COUNT(*) AS n FROM public_render_cache WHERE cache_key=?").bind('https://ruqyahhealing.com/en/').first();
  assert.equal(check.n,0,'render from old generation cannot overwrite fresh content');
  const bypass=await run(req('/',{headers:{cookie:'auth_token=fixture'}}));assert.equal(bypass.headers.get('x-ruqyah-cache'),null);await bypass.text();
  const privateRes=await run(req('/blog'),async()=>new Response('private',{headers:{'content-type':'text/html','set-cookie':'fixture=1'}}));assert.equal(privateRes.headers.get('x-ruqyah-cache'),null);await privateRes.text();await drain();
  const bad=await run(req('/posts/nonexistent'),async()=>new Response(null,{status:302,headers:{location:'/blog'}}));assert.equal(bad.status,302);await drain();
 }finally{await mf.dispose()}
});
