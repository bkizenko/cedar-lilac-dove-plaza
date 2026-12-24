// One Auto: everybody sews, dresses, hunts for hides and feels the cold by the same rules.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';
import {tickAutoClothing,unclothed,garmentsToSew,autoClothingWanted} from '../src/game/autoClothing.ts';
import {hideHunt} from '../src/game/hideClothing.ts';import {hideHuntBoost} from '../src/game/clothingDemand.ts';
import {exposureHarm} from '../src/game/difficulty.ts';import {yearSeconds} from '../src/game/settlement.ts';import {seenNow} from '../src/game/autoKnown.ts';
const atStore=v=>{for(const u of v.crew){const s=v.g.interactionSpot(u,v.store);u.x=s.x;u.z=s.z;}};
const live=(g,team)=>(g.state.production?.projects||[]).filter(p=>p.team===team&&/^sew/.test(p.recipe)&&!['complete','lost'].includes(p.phase));
bothPeoples(test,'a pair of hides in store is sewn at once',team=>{
 const v=village(team,{people:4}),{g}=v;v.put('tailor',0,-20);g.rebuildWalk();atStore(v);if(team===0)g.state.keepWardrobe=true;v.tribe.items={rawHide:4};
 assert.equal(unclothed(g,team),4);assert.ok(garmentsToSew(g,team)>=4);tickAutoClothing(g,team);assert.equal(live(g,team).length,2);
});
bothPeoples(test,'finished clothes are put on by the bare people at the stores',team=>{
 const v=village(team,{people:5}),{g,crew}=v;atStore(v);if(team===0)g.state.keepWardrobe=true;v.tribe.items={skinClothes:9};tickAutoClothing(g,team);
 assert.equal(crew.filter(u=>u.garment?.item==='skinClothes').length,5);assert.equal(v.tribe.items.skinClothes,4);
});
bothPeoples(test,'in the cold a bare hand far from the stores is walked there',team=>{
 const v=village(team,{people:1}),{g,crew:[u]}=v;if(team===0)g.state.keepWardrobe=true;u.x=-60;u.z=40;v.tribe.items={skinClothes:3};g.state.time=yearSeconds(g)*.85;
 tickAutoClothing(g,team);assert.equal(u.order,'move');assert.match(u.workReason,/stores for clothing/);
});
bothPeoples(test,'a bare village wants a sewing shelter and goes after hides it can see',team=>{
 const v=village(team),{g,crew}=v;v.put('hearth',-14,30);g.rebuildWalk();v.tribe.items={rawHide:4};assert.equal(autoClothingWanted(g,team),true);
 v.tribe.items={};assert.ok(hideHuntBoost(g,team)>0);
 const deer={id:g.id(),species:'deer',x:-20,z:26,y:4,vx:0,vz:0,hp:30,maxHp:30,wanderT:600};g.state.wildlife=[deer];if(team===0)g.vision.fill(2);assert.equal(seenNow(g,team,deer.x,deer.z),true);
 const r=hideHunt(g,true,team);assert.equal(r.accepted,true,r.reason);assert.equal(crew.filter(u=>u.node===deer).length,1);
});
test('the cold bites every people as hard as the difficulty says; raiders feel plain cold',()=>{
 const {g}=village(1);for(const d of ['easy','normal','hard','apocalypse']){g.state.difficulty=d;assert.equal(exposureHarm(g,1),exposureHarm(g,0));}
 assert.equal(exposureHarm(g,3),1);
});
test('Auto off: the player is left alone, another people is not',()=>{
 const v=village(0,{people:3,auto:false});atStore(v);v.tribe.items={skinClothes:5};tickAutoClothing(v.g,0);assert.equal(v.crew.some(u=>u.garment),false);
});
