// S2: per-step cost with the settlements hook registered stays inside the section 9 margins:
// mean under 0.02 ms per step; a single hall review under 0.3 ms (median of repeated reviews, after warm-up).
import test from 'node:test';import assert from 'node:assert/strict';
import {tickSettlements,reviewHall} from '../src/game/settlements/runtime.ts';
import {newHallRecord} from '../src/game/settlements/daughter.ts';
import {realmFixture} from './settlements-runtime-fixture.mjs';

export const BUDGET={meanStepMs:.02,reviewMs:.3};
function fourHalls(){
 const f=realmFixture({capResidents:12,farResidents:8}),{g}=f;
 for(const [x,z] of [[0,220],[0,-220],[150,-150]]){const h=g.makeBld('townhall',x,z,0);g.state.buildings.push(h);g.state.communities.push({hall:h.id,team:0,name:'H'+h.id,founded:0,emptySince:null,status:'growing'});
  for(let i=0;i<6;i++){const u=g.spawnUnit('worker',x+i,z+6,0);u.homeHall=h.id;u.order='hold';}g.state.settlements.halls.push(newHallRecord(h.id,'colony',0));}
 g.rebuildWalk();return f;
}
test('mean step cost and single review cost',()=>{
 const{g}=fourHalls(),steps=6000;
 for(let i=0;i<600;i++){g.state.time+=.1;tickSettlements(g);} // warm-up
 const t0=performance.now();for(let i=0;i<steps;i++){g.state.time+=.1;tickSettlements(g);}const mean=(performance.now()-t0)/steps;
 const rec=g.state.settlements.halls[0],times=[];
 for(let i=0;i<41;i++){g.state.time+=.1;const a=performance.now();reviewHall(g,rec);times.push(performance.now()-a);}
 times.sort((a,b)=>a-b);const median=times[20];
 console.log(`settlements budget: mean ${mean.toFixed(4)} ms/step, review median ${median.toFixed(3)} ms`);
 assert.ok(mean<BUDGET.meanStepMs,`mean ${mean} ms`);assert.ok(median<BUDGET.reviewMs,`review ${median} ms`);
});
