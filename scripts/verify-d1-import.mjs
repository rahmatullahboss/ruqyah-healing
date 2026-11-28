import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const dir = process.argv[2];
if (!dir || !/^private-backups\/ruqyah-[\w-]+$/.test(dir)) throw new Error('Specify a private backup directory');
const expected = JSON.parse(await readFile(dir+'/d1-expected.json','utf8'));
const canonical = row => JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b))));
const counts = {};
for(const [name,rows] of Object.entries(expected)) {
  if(!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('Invalid table name');
  const r=spawnSync('node',['node_modules/wrangler/bin/wrangler.js','d1','execute','ruqyah-healing-db','--remote','--json','--command=SELECT * FROM "'+name+'"'],{encoding:'utf8',maxBuffer:8*1024*1024});
  if(r.status!==0) throw new Error('Remote verification query failed: '+name);
  const data=JSON.parse(r.stdout);
  const actual=data.flatMap(x=>x.results||[]);
  const a=actual.map(canonical).sort(),b=rows.map(canonical).sort();
  if(JSON.stringify(a)!==JSON.stringify(b)) throw new Error('Remote parity mismatch: '+name);
  counts[name]=actual.length;
}
console.log(JSON.stringify({tables:Object.keys(counts).length,rows:Object.values(counts).reduce((a,b)=>a+b,0),fullRowParity:true}));
