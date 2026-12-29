import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {beginWaterCollection,initializeSurvival,SURVIVAL_RULES,waterCollectionAI} from '../src/game/survivalNeeds.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {mulberry32} from '../src/game/rng.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {supplyApproach,supplyReached} from '../src/game/campAnchor.ts';
import {raiseAttackAlarm,emergencyResponse} from '../src/game/defense.ts';
import {demobilizationAI} from '../src/game/demobilization.ts';

function setup(){
 const g=new Game();
 g.reset(42,10,{size:1040,layout:'pangaea'});
 g.enterIsland();
 initializeSurvival(g);
 g.exploredAt=()=>true;
 for(const p of g.state.units)Object.assign(p,{order:'hold',jobLock:true});
 const u=g.state.units.find(p=>p.team===0&&p.type==='worker');
 Object.assign(u,{selected:true,jobLock:false,order:'idle'});
 assert.equal(beginWaterCollection(g).actorId,u.id);
 return {g,u};
}

test('idle carriers resume the same bank and partial fill, then deliver once after a strict reload',()=>{
 const {g,u}=setup(),w=u.waterWork,stock=g.tribe(0).survival;
 const before=stock.waterLiters,delivered=stock.waterDeliveredLiters;
 u.order='idle';
 g.workerAI(u,.1);
 assert.equal(u.order,'hold');
 assert.equal(u.waterWork,w);
 assert.equal(w.phase,'outbound');
 assert.equal(w.liters,0);
 u.x=w.bankX;u.z=w.bankZ;
 waterCollectionAI(g,u,1);
 assert.equal(w.phase,'collecting');
 assert.equal(w.progressSeconds,1);
 u.order='idle';
 g.workerAI(u,1);
 assert.equal(w.progressSeconds,2);
 assert.equal(u.order,'hold');
 waterCollectionAI(g,u,SURVIVAL_RULES.collectSeconds);
 const load=w.liters;
 assert.equal(w.phase,'returning');
 assert.ok(load>0);
 assert.equal(stock.waterLiters,before);
 u.order='idle';
 const raw=JSON.parse(JSON.stringify(encodeGame(g)));
 validateGameSnapshotForWrite(structuredClone(raw));
 const game=decodeGame(raw),v=game.state.units.find(p=>p.id===u.id);
 assert.equal(v.waterWork.liters,load);
 const restored=game.tribe(0).survival;
 game.workerAI(v,.1);
 assert.equal(v.order,'hold');
 assert.equal(v.waterWork.liters,load);
 assert.equal(restored.waterLiters,before);
 const spot=supplyApproach(game,v,game.nearestDrop(v.x,v.z,v.team));
 assert.ok(spot);
 v.x=spot.x;v.z=spot.z;
 game.workerAI(v,.1);
 assert.equal(v.waterWork,undefined);
 assert.equal(v.order,'idle');
 assert.equal(waterCollectionAI(game,v,.1),false);
 assert.equal(restored.waterDeliveredLiters,delivered+load);
 assert.equal(restored.waterLiters,before+load);
});

test('idle recovery respects paused jobs, other assignments, emergencies, and explicit orders',()=>{
 const {g,u}=setup();
 for(const change of [{order:'move'},{order:'attack'},{order:'build'},{order:'gather'},
  {order:'return'},{recalled:true},{emergency:{defending:true}},{productionProjectId:17},
  {carry:1},{resting:true},{militia:true},{waterWork:{...u.waterWork,paused:true}}]){
  const actor={...u,order:'idle',...change};
  const work=structuredClone(actor.waterWork);
  assert.equal(waterCollectionAI(g,actor,.1),false);
  assert.equal(actor.order,change.order??'idle');
  assert.deepEqual(actor.waterWork,work);
 }
});

test('the same recovery applies to rival workers and keeps cargo if every drop is blocked',()=>{
 const {g,u}=setup();
 const actor={...u,team:1,order:'idle',waterWork:{...u.waterWork,phase:'returning',liters:24}};
 // Camps survive loss of a hall. Block both building and camp approaches.
 g.walkable=()=>false;
 g.interactionSpot=()=>null;
 const stock=g.tribe(1).survival,before=stock.waterLiters;
 assert.equal(waterCollectionAI(g,actor,.1),true);
 assert.equal(actor.order,'hold');
 assert.equal(actor.waterWork.liters,24);
 assert.equal(stock.waterLiters,before);
 assert.match(actor.workReason,/waiting for a reachable/);
});

function alarmAtStore(g,u){
 const drop=g.nearestDrop(u.x,u.z,u.team);
 const spot=supplyApproach(g,u,drop);
 assert.ok(spot);
 Object.assign(u,{x:spot.x,z:spot.z});
 Object.assign(g.tribe(u.team),{spears:1,bows:0,blades:0});
 raiseAttackAlarm(g,u,3);
 assert.equal(u.emergency?.autoArmed,true);
 assert.equal(g.tribe(u.team).spears,0);
 g.state.time+=11;
 assert.equal(emergencyResponse(g,u,.1),false);
 assert.equal(u.demobilizing,true);
}

test('a borrowed spear returns before the same unfinished water trip resumes after reload',()=>{
 const random=Math.random;
 Math.random=mulberry32(42);
 try{
  const {g,u}=setup(),w=u.waterWork;
  u.x=w.bankX;u.z=w.bankZ;
  waterCollectionAI(g,u,1);
  assert.equal(w.progressSeconds,1);
  alarmAtStore(g,u);
  const continueSnapshot=game=>{
   const raw=JSON.parse(JSON.stringify(encodeGame(game)));
   validateGameSnapshotForWrite(raw);
   return raw;
  };
  let game=decodeGame(continueSnapshot(g)),v=game.state.units.find(p=>p.id===u.id);
  const start=game.state.time,deliveryBefore=game.tribe(0).survival.waterDeliveredLiters;
  const step=()=>{
   game.state.raidT=10000;
   game.state.autoWorkEnabled=false;
   game.state.paused=false;
   const x=v.x,z=v.z;
   game.step(.1);
   assert.ok(Math.hypot(v.x-x,v.z-z)<1,'the carrier walks throughout the replay');
  };
  assert.equal(v.demobilizing,true);
  assert.equal(game.tribe(0).spears,0);
  demobilizationAI(game,v,.1);
  assert.equal(v.militia,false);
  assert.equal(game.tribe(0).spears,1);
  assert.equal(v.order,'idle');
  game.workerAI(v,.1);
  assert.equal(v.order,'hold',v.workReason);
  assert.deepEqual([v.waterWork.bankX,v.waterWork.bankZ,v.waterWork.progressSeconds],[w.bankX,w.bankZ,1]);

  // The generated freshwater bank is roughly 250 metres from the camp across a ridge.
  // Capture both stretches and the loaded Continue instead of capping the whole
  // round trip at a time when the worker is still physically walking home.
  for(let i=0;i<2600&&v.waterWork?.phase!=='returning';i++)step();
  assert.equal(v.waterWork?.liters,SURVIVAL_RULES.waterTripLiters);
  assert.equal(game.tribe(0).survival.waterDeliveredLiters,deliveryBefore);
  const drawn={x:v.x,z:v.z,at:game.state.time};
  assert.ok(Math.hypot(drawn.x-w.bankX,drawn.z-w.bankZ)<=1.5);
  for(let i=0;i<900&&Math.hypot(v.x-drawn.x,v.z-drawn.z)<20;i++)step();
  const loadedTravel=Math.hypot(v.x-drawn.x,v.z-drawn.z);
  assert.ok(loadedTravel>=20);
  const loaded=continueSnapshot(game);
  game=decodeGame(loaded);v=game.state.units.find(p=>p.id===u.id);
  assert.equal(v.waterWork?.liters,24);
  assert.equal(v.waterWork.phase,'returning');
  assert.equal(game.tribe(0).spears,1);
  assert.equal(game.tribe(0).survival.waterDeliveredLiters,deliveryBefore);
  if(process.env.HW_C00_WATER_FIXTURE)writeFileSync(process.env.HW_C00_WATER_FIXTURE,JSON.stringify({
   payload:serializeStoredSave(loaded),actor:v.id,time:game.state.time,deliveryBefore,
  }));
  while(v.waterWork&&game.state.time<start+520)step();
  assert.equal(v.waterWork,undefined,v.workReason);
  const drop=game.nearestDrop(v.x,v.z,v.team),spot=drop&&supplyApproach(game,v,drop);
  assert.ok(spot&&drop.team===v.team&&supplyReached(game,v,drop,spot));
  assert.equal(game.tribe(0).survival.waterDeliveredLiters,deliveryBefore+24);
  assert.equal(game.tribe(0).spears,1);
  assert.deepEqual(game.simulationErrors,[]);
  console.log('borrowed spear water receipt',JSON.stringify({actor:v.id,start,drawn,loadedTravel,drop:[drop.x,drop.z],deliveredAt:game.state.time}));
  const checked=decodeGame(continueSnapshot(game)),carrier=checked.state.units.find(p=>p.id===u.id);
  assert.equal(carrier.waterWork,undefined);
  assert.equal(waterCollectionAI(checked,carrier,.1),false);
  assert.equal(checked.tribe(0).survival.waterDeliveredLiters,deliveryBefore+24);
  assert.equal(checked.tribe(0).spears,1);
 }finally{
  Math.random=random;
 }
});

test('returning a borrowed spear leaves a previously paused trip paused',()=>{
 const {g,u}=setup();
 g.interruptMission(u);
 assert.equal(u.waterWork.paused,true);
 alarmAtStore(g,u);
 demobilizationAI(g,u,.1);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(u.waterWork.paused,true);
 assert.equal(waterCollectionAI(g,u,.1),false);
});

test('a filled vessel unloads once during automatic weapon return',()=>{
 const {g,u}=setup(),w=u.waterWork,stock=g.tribe(0).survival;
 u.x=w.bankX;u.z=w.bankZ;
 waterCollectionAI(g,u,SURVIVAL_RULES.collectSeconds);
 assert.equal(w.phase,'returning');
 assert.ok(w.liters>0);
 const delivered=stock.waterDeliveredLiters;
 alarmAtStore(g,u);
 assert.equal(stock.waterDeliveredLiters,delivered);
 demobilizationAI(g,u,.1);
 assert.equal(u.waterWork,undefined);
 assert.equal(u.militia,false);
 assert.equal(g.tribe(0).spears,1);
 assert.equal(stock.waterDeliveredLiters,delivered+w.liters);
 g.workerAI(u,.1);
 assert.equal(stock.waterDeliveredLiters,delivered+w.liters);
});

test('a fresh player assignment after defense still supersedes unfinished water work',()=>{
 const {g,u}=setup();
 alarmAtStore(g,u);
 demobilizationAI(g,u,.1);
 assert.equal(u.militia,false);
 assert.ok(!u.waterWork.paused);
 g.clearSelect();
 g.selectEntity(u);
 g.issueGather(g.state.trees.find(n=>n.amount>0));
 assert.equal(u.waterWork.paused,true);
 assert.equal(waterCollectionAI(g,u,.1),false);
});
