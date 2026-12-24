import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {beginProduction,productionAI,productionIssue} from '../src/game/production.ts';
import {decodeGame,encodeGame} from '../src/game/persistence.ts';
import {breadCapacity} from '../src/game/foodCapacity.ts';
import {foodInventory} from '../src/game/pantry.ts';

function setup(){
 const {g,cap,far,capPeople}=realmFixture({request:{realmVersion:1},charter:'town'});
 g.vision.fill(2);g.state.autoWorkEnabled=false;g.state.time=60;
 Object.assign(g.tribe(0),{food:200,foodLots:{provisions:200},wood:50,items:{flour:4}});
 g.tribe(0).survival??={};g.tribe(0).survival.waterLiters=50;
 const oven=g.makeBld('oven',cap.x+12,cap.z+14,0);g.state.buildings.push(oven);g.rebuildWalk();
 assert.ok(breadCapacity(g,0,[oven]).baking>0);
 const u=capPeople[0],spot=g.interactionSpot(u,cap);Object.assign(u,spot,{order:'hold'});
 assert.ok(applyEngineCommand(g,{kind:'town-export',from:cap.id,to:far.id,good:'bread'}).accepted);
 assert.ok(beginProduction(g,'bakeBreadOven',oven.id,u.id),productionIssue(g,'bakeBreadOven',oven.id,u.id));
 const p=g.state.production.projects.at(-1);
 return {g,cap,far,oven,u,p};
}
function advance(g,u,p,stop){
 for(let i=0;i<8000&&!stop();i++){
  if(p.phase==='complete')break;
  g.state.time+=.2;g.navBudget=40;productionAI(g,u,.2);
  if(p.phase!=='complete')assert.equal(foodInventory(g.tribe(0)).bread,0,'nothing enters the pantry while cargo travels');
 }
 assert.ok(stop(),JSON.stringify({phase:p.phase,reason:u.workReason,blocked:p.blockedReason,x:u.x,z:u.z}));
}
function midTrip(){
 const {g,cap,far,u,p}=setup();
 advance(g,u,p,()=>p.phase==='returning'&&Math.hypot(u.x-cap.x,u.z-cap.z)>30);
 assert.match(u.workReason,/Delivering 4 bread/);assert.equal(cap.townTrade.delivered,0);
 const data=encodeGame(g),ids={cap:cap.id,far:far.id,maker:u.id,project:p.id};
 return {data,ids};
}
let saved;
function restore(){
 saved??=midTrip();const {data,ids}=saved,g=decodeGame(structuredClone(data));
 const cap=g.state.buildings.find(b=>b.id===ids.cap),far=g.state.buildings.find(b=>b.id===ids.far),u=g.state.units.find(u=>u.id===ids.maker),p=g.state.production.projects.find(p=>p.id===ids.project);
 return {g,cap,far,u,p};
}
const nourishment=b=>b.localFoodFlow?.buckets.reduce((n,x)=>n+x.nourishment,0)??0;
test('physical bread export saves mid-trip, credits destination once and preserves shared food',()=>{
 const {g,cap,far,u,p}=restore();const before=g.tribe(0).food;
 assert.equal(nourishment(cap),0);assert.equal(nourishment(far),0);
 advance(g,u,p,()=>p.phase==='complete');assert.ok(g.buildingWorkReached(u,far));
 assert.equal(cap.townTrade.delivered,4);assert.equal(g.tribe(0).food,before+4);assert.equal(foodInventory(g.tribe(0)).bread,4);
 assert.equal(nourishment(cap),0);assert.equal(nourishment(far),5.2);
 const loaded=decodeGame(encodeGame(g)),a=loaded.state.buildings.find(b=>b.id===cap.id);assert.equal(a.townTrade.delivered,4);
 assert.equal(productionAI(loaded,loaded.state.units.find(v=>v.id===u.id),.2),false);assert.equal(foodInventory(loaded.tribe(0)).bread,4);
});
test('lost recipient returns the same bread to a local drop without export credit',()=>{
 const {g,cap,far,u,p}=restore();far.hp=0;g.rebuildWalk();
 advance(g,u,p,()=>p.phase==='complete');assert.equal(cap.townTrade.delivered,0);
 assert.equal(foodInventory(g.tribe(0)).bread,4);assert.equal(nourishment(cap),5.2);assert.equal(nourishment(far),0);
});
