import test from 'node:test';
import assert from 'node:assert/strict';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {townMaterialMovement,townResourceDestination,TOWN_RESOURCE_RULES} from '../src/game/townResourceDelivery.ts';
import {settlementEconomy} from '../src/game/settlements/economy.ts';
import {ensurePolicy} from '../src/game/realm/policy.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
function flat(g){g.world.heights.fill(4);g.world.bankTerrain=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;g.world.ecology=undefined;g.world.features=[];g.world.biomes=[];g.vision.fill(2);for(const b of g.state.buildings)b.y=4;for(const u of g.state.units)u.y=4;g.rebuildWalk();}
function fixture(){
 const f=realmFixture({request:{realmVersion:1,flowFieldVersion:1},capResidents:5,farResidents:6,charter:'town'}),{g,cap,far,farPeople}=f,s=g.state,t=g.tribe(0);
 Object.assign(s,{time:120,autoWorkEnabled:false,conflict:'quiet',weather:'clear',weatherT:100000,raidT:100000,birthT:100000,visitorTimer:900,speed:16,paused:false});delete s.fullAutonomy;
 Object.assign(t,{food:1600,foodLots:{provisions:1600},wood:0,stone:0,seeds:0});if(t.survival)t.survival.waterLiters=500;
 for(const h of [cap,far])ensurePolicy(s.realm,{kind:'village',hallId:h.id}).allow.build=false;
 for(const u of s.units){u.order='hold';u.jobLock=true;u.node=null;}
 const actor=farPeople[0];Object.assign(actor,{order:'return',job:'wood',jobLock:false,carryType:'wood',carry:10,node:null,x:far.x+10,z:far.z+14});
 const target=g.makeBld('hut',cap.x+20,cap.z+20,0);target.build=0;target.plannedCost={wood:80,stone:0,food:0,copper:0,iron:0,seeds:0};s.buildings.push(target);flat(g);
 return {...f,actor,target};
}
const clear=u=>delete u.townResourceDelivery;
const save=g=>{const v=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(v);return v;};
const drive=(g,max,pred)=>{const limit=g.state.time+max;while(g.state.time<limit&&!pred()){g.state.paused=false;g.step(1/30);assert.deepEqual(g.simulationErrors,[]);}return pred();};
test('paper residents, active guards, local unpaid construction and famine cannot authorize a fresh optional material export',()=>{
 const {g,cap,far,actor,farPeople}=fixture();
 for(const u of farPeople.slice(3)){u.x=cap.x+8;u.z=cap.z+15;}
 assert.equal(townResourceDestination(g,actor),undefined);assert.equal(actor.carry,10);assert.equal(g.tribe(0).wood,0);
 farPeople[3].x=far.x;farPeople[3].z=far.z+20;farPeople[3].standingGuard=true;clear(actor);
 assert.equal(townResourceDestination(g,actor),undefined);farPeople[3].standingGuard=false;
 const own=g.makeBld('hut',far.x-25,far.z+20,0);own.build=0;own.plannedCost={wood:30,stone:0,food:0,copper:0,iron:0,seeds:0};g.state.buildings.push(own);flat(g);clear(actor);
 assert.equal(townResourceDestination(g,actor),undefined);own.planPaused=true;clear(actor);
 const t=g.tribe(0);t.food=t.foodLots.provisions=0;
 assert.equal(townResourceDestination(g,actor),undefined);t.food=t.foodLots.provisions=1600;clear(actor);
 actor.jobLock=true;assert.equal(townResourceDestination(g,actor),undefined);actor.jobLock=false;clear(actor);
 assert.equal(townResourceDestination(g,actor)?.drop.id,cap.id);
 assert.equal(actor.carry,10);assert.equal(t.wood,0);assert.equal(townMaterialMovement(g,far).outTransit.wood,10);
});
test('actual source resident walks a finite wood load to another town, reloads midjourney, credits receipt once and goes home',()=>{
 let {g,cap,far,actor}=fixture();const id=actor.id,sourceId=far.id,destId=cap.id,start={x:actor.x,z:actor.z};
 assert.equal(townResourceDestination(g,actor)?.drop.id,cap.id);
 assert.equal(townMaterialMovement(g,cap).inTransit.wood,10);assert.equal(townMaterialMovement(g,cap).received.wood,0);assert.equal(g.tribe(0).wood,0);
 assert.ok(drive(g,45,()=>Math.hypot(actor.x-start.x,actor.z-start.z)>40),actor.workReason);
 const before={x:actor.x,z:actor.z};g=decodeGame(save(g));flat(g);actor=g.state.units.find(u=>u.id===id);far=g.state.buildings.find(b=>b.id===sourceId);cap=g.state.buildings.find(b=>b.id===destId);
 assert.deepEqual({x:actor.x,z:actor.z},before);assert.equal(actor.carry,10);assert.equal(actor.townResourceDelivery.from,sourceId);assert.equal(actor.townResourceDelivery.to,destId);
 assert.equal(settlementEconomy(g,cap.id).materialMovement.inTransit.wood,10);
 assert.ok(drive(g,240,()=>townMaterialMovement(g,cap).received.wood===10),JSON.stringify({reason:actor.workReason,order:actor.order,x:actor.x,z:actor.z,carry:actor.carry}));
 assert.equal(actor.carry,0);assert.equal(g.tribe(0).wood,10);assert.equal(townMaterialMovement(g,far).sent.wood,10);assert.equal(townMaterialMovement(g,cap).inTransit.wood,0);
 assert.equal(actor.order,'move');assert.equal(actor.workReason,'Returning to the source town after material delivery');
 const receipts=g.state.simulationEvents.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===id);
 assert.equal(receipts.length,1);
 assert.equal(receipts[0].storeId,destId);
 assert.equal(receipts[0].amount,10);
 assert.equal(receipts[0].resource,'wood');
 assert.equal(actor.homeHall,sourceId);
 console.log(JSON.stringify({shipment:receipts[0],homeHall:actor.homeHall}));
 assert.ok(Math.hypot(actor.x-start.x,actor.z-start.z)>TOWN_RESOURCE_RULES.maxRange*.5);save(g);
 const snapshot=JSON.stringify(encodeGame(g));for(let i=0;i<10;i++)townMaterialMovement(g,cap);assert.equal(JSON.stringify(encodeGame(g)),snapshot);
 console.log(JSON.stringify({physicalDistance:Math.hypot(actor.x-start.x,actor.z-start.z),arrivalTime:g.state.time,actor:id,source:sourceId,destination:destId,arrivedWood:townMaterialMovement(g,cap).received.wood}));
});
