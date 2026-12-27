import test from 'node:test';import assert from 'node:assert/strict';
import {Game} from '../src/game/sim.ts';import {SEGS} from '../src/game/constants.ts';
import {deliverProductionCargo} from '../src/game/production.ts';
import {supplyApproach,supplyDrops} from '../src/game/campAnchor.ts';
import {setCarriedFood} from '../src/game/tradeFood.ts';
import {initializeSurvival} from '../src/game/survivalNeeds.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {markStolenLoad,claimParcel,cargoOwner,droppedParcels,beginLootReturn,tickStolenCargo,stolenCargoAI,STOLEN_CARGO_RULES} from '../src/game/stolenCargo.ts';

// Controlled fixture: flat dry world, team 0 (the owner) with a finished hall and
// four idle adults; team 1 has its own hall far away; a team-3 raider holds
// goods stolen from team 0. Raids, weather and births are suppressed.
function flat(g){const size=g.world.size;for(let z=0;z<=SEGS;z++)for(let x=0;x<=SEGS;x++)g.world.heights[z*(SEGS+1)+x]=4;g.world.rivers=[];g.world.features=[];g.rebuildWalk();for(const u of g.state.units)u.y=g.height(u.x,u.z);for(const b of g.state.buildings)b.y=g.height(b.x,b.z);}
function fixture({adults=4}={}){const g=new Game();g.reset(123456,3);g.enterIsland();g.state.units=[];g.state.buildings=[];g.state.autoWorkEnabled=false;g.state.growthPolicy='stable';g.state.birthT=10000;g.state.conflict='quiet';g.state.weather='clear';g.state.weatherT=10000;g.state.raidT=10000;g.state.nightWork=true;g.state.rivalKnowledge=[];
 for(const t of g.state.tribes)Object.assign(t,{food:600,foodLots:undefined,wood:100,stone:0,copper:0,iron:0,aggro:0,hostile:false,ally:false,trust:.8,tension:0,thinkT:10000});
 const hall=g.makeBld('townhall',0,-30,0);g.state.buildings.push(hall);g.state.buildings.push(g.makeBld('townhall',300,300,1));
 const people=[];for(let i=0;i<adults;i++){const u=g.spawnUnit('worker',-8-i*3,-52,0);u.order='hold';people.push(u);}
 const far=g.spawnUnit('worker',300,310,1);far.order='hold';far.jobLock=true;
 const raider=g.spawnUnit('spearman',60,-30,3);raider.order='hold';raider.jobLock=true;raider.militia=true;
 flat(g);initializeSurvival(g);g.state.scoutTimer=1000;g.state.coastalTradeReviewAt=1e8;
 return {g,hall,people,raider,far};}
function drive(g,seconds,until=()=>false){const end=g.state.time+seconds;while(g.state.time<end&&!until()){g.state.paused=false;const t=g.state.time;g.step(.1);assert.ok(g.state.time>t, "simulation clock stopped: "+g.state.ended);}assert.deepEqual(g.simulationErrors,[]);}
function reload(g){const copy=decodeGame(JSON.parse(JSON.stringify(encodeGame(g))));flat(copy);copy.seaT=1e9;copy.calamityT=1e9;return copy;}
/** Raider steals goods from team 0 (the same marking call the raid AI makes). */
function steal(g,raider,kind='wood',amount=20){raider.carry=amount;raider.carryType=kind;raider.carryFood=kind==='food'?'provisions':undefined;markStolenLoad(g,raider,0);}
function kill(g,u){u.hp=0;g.step(.1);}
const total=(g,k)=>g.tribe(0)[k];

test('raider killed carrying stolen goods: a finite parcel with the exact amount, owner remembered, nothing created or destroyed',()=>{
 const {g,raider}=fixture();steal(g,raider,'wood',20);assert.equal(cargoOwner(g,raider),0);
 const wood=total(g,'wood');raider.x=40;raider.z=-30;kill(g,raider);
 const ps=droppedParcels(g);assert.equal(ps.length,1);const p=ps[0];
 assert.equal(p.kind,'wood');assert.equal(p.amount,20);assert.equal(p.originalOwnerTeam,0);assert.equal(p.fromTeam,3);assert.equal(Math.round(p.x),40);
 assert.equal(g.state.units.some(u=>u.id===raider.id),false);assert.equal(total(g,'wood'),wood,'owner stock untouched by the drop itself');
 assert.equal(g.state.droppedCargo.ledger.dropped,20);assert.equal(g.state.droppedCargo.marks.length,0);
 // A non-raider carrier drops its own goods the same way.
 const {g:g2,people}=fixture();const w=people[0];w.carry=12;w.carryType='stone';w.hp=0;g2.step(.1);const q=droppedParcels(g2)[0];assert.equal(q.amount,12);assert.equal(q.kind,'stone');assert.equal(q.originalOwnerTeam,0);
 // Food keeps its kind.
 const {g:g3,raider:r3}=fixture();steal(g3,r3,'food',4);kill(g3,r3);assert.equal(droppedParcels(g3)[0].food,'provisions');
});

for(const amount of [12,.125])test(`automatic recovery skips numerical residue and delivers ${amount} food after Continue`,()=>{
 let {g,raider,people,hall}=fixture({adults:1});
 const [worker]=people;
 const residue=4.055034760192252e-15;
 setCarriedFood(raider,{provisions:residue,berries:amount});
 assert.equal(markStolenLoad(g,raider,0),true);
 raider.x=15;raider.z=-52;
 kill(g,raider);
 const dust=droppedParcels(g).find(p=>p.food==='provisions');
 const useful=droppedParcels(g).find(p=>p.food==='berries');
 assert.equal(dust?.amount,residue);
 assert.equal(useful?.amount,amount);
 assert.equal(useful.claimedBy,worker.id,'the one eligible adult takes the usable lot');
 assert.equal(dust.claimedBy,undefined);
 drive(g,60,()=>g.state.units.find(u=>u.id===worker.id).carryFood==='berries');
 assert.equal(g.state.units.find(u=>u.id===worker.id).carry,amount);
 validateGameSnapshotForWrite(encodeGame(g));
 g=reload(g);
 assert.equal(g.state.units.find(u=>u.id===worker.id).carryFood,'berries');
 const delivery=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.storeId===hall.id);
 drive(g,100,delivery);
 assert.equal(delivery()?.amount,amount);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,amount);
 assert.equal(droppedParcels(g).find(p=>p.id===dust.id)?.amount,residue);
});

test('the owner’s nearest free adult walks there, picks up, returns to the real cache and deposits: stock restored exactly',()=>{
 const {g,people,raider,hall}=fixture();const before=total(g,'wood');
 // The goods were taken out of the owner's stock when stolen.
 g.tribe(0).wood-=20;steal(g,raider,'wood',20);raider.x=45;raider.z=-30;kill(g,raider);
 const p=droppedParcels(g)[0];assert.ok(p);
 drive(g,5,()=>p.claimedBy!==undefined);assert.ok(p.claimedBy!==undefined,JSON.stringify(g.state.droppedCargo));
 const runner=g.state.units.find(u=>u.id===p.claimedBy);assert.equal(runner.team,0);
 const nearest=[...people].sort((a,b)=>Math.hypot(a.x-45,a.z+30)-Math.hypot(b.x-45,b.z+30))[0];assert.equal(runner.id,nearest.id,'nearest free adult is dispatched');
 const start=Math.hypot(runner.x-45,runner.z+30);assert.ok(start>20);
 drive(g,2);assert.ok(Math.hypot(runner.x-45,runner.z+30)<start,'walks, never teleports');assert.equal(total(g,'wood'),before-20,'stock unchanged while walking');
 drive(g,60,()=>runner.carry>0);assert.equal(runner.carry,20);assert.equal(runner.carryType,'wood');assert.equal(droppedParcels(g).length,0,'parcel consumed exactly');
 assert.equal(total(g,'wood'),before-20,'goods are in hands, not in stock');
 drive(g,120,()=>g.state.droppedCargo.trips.length===0);
 assert.equal(total(g,'wood'),before,'cache total restored exactly');assert.equal(runner.carry,0);
 const l=g.state.droppedCargo.ledger;assert.deepEqual([l.dropped,l.pickedUp,l.deposited,l.depositedByOwner],[20,20,20,20]);
 assert.ok(Math.hypot(runner.x-hall.x,runner.z-hall.z)<14,'deposit happened at the hall');assert.equal(g.state.droppedCargo.trips.length,0);
});

test('automatic recovery skips a disconnected nearer adult and delivers by the reachable route',()=>{
 const {g,hall,people,raider}=fixture({adults:2});
 const [nearer,reachable]=people;
 hall.x=-48;
 Object.assign(raider,{x:-24,z:-52});
 nearer.x=18;
 reachable.x=-72;
 for(let x=0;x<=SEGS;x++){
  if(Math.abs((x/SEGS-.5)*g.world.size)>8)continue;
  for(let z=0;z<=SEGS;z++)g.world.heights[z*(SEGS+1)+x]=-20;
 }
 g.rebuildWalk();
 assert.equal(g.workBoard.connected(g,nearer.x,nearer.z,raider.x,raider.z),false);
 assert.equal(g.workBoard.connected(g,reachable.x,reachable.z,raider.x,raider.z),true);

 reachable.jobLock=true;
 const before=total(g,'wood');
 g.tribe(0).wood-=20;
 steal(g,raider);
 kill(g,raider);
 const [parcel]=droppedParcels(g);
 assert.equal(parcel.lastReason,'unreachable');
 assert.equal(parcel.claimedBy,undefined);

 reachable.jobLock=false;
 drive(g,STOLEN_CARGO_RULES.scanSeconds+2,()=>parcel.claimedBy!==undefined);
 assert.equal(parcel.claimedBy,reachable.id,'the connected adult should receive the automatic assignment');
 assert.equal(nearer.cargoRecoveryId,undefined);
 drive(g,60,()=>reachable.carry>0);
 assert.equal(reachable.carry,20);
 assert.equal(total(g,'wood'),before-20);
 const delivery=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===reachable.id&&e.storeId===hall.id);
 drive(g,120,delivery);
 assert.equal(delivery()?.amount,20);
 assert.equal(total(g,'wood'),before);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,20);
 assert.equal(droppedParcels(g).length,0);
});

test('coarse connectivity cannot reserve an adult for cargo beyond shore pickup reach',()=>{
 const {g,hall,people,raider}=fixture({adults:1});
 const [worker]=people;
 hall.x=-48;
 worker.x=-32;
 for(let x=0;x<=SEGS;x++){
  if(x<SEGS/2)continue;
  for(let z=0;z<=SEGS;z++)g.world.heights[z*(SEGS+1)+x]=-3;
 }
 g.rebuildWalk();
 worker.y=g.height(worker.x,worker.z);
 const points=Array.from({length:280},(_,i)=>-12+i*.1);
 const shore=points.find(x=>{
  const spot=g.nearestWalk(worker,x,worker.z);
  return !g.walkable(x,worker.z)&&Math.hypot(spot.x-x,spot.z-worker.z)<=STOLEN_CARGO_RULES.pickupMeters&&
   g.walkable(spot.x,spot.z)&&g.workBoard.connected(g,worker.x,worker.z,spot.x,spot.z);
 });
 assert.notEqual(shore,undefined,'there is a dry approach in reach of the bank parcel');
 const sea=points.find(x=>{
  if(x<shore+4||g.walkable(x,worker.z)||!g.workBoard.connected(g,worker.x,worker.z,x,worker.z))return false;
  const spot=g.nearestWalk(worker,x,worker.z);
  return !g.walkable(spot.x,spot.z)||Math.hypot(spot.x-x,spot.z-worker.z)>STOLEN_CARGO_RULES.pickupMeters;
 });
 assert.notEqual(sea,undefined,'the water cell projects to a connected land component');
 raider.x=sea;raider.z=worker.z;
 const before=total(g,'wood');
 g.tribe(0).wood-=20;
 steal(g,raider,'wood',8);kill(g,raider);
 const [offshore]=droppedParcels(g);
 assert.equal(offshore.claimedBy,undefined);
 assert.equal(offshore.lastReason,'unreachable');

 const carrier=g.spawnUnit('spearman',shore,worker.z,3);
 carrier.jobLock=true;
 steal(g,carrier,'wood',12);kill(g,carrier);
 const bank=droppedParcels(g).find(p=>p.id!==offshore.id);
 assert.equal(bank.x,shore);
 drive(g,STOLEN_CARGO_RULES.scanSeconds+2,()=>bank.claimedBy!==undefined);
 assert.equal(bank.claimedBy,worker.id,'the worker can reach the parcel while standing on the dry bank');
 // Capture the pickup itself before the same host step can begin walking home.
 let carry=worker.carry,pickup;
 Object.defineProperty(worker,'carry',{
  configurable:true,enumerable:true,
  get:()=>carry,
  set(amount){
   if(amount>0&&!pickup)pickup={x:worker.x,z:worker.z};
   carry=amount;
  },
 });
 drive(g,60,()=>worker.carry>0);
 Object.defineProperty(worker,'carry',{value:carry,writable:true,enumerable:true,configurable:true});
 assert.ok(pickup&&g.walkable(pickup.x,pickup.z),'the worker picked up the bank cargo while standing on dry ground');
 assert.ok(Math.hypot(pickup.x-bank.x,pickup.z-bank.z)<=STOLEN_CARGO_RULES.pickupMeters);
 assert.equal(worker.carry,12);
 assert.equal(total(g,'wood'),before-20);
 const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.storeId===hall.id);
 drive(g,120,receipt);
 assert.equal(receipt()?.amount,12);
 assert.equal(total(g,'wood'),before-8);
 assert.equal(g.state.droppedCargo.ledger.depositedByOwner,12);
 const [remaining]=droppedParcels(g);
 assert.equal(remaining.id,offshore.id);
 assert.equal(remaining.amount,8);
 assert.equal(remaining.originalOwnerTeam,0);
 assert.equal(remaining.claimedBy,undefined);
});

for(const layout of ['near hall first','distant warehouse first','all stores distant']){
 test(`owner recovery uses a local cache (${layout})`,()=>{
  const {g,hall,people,raider}=fixture({adults:1});
  const [worker]=people;
  const warehouse=g.makeBld('warehouse',-200,-52,0);
  if(layout==='near hall first')g.state.buildings.push(warehouse);
  else g.state.buildings.unshift(warehouse);
  hall.x=layout==='all stores distant'?200:24;
  hall.z=-66;
  raider.x=10;
  raider.z=-52;
  flat(g);

  const sites=supplyDrops(g,0);
  assert.deepEqual(sites.map(site=>site.id),layout==='near hall first'?[hall.id,warehouse.id]:[warehouse.id,hall.id]);
  assert.ok(Math.hypot(warehouse.x-raider.x,warehouse.z-raider.z)>STOLEN_CARGO_RULES.ownerHomeMeters);
  assert.equal(g.workBoard.connected(g,worker.x,worker.z,raider.x,raider.z),true);
  const hasNearbyHall=layout!=='all stores distant';
  assert.equal(Math.hypot(hall.x-raider.x,hall.z-raider.z)<=STOLEN_CARGO_RULES.ownerHomeMeters,hasNearbyHall);

  const stock=total(g,'wood');
  g.tribe(0).wood-=20;
  steal(g,raider);
  kill(g,raider);
  const [parcel]=droppedParcels(g);
  if(!hasNearbyHall){
   drive(g,STOLEN_CARGO_RULES.scanSeconds+2);
   assert.equal(parcel.lastReason,'too-far');
   assert.equal(parcel.claimedBy,undefined);
   assert.equal(parcel.amount,20);
   return;
  }
  assert.equal(parcel.claimedBy,worker.id);
  drive(g,60,()=>worker.carry>0);
  assert.equal(worker.carry,20);
  assert.equal(total(g,'wood'),stock-20);
  const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===worker.id&&e.storeId===hall.id);
  drive(g,120,receipt);
  assert.equal(receipt()?.amount,20);
  assert.equal(total(g,'wood'),stock);
  assert.equal(g.state.droppedCargo.ledger.depositedByOwner,20);
  assert.equal(droppedParcels(g).length,0);
 });
}

test('a parcel larger than one carry capacity takes several real trips and conserves every unit',()=>{
 const {g,people,raider}=fixture({adults:1});const before=total(g,'stone'),cap=24;
 // Two carriers fall in the same spot. The unrelated living raider from the
 // pursuit fixture would sound the defense horn on every approach to the load.
 g.state.units=g.state.units.filter(u=>u!==raider);
 const a=g.spawnUnit('worker',30,-30,0);a.carry=20;a.carryType='stone';a.jobLock=true;a.order='hold';const b=g.spawnUnit('worker',30.5,-30,0);b.carry=20;b.carryType='stone';b.jobLock=true;b.order='hold';
 a.hp=0;b.hp=0;g.step(.1);const p=droppedParcels(g)[0];assert.equal(droppedParcels(g).length,1);assert.equal(p.amount,40);
 const runner=people[0],loads=[];let last=0;
 for(let i=0;i<4000&&droppedParcels(g).length+g.state.droppedCargo.trips.length>0;i++){
  g.state.paused=false;g.step(.1);
  if(runner.carry>0&&runner.carry!==last){loads.push(runner.carry);assert.ok(runner.carry<=cap);}
  last=runner.carry;
  assert.equal(droppedParcels(g).reduce((n,p)=>n+p.amount,0)+runner.carry+total(g,'stone')-before,40);
 }
 assert.equal(droppedParcels(g).length,0);assert.deepEqual(loads,[cap,40-cap]);assert.equal(g.state.droppedCargo.trips.length,0);
 assert.equal(total(g,'stone'),before+40,'all 40 units deposited, none duplicated or lost');assert.equal(g.state.droppedCargo.ledger.deposited,40);assert.deepEqual(g.simulationErrors,[]);
});

test('bounded pursuit: owner adults chase a fleeing raider within a time cap, then stand down to prior work',()=>{
 const {g,people,raider}=fixture();raider.team=1;raider.hp=raider.maxHp*100;raider.maxHp=raider.hp;raider.dmg=0;steal(g,raider,'wood',20);raider.x=10;raider.z=-50;
 raider.order='hold';
 drive(g,4,()=>g.state.droppedCargo.trips.some(t=>t.phase==='chase'));
 const chasers=g.state.droppedCargo.trips.filter(t=>t.phase==='chase');assert.ok(chasers.length>=1&&chasers.length<=STOLEN_CARGO_RULES.chaseMaximumPerRaider,JSON.stringify(g.state.droppedCargo.trips));
 // The raider flees faster than the chasers can close.
 const t0=g.state.time;let quit;
 for(let i=0;i<900&&!quit;i++){raider.x+=.7;g.state.paused=false;g.step(.1);quit=g.state.droppedCargo.reasons['pursuit-time']||g.state.droppedCargo.reasons['pursuit-distance']||g.state.droppedCargo.reasons['pursuit-hurt'];}
 assert.ok(quit,JSON.stringify(g.state.droppedCargo));assert.ok(g.state.time-t0<=STOLEN_CARGO_RULES.chaseSeconds+6,'stood down within the cap');
 assert.equal(g.state.droppedCargo.trips.filter(t=>t.phase==='chase').length,0);
 for(const p of people)assert.ok(['idle','hold','gather'].includes(p.order),`order ${p.order}`);
 assert.ok(g.state.droppedCargo.rest.length>=1,'stand-down rest prevents immediate re-chase');assert.equal(raider.carry,20,'the load is still the raider’s; nothing moved');assert.equal(g.state.droppedCargo.parcels.length,0);
});

test('save and reload in the middle of retrieval: claim, walk, carry and deposit survive; strict validation passes',()=>{
 let {g,raider}=fixture();const before=total(g,'wood');g.tribe(0).wood-=20;steal(g,raider,'wood',20);raider.x=45;raider.z=-30;kill(g,raider);
 drive(g,5,()=>droppedParcels(g)[0].claimedBy!==undefined);let p=droppedParcels(g)[0];const id=p.claimedBy;assert.ok(id);
 g=reload(g);assert.doesNotThrow(()=>decodeGame(encodeGame(g)));p=droppedParcels(g)[0];assert.equal(p.claimedBy,id);assert.equal(g.state.droppedCargo.trips[0].phase,'walk');
 let runner=g.state.units.find(u=>u.id===id);drive(g,60,()=>runner.carry>0);assert.equal(runner.carry,20);
 g=reload(g);runner=g.state.units.find(u=>u.id===id);assert.equal(runner.carry,20);assert.equal(g.state.droppedCargo.trips[0].phase,'return');
 drive(g,120,()=>g.state.droppedCargo.trips.length===0);assert.equal(total(g,'wood'),before);assert.equal(g.state.droppedCargo.ledger.deposited,20);
});

test('old saves load: no field means no parcels; malformed state is rejected',()=>{
 const {g,raider}=fixture();assert.equal(g.state.droppedCargo,undefined);const old=JSON.parse(JSON.stringify(encodeGame(g)));
 assert.ok(!('droppedCargo' in old.state));assert.deepEqual(droppedParcels(decodeGame(old)),[]);
 steal(g,raider);raider.x=45;raider.hp=0;g.step(.1);
 assert.equal(g.state.droppedCargo.trips.length,1);
 const saved=JSON.stringify(encodeGame(g)),copy=()=>JSON.parse(saved);
 const corrupt=edit=>{
  const d=copy();edit(d.state.droppedCargo);
  assert.throws(()=>validateGameSnapshotForWrite(d),/validCoastalTradeState/);
  assert.throws(()=>decodeGame(d),/validDroppedCargoState/);
 };
 corrupt(r=>r.parcels[0].amount=-3);
 corrupt(r=>r.parcels[0].kind='unknownMetal');
 corrupt(r=>r.parcels[0].claimedBy=999999);
 corrupt(r=>r.trips[0].unitId=999999);
 // Gold is a legitimate bulk trade item. Reject an unknown kind above and
 // require an actual gold record to survive loading with its amount intact.
 const gold=copy();gold.state.droppedCargo.parcels[0].kind='gold';
 const [metal]=droppedParcels(decodeGame(gold));assert.equal(metal.kind,'gold');assert.equal(metal.amount,20);
 // A dead actor's previously issued id is stale. Release its claim while
 // keeping all the goods available, without mutating the original save.
 const stale=copy(),r=stale.state.droppedCargo;
 r.parcels[0].claimedBy=r.trips[0].unitId=raider.id;
 const recovered=decodeGame(stale);assert.equal(recovered.state.droppedCargo.trips.length,0);
 assert.equal(droppedParcels(recovered)[0].claimedBy,undefined);assert.equal(droppedParcels(recovered)[0].amount,20);
 assert.equal(r.parcels[0].claimedBy,raider.id);validateGameSnapshotForWrite(encodeGame(recovered));
});

test('two units claiming one parcel never duplicate goods; unreachable and ineligible claims record reasons',()=>{
 const {g,people,raider}=fixture();g.tribe(0).wood-=20;steal(g,raider,'wood',20);raider.x=45;raider.z=-30;kill(g,raider);const p=droppedParcels(g)[0];
 const first=g.state.units.find(u=>u.id===p.claimedBy),other=people.find(u=>u!==first);assert.ok(first,'dispatch already claimed it');assert.equal(claimParcel(g,other,p.id),false,'second claim refused');assert.equal(g.state.droppedCargo.reasons.claimed,1);
 // Force the worst case: both walk the same parcel with the claim erased.
 delete p.claimedBy;g.state.droppedCargo.trips.push({unitId:other.id,team:0,phase:'walk',startedAt:g.state.time,deadline:g.state.time+200,originX:other.x,originZ:other.z,parcelId:p.id,owner:0,finder:false});other.order='move';
 const before=total(g,'wood');drive(g,150,()=>g.state.droppedCargo.trips.length===0&&droppedParcels(g).length===0);
 assert.equal(total(g,'wood'),before+20,'goods delivered once');assert.equal(g.state.droppedCargo.ledger.pickedUp,20);assert.equal(droppedParcels(g).length,0);
 // Ineligible: a prisoner-like busy unit is refused with a recorded reason.
 const {g:g2,people:p2,raider:r2}=fixture();steal(g2,r2);kill(g2,r2);const q=droppedParcels(g2)[0];p2[0].jobLock=true;assert.equal(claimParcel(g2,p2[0],q.id),false);assert.equal(q.lastReason,'not-eligible');
});

test('finders keepers: another team takes an unclaimed parcel only after the owner grace period; owner-first',()=>{
 // A living but committed adult keeps the owner society in play without providing a recovery worker.
 const {g,raider,far,people}=fixture({adults:1});people[0].jobLock=true;steal(g,raider,'wood',20);raider.x=290;raider.z=300;kill(g,raider);const p=droppedParcels(g)[0];
 far.jobLock=false;far.x=295;far.z=300;far.order='hold';const stock=g.tribe(1).wood;
 drive(g,30);assert.equal(p.claimedBy,undefined,'no finder before grace');assert.equal(g.state.droppedCargo.reasons['no-owner-adult']>0,true);
 g.state.time+=STOLEN_CARGO_RULES.finderGraceSeconds;drive(g,200,()=>g.state.droppedCargo.trips.length===0&&droppedParcels(g).length===0&&far.carry===0&&g.state.droppedCargo.ledger.deposited>0);
 assert.equal(g.tribe(1).wood,stock+20,'finder deposits into its own cache');assert.equal(g.state.droppedCargo.ledger.depositedByFinder,20);assert.equal(g.tribe(0).wood,100,'owner stock not invented');
});

test('end to end: owners chase an armed raider, defeat it, and bring the stolen load home',()=>{
 const {g,raider}=fixture();raider.hp=3;raider.dmg=0;g.tribe(0).wood-=20;const before=total(g,'wood')+20;steal(g,raider,'wood',20);raider.x=10;raider.z=-50;
 drive(g,300,()=>g.state.droppedCargo.ledger.deposited>=20);
 assert.equal(g.state.units.some(u=>u.id===raider.id),false,'thief died');assert.equal(g.state.droppedCargo.ledger.deposited,20);assert.equal(total(g,'wood'),before,'every stolen unit returned, none duplicated');
 assert.equal(droppedParcels(g).length,0);assert.equal(g.state.droppedCargo.trips.length,0);
});

test('simultaneous parcels reserve distinct adults in stable order and respect unavailable hands',()=>{
 const {g,raider,people}=fixture({adults:3});
 const other=g.spawnUnit('spearman',raider.x,raider.z,3);
 people[0].jobLock=true;
 for(const u of [raider,other]){u.x=14;u.z=-52;steal(g,u,u===raider?"wood":"stone");u.hp=0;}
 g.step(.1);
 const parcels=droppedParcels(g).slice().sort((a,b)=>a.id-b.id);
 assert.deepEqual(parcels.map(p=>p.claimedBy),[people[1].id,people[2].id]);
 assert.equal(new Set(g.state.droppedCargo.trips.map(t=>t.unitId)).size,2);
});

test('a recovered bulk item carrier killed on its return drops exactly the same goods, even after strict reload',()=>{
 let {g,people,raider}=fixture();
 const runnerId=people[0].id;
 // A prior trade carrier died with four finite items; its original owner retrieves the parcel.
 raider.team=1;raider.itemCargo={cordage:4};raider.tradeNeedsId=g.id();
 markStolenLoad(g,raider,0);
 raider.x=people[0].x+1;raider.z=people[0].z;raider.hp=0;
 tickStolenCargo(g,0);
 const p=droppedParcels(g)[0];assert.equal(p.amount,4);
 assert.equal(claimParcel(g,people[0],p.id),true);
 assert.equal(stolenCargoAI(g,people[0],.1),true);
 assert.equal(people[0].itemCargo?.cordage,4);
 assert.equal(g.state.droppedCargo.trips[0].phase,'return');
 g=reload(g);const runner=g.state.units.find(u=>u.id===runnerId);
 runner.hp=0;g.state.paused=false;g.step(.1);
 const parcels=droppedParcels(g).filter(p=>p.kind==='cordage');
 assert.equal(parcels.length,1);assert.equal(parcels[0].amount,4);
 assert.equal(parcels[0].originalOwnerTeam,0);
 assert.equal(g.state.droppedCargo.ledger.dropped,8);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('a returning robber with a full parcel table retains all marked bulk goods on the body until a local parcel slot opens',()=>{
 let {g,people}=fixture();let robber=people[0];const id=robber.id;
 const raidBandId=g.id(),otherRaidBandId=g.id();
 robber.itemCargo={pottery:3};markStolenLoad(g,robber,1,raidBandId);
 assert.equal(beginLootReturn(g,robber,1),true);
 const r=g.state.droppedCargo;
 const other={id:g.id(),kind:'pottery',amount:5,x:robber.x,z:robber.z,originalOwnerTeam:1,fromTeam:0,droppedAt:g.state.time,raidBandId:otherRaidBandId};
 r.parcels.push(other);
 for(let i=1;i<STOLEN_CARGO_RULES.maximumParcels;i++)
  r.parcels.push({id:g.id(),kind:'stone',amount:1,x:180,z:180,originalOwnerTeam:1,fromTeam:1,droppedAt:g.state.time});
 robber.hp=0;g.step(.1);
 assert.ok(g.state.units.includes(robber),'a full table must retain the body');
 assert.equal(robber.itemCargo?.pottery,3);assert.equal(cargoOwner(g,robber),1);
 assert.equal(other.amount,5,'another raid band cannot absorb the load');
 validateGameSnapshotForWrite(encodeGame(g));g=reload(g);
 robber=g.state.units.find(u=>u.id===id);
 g.state.droppedCargo.parcels.pop();g.tribe(1).stone+=1;
 tickStolenCargo(g,0);
 const p=droppedParcels(g).find(p=>p.kind==='pottery'&&p.raidBandId===raidBandId);assert.ok(p);
 assert.equal(droppedParcels(g).find(p=>p.id===other.id)?.amount,5);
 assert.equal(p.amount,3);assert.equal(p.originalOwnerTeam,1);assert.equal(robber.itemCargo,undefined);
 tickStolenCargo(g,0);assert.equal(g.state.droppedCargo.ledger.dropped,3,'retry never duplicates the goods');
 validateGameSnapshotForWrite(encodeGame(g));
});

for(const mode of ['current pickup','legacy return','legacy return with full marks'])test(`a move order preserves owned cordage through death and Continue (${mode})`,()=>{
 let {g,people,raider}=fixture();
 let runner=people[0];
 const originalMarks=[];
 raider.itemCargo={cordage:4};
 assert.equal(markStolenLoad(g,raider,runner.team),true);
 raider.x=runner.x+1;raider.z=runner.z;raider.hp=0;
 tickStolenCargo(g,0);
 const [parcel]=droppedParcels(g);
 assert.equal(claimParcel(g,runner,parcel.id),true);
 assert.equal(stolenCargoAI(g,runner,.1),true);
 assert.equal(runner.itemCargo?.cordage,4);
 if(mode!=='current pickup'){
  g.state.droppedCargo.marks=[];
  if(mode==='legacy return with full marks'){
   for(let i=0;i<STOLEN_CARGO_RULES.maximumMarks;i++){
    const carrier=g.spawnUnit('worker',100+i,100,1);
    carrier.itemCargo={pottery:1};carrier.jobLock=true;
    assert.equal(markStolenLoad(g,carrier,0),true);
    originalMarks.push({unitId:carrier.id,owner:0});
   }
  }
  validateGameSnapshotForWrite(encodeGame(g));g=reload(g);
  runner=g.state.units.find(u=>u.id===runner.id);
 }else{
  tickStolenCargo(g,.1);
  assert.equal(g.state.droppedCargo.trips.some(t=>t.phase==='chase'),false,'neighbors do not chase an owner recovering their own load');
 }
 runner.selected=true;g.issueMove(runner.x-20,runner.z);
 assert.equal(runner.order,'move');
 assert.equal(g.state.droppedCargo.trips.length,0);
 validateGameSnapshotForWrite(encodeGame(g));g=reload(g);
 const loaded=g.state.units.find(u=>u.id===runner.id);
 assert.equal(loaded.order,'move');assert.equal(loaded.itemCargo?.cordage,4);
 if(originalMarks.length){
  const marks=g.state.droppedCargo.marks.map(({unitId,owner})=>({unitId,owner}));
  assert.deepEqual(marks,[...originalMarks,{unitId:loaded.id,owner:loaded.team}],'the older load does not displace any of the 64 live marks');
  const finder=g.state.units.find(u=>u.id===people[1].id);
  const ground={id:g.id(),kind:'pottery',amount:2,x:finder.x,z:finder.z,originalOwnerTeam:1,fromTeam:1,droppedAt:g.state.time};
  g.state.droppedCargo.parcels.push(ground);
  assert.equal(claimParcel(g,finder,ground.id),true);
  stolenCargoAI(g,finder,.1);
  assert.equal(ground.amount,2,'reserve capacity is only for loads already in transit');
  assert.equal(ground.lastReason,'mark-cap');
 }
 const start=loaded.x;drive(g,1);
 assert.ok(loaded.x<start-.1,'the new order still moves the loaded worker');
 loaded.hp=0;drive(g,.1);
 const drops=droppedParcels(g).filter(p=>p.kind==='cordage');
 assert.equal(drops.length,1,'the physical load falls at the body');
 assert.equal(drops[0].amount,4);assert.equal(drops[0].originalOwnerTeam,runner.team);
 assert.equal(drops[0].x,loaded.x);assert.equal(g.state.droppedCargo.ledger.dropped,8);
 assert.deepEqual(g.state.droppedCargo.marks.map(({unitId,owner})=>({unitId,owner})),originalMarks);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('a foreign finder leaves unbanded pottery on the ground until there is a mark slot',()=>{
 let {g,people,raider}=fixture();
 const finder=people[0];
 raider.itemCargo={pottery:3};assert.equal(markStolenLoad(g,raider,1),true);
 raider.x=finder.x+1;raider.z=finder.z;raider.hp=0;
 tickStolenCargo(g,0);
 const [parcel]=droppedParcels(g);
 for(let i=0;i<STOLEN_CARGO_RULES.maximumMarks;i++){
  const carrier=g.spawnUnit('worker',100+i,100,1);
  carrier.itemCargo={cordage:1};carrier.jobLock=true;
  assert.equal(markStolenLoad(g,carrier,0),true);
 }
 assert.equal(claimParcel(g,finder,parcel.id),true);
 stolenCargoAI(g,finder,.1);
 assert.equal(parcel.amount,3,'a saturated mark table must not lose the owner');
 assert.equal(parcel.claimedBy,undefined);assert.equal(finder.itemCargo,undefined);
 assert.equal(parcel.lastReason,'mark-cap');
 const [released]=g.state.droppedCargo.marks;
 const freed=g.state.units.find(u=>u.id===released.unitId);
 freed.hp=0;tickStolenCargo(g,0);
 assert.equal(claimParcel(g,finder,parcel.id),true);
 stolenCargoAI(g,finder,.1);
 assert.equal(finder.itemCargo?.pottery,3);assert.equal(cargoOwner(g,finder),1);
 validateGameSnapshotForWrite(encodeGame(g));g=reload(g);
 const loaded=g.state.units.find(u=>u.id===finder.id);
 loaded.hp=0;drive(g,.1);
 const pottery=droppedParcels(g).filter(p=>p.kind==='pottery');
 assert.equal(pottery.length,1);assert.equal(pottery[0].amount,3);
 assert.equal(pottery[0].originalOwnerTeam,1);
 validateGameSnapshotForWrite(encodeGame(g));
});


test('ordinary unloading retires raid provenance before unrelated ore is picked up and saved',()=>{
 let {g,hall,people,raider}=fixture();
 const runner=people[0];
 const spot=supplyApproach(g,runner,hall);assert.ok(spot);
 Object.assign(runner,spot);
 const band=g.id();
 raider.itemCargo={pottery:3};markStolenLoad(g,raider,1,band);
 raider.x=runner.x+1;raider.z=runner.z;raider.hp=0;
 tickStolenCargo(g,0);
 const [parcel]=droppedParcels(g);
 assert.equal(claimParcel(g,runner,parcel.id),true);
 assert.equal(stolenCargoAI(g,runner,.1),true);
 assert.equal(runner.itemCargo?.pottery,3);
 runner.selected=true;g.issueMove(spot.x,spot.z);
 assert.equal(runner.order,'move');
 assert.equal(g.state.droppedCargo.trips.length,0);
 const stored=g.tribe(0).items?.pottery||0;
 assert.equal(deliverProductionCargo(g,runner),true,'the real cache receives the interrupted load');
 assert.equal(g.tribe(0).items.pottery,stored+3);

 // The next load starts before the periodic custody sweep.
 runner.itemCargo={copperOre:2};
 validateGameSnapshotForWrite(encodeGame(g));g=reload(g);
 const loaded=g.state.units.find(u=>u.id===runner.id);
 loaded.hp=0;drive(g,.1);
 const [ore]=droppedParcels(g).filter(p=>p.kind==='copperOre');
 assert.ok(ore);
 assert.equal(ore.amount,2);
 assert.equal(ore.originalOwnerTeam,runner.team,'ordinary ore never inherits the unloaded parcel owner');
 assert.equal(ore.raidBandId,undefined);
 assert.equal(g.tribe(0).items.pottery,stored+3);
 validateGameSnapshotForWrite(encodeGame(g));
});

test('a blocked unload and a partial unload keep custody of the goods still in hand',()=>{
 const {g,hall,people}=fixture();
 const runner=people[0];
 const spot=supplyApproach(g,runner,hall);assert.ok(spot);
 Object.assign(runner,spot);
 const band=g.id();
 runner.itemCargo={pottery:3};runner.carry=4;runner.carryType='wood';
 markStolenLoad(g,runner,1,band);
 const stock=g.tribe(0).items??={};stock.pottery=10000;
 assert.equal(deliverProductionCargo(g,runner),false);
 assert.equal(runner.itemCargo.pottery,3);assert.equal(cargoOwner(g,runner),1);
 stock.pottery=0;
 assert.equal(deliverProductionCargo(g,runner),true);
 assert.equal(stock.pottery,3);
 assert.equal(runner.carry,4);assert.equal(cargoOwner(g,runner),1);
 runner.hp=0;drive(g,.1);
 const [wood]=droppedParcels(g).filter(p=>p.kind==='wood');
 assert.ok(wood);assert.equal(wood.amount,4);
 assert.equal(wood.originalOwnerTeam,1);assert.equal(wood.raidBandId,band);
 validateGameSnapshotForWrite(encodeGame(g));
});
