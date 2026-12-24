import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {LocalVillage} from '../src/ui/hearth/LocalVillage.tsx';
import {realmFixture} from './settlements-runtime-fixture.mjs';
import {ensurePolicy} from '../src/game/realm/policy.ts';
import {applyEngineCommand,isEngineDispatchCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame,validateGameSave} from '../src/game/persistence.ts';
import {takeFarmTool,depositFarmTool} from '../src/game/farmToolCargo.ts';
import {identifyHandcart,releaseDraftCart,recoverDraftCart} from '../src/game/draftCart.ts';
import {validTownEquipmentRuns} from '../src/game/townEquipment.ts';
function flat(g){g.world.heights.fill(4);g.world.bankTerrain=undefined;g.world.rivers=[];g.world.waterBodies=[];g.world.waterHeights=undefined;g.world.ecology=undefined;g.world.features=[];g.world.biomes=[];g.vision.fill(2);for(const b of g.state.buildings)b.y=4;for(const u of g.state.units)u.y=4;g.rebuildWalk();}
function fixture(){
 const f=realmFixture({request:{realmVersion:1,flowFieldVersion:1},capResidents:5,farResidents:6,charter:'town'}),{g,cap,far,capPeople,farPeople}=f,s=g.state,t=g.tribe(0);
 Object.assign(s,{time:120,nightWork:true,autoWorkEnabled:false,conflict:'quiet',weather:'clear',weatherT:100000,raidT:100000,birthT:100000,visitorTimer:900,speed:16,paused:false});delete s.fullAutonomy;
 Object.assign(t,{food:2500,foodLots:{provisions:2500},wood:0,stone:0,seeds:0});if(t.survival)t.survival.waterLiters=500;
 for(const h of [cap,far])ensurePolicy(s.realm,{kind:'village',hallId:h.id}).allow.build=false;
 for(const u of s.units){u.order='hold';u.jobLock=true;u.node=null;u.selected=false;}
 const actor=farPeople[0],source=capPeople[0],carrier=capPeople[1];Object.assign(actor,{job:'food',profession:'farming',jobLock:false,x:far.x+10,z:far.z+14});
 const bench=g.makeBld('workshop',cap.x+20,cap.z+20,0);s.buildings.push(bench);flat(g);
 return {...f,actor,source,carrier,bench};
}
const qc=(g,actor,site,hall,kind)=>({version:1,kind,makerId:actor.id,workplaceId:site.id,team:0,hallId:hall.id,craftedAt:g.state.time,personal:.75,local:.5});
function tool(f){const{g,cap,source,carrier,bench}=f;
 const q=qc(g,source,bench,cap,'farmTool');source.farmTool='stoneHoe';source.farmToolCondition=.63;source.farmToolQuality=q;
 const spot=g.interactionSpot(carrier,cap);assert.ok(spot);Object.assign(source,spot);Object.assign(carrier,spot);
 const t=takeFarmTool(g,source.id,carrier.id);assert.equal(t.accepted,true,t.reason);
 assert.equal(depositFarmTool(g,carrier.id).accepted,true);return {id:t.toolId,q};
}
function cart(f){const{g,cap,source,bench}=f;
 const q=qc(g,source,bench,cap,'cart');Object.assign(source,{x:cap.x+10,z:cap.z+14,haulage:'cart'});
 const c=identifyHandcart(g,source,q);assert.ok(c);source.hp=0;releaseDraftCart(g,source);return{c,q};
}
const save=g=>{const s=JSON.parse(JSON.stringify(encodeGame(g)));validateGameSave(s);return s;};
const drive=(g,max,pred)=>{const limit=g.state.time+max;while(g.state.time<limit&&!pred()){g.state.paused=false;g.step(1/30);assert.deepEqual(g.simulationErrors,[]);}return pred();};
const cmd=(g,h,equipment,stop=false)=>applyEngineCommand(g,{kind:'town-equipment',hall:h.id,equipment,stop});
const countTools=g=>g.state.units.filter(u=>u.farmTool).length+(g.state.farmToolCargo?.tools.length??0);
test('only actual known spare equipment, a physically present farmer and direct town authority authorize a collection',()=>{
 const f=fixture(),{g,cap,far,actor}=f;assert.equal(isEngineDispatchCommand({kind:'town-equipment',hall:far.id,equipment:'bogus'}),false);
 assert.equal(cmd(g,far,'farmTool').accepted,false);assert.equal(actor.townEquipmentRun,undefined);
 const {id}=tool(f);actor.x=cap.x+10;assert.equal(cmd(g,far,'farmTool').accepted,false);actor.x=far.x+10;
 f.rec().stage='breakaway';assert.equal(cmd(g,far,'farmTool').accepted,false);f.rec().stage='town';
 assert.equal(g.state.farmToolCargo.tools[0].id,id);assert.equal(cmd(g,far,'farmTool').accepted,true);assert.equal(cmd(g,far,'farmTool').accepted,false);
 assert.equal(g.state.farmToolCargo.tools[0].holder.kind,'cache');assert.equal(countTools(g),1);
 const s=save(g);s.state.units.find(u=>u.id===actor.id).townEquipmentRun.assetId=g.state.nextId+1;assert.equal(validTownEquipmentRuns(s.state),false);assert.throws(()=>validateGameSave(s));
});
test('far resident walks to the actual cache then carries the same worn quality farm tool home across strict restores',()=>{
 let f=fixture(),{g,far,cap,actor}=f;const {id,q}=tool(f),actorId=actor.id,farId=far.id,start={x:actor.x,z:actor.z},initialTime=g.state.time;
 assert.equal(cmd(g,far,'farmTool').accepted,true);assert.ok(drive(g,55,()=>Math.hypot(actor.x-start.x,actor.z-start.z)>35),actor.workReason);
 let pos={x:actor.x,z:actor.z};g=decodeGame(save(g));flat(g);actor=g.state.units.find(u=>u.id===actorId);far=g.state.buildings.find(b=>b.id===farId);
 assert.deepEqual({x:actor.x,z:actor.z},pos);assert.equal(actor.townEquipmentRun.phase,'collect');
 assert.ok(drive(g,260,()=>actor.townEquipmentRun?.phase==='return'),JSON.stringify({reason:actor.workReason,x:actor.x,z:actor.z,order:actor.order}));
 assert.equal(actor.farmTool,undefined);assert.equal(actor.farmToolCargoId,id);assert.equal(g.state.farmToolCargo.tools[0].condition,.63);assert.deepEqual(g.state.farmToolCargo.tools[0].quality,q);assert.ok(Math.hypot(actor.x-start.x,actor.z-start.z)>450);
 pos={x:actor.x,z:actor.z};g=decodeGame(save(g));flat(g);actor=g.state.units.find(u=>u.id===actorId);far=g.state.buildings.find(b=>b.id===farId);
 assert.deepEqual({x:actor.x,z:actor.z},pos);assert.equal(actor.farmToolCargoId,id);
 assert.ok(drive(g,270,()=>!actor.townEquipmentRun),JSON.stringify({reason:actor.workReason,x:actor.x,z:actor.z,order:actor.order}));
 assert.equal(actor.farmTool,'stoneHoe');assert.equal(actor.farmToolCondition,.63);assert.deepEqual(actor.farmToolQuality,q);assert.equal(countTools(g),1);assert.equal(actor.farmToolCargoId,undefined);assert.ok(Math.hypot(actor.x-far.x,actor.z-far.z)<15);
 assert.doesNotThrow(()=>save(g));console.log(JSON.stringify({kind:'farmTool',oneWay:Math.hypot(pos.x-start.x,pos.z-start.z),simSeconds:g.state.time-initialTime,actor:actorId,tool:id,condition:actor.farmToolCondition}));
});
test('same recovered quality cart is physically returned to its destination town, not duplicated or fitted remotely',()=>{
 let f=fixture(),{g,far,actor,capPeople}=f;const {c,q}=cart(f),actorId=actor.id,farId=far.id,start={x:actor.x,z:actor.z},t=g.state.time;
 actor.job='wood';assert.equal(cmd(g,far,'cart').accepted,true);
 capPeople[2].jobLock=false;assert.equal(recoverDraftCart(g,capPeople[2].id,c.id).accepted,false);
 assert.ok(drive(g,275,()=>actor.townEquipmentRun?.phase==='return'),JSON.stringify({reason:actor.workReason,x:actor.x,z:actor.z,order:actor.order}));
 assert.deepEqual(actor.cartIdentity,c);assert.equal(g.state.looseDraftCarts.length,0);assert.ok(Math.hypot(actor.x-start.x,actor.z-start.z)>450);
 g=decodeGame(save(g));flat(g);actor=g.state.units.find(u=>u.id===actorId);far=g.state.buildings.find(b=>b.id===farId);assert.deepEqual(actor.cartIdentity,c);
 assert.ok(drive(g,320,()=>!actor.townEquipmentRun),JSON.stringify({reason:actor.workReason,x:actor.x,z:actor.z,order:actor.order}));
 assert.deepEqual(actor.cartIdentity.quality,q);assert.equal(g.state.draftCartLedger.recoveries,1);assert.equal(g.state.units.filter(u=>u.cartIdentity?.id===c.id).length,1);assert.ok(Math.hypot(actor.x-far.x,actor.z-far.z)<15);
 assert.doesNotThrow(()=>save(g));console.log(JSON.stringify({kind:'cart',simSeconds:g.state.time-t,cart:c.id,actor:actorId}));
});
test('cancelling an outbound request leaves the same spare asset at its source; a lost carrier preserves the collected physical item',()=>{
 const f=fixture(),{g,far,actor}=f,{id}=tool(f);
 assert.equal(cmd(g,far,'farmTool').accepted,true);assert.equal(cmd(g,far,'farmTool',true).accepted,true);assert.equal(actor.townEquipmentRun,undefined);assert.equal(g.state.farmToolCargo.tools[0].holder.kind,'cache');
 assert.equal(cmd(g,far,'farmTool').accepted,true);
 assert.ok(drive(g,270,()=>actor.townEquipmentRun?.phase==='return'),actor.workReason);
 const pos={x:actor.x,z:actor.z};actor.hp=0;const s=save(g);const dropped=s.state.farmToolCargo.tools.find(t=>t.id===id);assert.deepEqual(dropped.holder,{kind:'ground',...pos});assert.equal(dropped.condition,.63);assert.equal(s.state.units.find(u=>u.id===actor.id).townEquipmentRun,undefined);
});

test('the same explicit cancel command stops a loaded cart collection without moving or destroying the actual cart',()=>{
 const f=fixture(),{g,far,actor}=f,{c}=cart(f);actor.job='wood';assert.equal(cmd(g,far,'cart').accepted,true);
 assert.ok(drive(g,275,()=>actor.townEquipmentRun?.phase==='return'),actor.workReason);const pos={x:actor.x,z:actor.z};
 assert.equal(cmd(g,far,'cart',true).accepted,true);assert.equal(actor.townEquipmentRun,undefined);assert.deepEqual({x:actor.x,z:actor.z},pos);assert.deepEqual(actor.cartIdentity,c);assert.equal(g.state.looseDraftCarts.length,0);assert.equal(cmd(g,far,'cart',true).accepted,false);assert.doesNotThrow(()=>save(g));
});

test('existing local stores disclose an available collection, and an active resident offers locate and cancel without exposing another town',()=>{
 const f=fixture(),{g,cap,far}=f;const markup=(h,page)=>renderToStaticMarkup(React.createElement(LocalVillage,{engine:{game:g},hallId:h.id,page,onClose:()=>{}}));
 assert.doesNotMatch(markup(far,'stores'),/Spare equipment/);tool(f);const before=markup(far,'stores');assert.match(before,/Spare equipment/);assert.doesNotMatch(before,/Collect spare farm tool/,'optional controls are closed by default');
 assert.equal(cmd(g,far,'farmTool').accepted,true);const active=markup(far,'stores');assert.match(active,/Collecting/);assert.match(active,/>Cancel<\/button>/);assert.doesNotMatch(markup(cap,'stores'),/Collecting/);assert.doesNotMatch(markup(far,'food'),/Spare equipment/);
});
