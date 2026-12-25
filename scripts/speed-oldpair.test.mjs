import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
test('old pair',()=>{for(const name of ['big','mid'])for(const [which,cwd,top] of [['before','before',60],['after','.',70],['after','.',1],['before','before',1]]){
 const r=spawnSync('node',['--experimental-strip-types','--no-warnings','--import','./scripts/game-loader.mjs','scripts/speed-oldpair-child.mjs',name,String(top)],{cwd,encoding:'utf8',maxBuffer:1e8});
 for(const l of r.stdout.split('\n'))if(l)console.log(l.startsWith('pass {')?'pass {"which":"'+which+'",'+l.slice(6):l);
 if(r.status!==0)console.log('pass FAILED '+name+' '+which+' '+r.stderr.slice(-600).replace(/\n/g,' / '));}});
