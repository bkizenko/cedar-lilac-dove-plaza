import test from 'node:test';import {spawnSync} from 'node:child_process';import {existsSync} from 'node:fs';
test('wars2',()=>{for(const [env,args] of [[{"TOP": "60"}, "crowd 2080 1000 200 200"], [{"TOP": "60"}, "crowd 1040 5 300 300"]])for(const which of existsSync('before')?['before','now']:['now']){
 const r=spawnSync('node',['--experimental-strip-types','--no-warnings','--import','./scripts/game-loader.mjs','scripts/speed-wars-child.mjs',...args.split(' ')],{cwd:which==='before'?'before':'.',encoding:'utf8',maxBuffer:1e8,env:{...process.env,...env}});
 for(const l of r.stdout.split('\n'))if(l)console.log(l.startsWith('pass {')?'pass {"which":"'+which+'",'+l.slice(6):l);if(r.status)console.log('pass FAILED '+args+' '+r.stderr.slice(-600).replace(/\n/g,' / '));}});
