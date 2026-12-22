import test from 'node:test';
import assert from 'node:assert/strict';
import {flowPath,flowFieldStats,resetFlowFields,setFlowFieldsEnabled,FLOW_FIELD_RULES} from '../src/game/flowFields.ts';
const w=40,grid=()=>new Uint8Array(w*w).fill(1),owner=()=>{const o={};setFlowFieldsEnabled(o,true);return o};
const route=(o,g,goal,rev=1,slope)=>flowPath(o,g,w,w+1,goal,rev,slope);
function hot(o,g,goal,rev=1,slope){let result;for(let i=0;i<FLOW_FIELD_RULES.hotRequests;i++)result=route(o,g,goal,rev,slope);return result;}
function evict(o,g,rev=1,slope){for(let i=0;i<FLOW_FIELD_RULES.maxFields;i++)hot(o,g,300+i,rev,slope);}
test('hot rebuild after LRU eviction reuses a pure distance array and the exact path',()=>{
 const o=owner(),g=grid(),goal=1199;
 const before=hot(o,g,goal);assert.ok(before?.length);evict(o,g);
 assert.equal(flowFieldStats(o).evicted,1);
 assert.deepEqual(route(o,g,goal),before);
 assert.equal(flowFieldStats(o).built,10);assert.equal(flowFieldStats(o).reused,1);
 assert.equal(route(o,g,goal,2),null,'revision still starts cold');
 assert.deepEqual(hot(o,g,goal,2),before);
 assert.equal(flowFieldStats(o).reused,1,'revision clears memo');resetFlowFields(o);assert.equal(flowFieldStats(o).reused,0);
});
test('evicted memo refuses even in-place walk or slope byte changes',()=>{
 for(const change of ['walk','slope']){
  const o=owner(),g=grid(),slope=new Uint8Array(g.length).fill(1),goal=1199;
  const before=hot(o,g,goal,1,slope);evict(o,g,1,slope);
  if(change==='walk')g[before[0]]=0;else slope[before[0]]=4;
  const fresh=hot(owner(),g,goal,1,slope);
  assert.deepEqual(route(o,g,goal,1,slope),fresh);
  assert.equal(flowFieldStats(o).reused,0);
 }
});
test('memo retains only bounded recent entries, not every evicted field',()=>{
 const o=owner(),g=grid(),goal=1199;hot(o,g,goal);
 for(let i=0;i<FLOW_FIELD_RULES.memoEntries;i++)hot(o,g,300+i);
 route(o,g,goal);assert.equal(flowFieldStats(o).reused,0,'old entry dropped');
});
