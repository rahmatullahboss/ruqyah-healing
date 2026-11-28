import { mkdtemp, writeFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';

const dir = await mkdtemp(join(tmpdir(), 'ruqyah-d1-smoke-'));
const fixtureEnv = join(dir, 'fixture.env');
// Random ephemeral test-only signing key, never read a production credential.
await writeFile(fixtureEnv, ['JWT_SECRET', randomBytes(32).toString('hex')].join('=') + '\n', {mode:0o600});
const cli = 'node_modules/wrangler/bin/wrangler.js';
const args = ['--local','--persist-to',dir];
const cleanEnv = { ...process.env, CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:'false', WRANGLER_SEND_METRICS:'false' };
delete cleanEnv.DATABASE_URL;
function run(args) {
  const r=spawnSync(process.execPath,[cli,...args],{encoding:'utf8',env:cleanEnv,timeout:30000,maxBuffer:1024*1024});
  if(r.status!==0)throw new Error('Local Wrangler setup failed: '+args.slice(0,3).join(' '));
}
const port=await new Promise((resolve,reject)=>{const server=createServer();server.on('error',reject);server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port))})});
const base='http://127.0.0.1:'+port;
let worker;
try{
  run(['d1','migrations','apply','ruqyah-healing-db',...args]);
  run(['d1','execute','ruqyah-healing-db',...args,'--command',"INSERT INTO posts (id,slug,title,excerpt,category,date,content,published) VALUES ('fixture','d1-smoke-post','D1 Fixture Article','Fixture excerpt','Fixture','2026-11-28','Synthetic content',1)"]);
  worker=spawn(process.execPath,[cli,'dev',...args,'--env-file',fixtureEnv,'--var',['JWT_SECRET',randomBytes(32).toString('hex')].join(':'),'--ip','127.0.0.1','--port',String(port),'--inspector-port','0','--show-interactive-dev-session=false'],{env:cleanEnv,stdio:['ignore','pipe','pipe']});
  for (const stream of [worker.stdout,worker.stderr])stream.resume();
  let ready=false;
  for(let i=0;i<60;i++){
    if(worker.exitCode!==null)break;
    try{await fetch(base+'/api/settings/public',{signal:AbortSignal.timeout(1500)});ready=true;break}catch{}
    await new Promise(r=>setTimeout(r,500));
  }
  if(!ready)throw new Error('Local Worker did not start');
  const checks=[['/','text/html'],['/en/','text/html'],['/courses','text/html'],['/blog','text/html'],['/en/blog','text/html'],['/posts/d1-smoke-post','text/html'],['/pdf','text/html'],['/api/settings/public','application/json'],['/sitemap-content.xml','application/xml']];
  for(const [path,type] of checks){
    const res=await fetch(base+path,{signal:AbortSignal.timeout(10000)});
    assert.equal(res.status,200,path);
    assert.ok(res.headers.get('content-type')?.includes(type),path);
    const body=await res.text();
    if(path==='/blog'||path==='/posts/d1-smoke-post')assert.ok(body.includes('D1 Fixture Article'),path);
    if(path==='/sitemap-content.xml')assert.ok(body.includes('/posts/d1-smoke-post'),path);
    console.log('PASS '+path);
  }
  for (const route of ['/conditions','/for','/glossary','/location','/ruqyah-diagnosis']) {
    assert.ok((await stat('dist/client'+route+'/index.html')).isFile(), 'Static asset: '+route);
    const res=await fetch(base+route);
    assert.equal(res.status,200,route);
    assert.ok(res.headers.get('content-type')?.includes('text/html'),route);
    await res.arrayBuffer();
    console.log('PASS prerendered '+route);
  }
  const first = await fetch(base+'/'); await first.text();
  let cacheHit = false;
  for (let i=0;i<10;i++) {
    const response = await fetch(base+'/');
    await response.text();
    if (response.headers.get('X-Ruqyah-Cache') === 'HIT') { cacheHit = true; break; }
    await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(cacheHit, 'Warm anonymous homepage must use edge cache');
  const bypass = await fetch(base+'/',{headers:{Cookie:'fixture=1'}});
  await bypass.text();
  assert.notEqual(bypass.headers.get('X-Ruqyah-Cache'),'HIT','Credentialed request must bypass public cache');
  const analytics = await fetch(base+'/',{headers:{Cookie:'_ga=fixture; _fbp=fixture'}});
  await analytics.text();
  assert.equal(analytics.headers.get('X-Ruqyah-Cache'),'HIT','Analytics cookies must not defeat the public cache');
  const settings = await fetch(base+'/api/settings/public');
  const liveSettings = await settings.json();
  assert.equal(settings.headers.get('cache-control'),'no-store');
  assert.equal(settings.headers.get('X-Ruqyah-Cache'),null,'Current payment settings must bypass edge cache');
  const fallbackPath = await fetch(base+'/api/settings/public',{headers:{Cookie:'fixture=1'}});
  assert.equal(fallbackPath.status,200);
  assert.deepEqual(await fallbackPath.json(),liveSettings,'Direct public route must match Astro fallback');
  run(['d1','execute','ruqyah-healing-db',...args,'--command',"INSERT INTO site_settings (key,value) VALUES ('payment_details','{\"bookingFee\":\"Fixture fee\"}'), ('private_fixture','{\"private\":true}')"]);
  const refreshed = await fetch(base+'/api/settings/public');
  const updatedSettings = await refreshed.json();
  assert.equal(updatedSettings.paymentDetails.bookingFee,'Fixture fee');
  assert.equal('private_fixture' in updatedSettings,false);
  console.log('PASS native public settings immediately reads updated fixture and excludes unrelated settings');
  // Public HTML stored in D1 must be reusable, then immediately invalidated by content edits.
  const articlePath='/posts/d1-smoke-post';
  let articleHit=false;
  for(let i=0;i<10;i++){
    const res=await fetch(base+articlePath);
    assert.equal(res.status,200);
    assert.ok((await res.text()).includes('D1 Fixture Article'));
    if(res.headers.get('X-Ruqyah-Cache')==='HIT'){articleHit=true;break}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(articleHit,'Article must reuse shared rendered snapshot');
  run(['d1','execute','ruqyah-healing-db',...args,'--command',"UPDATE posts SET title='Edited D1 Fixture Article' WHERE id='fixture'"]);
  const edited=await fetch(base+articlePath);
  assert.equal(edited.headers.get('X-Ruqyah-Cache'),'MISS');
  assert.ok((await edited.text()).includes('Edited D1 Fixture Article'));
  run(['d1','execute','ruqyah-healing-db',...args,'--command',"UPDATE posts SET published=0 WHERE id='fixture'"]);
  const unpublished=await fetch(base+articlePath,{redirect:'manual'});
  assert.ok([301,302,303,307,308].includes(unpublished.status));
  assert.notEqual(unpublished.headers.get('X-Ruqyah-Cache'),'HIT');
  await unpublished.text();
  run(['d1','execute','ruqyah-healing-db',...args,'--command',"UPDATE posts SET published=1,title='D1 Fixture Article' WHERE id='fixture'"]);
  let warmed=false;
  for(let i=0;i<10;i++){
    const res=await fetch(base+'/');await res.text();
    if(res.headers.get('X-Ruqyah-Cache')==='HIT'){warmed=true;break}
    await new Promise(r=>setTimeout(r,100));
  }
  assert.ok(warmed,'Homepage snapshot refreshes after content edits');
  console.log('PASS shared snapshot HIT, immediate article edit/unpublish invalidation, analytics HIT, cookie and settings bypass');
  const samples = { hit: [], bypass: [] };
  for(let i=0;i<7;i++) {
    for(const mode of ['hit','bypass']) {
      const started=performance.now();
      const res=await fetch(base+'/', mode==='bypass'?{headers:{Cookie:'fixture=1'}}:{});
      await res.arrayBuffer();
      assert.equal(res.status,200);
      if(mode==='hit') assert.equal(res.headers.get('X-Ruqyah-Cache'),'HIT');
      samples[mode].push(performance.now()-started);
    }
  }
  const median = values => Math.round([...values].sort((a,b)=>a-b)[Math.floor(values.length/2)]*100)/100;
  console.log(JSON.stringify({localHomepageWallTimeMs:{cacheHit:median(samples.hit),cacheBypass:median(samples.bypass)},samplesPerGroup:7}));
  const suite=spawnSync(process.execPath,['--test','tests/smoke.test.mjs','tests/diagnosis-categories.test.mjs'],{encoding:'utf8',env:{...cleanEnv,TEST_URL:base},timeout:30000,maxBuffer:1024*1024});
  console.log(suite.stdout?.split('\n').filter(l=>/^ℹ (tests|pass|fail|skipped)/.test(l)).join('\n'));
  assert.equal(suite.status,0,'Existing integration suite');
  console.log('Local Worker D1 runtime smoke PASS; no production resources used.');
  worker.kill('SIGTERM');
  await new Promise(r=>worker.once('exit',r));
  for (const script of ['scripts/seed-courses.mjs','scripts/migrate-posts.mjs','scripts/backfill-content-html.mjs']) {
    const result=spawnSync(process.execPath,[script],{encoding:'utf8',env:{...cleanEnv,RUQYAH_LOCAL_D1_STATE:join(dir,'v3')},timeout:30000,maxBuffer:1024*1024});
    assert.equal(result.status,0,'Local-only maintenance: '+script);
    console.log('PASS '+script);
  }
} finally {
  if(worker && worker.exitCode===null){worker.kill('SIGTERM');await new Promise(r=>worker.once('exit',r))}
  await rm(dir,{recursive:true,force:true});
}
