import test from 'node:test';import assert from 'node:assert/strict';
import {town} from './helpers/future.mjs';import {stormWall,LADDER_WOOD} from '../src/game/wallTop.ts';import {gameSnapshot,validateGameSave} from '../src/game/persistence.ts';
// The player's order. Other peoples choose their own way in (campaign/tactics.ts, siege/): the same ladders are still to be given to them.
for(const [a,b] of [[0,1]])test(`soldiers of ${a} go up a wall of ${b} with ladders in the real game`,()=>{
 const f=town(a,2,10),{g,t}=f,o=f.other(b,f.hall.x+120,f.hall.z,6,2);if(a===0)g.makeHostile(b);else g.makeHostile(a);const x0=o.hall.x-26,walls=[];for(let i=-3;i<=3;i++){const w=o.at('stonewall',-26,i*4);w.build=1;w.hp=w.maxHp;walls.push(w);}g.rebuildWalk();
 const men=Array.from({length:16},(_,i)=>{const u=g.spawnUnit('swordsman',x0-12-(i%4)*1.5,o.hall.z+(i>>2)*1.6-3,a);u.militia=true;return u;});const wood=t.wood;assert.equal(stormWall(g,men,walls[3]),16);assert.equal(wood-t.wood,3*LADDER_WOOD/* one ladder to six men */);validateGameSave(gameSnapshot(g));
 let top=0;for(let i=0;i<900&&top<3;i++){g.state.paused=false;g.step(.05);top=Math.max(top,men.filter(u=>u.wallStand?.top).length);}assert.ok(top>=1,'on top: '+top);assert.deepEqual(g.simulationErrors,[]);
});
