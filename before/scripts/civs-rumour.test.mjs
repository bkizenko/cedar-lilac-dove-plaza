// C1 rumours (test civs-rumour): every landing is preceded by a rumour at least one season earlier; nothing lands without one.
import test from 'node:test';import assert from 'node:assert/strict';
import {emptyCivsState,scheduleArrival,dueLandings,consumeArrival,rumourReport,liveRumours,pruneRumours,ARRIVAL_RULES as R,ARRIVAL_KINDS,RUMOUR_SIDES} from '../src/game/civs/index.ts';

test('every landing has a rumour written at least one season before it',()=>{
 for(const seed of [1,2,3,4,5,6]){
  const civs=emptyCivsState(),written=new Map(),landings=[];
  for(let step=0;step<600;step++){
   const time=step*R.seasonSeconds/3; // check three times a season: the season roll must still gate
   for(const d of dueLandings(civs,time)){assert.ok(written.has(d.id),'landing without a rumour');landings.push({id:d.id,at:written.get(d.id),landedAt:time});consumeArrival(civs,d.id);}
   const r=scheduleArrival(civs,{seed,time,freeSlots:2,openLand:.9,coastal:true,exileClaim:true},step%2?3:undefined);if(r){written.set(r.id,r.at);assert.ok(r.lands-r.at>=R.seasonSeconds,'lead time');}
  }
  assert.ok(landings.length>0,`seed ${seed} landed nobody`);
  for(const l of landings)assert.ok(l.landedAt-l.at>=R.seasonSeconds,`seed ${seed}: rumour ${l.at} landing ${l.landedAt}`);
 }
});
test('a rumour is not due before its time, and consuming needs a pending rumour',()=>{
 const civs=emptyCivsState();let r=null;for(let t=0;!r&&t<1e6;t+=R.seasonSeconds)r=scheduleArrival(civs,{seed:4,time:t,freeSlots:1,openLand:1});
 assert.ok(r);assert.deepEqual(dueLandings(civs,r.lands-1),[]);assert.equal(dueLandings(civs,r.lands)[0].id,r.id);assert.equal(consumeArrival(civs,r.id+99),null);assert.equal(civs.arrivals,0);
});
test('the text names the side and the source: a trader when one is in contact, else a lookout',()=>{
 for(const kind of ARRIVAL_KINDS)for(const side of RUMOUR_SIDES){
  const by=rumourReport({id:1,at:0,side,kind,lands:900,heardFrom:2}),look=rumourReport({id:1,at:0,side,kind,lands:900});
  assert.equal(by.source,'trader');assert.equal(look.source,'lookout');assert.match(by.text,/^Traders say/);assert.match(look.text,/^A lookout/);
  const word={n:'north',e:'east',s:'south',w:'west'}[side];assert.ok(by.text.includes(word)&&look.text.includes(word));assert.ok(!by.text.includes('{'));
 }
});
test('live rumours are the written, not-yet-landed ones, oldest first; stale ones are pruned',()=>{
 const civs=emptyCivsState();civs.rumours.push({id:2,at:500,side:'e',kind:'seaRaiders',lands:1500},{id:1,at:100,side:'n',kind:'landSeekers',lands:1000},{id:3,at:900,side:'s',kind:'exiles',lands:1400});
 assert.deepEqual(liveRumours(civs,600).map(r=>r.id),[1,2]);assert.deepEqual(liveRumours(civs,50),[]);assert.deepEqual(liveRumours(civs,1100).map(r=>r.id),[2,3]);
 assert.equal(pruneRumours(civs,1000+1800+1),1);assert.deepEqual(civs.rumours.map(r=>r.id).sort(),[2,3]);
});
