// C1 arrival scheduling (test civs-arrival-schedule): no arrival without a free slot or open land; more open land raises the
// rate; the same seed gives the same schedule; kinds follow the world.
import test from 'node:test';import assert from 'node:assert/strict';
import {emptyCivsState,scheduleArrival,arrivalChance,arrivalRoll,planArrival,freeSlots,seasonOf,dueLandings,consumeArrival,ARRIVAL_RULES as R,ARRIVAL_KINDS,ARRIVAL_DEFS,kindWeights} from '../src/game/civs/index.ts';
import {MOTIVE_IDS} from '../src/game/motives/index.ts';

const base=(over={})=>({seed:7,time:0,freeSlots:2,openLand:.8,coastal:true,...over});
/** Runs `seasons` season checks, landing every due rumour at once; returns the rumour times. */
function run(seed,seasons,over={}){
 const civs=emptyCivsState(),made=[];
 for(let s=0;s<seasons;s++){
  const time=s*R.seasonSeconds;
  for(const d of dueLandings(civs,time))consumeArrival(civs,d.id);
  const r=scheduleArrival(civs,base({seed,time,...over}));if(r)made.push({id:r.id,at:r.at,lands:r.lands,kind:r.kind,side:r.side});
 }
 return {made,civs};
}
test('no free slot or too little open land: chance 0 and nothing is ever scheduled',()=>{
 assert.equal(arrivalChance({freeSlots:0,openLand:1}),0);assert.equal(arrivalChance({freeSlots:3,openLand:R.minOpenLand-.01}),0);
 assert.equal(run(1,400,{freeSlots:0}).made.length,0);assert.equal(run(1,400,{openLand:.05}).made.length,0);
 assert.ok(arrivalChance({freeSlots:1,openLand:R.minOpenLand})>0);
});
test('free slots: unfilled indices up to the cap plus dead societies past grace',()=>{
 assert.equal(freeSlots(8,0),0);assert.equal(freeSlots(6,0),2);assert.equal(freeSlots(8,1),1);assert.equal(freeSlots(5,2),5);assert.equal(freeSlots(9,0),0);
});
test('more open land raises the chance and the number of arrivals over many seeds',()=>{
 let prev=-1;for(const o of [.25,.5,.75,1]){const c=arrivalChance({freeSlots:1,openLand:o});assert.ok(c>prev,String(o));prev=c;}
 let low=0,high=0;for(let seed=1;seed<=12;seed++){low+=run(seed,300,{openLand:.25}).made.length;high+=run(seed,300,{openLand:.95}).made.length;}
 assert.ok(high>low*1.5,`low ${low} high ${high}`);assert.ok(low>0);
});
test('the same seed gives the same schedule; other seeds differ; the roll is a pure function',()=>{
 const a=run(11,200).made,b=run(11,200).made,c=run(12,200).made;
 assert.deepEqual(a,b);assert.notDeepEqual(a,c);assert.ok(a.length>3);
 assert.equal(arrivalRoll(5,2,9),arrivalRoll(5,2,9));assert.notEqual(arrivalRoll(5,2,9),arrivalRoll(5,2,10));
 const r=arrivalRoll(5,0,0);assert.ok(r>=0&&r<1);
});
test('one rumour pending at a time; a pending one blocks another until it lands',()=>{
 const civs=emptyCivsState();let first=null,t=0;
 for(;t<2000*R.seasonSeconds&&!first;t+=R.seasonSeconds)first=scheduleArrival(civs,base({time:t,openLand:1}));
 assert.ok(first);
 for(let k=0;k<20;k++)assert.equal(scheduleArrival(civs,base({time:first.at+k,openLand:1})),null);
 assert.equal(civs.rumours.length,1);assert.equal(consumeArrival(civs,first.id),first.id);assert.equal(civs.arrivals,1);assert.equal(consumeArrival(civs,first.id),null);
});
test('kinds and motives come from the design table; coast and claims gate them',()=>{
 for(const k of ARRIVAL_KINDS){const d=ARRIVAL_DEFS[k];assert.ok(d.motives.length&&d.motives.every(m=>MOTIVE_IDS.includes(m)));}
 const inland=Object.fromEntries(kindWeights(base({coastal:false,exileClaim:false})));assert.equal(inland.seaRaiders,0);assert.equal(inland.exiles,0);
 const claim=Object.fromEntries(kindWeights(base({exileClaim:true})));assert.ok(claim.exiles>0);
 const seen=new Set();for(let id=1;id<400;id++){const p=planArrival(base({exileClaim:true,frontierContest:.9,seed:3}),id);seen.add(p.kind);assert.ok(ARRIVAL_DEFS[p.kind].motives.includes(p.motive)||(p.kind==='landSeekers'&&p.motive==='famine'));}
 assert.equal(seen.size,ARRIVAL_KINDS.length);
 for(let id=1;id<200;id++)assert.ok(!['seaRaiders','tradersPost','exiles'].includes(planArrival(base({coastal:false,exileClaim:false,seed:3}),id).kind)||planArrival(base({coastal:false,exileClaim:false,seed:3}),id).kind==='tradersPost');
 assert.equal(seasonOf(R.seasonSeconds*3+1),3);
});
test('a contested frontier draws veterans colonies; famine draws land seekers with the famine motive',()=>{
 const count=(over,kind)=>{let n=0;for(let id=1;id<600;id++)if(planArrival(base({seed:9,...over}),id).kind===kind)n++;return n;};
 assert.ok(count({frontierContest:1},'veteransColony')>count({frontierContest:0},'veteransColony')*1.5);
 let famine=0;for(let id=1;id<200;id++){const p=planArrival(base({seed:9,famine:1}),id);if(p.kind==='landSeekers'&&p.motive==='famine')famine++;}assert.ok(famine>20);
});
