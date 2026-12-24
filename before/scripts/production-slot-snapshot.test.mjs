import test from 'node:test';
import assert from 'node:assert/strict';
import {occupiedProductionSlots,productionSlotSnapshot} from '../src/game/production.ts';

const job=(workplace,phase,resumePhase='working')=>({workplace,phase,resumePhase});
const repair=(workplaceId,phase='working')=>({workplaceId,phase});

test('kitchens and workshops count paid jobs and live repairs across societies',()=>{
 const units=[
  {team:0,hp:10,armorRepair:repair(11)},
  {team:1,hp:3,garmentRepair:repair(12,'traveling')},
  {team:1,hp:0,armorRepair:repair(12)},
  {team:0,hp:4,garmentRepair:repair(11,'paused')},
  {team:0,hp:3,armorRepair:repair(11,'paused')},
 ];
 const projects=[
  ...['collecting','carrying','working','curing','ready'].map(phase=>job(11,phase)),
  ...['stored','unloading','returning','lost','complete'].map(phase=>job(12,phase)),
  ...['working','returning','unloading','carrying','collecting','curing','ready'].map(phase=>job(13,'paused',phase)),
 ];
 const g={state:{units,production:{projects}}};
 const counts=productionSlotSnapshot(g);
 for(const [id,total] of [[11,6],[12,1],[13,5],[14,0]]){
  assert.equal(counts.get(id)??0,total);
  assert.equal(occupiedProductionSlots(g,{id}),total);
 }
});

test('one review scans residents once and new work is visible within the same step',()=>{
 let reads=0;
 const units=Array.from({length:1000},()=>({get hp(){reads++;return 10;}}));
 const g={state:{units,time:9}};
 const first=productionSlotSnapshot(g);
 for(let recipe=0;recipe<6;recipe++)for(let id=1;id<=8;id++)assert.equal(first.get(id)??0,0);
 assert.equal(reads,units.length);
 g.state.production={projects:[job(5,'carrying')]};
 assert.equal(occupiedProductionSlots(g,{id:5}),1);
 assert.equal(productionSlotSnapshot(g).get(5),1);
 assert.equal(first.has(5),false);
 g.state.production.projects[0].phase='returning';
 assert.equal(productionSlotSnapshot(g).has(5),false);
 units[0].garmentRepair=repair(5);
 assert.equal(productionSlotSnapshot(g).get(5),1);
 units[0].garmentRepair.phase='paused';
 assert.equal(occupiedProductionSlots(g,{id:5}),0);
});
