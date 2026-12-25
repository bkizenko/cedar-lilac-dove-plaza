/** Grow a disposable two-town C00 fixture with native simulation and public controls.
 * node --import ./scripts/game-loader.mjs scripts/defense-grow.mjs SEED NEW_SAVE [WALL_SECONDS] [SIM_SECONDS] [--partial NEW_CHECKPOINT] [--resume CHECKPOINT]
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {parseArgs} from 'node:util';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {hearthLedger} from '../src/game/settlements/hearthCap.ts';
import {canBuildHall,hallRequirements} from '../src/game/settlements/foundingCard.ts';
import {landVolunteers,landWaitSeconds,VOLUNTEER_RULES} from '../src/game/settlements/volunteers.ts';
import {foodGuardFresh,urgentFoodResponse} from '../src/game/foodGuard.ts';
import {expansionHint,expansionTarget} from '../src/game/settlements/expansion.ts';
import {isDependent} from '../src/game/settlement.ts';
import {readyNourishment} from '../src/game/pantry.ts';
import {activeGovernors} from '../src/game/governance.ts';
import {COMMITTED_TASKS,hasTaskCommitment} from '../src/game/workCommitments.ts';
import {dutyOf,onGuardDuty} from '../src/game/guardDuty.ts';
import {localFoodBalance} from '../src/game/settlements/economy.ts';
import {stoneProgress} from '../src/game/stoneStages.ts';
import {localDeliveryHall,localDeliveryReceipt} from './helpers/local-delivery.mjs';
import {traceDefenseWork} from './defense-work-trace.mjs';
export {localDeliveryHall,localDeliveryReceipt};
import {seededRandom} from './year100-witness.mjs';

const workWindow=180;
const minimumPopulation=24;
const checkpointFormat='hearthwild-defense-growth-1';

function writeCheckpoint(path,serialized,event,g){
 writeFileSync(path,serialized,{flag:'wx'});
 console.log(JSON.stringify({event,seed:g.state.seed,at:g.state.time,people:g.popNow(),wave:g.state.raidWave,
  journalSequence:(g.state.simulationEvents?.nextSequence??1)-1,
  sha256:createHash('sha256').update(serialized).digest('hex'),node:process.version}));
}

export function productiveTowns(halls,adults,deliveries,now){
 return halls.map(h=>{
  const assigned=adults.filter(u=>u.homeHall===h.id);
  const residentIds=new Set(assigned.map(u=>u.id));
  const present=assigned.filter(u=>localDeliveryHall(halls,u)===h.id).length;
  const recent=deliveries.filter(d=>d.hall===h.id&&residentIds.has(d.actor)&&d.at>=now-workWindow);
  return {id:h.id,x:Math.round(h.x),z:Math.round(h.z),present,
   assigned:assigned.length,
   deliveringResidents:new Set(recent.map(d=>d.actor)).size,
   lastDelivery:recent.at(-1)??null};
 });
}

// A short visit by two residents can fall between the 100-second reports.
// Verify the same live evidence before each step is discarded, including
// the last step before a wall-time or simulation limit.
export function workingPair(g,deliveries,halls,adults){
 if(g.state.ended||g.state.paused||deliveries.length<2||g.popNow()<minimumPopulation)return false;
 const sites=halls();
 if(sites.length<2)return false;
 return productiveTowns(sites,adults(),deliveries,g.state.time)
  .filter(h=>h.present>=2&&h.deliveringResidents>=1).length>=2;
}

function continuity(s){
 return {time:s.time,seed:s.seed,speed:s.speed,fullAutonomy:s.fullAutonomy,focusMode:s.focusMode,wave:s.raidWave,
  journalSequence:s.simulationEvents?.nextSequence,
  residents:s.units.filter(u=>u.team===0&&u.hp>0).map(u=>[u.id,u.homeHall]),
  halls:s.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0).map(b=>b.id)};
}

function strictReload(raw){
 validateGameSnapshotForWrite(raw);
 const before=continuity(raw.state);
 const restored=decodeGame(raw);
 assert.deepEqual(continuity(restored.state),before);
 return restored;
}

function verifiedSnapshot(g,rng){
 const serialized=JSON.stringify(encodeGame(g));
 const cursor=rng.state;
 try{
  const restored=strictReload(JSON.parse(serialized));
  assert.deepEqual(continuity(restored.state),continuity(g.state));
  return serialized;
 }finally{rng.restore(cursor);}
}

function resumeGrowth(path,seed,rng){
 const checkpoint=JSON.parse(readFileSync(path,'utf8'));
 assert.equal(checkpoint?.format,checkpointFormat,'resume requires a disposable defense-growth checkpoint');
 assert.equal(checkpoint.seed,seed,'checkpoint seed does not match the requested seed');
 assert.ok(Number.isInteger(checkpoint.rng)&&checkpoint.rng>=0&&checkpoint.rng<=0xffffffff,'invalid checkpoint RNG');
 const restored=strictReload(checkpoint.save);
 assert.equal(restored.state.seed,seed,'snapshot seed does not match the requested seed');
 rng.restore(checkpoint.rng);
 return restored;
}

// One primary reason per resident. Use the actual petition and commitment
// predicates so a paused task or an ordinary gathering job cannot look reserved.
export function landCrewSnapshot(g,hall){
 const free=new Set(landVolunteers(g,hall).map(u=>u.id));
 const governors=new Set(activeGovernors(g,0).map(a=>a.unit));
 const groups={};
 const reason=u=>{
  if(free.has(u.id))return 'free';
  if(isDependent(g,u))return 'dependent';
  if(u.type!=='worker')return u.type;
  if(u.enslavedFrom!==undefined)return 'bonded';
  if(governors.has(u.id))return 'governor';
  if(g.state.settlements?.parties?.some(p=>p.members.includes(u.id)))return 'namedParty';
  if(onGuardDuty(g,u))return 'guard';
  for(const key of ['emergency','militia','standingGuard','expedition','scout','envoy','visit','trade','foundingJourney','tributeJourney','selected','stationOnArrival','resting','recalled','jobLock','huntOnly','buildOrder','housingCargo','tradeCargoPending','tradeReservation']){
   if(u[key])return key;
  }
  if(u.constructionQueue?.sites.length)return 'constructionQueue';
  if(u.drill!=null)return 'drill';
  if(hasTaskCommitment(u)){
   const task=[...COMMITTED_TASKS,'henTrip'].find(k=>!hasTaskCommitment(u,k));
   return task??'multipleTasks';
  }
  if(Object.values(u.itemCargo??{}).some(Boolean))return 'itemCargo';
  if(u.target)return 'target';
  if(!canBuildHall(g,u))return 'order-'+u.order;
  return 'other';
 };
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.prisoner||u.homeHall!==hall)continue;
  const key=reason(u);
  (groups[key]??=[]).push(u.id);
 }
 return {free:free.size,groups};
}

// Sample every public step once a hall reaches the population threshold.
// A sample describes eligibility after the step, never an inferred petition.
export function traceLandWindow(g,emit){
 const previous=new Map();
 return ()=>{
  const seen=new Set();
  for(const h of hearthLedger(g)){
   const threshold=expansionTarget(h.capacity);
   if(!h.capacity||h.residents<threshold)continue;
   seen.add(h.hall);
   const crew=landCrewSnapshot(g,h.hall);
   const wait=landWaitSeconds(g,h);
   const pending=!!g.state.settlements?.parties?.some(p=>p.motive==='land');
   const row={hall:h.hall,residents:h.residents,threshold,issue:hallRequirements(g).issue??null,
    waiting:wait>0,pending,enough:crew.free>=VOLUNTEER_RULES.minAdults,...crew};
   const signature=JSON.stringify(row);
   if(previous.get(h.hall)!==signature){
    emit({event:'land-window',at:g.state.time,...row});
    previous.set(h.hall,signature);
   }
  }
  for(const hall of previous.keys())if(!seen.has(hall)){
   emit({event:'land-window-closed',at:g.state.time,hall});
   previous.delete(hall);
  }
 };
}

export function expansionSnapshot(g){
 const s=g.state,t=g.tribe(0),st=s.settlements;
 const {logs,stone,issue}=hallRequirements(g);
 const origins=hearthLedger(g).map(h=>({
  hall:h.hall,residents:h.residents,capacity:h.capacity,threshold:expansionTarget(h.capacity),
  ...landCrewSnapshot(g,h.hall),wait:landWaitSeconds(g,h)
 }));
 // Never trigger a food review from a measurement.
 const foodEmergency=foodGuardFresh(g)?urgentFoodResponse(g):null;
 return {focus:s.focusMode,foodEmergency,issue,origins,wood:t.wood,stone:t.stone,logsNeeded:logs,stoneNeeded:stone,
  offers:st?.offers?.map(o=>[o.hall,o.at]),parties:st?.parties?.map(p=>({id:p.id,from:p.hall,motive:p.motive,approved:p.approved,attempts:p.attempts,
   reason:p.waitingFor,site:p.site,scout:p.scoutId,survey:p.survey,retry:p.retryAt,members:p.members}))};
}

// Observe failed handoffs at the actual store check. A second navigation
// query from a study could change the worker's cached approach. Record the
// existing decision instead, with a periodic sample for a persistent wait.
export function traceDefenseWait(g,emit){
 assert.equal(g.observeDefenseWait,undefined);
 const waits=new WeakMap();
 g.observeDefenseWait=(u,reason,store,foe)=>{
  if(u.team!==0)return;
  const at=g.state.time,last=waits.get(u);
  const key=[reason,store?.id??store?.kind,foe?.id,foe?.order,u.carryType,!!u.expedition].join('/');
  if(last?.key===key&&at>=last.at&&at-last.at<30)return;
  waits.set(u,{key,at});
  const position=point=>({x:point.x,z:point.z});
  emit({event:'defense-wait',at,actor:u.id,reason,...position(u),order:u.order,
   destination:{x:u.tx,z:u.tz},carry:u.carry,resource:u.carryType,water:u.waterWork?.liters,
   expedition:!!u.expedition,project:u.productionProjectId,items:{...u.itemCargo},
   store:store&&{id:store.id,type:store.type??store.kind,...position(store)},
   foe:foe&&{id:foe.id,team:foe.team,type:foe.type,order:foe.order,target:foe.target?.id,
    distance:Math.hypot(foe.x-u.x,foe.z-u.z),reason:foe.workReason}});
 };
 return ()=>{delete g.observeDefenseWait;};
}

export function runDefenseGrowth({seed,out,wallSeconds,simSeconds,partial,resume}){
 assert.ok(out&&Number.isSafeInteger(seed)&&Number.isFinite(wallSeconds)&&wallSeconds>0&&Number.isFinite(simSeconds)&&simSeconds>0);
 const paths=[out,partial,resume].filter(path=>path!==undefined);
 assert.ok(paths.every(Boolean),'save and checkpoint paths must be nonempty');
 assert.equal(new Set(paths.map(path=>resolve(path))).size,paths.length,'save and checkpoint paths must be distinct');
 const rng=seededRandom(seed);
 const random=Math.random;
 Math.random=rng.next;
 try{
  // Game construction draws the first calamity timer before reset().
  const g=resume?resumeGrowth(resume,seed,rng):new Game();
  if(resume){
   assert.ok(!g.state.ended&&g.state.time<simSeconds,'resume needs a living campaign and a later absolute simulation limit');
   console.log(JSON.stringify({event:'resumed',seed,at:g.state.time,people:g.popNow(),wave:g.state.raidWave,
    journalSequence:(g.state.simulationEvents?.nextSequence??1)-1}));
  }else{
   const args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal'}));
   g.reset(seed,21,args.request);
   g.enterIsland();
   if(args.wildCraft)enableWildCraft(g);
   assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
   assert.ok(applyEngineCommand(g,{kind:'town-focus',mode:'expansion'}).accepted);
   g.state.speed=128;
  }
  g.state.paused=false;
  const segmentStart=g.state.time;
  let nextSample=segmentStart,sequence=(g.state.simulationEvents?.nextSequence??1)-1,raidWave=g.state.raidWave,saved=false;
  const deliveries=[],foodReceipts=[];
  const workTrace=traceDefenseWork(g,row=>console.log(JSON.stringify(row)));
  const stopWait=traceDefenseWait(g,row=>console.log(JSON.stringify(row)));
  const observeLand=traceLandWindow(g,row=>console.log(JSON.stringify(row)));
  const started=performance.now();
  const halls=()=>g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b));
  const adults=()=>g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u));
  const summary=()=>{
   const t=g.tribe(0);
   const sites=halls(),people=adults();
   const towns=productiveTowns(sites,people,deliveries,g.state.time).map((town,i)=>{
    const flow=localFoodBalance(g,sites[i]);
    return {...town,localNourishmentPerMinute:flow.localFood,localDemandPerMinute:flow.demandPerMinute};
   });
   const working=people.filter(u=>u.type==='worker'&&!u.militia&&['gather','build','return'].includes(u.order)).length;
   const armed=people.filter(u=>u.militia||u.emergency?.autoArmed||u.demobilizing).map(u=>({
    id:u.id,type:u.type,order:u.order,job:u.job,reason:u.workReason,standing:!!u.standingGuard,
    duty:dutyOf(g,u)?.kind??null,hunting:!!u.autoDefenseHunt,temporaryAlarm:!!u.emergency?.autoArmed,returning:!!u.demobilizing,
   }));
   const foodWork={
    gathering:people.filter(u=>u.type==='worker'&&!u.militia&&!u.emergency&&u.job==='food'&&u.order==='gather').map(u=>u.id),
    hungry:people.filter(u=>u.hunger>=45).map(u=>u.id),
    since:Math.max(segmentStart,g.state.time-workWindow),
    receipts:foodReceipts.filter(e=>e.at>=g.state.time-workWindow)
   };
   return {seed,time:Math.floor(g.state.time),people:g.popNow(),halls:towns,working,armed,foodWork,
    weapons:[t.spears,t.bows,t.blades],food:Math.floor(t.food),ready:Math.floor(readyNourishment(t,0)),water:t.survival?.waterLiters,
    lossJournal:g.state.villageLosses??[],raidWave:g.state.raidWave,
    incoming:g.state.rivalInvasion?.campaigns?.filter(c=>c.target===0&&['marching','siege'].includes(c.phase)).map(c=>c.id)??[],
    settling:expansionSnapshot(g),stone:stoneProgress(g,0),expansion:expansionHint(g),parties:g.state.settlements?.parties?.map(p=>({id:p.id,approved:p.approved??false,site:!!p.site,survey:!!p.survey})),
    pendingHalls:g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&!g.finished(b)).map(b=>({id:b.id,build:b.build,paid:!b.plannedCost}))};
  };
  while(g.state.time<simSeconds&&!g.state.ended&&!g.state.paused&&performance.now()-started<wallSeconds*1000){
   const before=g.state.time;
   g.step(1/30);
   assert.deepEqual(g.simulationErrors,[]);
   if(g.state.time<=before)break;
   workTrace.observe();
   observeLand();
   const log=g.state.simulationEvents;
   if(log&&log.nextSequence>sequence+1){
    let expected=sequence+1;
    for(const e of log.recent){
     if(e.sequence<=sequence)continue;
     assert.equal(e.sequence,expected++,'native journal lost an unobserved event');
     if(e.team!==0||e.kind!=='cargo_delivered'||e.actorId===undefined||e.amount<=0)continue;
     if(e.resource==='food')foodReceipts.push({actor:e.actorId,store:e.storeId,amount:e.amount,at:e.timeSeconds});
     const actor=g.state.units.find(u=>u.id===e.actorId);
     const receipt=localDeliveryReceipt(g,halls(),actor,e);
     if(receipt)deliveries.push(receipt);
    }
    assert.equal(expected,log.nextSequence,'native journal did not reach its advertised cursor');
    sequence=log.nextSequence-1;
   }
   if(g.state.raidWave!==raidWave){
    raidWave=g.state.raidWave;
    const raids=g.state.units.filter(u=>u.hp>0&&u.seaRaid&&g.isFoe(0,u.team)).map(u=>({actor:u.id,team:u.team,phase:u.seaRaid.phase}));
    console.log(JSON.stringify({event:'wave-counter',at:g.state.time,wave:raidWave,active:g.state.raidCampaign?.active??false,raids}));
   }
   while(foodReceipts[0]?.at<g.state.time-workWindow)foodReceipts.shift();
   while(deliveries[0]?.at<g.state.time-workWindow)deliveries.shift();
   const qualified=workingPair(g,deliveries,halls,adults);
   if(!qualified&&g.state.time<nextSample)continue;
   nextSample=g.state.time+100;
   console.log(JSON.stringify(summary()));
   if(!qualified)continue;
   const serialized=verifiedSnapshot(g,rng);
   writeCheckpoint(out,serialized,'qualified-checkpoint',g);
   saved=true;
   break;
  }
  stopWait();workTrace.finish();
  const stop=saved?'two-occupied-working-towns':g.state.ended?'campaign-ended':g.state.paused?'paused':g.state.time>=simSeconds?'simulation-limit':performance.now()-started>=wallSeconds*1000?'wall-limit':'no-advance';
  if(!saved&&partial&&!g.state.ended&&!g.state.paused&&g.state.time>segmentStart){
   const serialized=verifiedSnapshot(g,rng);
   const checkpoint=JSON.stringify({format:checkpointFormat,seed,rng:rng.state,save:JSON.parse(serialized)});
   writeCheckpoint(partial,checkpoint,'partial-checkpoint',g);
  }
  console.log(JSON.stringify({saved,stop,...summary(),endReason:g.state.endReason}));
  return saved;
 }finally{Math.random=random;}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [seedArg='-1173128550',...args]=process.argv.slice(2);
 const {positionals,values}=parseArgs({args,allowPositionals:true,options:{partial:{type:'string'},resume:{type:'string'}}});
 const [out,wallArg='240',simArg='10000']=positionals;
 const seed=Number(seedArg),wallSeconds=Number(wallArg),simSeconds=Number(simArg);
 assert.ok(positionals.length<=3,'too many positional arguments');
 if(!runDefenseGrowth({seed,out,wallSeconds,simSeconds,partial:values.partial,resume:values.resume}))process.exitCode=2;
}
