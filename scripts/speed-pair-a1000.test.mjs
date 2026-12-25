import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
// the old and the new game on the same machine, turn about
test('pair a1000',()=>{for(const [name,cwd,top] of [['before','before',30],['after','.',45],['after','.',0],['before','before',0]]){
 const r=spawnSync('node',['--experimental-strip-types','--no-warnings','--import','./scripts/game-loader.mjs','scripts/speed-pair-child.mjs','2080','1000','240',String(top)],{cwd,encoding:'utf8',maxBuffer:1e8});
 for(const l of r.stdout.split('\n'))if(l)console.log(l.startsWith('pass {')?'pass {"which":"'+name+'",'+l.slice(6):l);
 assert.equal(r.status,0,r.stderr.slice(-1500));
}});
