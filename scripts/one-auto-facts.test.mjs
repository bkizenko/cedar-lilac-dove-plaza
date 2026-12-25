// The same facts for every people: what counts as food, what ground costs, how animals are kept.
import test from 'node:test';import assert from 'node:assert/strict';
import {village,bothPeoples} from './one-auto-world.mjs';
import {reserveSeconds} from '../src/game/settlement.ts';
import {reviewAutomaticFoodProcessing} from '../src/game/cerealProcessing.ts';
import {reviewRivalFoodProcessing} from '../src/game/rivalFoodProcessing.ts';
import {pendingSitePreparation,sitePreparationStatus} from '../src/game/sitePreparation.ts';
import {beginHerdTaming,assignHusbandry} from '../src/game/husbandry.ts';
import {herdsHaveRoom} from '../src/game/penGeometry.ts';
bothPeoples(test,'raw grain and fish are no meal until somebody cooks them',team=>{
 const v=village(team),{g,tribe}=v;tribe.food=400;tribe.foodLots={grain:200,fish:200};assert.equal(Math.round(reserveSeconds(g,team)),0);
 tribe.foodLots={provisions:400};assert.ok(reserveSeconds(g,team)>100);
});
bothPeoples(test,'a hungry village with raw fish sends its own cook to its own hearth',team=>{
 const v=village(team),{g,tribe,crew}=v;const hearth=v.put('hearth',6,24);g.rebuildWalk();tribe.food=200;tribe.foodLots={fish:200};tribe.survival={...(tribe.survival??{}),waterLiters:500};tribe.wood=200;
 for(const u of crew){u.x=13;u.z=25+crew.indexOf(u)*.3;}
 if(team!==0)reviewRivalFoodProcessing(g,team);for(let i=0;i<4;i++){reviewAutomaticFoodProcessing(g,team);g.state.time+=6;}
 const p=(g.state.production?.projects??[]).filter(p=>p.team===team);assert.ok(p.length>=1&&p.every(p=>p.workplace===hearth.id),JSON.stringify(crew.map(u=>u.workReason)));
});
bothPeoples(test,'trees on a building site are felled by the people who want to build there',team=>{
 const v=village(team,{wood:300,stone:100}),{g}=v;const tree=v.node('trees','tree',-20,60,6);g.rebuildWalk();
 assert.equal(g.placementIssue('hut',-20,60,team),null);assert.equal(g.placeBuilding('hut',-20,60,team),true);
 const b=g.state.buildings.at(-1);assert.equal(b.type,'hut');assert.equal(pendingSitePreparation(b),true);assert.deepEqual(sitePreparationStatus(g,b).remaining,[tree]);assert.equal(b.build,0);
});
bothPeoples(test,'animals are caught by hand, walked into a fence and kept there',team=>{
 const v=village(team,{people:6}),{g}=v;const pen=v.put('pen',-30,60);g.rebuildWalk();
 const doe={id:g.id(),species:'goat',x:-20,z:50,y:4,hp:20,maxHp:20,facing:0,vx:0,vz:0,wanderT:0,fly:0,scale:1};g.state.wildlife.push(doe);
 const before=v.tribe.food;assert.equal(beginHerdTaming(g,pen.id,v.crew[0].id,'goat',false,doe.id,false,team),true,g.state.banner);assert.ok(v.tribe.food<before,'bait is paid');
 assert.equal(beginHerdTaming(g,pen.id,v.crew[1].id,'goat',false,doe.id,false,team===0?1:0),false,'nobody else may use this pen');
 assert.equal(assignHusbandry(g,pen.id,'care',undefined,undefined,undefined,team===0?1:0),false);
});
test('one people with full pens leaves room for the herds of another',()=>{
 const herd=Array.from({length:96},()=>({team:0}));assert.equal(herdsHaveRoom({livestock:herd},0),false);assert.equal(herdsHaveRoom({livestock:herd},1),true);
});
