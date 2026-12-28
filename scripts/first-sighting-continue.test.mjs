import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {rememberedSettlementSite} from '../src/game/barter.ts';
import {supplyApproach,supplyDrops,supplyReached} from '../src/game/campAnchor.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {assessRivalPairRaid,dispatchPairRaid,rivalPairActivityStatus,societyMissionAI,withdrawSocietyRaid} from '../src/game/rivalActivity.ts';
import {TOWN_SEEN_FROM} from '../src/game/rivalConquest.ts';
import {mulberry32} from '../src/game/rng.ts';
import {loadScoutProvisions} from '../src/game/scoutProvisions.ts';
import {foodDemand,isDependent,reserveSeconds} from '../src/game/settlement.ts';
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {tradeIntelHomeReached} from '../src/game/tradeIntelHome.ts';
import {storeLootAI} from '../src/game/storeLoot.ts';
import {recordStructureSightings,STRUCTURE_KNOWLEDGE_RULES} from '../src/game/structureKnowledge.ts';

const attacker=2,defender=1;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const roster=g=>g.state.units.filter(u=>u.team===attacker&&u.hp>0);
const find=(g,id)=>g.state.units.find(u=>u.id===id);
const hallOf=(g,team)=>g.state.buildings.find(b=>b.team===team&&b.type==='townhall');
const reportOf=(g,hall)=>g.state.structureReports?.find(r=>r.observer===attacker&&r.site.id===hall.id);
const memoryOf=(g,hall)=>g.state.observedSettlements?.find(r=>r.observer===attacker&&r.siteId===hall.id);
const describe=a=>JSON.stringify({reason:a.reason,counts:a.counts});
function save(g){
  const raw=JSON.parse(JSON.stringify(encodeGame(g)));
  validateGameSnapshotForWrite(raw);
  return raw;
}
function stepUntil(g,seconds,done,label){
  const stop=g.state.time+seconds;
  while(!done()&&g.state.time<stop){
    const now=g.state.time;
    g.state.paused=false;
    g.step(.1);
    assert.ok(g.state.time>now,'simulation advances');
    assert.deepEqual(g.simulationErrors,[]);
  }
  assert.ok(done(),label);
}
function send(g,u,p){
  Object.assign(u,{order:'move',tx:p.x,tz:p.z,stationOnArrival:true,target:null,node:null});
  g.invalidateRoute(u);
}
function place(g,u,p){
  Object.assign(u,{x:p.x,z:p.z,y:g.travelHeight(p.x,p.z),vx:0,vz:0});
  send(g,u,p);
}
function approach(g,from,hall){
  const toward=Math.atan2(from.x-hall.x,from.z-hall.z);
  const radii=[TOWN_SEEN_FROM+9,STRUCTURE_KNOWLEDGE_RULES.sightMeters-6];
  for(const offset of [0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4]){
    const a=toward+offset;
    const points=radii.map(r=>({x:hall.x+Math.sin(a)*r,z:hall.z+Math.cos(a)*r}));
    if(points.every(p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,from.x,from.z,p.x,p.z)))return points;
  }
  assert.fail('a generated, connected approach at the two sight distances');
}
function prepare(){
  const g=new Game(11);
  g.reset(11,21,newWorldArgs(coreStartOptions({...defaultStartOptions(),startAge:2,seed:11})).request);
  g.enterIsland();
  g.state.time=400;
  Object.assign(g.state,{weather:'clear',weatherT:10000,raidT:10000,scoutTimer:999,birthT:10000,visitorTimer:900,
    rivalActivityNextReview:g.state.tribes.filter(t=>t.alive&&t.id!==0&&t.id!==3).map(t=>({team:t.id,timeSeconds:10000})),
    autoWorkEnabled:false,nightWork:true});
  delete g.state.fullAutonomy;
  g.calamityT=10000;
  for(const t of g.state.tribes)t.thinkT=10000;
  const home=hallOf(g,attacker),hall=hallOf(g,defender);
  assert.ok(home&&hall);
  const scout=roster(g).find(u=>u.type==='worker'&&!u.maturesAt);
  const doorstep=supplyApproach(g,scout,home);
  assert.ok(doorstep);
  place(g,scout,doorstep);
  const stock=g.tribe(attacker);
  Object.assign(stock,{food:400,foodLots:{provisions:400}});
  if(stock.survival)stock.survival.waterLiters=200;
  assert.ok(loadScoutProvisions(g,scout),'scout loads actual finite supplies at the cache');
  const [outside,inside]=approach(g,doorstep,hall);
  // The geometry is staged outside sight. Native movement covers the observation and the way home.
  place(g,scout,outside);
  Object.assign(scout,{scout:{legs:0,returning:false},order:'move'});
  // Hold unrelated target residents away from the measured buildings so the known defenses do not veto this route.
  const away=outside;
  const far=Array.from({length:24},(_,i)=>{
    const a=Math.atan2(away.x-hall.x,away.z-hall.z)+i*Math.PI/12;
    return {x:hall.x+Math.sin(a)*85,z:hall.z+Math.cos(a)*85};
  }).find(p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,hall.x,hall.z,p.x,p.z));
  assert.ok(far);
  for(const u of g.state.units.filter(u=>u.team===defender&&u.hp>0)){
    place(g,u,far);
    u.order='hold';
  }
  return {g,scout:scout.id,home:home.id,hall,inside,outside};
}

test('a rival scout brings home the report and a temporary levy returns to locked work across Continue',()=>{
  const original=Math.random;
  Math.random=mulberry32(11);
  try {
    const {g:initial,scout:id,home,hall,inside,outside}=prepare();
    let g=decodeGame(save(initial)),scout=find(g,id);
    const assess=()=>assessRivalPairRaid(g,attacker,50,defender);
    assert.ok(distance(scout,hall)>TOWN_SEEN_FROM);
    assert.equal(rememberedSettlementSite(g,defender,attacker),undefined);
    const blind=assess();
    assert.equal(blind.counts.knownTargets,0,describe(blind));
    assert.equal(blind.plan,null,describe(blind));

    const departurePack=scout.scoutProvisions.food;
    send(g,scout,inside);
    stepUntil(g,35,()=>!!scout.structureReportCargo?.some(r=>r.site.id===hall.id),'the same scout physically reaches sight and carries a report');
    const seen=memoryOf(g,hall);
    assert.equal(seen?.witnessId,id);
    assert.ok(distance(scout,hall)<=STRUCTURE_KNOWLEDGE_RULES.sightMeters);
    assert.equal(reportOf(g,hall),undefined);
    assert.ok(scout.scoutProvisions.food>0&&scout.scoutProvisions.food<departurePack);
    const pack=scout.scoutProvisions;
    const carrying=save(g);
    if(process.env.HW_SIGHTING_CONTINUE_FIXTURE)writeFileSync(process.env.HW_SIGHTING_CONTINUE_FIXTURE,JSON.stringify({
      payload:serializeStoredSave(carrying),actor:id,target:hall.id,observer:attacker,time:g.state.time,
    }));
    g=decodeGame(carrying);scout=find(g,id);
    assert.deepEqual(memoryOf(g,hall),seen);
    assert.ok(scout.structureReportCargo?.some(r=>r.witnessId===id&&r.site.id===hall.id&&r.receivedAt===undefined));
    assert.deepEqual(scout.scoutProvisions,pack);
    const atSight=assess();
    assert.equal(atSight.counts.knownTargets,0,describe(atSight));
    assert.equal(atSight.plan,null,'a landmark and a carried report cannot replace a delivered report');

    scout.scout.returning=true;
    stepUntil(g,190,()=>!!reportOf(g,hall),'the scout walks to their own store and delivers the report');
    const delivered=reportOf(g,hall);
    assert.equal(delivered.witnessId,id);
    assert.ok(delivered.receivedAt>delivered.observedAt);
    assert.ok(tradeIntelHomeReached(g,scout));
    g=decodeGame(save(g));scout=find(g,id);
    assert.deepEqual(reportOf(g,hall),delivered);
    const t=g.tribe(attacker),food=50*Math.max(.055,foodDemand(g,attacker));
    Object.assign(t,{food,foodLots:{provisions:food}});
    const reserve=reserveSeconds(g,attacker);
    const levy=roster(g).filter(u=>u.type==='worker'&&!u.militia&&!isDependent(g,u)&&u.id!==id&&
      u.hp>=u.maxHp*.8&&!u.societyMissionId&&!u.carry&&!u.weaponWork&&!u.scout&&!u.emergency&&
      ['idle','gather','hold','move'].includes(u.order)).sort((a,b)=>a.id-b.id)[0];
    assert.ok(levy);
    const levyId=levy.id;
    Object.assign(levy,{job:'wood',jobLock:true,order:'hold'});
    Object.assign(t,{spears:2,bows:0,blades:0});
    Object.assign(t.items??={}, {rifle:0,bronzeBlade:0,ironBlade:0,steelBlade:0});
    const plan=assessRivalPairRaid(g,attacker,reserve,defender);
    assert.ok(plan.plan,describe(plan));
    const known=plan.plan.target,ids=plan.plan.fighters.map(u=>u.id);
    const foodWorker=plan.plan.fighters.find(u=>u!==levy&&u.type==='worker'&&!u.militia);
    assert.ok(foodWorker);
    const foodId=foodWorker.id;
    Object.assign(foodWorker,{job:'food',jobLock:true,foodRole:true,order:'hold'});

    assert.equal(known.team,defender);
    assert.ok(ids.includes(levyId),JSON.stringify({ids,levyId}));
    const dispatch=dispatchPairRaid(g,attacker,reserve,defender);
    assert.ok(dispatch.accepted,dispatch.reason);
    assert.equal(levy.raidLevy,1);
    assert.equal(levy.type,'spearman');
    assert.equal(foodWorker.type,'spearman');
    assert.equal(foodWorker.raidLevy,1);
    assert.equal(t.spears,0);
    const mid=dispatch.missionId;
    const party=()=>g.state.rivalMissions.find(m=>m.id===mid);
    assert.deepEqual(party().actors.map(a=>a.id),ids);
    assert.equal(g.isFoe(attacker,defender),false);

    const initialMeters=Math.min(...ids.map(i=>distance(find(g,i),known)));
    stepUntil(g,30,()=>Math.min(...ids.map(i=>distance(find(g,i),known)))<initialMeters-8,'real raiders walk toward the remembered site');
    assert.equal(party().phase,'outbound');
    g=decodeGame(save(g));
    assert.deepEqual(party().actors.map(a=>a.id),ids);
    assert.equal(find(g,foodId).called?.foodRole,true,'Continue restores the remembered food assignment on the way out');
    assert.deepEqual(party().targetSite,{x:known.x,z:known.z,w:known.w,d:known.d});
    assert.equal(g.isFoe(attacker,defender),false);
    stepUntil(g,180,()=>g.isFoe(attacker,defender),'the same party reaches a real target after Continue');
    const contact=rivalPairActivityStatus(g,attacker,defender,'raid');
    assert.equal(contact.departures,1);
    assert.equal(contact.contacts,1);
    const event=g.state.rivalActivity.recent.find(e=>e.missionId===mid&&e.stage==='contact');
    assert.ok(event?.actorIds.every(i=>ids.includes(i)));
    assert.ok(contact.meters>8);
    assert.equal(g.isFoe(attacker,0),false);
    const saved=decodeGame(save(g));
    assert.equal(rivalPairActivityStatus(saved,attacker,defender,'raid').contacts,1);
    assert.equal(saved.isFoe(attacker,defender),true);
    // The party has actually reached the town. End the controlled raid here while the drafted worker is alive.
    g=saved;
    assert.ok(withdrawSocietyRaid(g,find(g,levyId),'Returning after contact'));
    const returnStart=g.state.time;
    // Give the returning logger a visible, reachable tree and an open wood store.
    // The generated settled start otherwise has a surplus of timber.
    g.tribe(attacker).wood=0;
    const returningLevy=find(g,levyId);
    const cache=supplyDrops(g,attacker).sort((a,b)=>distance(a,returningLevy)-distance(b,returningLevy))
      .find(store=>supplyApproach(g,returningLevy,store));
    assert.ok(cache);
    const grove=g.state.trees.filter(n=>n.amount>=28&&g.walkable(n.x,n.z)&&g.workBoard.connected(g,cache.x,cache.z,n.x,n.z))
      .sort((a,b)=>distance(a,cache)-distance(b,cache))[0];
    assert.ok(grove&&distance(grove,cache)<55);
    const witness=g.state.units.find(u=>u.team===0&&u.type==='worker'&&!isDependent(g,u));
    assert.ok(witness);
    place(g,witness,grove);
    witness.order='hold';
    g.updateVision();
    assert.ok(g.exploredAt(grove.x,grove.z));
    const returning=save(g);
    if(process.env.HW_LEVY_RETURN_FIXTURE)writeFileSync(process.env.HW_LEVY_RETURN_FIXTURE,JSON.stringify({
      payload:serializeStoredSave(returning),actor:foodId,mission:mid,team:attacker,time:returnStart,
    }));
    g=decodeGame(returning);
    const armedStock=g.tribe(attacker).spears;
    assert.equal(armedStock,0);
    const returned=find(g,levyId),foodReturn=find(g,foodId),weapons=[];
    g.observeDefenseKit=(action,u,store)=>action==='return'&&[levyId,foodId].includes(u.id)?()=>weapons.push({id:u.id,store:store.id}):undefined;
    stepUntil(g,130,()=>returned.type==='worker'&&party().actors.find(a=>a.id===levyId)?.returned,
      'the same resident reaches its own cache and hands in the weapon');
    console.log('levy return',JSON.stringify({id:levyId,job:returned.job,lock:returned.jobLock,type:returned.type,
      returned:g.state.time,start:returnStart,weapons,spears:g.tribe(attacker).spears}));
    assert.deepEqual([returned.job,returned.jobLock],['wood',true]);
    stepUntil(g,100,()=>foodReturn.type==='worker'&&party().actors.find(a=>a.id===foodId)?.returned,
      'the same food worker hands in the second spear');
    console.log('food return',JSON.stringify({id:foodId,job:foodReturn.job,lock:foodReturn.jobLock,role:foodReturn.foodRole,
      time:g.state.time,weapons,spears:g.tribe(attacker).spears}));
    assert.equal(g.tribe(attacker).spears,2);
    assert.deepEqual(weapons.map(w=>w.id).sort((a,b)=>a-b),[levyId,foodId].sort((a,b)=>a-b));
    assert.deepEqual([foodReturn.job,foodReturn.jobLock,foodReturn.foodRole],['food',true,true]);
    const delivery=()=>g.state.simulationEvents?.recent.find(e=>e.actorId===levyId&&e.kind==='cargo_delivered'&&e.resource==='wood'&&e.timeSeconds>returnStart);
    stepUntil(g,150,()=>!!delivery(),'the same civilian makes an actual timber delivery');
    assert.equal(delivery().team,attacker);
    assert.ok(delivery().amount>0);
    assert.equal(g.state.buildings.find(b=>b.id===delivery().storeId)?.team,attacker);
    assert.deepEqual([returned.job,returned.jobLock],['wood',true]);
    console.log('wood delivery',JSON.stringify(delivery()));
    const foodDelivery=()=>g.state.simulationEvents?.recent.find(e=>e.actorId===foodId&&e.kind==='cargo_delivered'&&e.resource==='food'&&e.timeSeconds>returnStart);
    stepUntil(g,160,()=>!!foodDelivery(),'the same food worker delivers actual food');
    assert.equal(foodDelivery().team,attacker);
    assert.ok(foodDelivery().amount>0);
    assert.equal(g.state.buildings.find(b=>b.id===foodDelivery().storeId)?.team,attacker);
    assert.equal(foodReturn.foodRole,true);
    console.log('food delivery',JSON.stringify(foodDelivery()));

    console.log('first sighting',JSON.stringify({seed:11,observer:id,home,hall:hall.id,initialDistance:distance(outside,hall),
      observed:seen.observedAt,received:delivered.receivedAt,contactAt:event.timeSeconds,raid:mid,target:known.id,ids,metrics:contact}));
  } finally {
    Math.random=original;
  }
});


test('a rival raid returns mixed food from a standing store and can Continue after delivery',()=>{
  const original=Math.random,rng=mulberry32(11);
  let randomCalls=0;
  Math.random=()=>{randomCalls++;return rng();};
  try{
    const {g:initial,hall}=prepare();
    let g=initial;
    const reserve=50,food=reserve*Math.max(.055,foodDemand(g,attacker));
    Object.assign(g.tribe(attacker),{food,foodLots:{provisions:food},spears:3,bows:0,blades:0});
    assert.equal(recordStructureSightings(g,attacker,hall.x,hall.z,1),1);
    const dispatch=dispatchPairRaid(g,attacker,reserve,defender);
    assert.ok(dispatch.accepted,dispatch.reason);
    const missionId=dispatch.missionId;
    const mission=()=>g.state.rivalMissions.find(m=>m.id===missionId);
    assert.equal(mission().targetId,hall.id);
    const actor=mission().actors[0].id;
    const u=()=>find(g,actor);
    const entrance=supplyApproach(g,u(),hall);
    assert.ok(entrance&&g.workBoard.connected(g,u().x,u().z,entrance.x,entrance.z));
    // Stage one original raider at the known hall. The game records contact;
    // the normal standing-store executor withdraws finite pantry lots.
    const order=u().order;
    place(g,u(),entrance);
    u().order=order;
    u().stationOnArrival=undefined;
    stepUntil(g,8,()=>g.isFoe(attacker,defender),'the party makes real contact at the hall');
    assert.equal(mission().phase,'contact');
    assert.equal(hall.hp>0,true);
    assert.equal(u().carry,0);
    const pantry=g.tribe(defender);
    Object.assign(pantry,{food:108,foodLots:{fish:7.25,grain:100.75},wood:0,stone:0,copper:0,iron:0,items:{}});
    for(let i=0;i<150&&!u().carry;i++)assert.equal(storeLootAI(g,u(),.1),true);
    assert.ok(u().carry,JSON.stringify({order:u().order,reason:u().workReason,x:u().x,z:u().z,hall}));
    assert.equal(hall.hp>0,true);
    const lots={fish:7.25,grain:12.75};
    assert.deepEqual(u().carryFoodLots,lots);
    assert.deepEqual([pantry.food,pantry.foodLots.fish,pantry.foodLots.grain],[88,0,88]);
    assert.ok(withdrawSocietyRaid(g,u(),'Returning with the loaded food'));
    const start=g.state.time,from={x:u().x,z:u().z};
    g=decodeGame(save(g));
    assert.deepEqual(u().carryFoodLots,lots);
    stepUntil(g,32,()=>distance(u(),from)>9,'the same loaded actor walks towards home');
    const inTransit=save(g);
    g=decodeGame(inTransit);
    assert.deepEqual(u().carryFoodLots,lots);
    assert.equal(u().societyMissionId,missionId);
    if(process.env.HW_RAID_FOOD_FIXTURE)writeFileSync(process.env.HW_RAID_FOOD_FIXTURE,JSON.stringify({
      payload:serializeStoredSave(inTransit),actor,mission:missionId,team:attacker,time:g.state.time,lots,randomCalls,
    }));
    const receipts=()=>g.state.simulationEvents?.recent.filter(e=>e.actorId===actor&&e.kind==='cargo_delivered'&&e.resource==='food')??[];
    let before;
    g.observeUnloading=(carrier,store)=>{
      if(carrier.id===actor)before={store:store.id,team:store.team,stock:{...g.tribe(attacker).foodLots}};
    };
    const reachedCache=()=>{
      const target=supplyDrops(g,attacker).sort((a,b)=>distance(u(),a)-distance(u(),b))
        .find(drop=>supplyApproach(g,u(),drop));
      return target&&supplyReached(g,u(),target,supplyApproach(g,u(),target));
    };
    stepUntil(g,180,reachedCache,'the same loaded actor walks to an owned cache');
    assert.equal(receipts().length,0);
    // Run the normal handoff before the next pantry upkeep can consume or spoil a lot.
    assert.equal(societyMissionAI(g,u(),.1),true);
    const [receipt]=receipts();
    assert.deepEqual([receipts().length,receipt.team,receipt.amount,receipt.storeId],[1,attacker,20,before.store]);
    assert.equal(before.team,attacker);
    assert.ok(receipt.timeSeconds>start);
    const stock=g.tribe(attacker).foodLots;
    const delta=Object.fromEntries(['fish','grain','provisions'].map(kind=>[kind,(stock[kind]??0)-(before.stock[kind]??0)]));
    console.log('raid food deposit',JSON.stringify({actor,missionId,lots,delta,receipt,
      scalar:u().carry,manifest:u().carryFoodLots,journey:g.state.time-start}));
    // Check the save before checking quantities so a stranded typed manifest
    // fails at the same strict validation boundary as a real autosave.
    g=decodeGame(save(g));
    assert.equal(u().carryFoodLots,undefined);
    assert.equal(u().carry,0);
    assert.equal(u().societyMissionId,undefined);
    for(const [kind,amount] of Object.entries({...lots,provisions:0}))
      assert.ok(Math.abs(delta[kind]-amount)<1e-8,JSON.stringify(delta));
    const journal=g.state.rivalActivity.recent.filter(e=>e.missionId===missionId&&e.stage==='goods_delivered'&&e.actorIds?.includes(actor));
    assert.deepEqual(journal.map(e=>[e.reason,e.amount]),[['food',20]]);
    assert.deepEqual(receipts(),[receipt]);
  }finally{
    Math.random=original;
  }
});
