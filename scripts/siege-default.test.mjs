// SIEGE1: a default game (no siegeVersion) is bit-identical to origin/main before the package. Must run as the first game in its
// process (the sim keeps process-global state) with Math.random stubbed (rival set-up uses it), so the hash below is reproducible.
// 9e4bd2eb0d272549 was taken on origin/main 23a17dd (before SIEGE1): seed 41, size 21, 300 steps of 0.25 s.
import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
let q=12345;Math.random=()=>((q=(Math.imul(q,1664525)+1013904223)>>>0)/4294967296);
const {Game}=await import('../src/game/sim.ts');
test('default game state is bit-identical to origin/main (seeded hash)',{timeout:300000},()=>{
 const g=new Game();g.reset(41,21,{});g.enterIsland();g.state.paused=false;for(let i=0;i<300;i++)g.step(.25);
 assert.equal(g.state.siege,undefined);
 assert.equal(createHash('sha256').update(JSON.stringify(g.state)).digest('hex').slice(0,16),'9e4bd2eb0d272549');
});
