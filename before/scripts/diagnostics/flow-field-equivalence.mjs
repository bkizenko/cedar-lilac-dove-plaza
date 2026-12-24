// Exact-route parity against the previous source, including partial fields and
// nav revisions. Run with the same loader and separate source worktrees.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const [base,candidate]=process.argv.slice(2);
if(!candidate)throw Error('usage: flow-field-equivalence.mjs BASE_SOURCE CANDIDATE_SOURCE');
const api=await Promise.all([base,candidate].map(p=>import(pathToFileURL(resolve(p,'src/game/flowFields.ts')).href)));
let seed=82735;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let comparisons=0,cases=0;
function run(w,h,blocked,weighted,goals,requests){
 const grid=Uint8Array.from({length:w*h},()=>rnd()<blocked?0:1);
 const slope=weighted?Uint8Array.from(grid,()=>Math.floor(rnd()*5)):undefined;
 const owners=api.map(m=>{const o={};m.setFlowFieldsEnabled(o,true);return o});
 for(let revision=1;revision<=2;revision++){
  if(revision===2){for(let i=0;i<Math.min(grid.length,30);i++)grid[Math.floor(rnd()*grid.length)]^=1;}
  for(const [x,z] of [...goals,...goals.slice(0,3)]){
   const goal=z*w+x;grid[goal]=1;
   for(let i=0;i<requests;i++){
    // Varied starts include blocked tiles, edges, and starts well beyond a
    // clipped field's closed set, so null fallback and tied paths are tested.
    const start=i%11===0?0:i%13===0?w*h-1:Math.floor(rnd()*grid.length);
    const paths=api.map((m,n)=>m.flowPath(owners[n],grid,w,start,goal,revision,slope));
    assert.deepEqual(paths[1],paths[0],`${w}×${h} ${weighted} goal ${goal} start ${start} rev ${revision}`);comparisons++;
   }
  }
  const stats=api.map((m,i)=>{const {buildMs,reused,...counts}=m.flowFieldStats(owners[i]);return counts});
  assert.deepEqual(stats[1],stats[0]);assert.ok(stats[0].built>0);cases++;
 }
}
run(23,17,.2,true,[[0,0],[22,16],[11,8],[0,16],[22,0]],28);
run(1,37,.12,true,[[0,0],[0,36],[0,21]],24);
run(37,1,.12,false,[[0,0],[36,0],[21,0]],24);
run(80,61,.13,false,Array.from({length:12},(_,i)=>[4+i*6,4+i*4]),20);
run(520,520,0,true,[[260,260],[0,0]],42);
console.log(JSON.stringify({cases,comparisons,result:'PASS exact paths, stats and null fallbacks'}));
