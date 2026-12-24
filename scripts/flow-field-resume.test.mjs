import test from 'node:test';
import assert from 'node:assert/strict';
import {FLOW_FIELD_RULES, flowFieldStats, flowPath, setFlowFieldsEnabled} from '../src/game/flowFields.ts';
import {mulberry32} from '../src/game/rng.ts';

function owner(){
 const o={};
 setFlowFieldsEnabled(o,true);
 return o;
}
function heat(route,start){
 for(let i=1;i<FLOW_FIELD_RULES.hotRequests;i++)assert.equal(route(start),null);
 return route(start);
}

test('short searches resume across owners, ties, slope costs and previously blocked origins',()=>{
 const random=mulberry32(325),width=93,goal=46*width+46;
 const cases=[false,true].map(graded=>{
  const grid=Uint8Array.from({length:width*width},()=>random()>.12?1:0);
  const slope=graded?Uint8Array.from(grid,()=>1+Math.floor(random()*4)):undefined;
  grid[0]=0;grid[goal]=grid[goal+1]=1;
  const route=o=>start=>flowPath(o,grid,width,start,goal,1,slope);
  const partial=route(owner()),full=route(owner());
  // A blocked origin never settles, so this search empties its queue.
  heat(full,0);
  assert.deepEqual(heat(partial,goal+1),[goal]);
  return {partial,full,grid};
 });
 for(let r=2;r<=45;r++)for(const {partial,full,grid} of cases){
  for(const start of [goal-r*width,goal+r,goal+r*(width-1),goal-r*(width+1)]){
   if(grid[start])assert.deepEqual(partial(start),full(start));
  }
 }
 for(const {partial,full} of cases)assert.deepEqual(partial(0),full(0));
});

test('the expansion limit spans all requests and a capped field still serves the explored area',()=>{
 const width=520,grid=new Uint8Array(width**2).fill(1),goal=260*width+260,o=owner();
 const route=start=>flowPath(o,grid,width,start,goal,1);
 assert.deepEqual(heat(route,goal+1),[goal]);
 for(let i=2;i<160;i+=5)assert.equal(route(goal+i)?.length,i);
 for(let i=0;i<4;i++)assert.equal(route(0),null);
 assert.deepEqual(route(goal-width),[goal]);
 assert.equal(flowFieldStats(o).built,1);
});

test('a partially explored field survives eviction and drops its frontier on navigation changes',()=>{
 const width=90,goal=40*width+40,grid=new Uint8Array(width**2).fill(1),o=owner();
 const route=(target,revision=1)=>start=>flowPath(o,grid,width,start,target,revision);
 heat(route(goal),goal+1);
 for(let i=1;i<=FLOW_FIELD_RULES.maxFields;i++)heat(route(goal+i*width),goal+i*width+1);
 const path=route(goal)(goal+25);
 assert.equal(path?.length,25);
 assert.equal(flowFieldStats(o).reused,1);
 grid[goal+1]=0;
 const rerouted=heat(route(goal,2),goal+25);
 assert.ok(rerouted?.length);
 assert.ok(!rerouted.includes(goal+1));
 assert.equal(flowFieldStats(o).reused,1);
});
