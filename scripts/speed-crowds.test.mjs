import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
test('crowds',()=>{for(const [size,people] of [[2080,300],[2080,1000]])for(const [name,cwd] of [['before','before'],['after','.']]){
 const r=spawnSync('node',['--experimental-strip-types','--no-warnings','--import','./scripts/game-loader.mjs','scripts/speed-pair-child.mjs',String(size),String(people),'240','0'],{cwd,encoding:'utf8',maxBuffer:1e8});
 for(const l of r.stdout.split('\n'))if(l)console.log(l.startsWith('pass {')?'pass {"which":"'+name+'",'+l.slice(6):l);if(r.status)console.log('pass FAILED '+r.stderr.slice(-500).replace(/\n/g,' / '));}});
