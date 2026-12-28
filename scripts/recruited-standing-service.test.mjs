import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';
import {UNITS} from '../src/game/constants.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {enableCombatDoctrine} from '../src/game/combatDoctrine.ts';
import {dutyOf,towerCrew} from '../src/game/guardDuty.ts';
import {squadsOf} from '../src/game/squads.ts';
import * as campaign from '../src/game/massRaid.ts';
import {encodeGame,decodeGame,validateGameSave,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {ageFixture,run} from './helpers/age-buildings.mjs';
import {MAKE_RULES,makeReach} from '../src/game/meleeKinds.ts';
import {reachOf} from '../src/game/armsSkill.ts';
import {dropArms,swapArm} from '../src/game/arms/spoils.ts';
import {doDeed} from '../src/game/walkTarget.ts';

// Native generated terrain and paid conversion; never manufacture a
// militia=true flag on the trained soldier to get the duty command accepted.
function trained(age=3){
 const g=new Game();g.reset(4242,3);g.enterIsland();enableCombatDoctrine(g);
 g.state.age=g.tribe(0).age=age;g.state.autoWorkEnabled=false;
 const home=g.campOf(0),b=g.makeBld('barracks',home.x+8,home.z+8,0);
 b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.state.walkDirty=true;
 const t=g.tribe(0);Object.assign(t,{food:400,foodLots:{provisions:150,berries:250},wood:400,stone:100,copper:40,iron:40});
 const adults=g.state.units.filter(u=>u.team===0&&u.type==='worker'&&!u.maturesAt);
 for(const u of adults){g.interruptMission(u);u.order='hold';u.jobLock=false;u.stationOnArrival=false;u.carry=0;}
 const ids=new Set(adults.map(u=>u.id));
 assert.ok(applyEngineCommand(g,{kind:'train-unit',unitType:'spearman',buildingId:b.id}).accepted);
 let id;g.state.paused=false;
 for(let i=0;i<700&&b.queue.length;i++){g.step(.1);if(b.queue[0]?.recruit?.adultId!=null)id=b.queue[0].recruit.adultId;}
 assert.equal(b.queue.length,0,g.state.banner);
 const u=g.state.units.find(u=>u.id===id);
 assert.ok(u&&ids.has(u.id));assert.equal(u.range,UNITS.spearman.range);
 assert.equal(u.type,age<3?'worker':'spearman');
 assert.equal(u.militia,age<3);assert.ok(g.buildingWorkReached(u,b));
 return {g,u};
}
const advance=(g,n)=>{for(let i=0;i<n;i++){g.step(.1);assert.deepEqual(g.simulationErrors,[]);}};
function ground(g){
 g.world.heights.fill(4);g.world.rivers=[];g.world.features=[];g.world.waterBodies=[];g.world.waterfalls=[];
 g.world.waterHeights=undefined;g.world.ecology=undefined;
 for(const obj of [...g.state.units,...g.state.buildings])obj.y=4;
 g.rebuildWalk();g.vision.fill(2);
}

for(const paid of [true,false])test(`sword pickup keeps the original spear for a ${paid?'paid recruit':'stock borrower'}`,()=>{
 let {g,people:[u],hall}=ageFixture(0,2,1);
 Object.assign(g.tribe(0),{spears:paid?0:1,bows:0,blades:0});
 if(paid){
  const b=g.makeBld('barracks',12,52,0);
  g.state.buildings.push(b);g.rebuildWalk();
  const order=applyEngineCommand(g,{kind:'train-unit',unitType:'spearman',buildingId:b.id});
  assert.equal(order.accepted,true,order.reason);
  run(g,80,()=>u.militia&&b.queue.length===0);
  assert.equal(u.type,'worker');
 }else{
  g.clearSelect();g.selectEntity(u);g.callToArms();
  run(g,60,()=>u.militia);
 }
 assert.equal(u.range,UNITS.spearman.range);
 const fallen=g.spawnUnit('swordsman',u.x+1,u.z,1);
 fallen.hp=0;dropArms(g,fallen);
 assert.ok(doDeed(g,u,{deed:'arm',word:'Pick up sword',can:true,id:0},()=>{}));
 assert.equal(u.type,'swordsman');
 assert.equal(u.militia,!paid);
 assert.deepEqual(u.pack?.map(p=>p.type),['spearman']);
 assert.equal(g.tribe(0).spears,0);
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);g=decodeGame(raw);
 const id=u.id;u=g.state.units.find(p=>p.id===id);
 ground(g);
 assert.deepEqual(u.pack?.map(p=>p.type),['spearman']);
 const handoffs=[];
 g.observeDefenseKit=(action,p,store)=>{if(action==='return'&&p.id===id)return()=>handoffs.push({id:store.id,spears:g.tribe(0).spears,blades:g.tribe(0).blades});};
 g.standDown();
 if(paid){
  advance(g,50);
  assert.equal(u.militia,false);
  assert.equal(u.type,'swordsman');
  assert.deepEqual(u.pack?.map(p=>p.type),['spearman']);
  assert.deepEqual(handoffs,[]);
  assert.equal(g.tribe(0).spears,0);
  assert.ok(swapArm(g,u,0));
  assert.equal(u.type,'spearman');
  assert.equal(u.militia,false);
  assert.deepEqual(u.pack?.map(p=>p.type),['swordsman']);
 }else{
  run(g,100,()=>!u.militia);
  assert.deepEqual(handoffs,[{id:hall.id,spears:1,blades:1}]);
  assert.equal(u.pack,undefined);
 }
 validateGameSnapshotForWrite(encodeGame(g));
 console.log('pickup custody',JSON.stringify({paid,actor:id,type:u.type,pack:u.pack,stock:g.tribe(0).spears,handoffs}));
});
for(const next of ['call-up','swap','pickup','rack'])test(`Keep Arms retains the paid kit through civilian work and ${next}`,()=>{
 let {g,people:[u],hall}=ageFixture(0,2,1);
 const actor=u.id;
 enableCombatDoctrine(g);
 Object.assign(g.tribe(0),{spears:0,bows:0,blades:0});
 const b=g.makeBld('barracks',12,52,0);
 g.state.buildings.push(b);g.rebuildWalk();
 const order=order=>applyEngineCommand(g,{kind:'soldier-life',unitIds:[actor],order});
 assert.equal(applyEngineCommand(g,{kind:'train-unit',unitType:'spearman',buildingId:b.id}).accepted,true);
 run(g,80,()=>u.militia&&b.queue.length===0);
 const pick=type=>{
  const fallen=g.spawnUnit(type,u.x+1,u.z,1);
  fallen.hp=0;dropArms(g,fallen);
  assert.ok(doDeed(g,u,{deed:'arm',word:'Pick up weapon',can:true,id:0},()=>{}));
 };
 pick('swordsman');
 assert.equal(order('stand-down').accepted,true);
 assert.equal(u.reserve?.type,'swordsman');
 assert.deepEqual(u.pack?.map(p=>p.type),['spearman']);
 if(next==='call-up'){
  g.tribe(0).wood=0;
  g.state.trees=[{id:g.id(),kind:'tree',x:-12,y:4,z:34,amount:38,maxAmt:38,regenT:0,rich:1,scale:1,felledAt:g.state.time}];
  g.clearSelect();g.selectEntity(u);g.assignJob('wood');
 }
 const raw=encodeGame(g);validateGameSnapshotForWrite(raw);g=decodeGame(raw);
 u=g.state.units.find(p=>p.id===actor);ground(g);
 const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===actor&&e.resource==='wood');
 if(next==='call-up'){
  try{run(g,220,receipt);}catch(error){
   error.message+=' '+JSON.stringify({actor,job:u.job,jobLock:u.jobLock,reason:u.workReason,order:u.order,x:u.x,z:u.z,pack:u.pack,stock:g.tribe(0).spears,carry:u.carry,receipts:g.state.simulationEvents?.recent.filter(e=>e.actorId===actor)});
   throw error;
  }
  assert.ok(receipt().amount>0);
  assert.equal(receipt().storeId,hall.id);
  console.log('working reserve',JSON.stringify({actor,wood:receipt().amount,store:receipt().storeId,stock:g.tribe(0).spears,reserve:u.reserve?.type,pack:u.pack}));
  assert.deepEqual(u.pack?.map(p=>p.type),['spearman']);
  assert.equal(g.tribe(0).spears,0);
  assert.equal(order('call-up').accepted,true);
 }else if(next==='swap')assert.ok(swapArm(g,u,0));
 else if(next==='pickup')pick('archer');
 else {
  g.tribe(0).bows=1;
  const rack=g.state.buildings.find(node=>node.id===b.id);
  assert.ok(doDeed(g,u,{deed:'rack',word:'Take a bow',can:true,id:rack.id,node:rack},()=>{}));
  assert.equal(g.tribe(0).bows,0);
 }
 assert.equal(u.reserve,undefined,'a rearmed resident has one active kit');
 assert.equal(u.militia,false,'the paid resident remains enlisted');
 assert.equal(u.type,{'call-up':'swordsman',swap:'spearman',pickup:'archer',rack:'archer'}[next]);
 assert.deepEqual(u.pack?.map(p=>p.type),{'call-up':['spearman'],swap:['swordsman'],pickup:['spearman','swordsman'],rack:['spearman','swordsman']}[next]);
 assert.equal(g.tribe(0).spears,0);
 assert.equal(g.tribe(0).blades,0);
 validateGameSnapshotForWrite(encodeGame(g));
});
test('an early paid spear receives long reach without becoming a borrowed weapon',()=>{
 let {g,people}=ageFixture(0,2,2);
 const barracks=g.makeBld('barracks',12,52,0);
 g.state.buildings.push(barracks);g.rebuildWalk();
 g.tribe(0).spears=0;
 for(const _ of people){
  const order=applyEngineCommand(g,{kind:'train-unit',unitType:'spearman',buildingId:barracks.id});
  assert.equal(order.accepted,true,order.reason);
 }
 run(g,80,()=>people.every(u=>u.militia)&&barracks.queue.length===0);
 const odd=people.find(u=>u.id%2),even=people.find(u=>u.id%2===0);
 assert.ok(odd&&even);
 assert.ok(people.every(u=>u.type==='worker'&&u.range===UNITS.spearman.range));
 advance(g,32);
 const saved=encodeGame(g);validateGameSnapshotForWrite(saved);g=decodeGame(saved);
 const long=g.state.units.find(u=>u.id===odd.id),short=g.state.units.find(u=>u.id===even.id);
 assert.equal(makeReach(long),MAKE_RULES.reach);
 assert.equal(makeReach(short),0);
 g.standDown();
 assert.equal(long.militia,true);
 assert.equal(short.militia,true);
 assert.equal(g.tribe(0).spears,0);
 console.log('paid spear reach',JSON.stringify({long:long.id,short:short.id,longReach:reachOf(long),shortReach:reachOf(short),stock:g.tribe(0).spears}));
});

test('stock return removes a borrowed long spear profile immediately and through Continue',()=>{
 let {g,people:[borrower],hall}=ageFixture(0,2,1);
 const id=borrower.id;
 assert.equal(id%2,1);
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0});
 g.clearSelect();g.selectEntity(borrower);g.callToArms();
 run(g,60,()=>borrower.militia&&makeReach(borrower)===MAKE_RULES.reach);
 assert.equal(g.tribe(0).spears,0);
 const before=reachOf(borrower);
 const returns=[];
 g.observeDefenseKit=(action,u,store)=>{if(action==='return'&&u.id===id)returns.push(store.id);};
 g.standDown();
 run(g,60,()=>!borrower.militia);
 assert.deepEqual(returns,[hall.id]);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(makeReach(borrower),0,'a villager loses the reach on the physical return turn');
 assert.equal(borrower.make,undefined);
 assert.equal(reachOf(borrower),UNITS.worker.range);
 // Older snapshots can contain the flag between stand-down and the next equipment review.
 borrower.make='long';
 assert.equal(makeReach(borrower),0);
 const saved=encodeGame(g);validateGameSnapshotForWrite(saved);g=decodeGame(saved);
 borrower=g.state.units.find(u=>u.id===id);
 assert.equal(makeReach(borrower),0);
 assert.equal(borrower.make,undefined);
 assert.equal(g.tribe(0).spears,1);
 console.log('borrowed spear reach',JSON.stringify({actor:id,before,after:reachOf(borrower),returns,stock:g.tribe(0).spears}));
});
test('actual paid barracks recruit can patrol and join a squad without a temporary militia flag; duties survive native steps and strict save/reload',()=>{
 let {g,u}=trained();const id=u.id;
 assert.ok(applyEngineCommand(g,{kind:'guard-duty',unitId:id,duty:'patrol'}).accepted);
 const d=dutyOf(g,u);assert.equal(d.kind,'patrol');
 const start={x:u.x,z:u.z};advance(g,100);
 assert.equal(dutyOf(g,u)?.id,d.id);assert.ok(Math.hypot(u.x-start.x,u.z-start.z)>1,'physically patrols');
 const civilian=g.state.units.find(p=>p.team===0&&p.type==='worker'&&!p.militia);
 assert.ok(civilian);assert.equal(applyEngineCommand(g,{kind:'guard-duty',unitId:civilian.id,duty:'post'}).accepted,false);
 assert.ok(applyEngineCommand(g,{kind:'form-squads',size:5}).accepted);
 const squad=squadsOf(g).find(q=>q.memberIds.includes(id));assert.ok(squad);
 assert.ok(applyEngineCommand(g,{kind:'squad-order',squadId:squad.id,order:'post',x:u.x,z:u.z}).accepted);
 const raw=encodeGame(g);validateGameSave(raw);g=decodeGame(raw);u=g.state.units.find(p=>p.id===id);
 g.state.paused=false;advance(g,50);
 assert.equal(u.type,'spearman');assert.equal(u.militia,false);
 assert.equal(dutyOf(g,u)?.kind,'post');assert.ok(squadsOf(g).some(q=>q.memberIds.includes(id)));
});
test('early-age paid spear is also a trained guard; an unarmed worker is not',()=>{
 const {g,u}=trained(1);
 assert.equal(u.type,'worker');assert.equal(u.militia,true);
 assert.ok(applyEngineCommand(g,{kind:'guard-duty',unitId:u.id,duty:'post'}).accepted);
 advance(g,50);assert.equal(dutyOf(g,u)?.kind,'post');
 assert.equal(u.range,UNITS.spearman.range);validateGameSave(encodeGame(g));
});

test('a paid regular recruit can take a reachable tower and remain its actual crew after reload',()=>{
 let {g,u}=trained();const id=u.id;
 // Fixture builds a real finished tower at a dry reachable point; recruit was
 // trained by the original paid physical queue, not spawned or flagged armed.
 let tower;
 g.vision.fill(2);
 for(let radius=10;radius<=38&&!tower;radius+=4)for(let i=0;i<24&&!tower;i++){
  const a=i*Math.PI/12,x=u.x+Math.cos(a)*radius,z=u.z+Math.sin(a)*radius;
  if(g.placementIssue('watchtower',x,z,0)!==null)continue;
  const b=g.makeBld('watchtower',x,z,0);
  if(!g.interactionSpot(u,b))continue;
  tower=b;tower.build=1;tower.hp=tower.maxHp;g.state.buildings.push(tower);g.rebuildWalk();
 }
 assert.ok(tower,'reachable watchtower on native ground');
 const tid=tower.id;assert.equal(towerCrew(g,tower),0);
 const result=applyEngineCommand(g,{kind:'tower-guard',unitId:id,buildingId:tid});assert.ok(result.accepted,result.reason);
 assert.equal(dutyOf(g,u)?.kind,'tower');
 for(let i=0;i<350&&towerCrew(g,tower)===0;i++)advance(g,1);
 assert.equal(towerCrew(g,tower),1,'same soldier actually arrives within manning range');
 g=decodeGame(encodeGame(g));g.state.paused=false;u=g.state.units.find(p=>p.id===id);tower=g.state.buildings.find(b=>b.id===tid);
 advance(g,30);assert.equal(u.militia,false);assert.equal(dutyOf(g,u)?.buildingId,tid);assert.equal(towerCrew(g,tower),1);
 assert.ok(applyEngineCommand(g,{kind:'release-guard',unitId:id}).accepted);
 advance(g,5);assert.equal(towerCrew(g,tower),0);assert.equal(u.type,'spearman');
});

test('manning a wall accepts standing infantry without changing paid equipment or militia status',()=>{
 const {g,u}=trained();g.vision.fill(2);
 let n=0;const pieces=[];
 // The wall planner requires distinct waypoints at least 14m apart.
 for(let radius=12;radius<=54&&n<3;radius+=6)for(let i=0;i<24&&n<3;i++){
  const a=i*Math.PI/12,x=u.x+Math.cos(a)*radius,z=u.z+Math.sin(a)*radius;
  if(pieces.some(p=>Math.hypot(p.x-x,p.z-z)<24)||g.placementIssue('palisade',x,z,0)!==null)continue;
  const b=g.makeBld('palisade',x,z,0);
  b.build=1;b.hp=b.maxHp;g.state.buildings.push(b);g.rebuildWalk();pieces.push(b);n++;
 }
 assert.equal(n,3,'three legal finished palisade pieces');
 const result=applyEngineCommand(g,{kind:'man-walls',unitIds:[u.id]});assert.ok(result.accepted,result.reason);
 assert.equal(dutyOf(g,u)?.kind,'patrol');assert.ok(dutyOf(g,u)?.route.length>=2);
 advance(g,50);assert.equal(dutyOf(g,u)?.kind,'patrol');assert.equal(u.type,'spearman');assert.equal(u.militia,false);
 validateGameSave(encodeGame(g));
});

// A mass raid is an explicit all-out order, not an automatic defense draft.
// Both militia and paid troops can leave the watch together.
test('mixed paid and borrowed soldiers leave guard posts and stay on the explicit campaign across a rotating shift and reload',()=>{
 let {g,u}=trained();
 const home=g.campOf(0),hall=g.state.buildings.find(b=>b.team===1&&b.type==='townhall'&&b.hp>0);
 assert.ok(hall);g.vision.fill(2);
 const workers=g.state.units.filter(p=>p.team===0&&p.type==='worker'&&!p.militia&&!p.maturesAt).slice(0,2);
 assert.equal(workers.length,2);
 for(const p of g.state.units)p.selected=false;
 for(const p of workers){g.interruptMission(p);p.x=home.x+4;p.z=home.z;p.carry=0;p.selected=true;p.order='hold';}
 Object.assign(g.tribe(0),{spears:2,bows:0,blades:0});
 g.callToArms();assert.ok(workers.every(p=>p.militia),'borrowed two actual weapons');
 const ids=[u.id,...workers.map(p=>p.id)],stock=g.tribe(0).spears;
 assert.equal(stock,0);assert.ok(applyEngineCommand(g,{kind:'form-squads',size:5}).accepted);
 const q=squadsOf(g).find(q=>q.memberIds.includes(u.id));assert.ok(ids.every(id=>q.memberIds.includes(id)));
 assert.ok(applyEngineCommand(g,{kind:'squad-order',squadId:q.id,order:'patrol',x:home.x,z:home.z,rotate:true}).accepted);
 assert.ok(ids.every(id=>dutyOf(g,g.state.units.find(p=>p.id===id))));
 const {massRaid}=campaign;
 const civilians=g.state.units.filter(p=>p.team===0&&!ids.includes(p.id)&&p.type==='worker'&&!p.militia).map(p=>({id:p.id,order:p.order}));
 assert.equal(massRaid(g,hall.id),3);
 for(const id of ids){const p=g.state.units.find(p=>p.id===id);assert.equal(dutyOf(g,p),undefined,'explicit dispatch releases previous watch');assert.equal(p.pillage,hall.team);assert.equal(p.order,'attackmove');}
 assert.deepEqual(civilians.map(({id})=>({id,order:g.state.units.find(p=>p.id===id).order})),civilians,'unarmed people are not drafted');
 // A shift falls due during the journey; force only the shift deadline, not combat state.
 q.shiftUntil=g.state.time;const raw=encodeGame(g);validateGameSave(raw);g=decodeGame(raw);g.state.paused=false;
 const starts=ids.map(id=>{const p=g.state.units.find(p=>p.id===id);return {id,x:p.x,z:p.z};});
 advance(g,20);
 for(const start of starts){const p=g.state.units.find(p=>p.id===start.id);assert.equal(dutyOf(g,p),undefined);assert.equal(p.pillage,hall.team);assert.equal(p.militia,start.id!==ids[0]);assert.equal(p.emergency,undefined);assert.ok(Math.hypot(p.x-start.x,p.z-start.z)>0.2,'physically advancing');}
 assert.equal(g.tribe(0).spears,stock,'campaign does not deposit borrowed gear');
 validateGameSave(encodeGame(g));
});
