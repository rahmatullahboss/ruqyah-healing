import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { neon } from '@neondatabase/serverless';
const dir=process.argv[2];
if(!dir||!/^private-backups\/ruqyah-[\w-]+$/.test(dir))throw new Error('Specify backup directory');
const source=JSON.parse(await readFile(dir+'/rows.json','utf8')).tables;
const cfg={};for(const p of ['.env','.dev.vars']){try{Object.assign(cfg,parseEnv(await readFile(p,'utf8')))}catch(e){if(e.code!=='ENOENT')throw e}}
const url=process.env.DATABASE_URL||cfg.DATABASE_URL;
if(!url)throw new Error('Legacy source not configured');
const db=neon(url);
const names=Object.keys(source);
if(names.some(x=>!/^[a-z_][a-z0-9_]*$/.test(x)))throw new Error('Invalid table name');
const all=await db.query(names.map(t=>"SELECT '"+t+"' AS table_name, coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) AS rows FROM public.\""+t+"\" t").join(' UNION ALL '));
const normalize=v=>v===null||typeof v!=='object'?v:Array.isArray(v)?v.map(normalize):Object.fromEntries(Object.keys(v).sort().map(k=>[k,normalize(v[k])]));
const canonical=rows=>rows.map(x=>JSON.stringify(normalize(x))).sort();
const changes=all.filter(t=>JSON.stringify(canonical(source[t.table_name]))!==JSON.stringify(canonical(t.rows))).map(t=>({table:t.table_name,source:source[t.table_name].length,current:t.rows.length}));
console.log(JSON.stringify({unchanged:changes.length===0,changes,tableCount:all.length,rows:all.reduce((n,t)=>n+t.rows.length,0)}));
if(changes.length)process.exitCode=1;
