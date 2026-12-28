import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import test from 'node:test';
import {rememberedSettlementSite} from '../src/game/barter.ts';
import {supplyApproach} from '../src/game/campAnchor.ts';
import {decodeGame,encodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {assessRivalPairRaid,dispatchPairRaid,rivalPairActivityStatus} from '../src/game/rivalActivity.ts';
import {TOWN_SEEN_FROM} from '../src/game/rivalConquest.ts';
import {mulberry32} from '../src/game/rng.ts';
import {loadScoutProvisions} from '../src/game/scoutProvisions.ts';
import {foodDemand,reserveSeconds} from '../src/game/settlement.ts';
import {Game} from '../src/game/sim.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {serializeStoredSave} from '../src/game/storageCodec.ts';
import {tradeIntelHomeReached} from '../src/game/tradeIntelHome.ts';
import {STRUCTURE_KNOWLEDGE_RULES} from '../src/game/structureKnowledge.ts';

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

test('a rival must see a town and bring home its report before the raid survives Continue',()=>{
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
    const plan=assessRivalPairRaid(g,attacker,reserve,defender);
    assert.ok(plan.plan,describe(plan));
    const known=plan.plan.target,ids=plan.plan.fighters.map(u=>u.id);
    assert.equal(known.team,defender);
    const dispatch=dispatchPairRaid(g,attacker,reserve,defender);
    assert.ok(dispatch.accepted,dispatch.reason);
    const mid=dispatch.missionId;
    const party=()=>g.state.rivalMissions.find(m=>m.id===mid);
    assert.deepEqual(party().actors.map(a=>a.id),ids);
    assert.equal(g.isFoe(attacker,defender),false);

    const initialMeters=Math.min(...ids.map(i=>distance(find(g,i),known)));
    stepUntil(g,30,()=>Math.min(...ids.map(i=>distance(find(g,i),known)))<initialMeters-8,'real raiders walk toward the remembered site');
    assert.equal(party().phase,'outbound');
    g=decodeGame(save(g));
    assert.deepEqual(party().actors.map(a=>a.id),ids);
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
    console.log('first sighting',JSON.stringify({seed:11,observer:id,home,hall:hall.id,initialDistance:distance(outside,hall),
      observed:seen.observedAt,received:delivered.receivedAt,contactAt:event.timeSeconds,raid:mid,target:known.id,ids,metrics:contact}));
  } finally {
    Math.random=original;
  }
});
