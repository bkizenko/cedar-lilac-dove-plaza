import test from 'node:test';
import assert from 'node:assert/strict';
import {ageFixture,run} from './helpers/age-buildings.mjs';
import {armFromStock} from '../src/game/armingCall.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {canReturnAfterDefense} from '../src/game/demobilization.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {assignGuardDuty,dutyOf} from '../src/game/guardDuty.ts';
import {beginLivestockEscort} from '../src/game/husbandry.ts';
import {UNITS} from '../src/game/constants.ts';
import {mulberry32} from '../src/game/rng.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {sendAtTown} from '../src/game/townWar.ts';
import {orderOf} from '../src/game/standingOrder.ts';

function ground(g){
 g.world.heights.fill(4);
 g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterfalls=[];
 g.world.waterHeights=undefined;g.world.ecology=undefined;
 for(const obj of [...g.state.units,...g.state.buildings])obj.y=4;
 g.rebuildWalk();
 g.vision.fill(2);
}
function strict(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 const restored=decodeGame(raw);
 ground(restored);
 restored.state.paused=false;
 return restored;
}
function cattleRaid(t,{fromLockedJob=false,paid=false,priorJob='wood'}={}){
 const old=Math.random;
 Math.random=mulberry32(7291);
 t.after(()=>{Math.random=old;});
 let {g,people:[raider],hall}=ageFixture(0,1,paid?1:3);
 enableCombatDoctrine(g);
 g.state.contacts=[1,2,3];g.state.nightWork=true;g.state.livestock=[];g.revealMap=true;
 const rival=g.makeBld('townhall',100,40,1),pen=g.makeBld('pen',50,48,1);
 g.state.buildings.push(rival,pen);
 const resident=g.spawnUnit('worker',108,56,1);
 resident.order='hold';resident.jobLock=true;resident.homeHall=rival.id;
 Object.assign(g.tribe(1),{alive:true,food:3000,foodLots:{provisions:3000}});
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0,wood:0});
 const guard=g.spawnUnit('spearman',-16,38,0);
 guard.order='hold';
 const cow={id:g.id(),species:'cattle',team:1,pen:pen.id,x:pen.x,y:4,z:pen.z,
  facing:0,vx:0,vz:0,wanderT:0,fly:0,scale:1,hp:60,maxHp:60,sex:'female',
  born:0,tamedAt:0,hunger:0,milk:0,pregnancy:0};
 g.state.livestock.push(cow);
 g.state.trees=[{id:g.id(),kind:'tree',x:-12,y:4,z:34,amount:500,maxAmt:500,regenT:0,rich:1,scale:1}];
 ground(g);
 assert.equal(assignGuardDuty(g,guard.id,'post',guard.x,guard.z).accepted,true);
 if(fromLockedJob){
  g.clearSelect();g.selectEntity(raider);g.assignJob(priorJob);
  assert.equal(raider.job,priorJob);assert.equal(raider.jobLock,true);
  g.callToArms();
  run(g,70,()=>raider.militia);
  assert.equal(raider.called?.job,priorJob);assert.equal(raider.called?.jobLock,true);
 }else if(paid){
  const barracks=g.makeBld('barracks',12,52,0);
  g.state.buildings.push(barracks);g.rebuildWalk();
  g.tribe(0).wood=6;g.tribe(0).spears=0;
  const command=applyEngineCommand(g,{kind:'train-unit',unitType:'spearman',buildingId:barracks.id});
  assert.equal(command.accepted,true,command.reason);
  run(g,60,()=>raider.militia&&barracks.queue.length===0);
  assert.equal(raider.type,'worker');assert.equal(raider.range,UNITS.spearman.range);
  assert.equal(g.tribe(0).wood,0);
 }else assert.equal(armFromStock(g,raider),true);
 assert.equal(g.tribe(0).spears,0);
 const actor=raider.id;
 g.clearSelect();g.selectEntity(raider);
 assert.equal(sendAtTown(g,rival.id,'raid').accepted,true);
 run(g,110,()=>cow.ledBy===actor);
 assert.equal(raider.rustling,cow.id);
 assert.ok(Math.hypot(hall.x-raider.x,hall.z-raider.z)>25);
 g=strict(g);
 return {g,actor,animal:cow.id,hall:hall.id,guard:guard.id};
}

for(const [mode,withAlarm,legacy] of [['after Continue',false,false],['through a renewed horn',true,false],['from an earlier standing-raid save',false,true]])test(`a completed cattle raid returns the borrowed weapon and restores the locked civilian job ${mode}`,t=>{
 let {g,actor,animal,hall,guard}=cattleRaid(t,{fromLockedJob:true});
 let raider=g.state.units.find(u=>u.id===actor);
 const cow=g.state.livestock.find(a=>a.id===animal);
 run(g,120,()=>raider.carryType==='food'&&raider.carry>0);
 assert.equal(cow.hp,0);
 const meat=raider.carry;
 assert.equal(meat,60);
 if(legacy){
  // Shape written by the first standing-order build after pickup.
  const rival=g.state.buildings.find(b=>b.type==='townhall'&&b.team===1);
  raider.bidden={goal:'raid',team:1,x:rival.x,z:rival.z,hall:rival.id,war:1};
  delete raider.returnAfterCombat;
 }
 let enemyId;
 if(withAlarm){
  g.clearSelect();
  const enemy=g.spawnUnit('spearman',raider.x,raider.z-2.5,3);
  enemy.order='attack';enemy.target=raider;enemyId=enemy.id;
  g.tribe(3).alive=true;
  const horn=applyEngineCommand(g,{kind:'defense-horn',hall});
  assert.equal(horn.accepted,true,horn.reason);
  assert.equal(raider.target,enemy);
  assert.equal(raider.emergency?.job,'wood');
  assert.equal(raider.returnAfterCombat,true);
 }
 g=strict(g);
 raider=g.state.units.find(u=>u.id===actor);
 assert.equal(raider.carry,meat);
 assert.equal(g.tribe(0).spears,0);
 const kitReturns=[];
 g.observeDefenseKit=(action,u,store)=>{if(action==='return')kitReturns.push({actor:u.id,store:store.id});};
 if(withAlarm){
  assert.equal(raider.target?.id,enemyId);
  const enemy=g.state.units.find(u=>u.id===enemyId);
  const health=enemy.hp;
  run(g,12,()=>enemy.hp<health);
  assert.deepEqual(kitReturns,[],'the renewed threat delays the physical return');
  assert.equal(g.tribe(0).spears,0);
  enemy.hp=0;
 }
 run(g,120,()=>!raider.militia);
 assert.equal(raider.reserve,undefined,'a campaign loan must reach the cache instead of becoming personal reserve kit');
 assert.equal(orderOf(raider),undefined);
 const receipts=(resource)=>g.state.simulationEvents?.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===actor&&e.storeId===hall&&e.resource===resource)??[];
 assert.deepEqual(receipts('food').map(e=>e.amount),[meat]);
 assert.deepEqual(kitReturns,[{actor,store:hall}]);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(raider.job,'wood','the original assignment survives the completed raid');
 assert.equal(raider.jobLock,true);
 try{run(g,240,()=>receipts('wood').length>0);}catch(error){
  error.message+=' '+JSON.stringify({job:raider.job,lock:raider.jobLock,order:raider.order,reason:raider.workReason,x:raider.x,z:raider.z,carry:raider.carry,node:raider.node?.id,workCheckAt:raider.workCheckAt,auto:g.state.autoWorkEnabled,trees:g.state.trees.map(n=>[n.id,n.amount])});
  throw error;
 }
 assert.ok(receipts('wood')[0].amount>0);
 assert.equal(dutyOf(g,g.state.units.find(u=>u.id===guard))?.kind,'post');
 assert.equal(g.tribe(0).spears,1);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('completed raid job',JSON.stringify({actor,animal,withAlarm,meat,wood:receipts('wood')[0].amount,hall,kitReturns}));
});

for(const job of ['wood','stone','hunt'])test(`the first loaded raid turn accepts ${job} without cancelling the physical return`,t=>{
 let {g,actor,hall}=cattleRaid(t,{fromLockedJob:true,priorJob:job==='wood'?'food':'wood'});
 let raider=g.state.units.find(u=>u.id===actor);
 run(g,120,()=>raider.carryType==='food'&&raider.carry===60);
 g=strict(g);
 raider=g.state.units.find(u=>u.id===actor);
 assert.equal(raider.returnAfterCombat,true);
 assert.equal(raider.demobilizing,undefined);
 g.clearSelect();g.selectEntity(raider);
 const result=applyEngineCommand(g,{kind:'assign-job',job},{selectedUnitIds:[actor]});
 assert.equal(result.accepted,true,result.reason);
 assert.equal(raider.carry,60);
 assert.equal(g.tribe(0).spears,0);
 assert.ok(raider.returnAfterCombat||raider.demobilizing,'the new job keeps the borrowed spear due at the hall');
 g=strict(g);
 raider=g.state.units.find(u=>u.id===actor);
 const returns=[];
 g.observeDefenseKit=(action,u,store)=>{if(action==='return'&&u.id===actor)returns.push(store.id);};
 run(g,120,()=>!raider.militia);
 const receipts=(resource)=>g.state.simulationEvents?.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===actor&&e.storeId===hall&&e.resource===resource)??[];
 assert.deepEqual(receipts('food').map(e=>e.amount),[60]);
 assert.deepEqual(returns,[hall]);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(raider.job,job==='hunt'?'food':job);
 assert.equal(raider.jobLock,true);
 assert.equal(raider.huntOnly,job==='hunt');
 if(job==='wood')run(g,240,()=>receipts('wood').length>0);
 console.log('new job after raid',JSON.stringify({actor,job,food:60,wood:receipts('wood')[0]?.amount,returns}));
 validateGameSnapshotForWrite(encodeGame(g));
});

test('an ordinary Attack stays ordered after Continue and still yields to Move',()=>{
 let {g,people:[fighter]}=ageFixture(0,1,3);
 ground(g);
 const hall=g.makeBld('townhall',43,48,1);
 g.state.buildings.push(hall);g.rebuildWalk();
 g.spawnUnit('spearman',hall.x+6,hall.z,1);
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0});
 assert.equal(armFromStock(g,fighter),true);
 const actor=fighter.id;
 g.clearSelect();g.selectEntity(fighter);g.issueAttack(hall);
 assert.equal(orderOf(fighter)?.hall,hall.id);
 g=strict(g);
 fighter=g.state.units.find(u=>u.id===actor);
 const start=fighter.x;
 run(g,10,()=>fighter.x>start+2);
 assert.equal(orderOf(fighter)?.hall,hall.id);
 assert.equal(fighter.militia,true);
 assert.equal(g.tribe(0).spears,0);
 g.clearSelect();g.selectEntity(fighter);g.issueMove(fighter.x-6,fighter.z);
 assert.equal(orderOf(fighter),undefined);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('a paid early-age spear delivers raid cargo and remains enlisted',t=>{
 const {g,actor,hall}=cattleRaid(t,{paid:true});
 const recruit=g.state.units.find(u=>u.id===actor);
 const meatReceipts=()=>g.state.simulationEvents?.recent.filter(e=>e.kind==='cargo_delivered'&&e.actorId===actor&&e.storeId===hall&&e.resource==='food')??[];
 run(g,130,()=>meatReceipts().length>0);
 assert.deepEqual(meatReceipts().map(e=>e.amount),[60]);
 assert.equal(recruit.militia,true);
 assert.equal(recruit.range,UNITS.spearman.range);
 assert.equal(recruit.called,undefined);
 assert.equal(g.tribe(0).spears,0);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('a newer physical Stand Down releases a live rustled animal and returns the borrowed spear',t=>{
 let {g,actor,animal,hall,guard}=cattleRaid(t);
 let raider=g.state.units.find(u=>u.id===actor);
 const cow=g.state.livestock.find(a=>a.id===animal);
 assert.equal(cow.ledBy,actor);
 const original={x:cow.x,z:cow.z,pen:cow.pen};
 g.standDown();
 assert.equal(raider.demobilizing,true);
 assert.equal(g.tribe(0).spears,0,'kit is still carried away from home');
 const before=g.state.time;
 run(g,1,()=>g.state.time>before+.3);
 assert.equal(raider.rustling,undefined,'the old livestock route cannot overwrite stand-down');
 assert.equal(raider.demobilizing,true);
 assert.equal(cow.ledBy,undefined);
 assert.equal(cow.pen,original.pen);
 assert.equal(cow.team,1);
 assert.ok(Math.hypot(cow.x-original.x,cow.z-original.z)<2,'release never delivers the animal remotely');
 g.clearSelect();g.selectEntity(raider);g.assignJob('wood');
 g=strict(g);
 raider=g.state.units.find(u=>u.id===actor);
 assert.equal(raider.job,'wood');
 assert.equal(raider.jobLock,true);
 assert.equal(g.tribe(0).spears,0);
 const returns=[];
 g.observeDefenseKit=(action,u,store)=>{if(action==='return')returns.push({actor:u.id,store:store.id});};
 run(g,140,()=>!raider.militia);
 assert.deepEqual(returns,[{actor,store:hall}]);
 assert.equal(raider.type,'worker');
 assert.equal(g.tribe(0).spears,1);
 g.setAutoWork(true);
 const delivery=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===actor&&e.storeId===hall&&e.resource==='wood');
 try{run(g,180,delivery);}catch(error){
  error.message+=' '+JSON.stringify({time:g.state.time,actor:{x:raider.x,z:raider.z,job:raider.job,lock:raider.jobLock,order:raider.order,reason:raider.workReason,carry:raider.carry,recalled:raider.recalled},trees:g.state.trees.map(n=>[n.id,n.x,n.z,n.amount]),receipts:g.state.simulationEvents?.recent.filter(e=>e.actorId===actor&&e.kind==='cargo_delivered')});
  throw error;
 }
 assert.ok(delivery().amount>0);
 const standing=g.state.units.find(u=>u.id===guard);
 assert.equal(standing.type,'spearman');
 assert.equal(dutyOf(g,standing)?.kind,'post');
 assert.equal(g.tribe(0).spears,1);
 assert.equal(g.state.livestock.filter(a=>a.id===animal&&a.hp>0&&a.team===1).length,1);
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('stand-down cargo',JSON.stringify({actor,animal,kitReturns:returns,wood:delivery().amount,guard,guardDuty:dutyOf(g,standing).kind}));
});

for(const mode of ['selected guard','explicit patrol'])test(`a newer ${mode} replaces rustling and keeps standing service`,t=>{
 let {g,actor,animal}=cattleRaid(t,{fromLockedJob:true});
 let raider=g.state.units.find(u=>u.id===actor);
 const cow=g.state.livestock.find(a=>a.id===animal);
 assert.equal(cow.ledBy,actor);
 const command=mode==='selected guard'
  ? {kind:'soldier-life',order:'guard',unitIds:[actor]}
  : {kind:'guard-duty',unitId:actor,duty:'patrol'};
 assert.equal(applyEngineCommand(g,command).accepted,true);
 const before=g.state.time;
 run(g,1,()=>g.state.time>before+.3);
 assert.equal(raider.rustling,undefined);
 assert.equal(cow.ledBy,undefined);
 assert.equal(raider.called,undefined);
 assert.ok(!raider.returnAfterCombat);
 assert.equal(dutyOf(g,raider)?.kind,mode==='selected guard'?'post':'patrol');
 assert.equal(canReturnAfterDefense(g,raider),false);
 g=strict(g);
 raider=g.state.units.find(u=>u.id===actor);
 assert.ok(dutyOf(g,raider));
 assert.equal(raider.militia,true);
 assert.equal(raider.rustling,undefined);
 assert.equal(g.tribe(0).spears,0);
 assert.equal(g.state.livestock.find(a=>a.id===animal)?.team,1);
});

test('a continuing livestock raid is not an idle borrower at automatic alarm review',t=>{
 const {g,actor,animal}=cattleRaid(t);
 const raider=g.state.units.find(u=>u.id===actor);
 assert.equal(raider.rustling,animal);
 assert.equal(canReturnAfterDefense(g,raider),false);
 assert.equal(g.state.livestock.find(a=>a.id===animal).ledBy,actor);
 assert.equal(g.tribe(0).spears,0);
 g.clearSelect();g.selectEntity(raider);
 g.issueMove(raider.x-6,raider.z);
 const cow=g.state.livestock.find(a=>a.id===animal);
 assert.equal(cow.ledBy,undefined,'the new Move releases the raid rope');
 assert.equal(beginLivestockEscort(g,animal,actor),true,'the ordinary handoff starts beside the same animal');
 g.issueMove(raider.x-12,raider.z+6);
 const movedAt=g.state.time;
 run(g,2,()=>g.state.time>movedAt+1);
 assert.equal(cow.ledBy,actor,'ordinary escort holds through the same Move');
 assert.equal(raider.rustling,undefined);
});

for(const distance of [2.5,12])test(`a renewed alarm ${distance} metres from a rustler respects the rope release distance after Continue`,t=>{
 let {g,actor,animal,hall}=cattleRaid(t);
 let raider=g.state.units.find(u=>u.id===actor);
 const intruder=g.spawnUnit('spearman',raider.x,raider.z-distance,3);
 g.tribe(3).alive=true;
 intruder.order='attack';intruder.target=raider;
 assert.ok(g.isFoe(0,3));
 const alarm=applyEngineCommand(g,{kind:'defense-horn',hall});
 assert.equal(alarm.accepted,true,alarm.reason);
 assert.equal(raider.target,intruder);
 assert.ok(raider.emergency?.horn);
 g=strict(g);
 raider=g.state.units.find(u=>u.id===actor);
 const cow=g.state.livestock.find(a=>a.id===animal);
 const before={x:cow.x,z:cow.z,pen:cow.pen};
 assert.equal(cow.ledBy,actor);
 assert.ok(raider.emergency?.horn,'the actual alarm survives Continue');
 g.step(.1);
 assert.deepEqual(g.simulationErrors,[]);
 assert.equal(raider.order,'attack');
 assert.equal(raider.target?.id,intruder.id);
 assert.equal(raider.militia,true);
 assert.equal(g.tribe(0).spears,0);
 assert.equal(cow.team,1);
 assert.equal(cow.pen,before.pen);
 assert.ok(cow.hp>0);
 if(distance<4){
  assert.equal(raider.rustling,undefined,'a close enemy breaks the raid tether even when emergency combat owns the turn');
  assert.equal(cow.ledBy,undefined);
  assert.ok(Math.hypot(cow.x-before.x,cow.z-before.z)<1);
 }else{
  assert.equal(raider.rustling,animal,'an alarm by itself does not drop the animal');
  assert.equal(cow.ledBy,actor);
 }
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('alarm during raid',JSON.stringify({distance,actor,animal,enemy:intruder.id,order:raider.order,ledBy:cow.ledBy,cowHp:cow.hp,spears:g.tribe(0).spears}));
});

for(const horn of [true,false])test(`a distant ${horn?'horn':'automatic alarm'} calls the home guard and leaves a live cattle raid moving`,t=>{
 const {g,actor,animal,hall,guard}=cattleRaid(t);
 const raider=g.state.units.find(u=>u.id===actor);
 const watch=g.state.units.find(u=>u.id===guard);
 const cow=g.state.livestock.find(a=>a.id===animal);
 const intruder=g.spawnUnit('spearman',watch.x+2.5,watch.z,3);
 g.tribe(3).alive=true;
 intruder.order='attack';intruder.target=watch;
 const distance=Math.hypot(intruder.x-raider.x,intruder.z-raider.z);
 assert.ok(distance>35);
 assert.ok(g.isFoe(0,3));
 const start=raider.x;
 if(horn){
  const result=applyEngineCommand(g,{kind:'defense-horn',hall});
  assert.equal(result.accepted,true,result.reason);
 }
 run(g,3,()=>watch.order==='attack'&&watch.target?.id===intruder.id);
 assert.equal(raider.emergency,undefined,'a distant call cannot divert the resident leading the cow');
 run(g,6,()=>raider.x<start-3);
 assert.equal(raider.emergency,undefined);
 assert.equal(raider.rustling,animal);
 assert.equal(cow.ledBy,actor);
 assert.equal(cow.team,1);
 assert.ok(cow.hp>0);
 assert.equal(g.tribe(0).spears,0);
 assert.equal(dutyOf(g,watch)?.kind,'post');
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('distant alarm',JSON.stringify({horn,distance,actor,animal,guard,advance:start-raider.x,cowHp:cow.hp,spears:g.tribe(0).spears}));
});
