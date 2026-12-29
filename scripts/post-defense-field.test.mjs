import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {fieldTransit} from '../src/game/fieldTransit.ts';
import {prepareOwnedHandover} from '../src/game/communityHandover.ts';
import {calendar} from '../src/game/settlement.ts';
import {STOLEN_CARGO_RULES,droppedParcels} from '../src/game/stolenCargo.ts';
import {supplyDrops,supplyApproach,supplyReached} from '../src/game/campAnchor.ts';
import {seededRandom} from './year100-witness.mjs';

const fieldOrder=(field,action)=>({kind:'field-order',buildingId:field.id,action});
const receipts=(g,id)=>(g.state.simulationEvents?.recent??[]).filter(event=>event.kind==='cargo_delivered'&&event.resource==='food'&&event.actorId===id);
function snapshot(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}

function stepUntil(g,u,seconds,done){
 const end=g.state.time+seconds;
 while(g.state.time<end&&!done()){
  g.step(.1);
  assert.deepEqual(g.simulationErrors,[]);
  assert.ok(!g.state.paused&&!g.state.ended);
 }
 assert.ok(done(),JSON.stringify({time:g.state.time,order:u.order,job:u.job,field:u.node?.id,armed:u.militia,
  demobilizing:u.demobilizing,position:[u.x,u.z],cargo:u.carry,spears:g.tribe(0).spears,reason:u.workReason,receipts:receipts(g,u.id)}));
}

function farm(t,{deliverFirst=true}={}){
 const random=Math.random;
 Math.random=seededRandom(7097).next;
 t.after(()=>{Math.random=random;});
 const g=new Game();g.reset(345,21,{flowFieldVersion:1});g.enterIsland();
 Object.assign(g.state,{time:900,autoWorkEnabled:false,conflict:'quiet',weather:'clear',weatherT:10000,
  visitorTimer:900,raidT:10000,birthT:10000,paused:false});
 g.calamityT=10000;
 for(const tr of g.state.tribes)tr.thinkT=10000;
 const season=calendar(g);
 assert.equal(season.phase,2);
 const home=g.campOf(0),u=g.state.units.find(a=>a.team===0&&a.type==='worker');
 g.state.units=g.state.units.filter(a=>a.team!==0||a===u);
 g.interruptMission(u);Object.assign(u,{order:'hold',job:null,jobLock:false,profession:'farming'});
 Object.assign(g.tribe(0),{spears:1,bows:0,blades:0,food:500,foodLots:{provisions:500},cultivated:['pulses']});
 const site=g.findDryFoundation('farm',home.x+14,home.z,30,
  (x,z)=>g.placementValid('farm',x,z)&&g.workBoard.connected(g,u.x,u.z,x,z));
 assert.ok(site);
 const field=g.makeBld('farm',site.x,site.z,0);
 field.crop={year:season.year,planted:1,tended:1,ripened:true,kind:'pulses',remaining:40,water:1};
 g.state.buildings.push(field);g.rebuildWalk();
 const accepted=applyEngineCommand(g,fieldOrder(field,'staff'));
 assert.equal(accepted.accepted,true,accepted.reason);
 assert.equal(u.node,field);
 stepUntil(g,u,75,()=>u.carry>0);
 assert.equal(u.carry,2);
 assert.equal(u.carryFood,'pulses');
 assert.equal(field.crop.remaining,38);
 assert.deepEqual(receipts(g,u.id),[]);
 if(!deliverFirst)return {g,u,field};
 assert.equal(applyEngineCommand(g,fieldOrder(field,'deliver')).accepted,true);
 stepUntil(g,u,50,()=>receipts(g,u.id).length===1);
 assert.equal(receipts(g,u.id)[0].amount,2);
 assert.equal(u.node,field);
 assert.equal(u.order,'gather');
 return {g,u,field};
}

function raid(g,u,deliveredBefore=[2]){
 g.updateVision();
 const fieldId=u.node.id;
 g.soundDefenseHorn();
 const interrupted=decodeGame(snapshot(g)).state.units.find(person=>person.id===u.id);
 assert.equal(interrupted.emergency.fieldId,fieldId);
 stepUntil(g,u,35,()=>u.militia);
 assert.equal(g.tribe(0).spears,0);
 const start=g.findDryFoundation('hut',u.x+13,u.z,22, (x,z)=>g.walkable(x,z)&&
  Math.hypot(x-u.x,z-u.z)>9&&g.workBoard.connected(g,u.x,u.z,x,z));
 assert.ok(start);
 const retreat=g.findDryFoundation('hut',start.x+46,start.z,25,(x,z)=>g.walkable(x,z)&&
  Math.hypot(x-u.x,z-u.z)>30&&g.workBoard.connected(g,start.x,start.z,x,z));
 assert.ok(retreat);
 const enemy=g.spawnUnit('spearman',start.x,start.z,3);
 Object.assign(enemy,{hp:12,maxHp:12,order:'attack',target:u,
  seaRaid:{x:retreat.x,z:retreat.z,goalX:u.x,goalZ:u.z,phase:'raid',thinkAt:g.state.time+15,departAt:g.state.time+180}});
 g.updateVision();
 g.soundDefenseHorn();
 stepUntil(g,u,75,()=>!u.emergency&&(enemy.hp<=0||enemy.seaRaid?.phase==='retreat'&&enemy.order!=='attack'&&enemy.order!=='attackmove'));
 assert.ok(enemy.hp<12,'the attacking raider took a real hit');
 assert.ok(u.militia&&u.demobilizing);
 console.log('field alarm clearance',JSON.stringify({actor:u.id,load:u.carry,receipts:receipts(g,u.id),at:g.state.time,job:u.job,node:u.node?.id}));
 assert.equal(u.carry,0);
 assert.deepEqual(receipts(g,u.id).map(r=>r.amount),deliveredBefore);
 assert.equal(g.tribe(0).spears,0);
 return enemy;
}

test('a manually staffed farmer delivers a second pulse harvest without a new order, even after a raid and Continue',t=>{
 const {g:original,u:farmer,field:plot}=farm(t);
 const actor=farmer.id,fieldId=plot.id,loaded=snapshot(original);
 const load=raw=>{
  const g=decodeGame(raw);
  g.state.paused=false;
  return {g,u:g.state.units.find(person=>person.id===actor),field:g.state.buildings.find(b=>b.id===fieldId)};
 };
 const control=load(loaded);
 stepUntil(control.g,control.u,110,()=>receipts(control.g,actor).length===2);
 assert.deepEqual(receipts(control.g,actor).map(r=>r.amount),[2,38]);

 const combat=load(loaded);
 raid(combat.g,combat.u);
 const checkpoint=snapshot(combat.g);
 if(process.env.HW_FIELD_STAFF_FIXTURE)writeFileSync(process.env.HW_FIELD_STAFF_FIXTURE,JSON.stringify({
  payload:serializeStoredSave(checkpoint),actor,fieldId,time:combat.g.state.time,
 }));
 const {g,u,field}=load(checkpoint);
 const originalReceipt=receipts(combat.g,actor)[0];
 const drops=[originalReceipt.amount];
 g.observeUnloading=(worker,drop)=>{
  if(worker.id!==actor||worker.carryFood!=='pulses')return;
  const approach=supplyApproach(g,worker,drop);
  assert.ok(approach&&supplyReached(g,worker,drop,approach));
  drops.push(worker.carry);
 };
 stepUntil(g,u,45,()=>!u.militia);
 assert.equal(g.tribe(0).spears,1);
 assert.deepEqual(drops,[2]);
 assert.equal(field.crop.remaining,38);
 stepUntil(g,u,110,()=>drops.length===2);
 assert.deepEqual(drops,[2,38]);
 assert.equal(field.crop.remaining,0);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(g.state.autoWorkEnabled,false);
 const saved=load(snapshot(g));
 assert.equal(saved.field.crop.remaining,0);
 assert.equal(saved.g.tribe(0).foodLots.pulses,g.tribe(0).foodLots.pulses);
 assert.equal(saved.g.tribe(0).spears,1);
 assert.ok(supplyDrops(g,0).some(drop=>{
  const spot=supplyApproach(g,u,drop);return !!spot&&supplyReached(g,u,drop,spot);
 }));
 console.log('field staff after defense',JSON.stringify({actor,fieldId,control:receipts(control.g,actor),raid:[originalReceipt,...receipts(g,actor)],spears:1}));

 // The same saved return is also a control for a new release or a field transfer.
 for(const action of ['release','captured']){
  let branch=load(checkpoint);
  if(action==='release'){
   assert.equal(fieldTransit(branch.g,[branch.field]).get(fieldId).releasable,1);
   const release=applyEngineCommand(branch.g,fieldOrder(branch.field,'release'));
   assert.equal(release.accepted,true,release.reason);
   assert.equal(branch.u.node,null);
  }else{
   branch.g.tribe(1).alive=true;
   branch.g.makeHostile(1);
   const plan=prepareOwnedHandover(branch.g,0,1,{siteIds:[fieldId],residentIds:[],boatIds:[],occupationId:0});
   assert.equal(plan.accepted,true,plan.reason);
   branch.g.commitCommunityState(plan.state);
  }
  branch=load(snapshot(branch.g));
  const {g:world,u:worker,field:site}=branch;
  assert.equal(site.team,action==='captured'?1:0);
  assert.ok(worker.demobilizing&&worker.militia);
  stepUntil(world,worker,50,()=>!worker.militia);
  const until=world.state.time+25;
  stepUntil(world,worker,27,()=>world.state.time>=until);
  assert.equal(world.tribe(0).spears,1);
  assert.equal(site.crop.remaining,38);
  assert.equal(worker.node,null);
  assert.deepEqual(receipts(world,actor),[]);
 }
});

test('recovering a harvest set down in combat still leaves the farmer working the staffed field',t=>{
 let {g,u,field}=farm(t,{deliverFirst:false});
 const actor=u.id,fieldId=field.id;
 const ledger=()=>g.state.droppedCargo?.ledger;
 const pulses=()=>droppedParcels(g).filter(p=>p.originalOwnerTeam===0&&p.kind==='food'&&p.food==='pulses');
 const reload=(raw=snapshot(g))=>{
  g=decodeGame(raw);
  g.state.paused=false;
  u=g.state.units.find(person=>person.id===actor);
  field=g.state.buildings.find(site=>site.id===fieldId);
 };
 raid(g,u,[]);
 const [basket]=pulses();
 assert.equal(pulses().length,1,'the real combat step left a single pulse parcel');
 assert.equal(basket.amount,2);
 assert.equal(basket.claimedBy,undefined);
 assert.equal(ledger().dropped,2);
 assert.equal(ledger().pickedUp,0);
 assert.equal(g.tribe(0).foodLots.pulses??0,0);
 assert.equal(field.crop.remaining,38);
 reload();
 assert.equal(pulses()[0].id,basket.id);
 assert.ok(u.demobilizing&&u.militia);
 assert.equal(g.tribe(0).spears,0);
 stepUntil(g,u,65,()=>ledger().pickedUp>=basket.amount);
 assert.equal(pulses().length,0);
 assert.equal(ledger().pickedUp,2);
 assert.equal(ledger().depositedByOwner,0);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(u.militia,false);
 assert.equal(u.carry,2);
 assert.equal(u.carryFood,'pulses');
 assert.equal(g.state.droppedCargo.trips.find(trip=>trip.unitId===actor)?.phase,'return');
 assert.ok(Math.hypot(u.x-basket.x,u.z-basket.z)<=STOLEN_CARGO_RULES.pickupMeters+0.01);
 assert.equal(field.crop.remaining,38,'the stored basket is distinct from a fresh harvest');
 const carrying=snapshot(g);

 // A new explicit Move must win even while the original basket is in hand.
 reload(carrying);
 const destination=g.findDryFoundation('hut',u.x+9,u.z,12,(x,z)=>
  Math.hypot(x-u.x,z-u.z)>4&&Math.hypot(x-field.x,z-field.z)>4&&g.workBoard.connected(g,u.x,u.z,x,z));
 assert.ok(destination,'a reachable position outside the field');
 const move=applyEngineCommand(g,{kind:'move',unitIds:[actor],x:destination.x,z:destination.z});
 assert.equal(move.accepted,true,move.reason);
 assert.equal(u.order,'move');
 assert.equal(u.cargoRecoveryId,undefined);
 assert.ok(!g.state.droppedCargo.trips.some(trip=>trip.unitId===actor));
 assert.equal(u.carry,2);
 reload();
 stepUntil(g,u,35,()=>Math.hypot(u.x-destination.x,u.z-destination.z)<1.75);
 const postedAt=g.state.time;
 stepUntil(g,u,10,()=>g.state.time>=postedAt+8);
 assert.equal(u.node,null);
 assert.equal(u.carry,2);
 assert.equal(u.carryFood,'pulses');
 assert.equal(g.tribe(0).spears,1);
 assert.equal(ledger().depositedByOwner,0);
 assert.equal(field.crop.remaining,38);
 assert.deepEqual(receipts(g,actor),[]);

 // Release the next row assignment while the recovered basket is already in hand.
 reload(carrying);
 assert.equal(fieldTransit(g,[field]).get(fieldId).releasable,1);
 const release=applyEngineCommand(g,fieldOrder(field,'release'));
 assert.equal(release.accepted,true,release.reason);
 assert.equal(fieldTransit(g,[field]).get(fieldId).releasable,0);
 assert.equal(u.carry,2);
 assert.equal(u.carryFood,'pulses');
 assert.equal(ledger().depositedByOwner,0);
 reload();
 stepUntil(g,u,50,()=>ledger().depositedByOwner>=2);
 assert.deepEqual(receipts(g,actor).map(event=>event.amount),[2]);
 const releasedAt=g.state.time;
 stepUntil(g,u,27,()=>g.state.time>=releasedAt+25);
 assert.equal(field.crop.remaining,38);
 assert.equal(ledger().depositedByOwner,2);
 assert.equal(g.tribe(0).spears,1);
 assert.deepEqual(receipts(g,actor).map(event=>event.amount),[2]);

 // Run the original loaded checkpoint without a replacement order.
 reload(carrying);

 const deposits=[];
 g.observeUnloading=(worker,drop)=>{
  if(worker.id!==actor||worker.carryFood!=='pulses')return;
  const spot=supplyApproach(g,worker,drop);
  assert.ok(spot&&supplyReached(g,worker,drop,spot));
  deposits.push(worker.carry);
 };
 stepUntil(g,u,50,()=>ledger().depositedByOwner>=2);
 assert.deepEqual(deposits,[2]);
 assert.equal(ledger().depositedByOwner,2);
 assert.equal(ledger().depositedByFinder,0);
 assert.equal(field.crop.remaining,38);
 stepUntil(g,u,110,()=>deposits.length>=2);
 assert.deepEqual(deposits,[2,38]);
 assert.equal(field.crop.remaining,0);
 assert.equal(g.state.autoWorkEnabled,false);
 assert.equal(g.tribe(0).spears,1);
 const food=g.tribe(0).foodLots.pulses;
 reload();
 assert.equal(g.tribe(0).foodLots.pulses,food);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(pulses().length,0);
 assert.equal(ledger().dropped,2);
 assert.equal(ledger().pickedUp,2);
 assert.equal(ledger().depositedByOwner,2);

 // A second raid during the trip must preempt the recovery without losing the row.
 reload(carrying);
 raid(g,u,[]);
 reload();
 stepUntil(g,u,130,()=>receipts(g,actor).length>=2);
 // The resumed row can finish before the next parcel dispatch after the second raid.
 assert.deepEqual(receipts(g,actor).map(event=>event.amount).sort((a,b)=>a-b),[2,38]);
 assert.equal(field.crop.remaining,0);
 assert.equal(u.militia,false);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(ledger().dropped,4);
 assert.equal(ledger().pickedUp,4);
 assert.equal(ledger().depositedByOwner,2);
 reload();
 assert.equal(g.tribe(0).spears,1);
 assert.equal(ledger().depositedByOwner,2);
});
