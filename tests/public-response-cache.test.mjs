import test from 'node:test';
import assert from 'node:assert/strict';
import { publicCacheKey, publicResponseCache, isCacheablePublicResponse } from '../src/lib/public-response-cache.js';
const request = (path='/', init) => new Request('https://ruqyahhealing.com'+path, init);
test('cache keys only for reviewed anonymous public GET routes', () => {
  assert.ok(publicCacheKey(request()));
  assert.notEqual(publicCacheKey(request()).url, publicCacheKey(request('/en/')).url);
  for (const path of ['/admin','/profile','/my-courses','/courses','/appointment','/api/appointments/slots','/api/auth/login','/api/settings/public','/posts/private','/blog?cat=foo','/?utm_source=bar']) assert.equal(publicCacheKey(request(path)),null,path);
  for (const name of ['cookie','authorization','range','if-none-match','cache-control','x-astro-rewrite']) assert.equal(publicCacheKey(request('/',{headers:{[name]:'fixture'}})),null,name);
  assert.ok(publicCacheKey(request('/',{headers:{cookie:'_ga=fixture; _ga_A123=fixture; _fbp=fixture'}})));
  assert.equal(publicCacheKey(request('/',{headers:{cookie:'_ga=fixture; auth_token=fixture'}})),null);
  assert.equal(publicCacheKey(request('/',{method:'POST'})),null);
});
test('reject private, varying, redirect, failed and cookie-setting responses', () => {
  for(const headers of [{'set-cookie':'fixture=1'},{'cache-control':'private'},{'cache-control':'no-store'},{vary:'Cookie'},{vary:'*'},{location:'/login'}]) assert.equal(isCacheablePublicResponse(new Response('fixture',{headers:{'content-type':'text/html',...headers}})),false);
  assert.equal(isCacheablePublicResponse(new Response('fixture',{status:500,headers:{'content-type':'text/html'}})),false);
});
test('cache hit skips rendering, credentialed requests always bypass, outage fails open', async () => {
  const store=new Map(); const tasks=[]; let renders=0;
  const cache={match:async key=>store.get(key.url)?.clone(),put:async(key,res)=>{store.set(key.url,res.clone());await res.text()}};
  const render=async()=>{renders++;return new Response('public fixture',{headers:{'content-type':'text/html'}})};
  const run=(req,c=cache)=>publicResponseCache(req,render,c,p=>tasks.push(p));
  const miss=await run(request()); assert.equal(miss.headers.get('X-Ruqyah-Cache'),'MISS');await miss.text();
  await Promise.all(tasks);
  const hit=await run(request());assert.equal(hit.headers.get('X-Ruqyah-Cache'),'HIT'); assert.equal(hit.headers.get('Cache-Control'),'private, no-store'); assert.equal(await hit.text(),'public fixture');assert.equal(renders,1);
  await run(request('/',{headers:{cookie:'fixture=1'}}));assert.equal(renders,2);
  await run(request('/en/'),{match:async()=>{throw Error('unavailable')},put:async()=>{throw Error('unavailable')}}); await Promise.all(tasks);assert.equal(renders,3);
});
