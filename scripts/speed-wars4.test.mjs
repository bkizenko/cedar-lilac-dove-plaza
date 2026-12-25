import test from 'node:test';import {spawnSync} from 'node:child_process';import {existsSync} from 'node:fs';
test('wars4',()=>{for(const [env,args] of [[{"TOP": "40", "DEAR": "10"}, "big late 5 400"], [{"TOP": "40", "DEAR": "8"}, "big town 5 400"]])for(const which of existsSync('before')?['before','now']:['now']){
 const r=spawnSync('node',['--experimental-strip-types','--no-warnings','--import','./scripts/game-loader.mjs','scripts/speed-wars-child.mjs',...args.split(' ')],{cwd:which==='before'?'before':'.',encoding:'utf8',maxBuffer:1e8,env:{...process.env,...env}});
 for(const l of r.stdout.split('\n'))if(l)console.log(l.startsWith('pass {')?'pass {"which":"'+which+'",'+l.slice(6):l);if(r.status)console.log('pass FAILED '+args+' '+r.stderr.slice(-600).replace(/\n/g,' / '));}});
