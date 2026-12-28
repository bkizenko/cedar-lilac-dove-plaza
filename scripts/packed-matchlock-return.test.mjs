import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {Game} from '../src/game/sim.ts';
import {reachedSupplyDrop,supplyApproach} from '../src/game/campAnchor.ts';
import {UNITS} from '../src/game/constants.ts';
import {callVillageDefense} from '../src/game/defense.ts';
import {FIREARMS,takeGun} from '../src/game/arms/firearms.ts';
import {shootAlong} from '../src/game/arms/gunfire.ts';
import {SPOILS,swapArm,takeArm,tickSpoils} from '../src/game/arms/spoils.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {run} from './helpers/age-buildings.mjs';

const metres=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const stores=g=>{const t=g.tribe(0);return [t.iron,t.items.rifle,t.items.gunpowder];};
function place(g,u,{x,z}){
 Object.assign(u,{x,z,y:g.height(x,z),tx:x,tz:z});
 g.invalidateRoute(u);
}
function drySpot(g,center,radius,from,ok=()=>true){
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16,p={x:center.x+radius*Math.cos(a),z:center.z+radius*Math.sin(a)};
  if(g.walkable(p.x,p.z)&&g.workBoard.connected(g,from.x,from.z,p.x,p.z)&&g.height(p.x,p.z)>=g.waterAt(p.x,p.z)&&ok(p))return p;
 }
 assert.fail('connected dry site at '+radius);
}
function save(g){
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(raw);
 return raw;
}
function setup({gun='matchlock',pickUp=true}={}){
 const {request}=newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:6,seed:42}));
 const g=new Game();
 g.reset(42,21,request);g.enterIsland();
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall');
 const actor=g.state.units.find(u=>u.team===0&&u.type==='worker'&&u.id%6!==0&&!u.maturesAt);
 assert.ok(hall&&actor);
 Object.assign(g.state,{units:[actor],buildings:[hall],wildlife:[],livestock:[],autoWorkEnabled:false,
  weather:'clear',weatherT:10000,raidT:10000,birthT:10000,visitorTimer:900,nightWork:true,conflict:'balanced'});
 delete g.state.fullAutonomy;
 g.calamityT=10000;
 for(const tribe of g.state.tribes)tribe.thinkT=10000;
 const stock=g.tribe(0);
 Object.assign(stock,{items:{rifle:1,gunpowder:2},iron:10,wood:0,food:1200,foodLots:{provisions:1200},spears:0,blades:0,bows:0});
 if(stock.survival)stock.survival.waterLiters=100;
 g.tribe(3).alive=true;
 g.rebuildWalk();
 const front=supplyApproach(g,actor,hall);assert.ok(front);
 place(g,actor,front);
 Object.assign(actor,{homeHall:hall.id,job:'wood',jobLock:true,order:'idle'});
 const tree=g.state.trees.filter(t=>t.amount>=50&&metres(t,hall)<105&&g.walkable(t.x,t.z)&&g.workBoard.connected(g,front.x,front.z,t.x,t.z))
  .sort((a,b)=>metres(a,hall)-metres(b,hall))[0];
 assert.ok(tree);
 g.state.trees=[tree];

 const near=drySpot(g,hall,19,front);
 const enemy=g.spawnUnit(FIREARMS[gun].body,near.x,near.z,3);
 takeGun(enemy,gun,FIREARMS[gun].age);
 Object.assign(enemy,{hp:1,arrows:0,order:'attack',target:actor});
 assert.equal(callVillageDefense(g,hall,[enemy],false,0).ready,1);
 assert.equal(actor.emergency?.autoArmed,true);
 assert.deepEqual(stores(g),[10,0,0]);

 // Start the witnessed retreat at a connected field beyond the cache frontage.
 const away=drySpot(g,hall,46,front);
 place(g,actor,away);
 const contact=drySpot(g,away,2,front);
 place(g,enemy,contact);
 let hit=false;
 for(let attempt=0;attempt<12&&!hit;attempt++){
  actor.cd=0;
  hit=shootAlong(g,actor,0,1,(sx,sy,far,past)=>past?.has(enemy)?undefined:enemy);
 }
 assert.ok(hit&&enemy.hp<=0,'an actual shot defeats the raider');
 const loot=g.state.fallenArms.find(a=>a.gun===gun);
 assert.ok(loot&&metres(actor,loot)<3);
 if(pickUp){
  assert.ok(takeArm(g,actor,loot));
  assert.equal(actor.pack[0].type,'rifleman');
 }
 g.state.units=g.state.units.filter(u=>u.hp>0);
 actor.target=null;
 assert.equal(reachedSupplyDrop(g,actor),undefined);
 return {g,hall,actor,front,away,loot};
}
function from(raw,id){
 const g=decodeGame(raw),actor=g.state.units.find(u=>u.id===id);
 assert.ok(actor);
 return {g,actor};
}

test('held and packed matchlocks return the same metal after alarm expiry and Continue',()=>{
 const start=setup();
 const raw=save(start.g);
 for(const packed of [false,true]){
  let {g,actor}=from(raw,start.actor.id);
  if(packed){
   assert.ok(swapArm(g,actor,0));
   assert.equal(actor.pack[0].gun,'matchlock');
   const packedSave=save(g);
   if(process.env.HW_PACKED_RETURN_FIXTURE)writeFileSync(process.env.HW_PACKED_RETURN_FIXTURE,JSON.stringify({
    payload:serializeStoredSave(packedSave),actor:actor.id,hall:start.hall.id,time:g.state.time,
   }));
   ({g,actor}=from(packedSave,actor.id));
  }
  const had=stores(g),returns=[];
  g.observeDefenseKit=(action,u,cache)=>action==='return'&&u.id===actor.id?()=>returns.push({
   id:cache.id,distance:metres(u,cache),stock:stores(g),
  }):undefined;
  const receipt=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===actor.id&&e.resource==='wood');
  run(g,260,()=>{
   if(!returns.length)assert.deepEqual(stores(g),had,'the pack cannot credit stock from the field');
   return !!receipt();
  });
  console.log('matchlock return',JSON.stringify({packed,actor:actor.id,start:metres(start.away,start.hall),returns,receipt:receipt(),job:actor.job,lock:actor.jobLock}));
  assert.equal(returns.length,1);
  assert.equal(returns[0].id,start.hall.id);
  assert.deepEqual(returns[0].stock,[10+UNITS.arquebusier.iron,1,0]);
  assert.deepEqual(stores(g),returns[0].stock);
  assert.equal(actor.type,'worker');
  assert.equal(actor.pack,undefined);
  assert.equal(actor.job,'wood');assert.equal(actor.jobLock,true);
  assert.equal(receipt().storeId,start.hall.id);
  assert.ok(receipt().amount>0);
  save(g);
 }
});

test('a civilian carrying a packed firearm unloads it only when actually at a cache',()=>{
 const original=setup();
 const {hall,front}=original;
 let {g,actor}=original;
 assert.ok(swapArm(g,actor,0));
 // Legacy-admissible civilian with a packed weapon and no active arming duty.
 Object.assign(actor,{type:'worker',militia:false,emergency:undefined});
 delete actor.firearm;delete actor.arrows;
 ({g,actor}=from(save(g),actor.id));
 const early=stores(g);
 tickSpoils(g);
 assert.deepEqual(stores(g),early);
 assert.equal(actor.pack?.[0]?.gun,'matchlock');
 place(g,actor,front);
 assert.equal(reachedSupplyDrop(g,actor)?.id,hall.id);
 g.state.time+=8.1;
 tickSpoils(g);
 assert.deepEqual(stores(g),[early[0]+UNITS.arquebusier.iron,early[1],early[2]]);
 assert.equal(actor.pack,undefined);
});


function holdPost(g,p,team){
 const guard=g.spawnUnit('spearman',p.x,p.z,team);
 Object.assign(guard,{order:'hold',stationOnArrival:true});
 return guard.id;
}

function leaveOnField(gun){
 const start=setup({gun,pickUp:false});
 const {g,actor,hall,loot}=start;
 const guard=holdPost(g,drySpot(g,loot,3,start.front),0);
 const returns=[];
 g.observeDefenseKit=(action,u,cache)=>action==='return'&&u.id===actor.id?()=>returns.push(cache.id):undefined;
 const delivery=()=>g.state.simulationEvents?.recent.find(e=>e.kind==='cargo_delivered'&&e.actorId===actor.id&&e.resource==='wood');
 run(g,SPOILS.gatherAfter-12,()=>!!delivery());
 assert.deepEqual(returns,[hall.id]);
 assert.deepEqual(stores(g),[10,1,0]);
 assert.equal(actor.type,'worker');
 assert.equal(actor.job,'wood');assert.equal(actor.jobLock,true);
 assert.equal(delivery().storeId,hall.id);assert.ok(delivery().amount>0);
 const timber=delivery().amount,quietAt=loot.at+SPOILS.gatherAfter;
 run(g,SPOILS.gatherAfter,()=>g.state.time>=quietAt-8);
 assert.ok(g.state.time<quietAt);
 assert.deepEqual(g.state.fallenArms,[loot]);
 const nearby=g.state.units.find(u=>u.id===guard);
 assert.equal(nearby.order,'hold');
 assert.ok(metres(nearby,loot)<SPOILS.gatherMeters);
 return {...start,guard,timber,quietAt};
}

test('unattended matchlock returns its iron once after the quiet-field sweep and Continue',()=>{
 const start=leaveOnField('matchlock');
 const {loot,quietAt,hall,front}=start,id=start.actor.id;
 const shared=save(start.g);
 const present=g=>g.state.fallenArms?.some(a=>a.gun===loot.gun&&a.at===loot.at&&a.x===loot.x&&a.z===loot.z);
 for(const contested of [false,true]){
  let {g}=from(shared,id);
  if(contested){
   g.makeHostile(1);
   const foe=holdPost(g,drySpot(g,loot,38,front),1);
   assert.ok(g.isFoe(0,1));
   g=from(save(g),id).g;
   run(g,25,()=>g.state.time>=quietAt+12);
   const rival=g.state.units.find(u=>u.id===foe);
   assert.ok(metres(rival,loot)>SPOILS.gatherMeters&&metres(rival,loot)<SPOILS.foeMeters);
   assert.ok(present(g));assert.deepEqual(stores(g),[10,1,0]);
   // The rival leaves the vicinity. The same fallen gun becomes eligible.
   g.state.units=g.state.units.filter(u=>u!==rival);
  }else if(process.env.HW_LOOSE_MATCHLOCK_FIXTURE){
   writeFileSync(process.env.HW_LOOSE_MATCHLOCK_FIXTURE,JSON.stringify({
    payload:serializeStoredSave(shared),actor:id,hall:hall.id,time:g.state.time,quietAt,loot,
   }));
  }
  assert.ok(present(g));
  run(g,25,()=>!present(g));
  console.log('loose matchlock',JSON.stringify({contested,at:g.state.time,initialAge:loot.at,stock:stores(g),timber:start.timber}));
  assert.ok(g.state.time>=quietAt);
  const expected=[10+UNITS.arquebusier.iron,1,0];
  assert.deepEqual(stores(g),expected);
  g=from(save(g),id).g;
  const done=g.state.time+17;
  run(g,20,()=>g.state.time>=done);
  assert.ok(!present(g));assert.deepEqual(stores(g),expected);
 }
});

test('the same quiet-field sweep still recovers one intact fallen rifle',()=>{
 const start=leaveOnField('repeater');
 const {g}=from(save(start.g),start.actor.id);
 assert.equal(g.state.fallenArms[0].gun,'repeater');
 assert.deepEqual(stores(g),[10,1,0]);
 run(g,25,()=>!g.state.fallenArms?.length);
 assert.ok(g.state.time>=start.quietAt);
 assert.deepEqual(stores(g),[10,2,0]);
});
