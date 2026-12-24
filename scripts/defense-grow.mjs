/** Grow a disposable two-town C00 fixture with native simulation and public controls.
 * node --import ./scripts/game-loader.mjs scripts/defense-grow.mjs SEED NEW_SAVE [WALL_SECONDS] [SIM_SECONDS]
 */
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {expansionHint} from '../src/game/settlements/expansion.ts';
import {isDependent} from '../src/game/settlement.ts';
import {readyNourishment} from '../src/game/pantry.ts';
import {dutyOf} from '../src/game/guardDuty.ts';
import {localFoodBalance} from '../src/game/settlements/economy.ts';
import {stoneProgress} from '../src/game/stoneStages.ts';
import {closestHall,SCOPE_RADIUS} from '../src/game/realm/hallGeometry.ts';
import {seededRandom} from './year100-witness.mjs';

const workWindow=180;
const minimumPopulation=24;

export function localDeliveryHall(halls,actor){
 if(!actor||actor.hp<=0||actor.team!==0||actor.prisoner)return;
 const nearest=closestHall(halls,actor);
 if(nearest&&nearest.id===actor.homeHall&&Math.hypot(actor.x-nearest.x,actor.z-nearest.z)<=SCOPE_RADIUS)return nearest.id;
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

export function runDefenseGrowth({seed,out,wallSeconds,simSeconds}){
 const g=new Game(),rng=seededRandom(seed);
 const random=Math.random;
 Math.random=rng.next;
 try{
  const args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal'}));
  g.reset(seed,21,args.request);
  g.enterIsland();
  if(args.wildCraft)enableWildCraft(g);
  assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
  assert.ok(applyEngineCommand(g,{kind:'town-focus',mode:'expansion'}).accepted);
  g.state.speed=128;
  g.state.paused=false;
  let nextSample=0,sequence=0,raidWave=0,saved=false;
  const deliveries=[];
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
   return {seed,time:Math.floor(g.state.time),people:g.popNow(),halls:towns,working,armed,
    weapons:[t.spears,t.bows,t.blades],food:Math.floor(t.food),ready:Math.floor(readyNourishment(t,0)),water:t.survival?.waterLiters,
    lossJournal:g.state.villageLosses??[],raidWave:g.state.raidWave,
    incoming:g.state.rivalInvasion?.campaigns?.filter(c=>c.target===0&&['marching','siege'].includes(c.phase)).map(c=>c.id)??[],
    stone:stoneProgress(g,0),expansion:expansionHint(g),parties:g.state.settlements?.parties?.map(p=>({id:p.id,approved:p.approved??false,site:!!p.site,survey:!!p.survey})),
    pendingHalls:g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&!g.finished(b)).map(b=>({id:b.id,build:b.build,paid:!b.plannedCost}))};
  };
  while(g.state.time<simSeconds&&!g.state.ended&&!g.state.paused&&performance.now()-started<wallSeconds*1000){
   const before=g.state.time;
   g.step(1/30);
   assert.deepEqual(g.simulationErrors,[]);
   if(g.state.time<=before)break;
   const log=g.state.simulationEvents;
   if(log&&log.nextSequence>sequence+1){
    assert.ok((log.recent[0]?.sequence??0)<=sequence+1,'native journal rotated before observation');
    for(const e of log.recent){
     if(e.sequence<=sequence||e.team!==0||e.kind!=='cargo_delivered'||e.actorId===undefined||e.amount<=0)continue;
     const actor=g.state.units.find(u=>u.id===e.actorId);
     if(!actor||actor.type!=='worker'||actor.emergency||actor.demobilizing||isDependent(g,actor))continue;
     const hall=localDeliveryHall(halls(),actor);
     if(hall!==undefined)deliveries.push({hall,actor:e.actorId,at:e.timeSeconds,resource:e.resource,amount:e.amount});
    }
    sequence=log.nextSequence-1;
   }
   if(g.state.raidWave!==raidWave){
    raidWave=g.state.raidWave;
    const raids=g.state.units.filter(u=>u.hp>0&&u.seaRaid&&g.isFoe(0,u.team)).map(u=>({actor:u.id,team:u.team,phase:u.seaRaid.phase}));
    console.log(JSON.stringify({event:'wave-counter',at:g.state.time,wave:raidWave,active:g.state.raidCampaign?.active??false,raids}));
   }
   if(g.state.time<nextSample)continue;
   nextSample=g.state.time+100;
   while(deliveries[0]?.at<g.state.time-workWindow)deliveries.shift();
   const current=summary();
   console.log(JSON.stringify(current));
   if(current.people<minimumPopulation||current.halls.filter(h=>h.present>=2&&h.deliveringResidents>=1).length<2)continue;
   const raw=encodeGame(g);
   validateGameSnapshotForWrite(raw);
   const restored=decodeGame(raw);
   assert.deepEqual(restored.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>[u.id,u.homeHall]),
    g.state.units.filter(u=>u.team===0&&u.hp>0).map(u=>[u.id,u.homeHall]));
   assert.equal(restored.state.time,g.state.time);
   writeFileSync(out,JSON.stringify(raw),{flag:'wx'});
   saved=true;
   break;
  }
  const stop=saved?'two-occupied-working-towns':g.state.ended?'campaign-ended':g.state.paused?'paused':g.state.time>=simSeconds?'simulation-limit':performance.now()-started>=wallSeconds*1000?'wall-limit':'no-advance';
  console.log(JSON.stringify({saved,stop,...summary(),endReason:g.state.endReason}));
  return saved;
 }finally{Math.random=random;}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [seedArg='-1173128550',out,wallArg='240',simArg='10000']=process.argv.slice(2);
 const seed=Number(seedArg),wallSeconds=Number(wallArg),simSeconds=Number(simArg);
 assert.ok(out&&Number.isSafeInteger(seed)&&Number.isFinite(wallSeconds)&&wallSeconds>0&&Number.isFinite(simSeconds)&&simSeconds>0);
 if(!runDefenseGrowth({seed,out,wallSeconds,simSeconds}))process.exitCode=2;
}
