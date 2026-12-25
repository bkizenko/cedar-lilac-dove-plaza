// Read-only observations of a disposable campaign. No save files or server.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {Game} from '../src/game/sim.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {isDependent,reserveSeconds} from '../src/game/settlement.ts';
import {onGuardDuty} from '../src/game/guardDuty.ts';
import {yearSecondsOf} from '../src/game/calendarPacing.ts';
import {MIND_RUNTIME,hallOf,townCore,ringStatus} from '../src/game/mind/runtime.ts';
import {traceDefenseWork} from './defense-work-trace.mjs';
import {seededRandom} from './year100-witness.mjs';

const round=n=>Math.round(n*10)/10;
const liveAdult=(g,u)=>u.hp>0&&!u.prisoner&&u.type!=='leader'&&!isDependent(g,u);
const freeWorker=(g,u)=>liveAdult(g,u)&&u.type==='worker'&&!u.emergency&&!u.militia&&!u.demobilizing&&!u.standingGuard&&!onGuardDuty(g,u);
export function defenseSnapshot(g,team){
 const s=g.state,t=g.tribe(team),hall=hallOf(g,team),core=hall?townCore(g,team,hall).buildings:0;
 const council=s.mind?.teams[team],plan=council?.ring,ring=plan&&ringStatus(g,team,plan);
 // Avoid polling the planner. Its food forecast keeps a rolling history.
 const pop=g.popNow(team);
 const adults=s.units.filter(u=>u.team===team&&liveAdult(g,u));
 const walls=s.buildings.filter(b=>b.team===team&&b.hp>0&&['palisade','stonewall','gate'].includes(b.type));
 return {team,time:round(s.time),wave:s.raidWave,pop,adults:adults.length,core,wood:Math.floor(t.wood),
  readySeconds:Math.floor(reserveSeconds(g,team)),beds:g.popCap(team),lastAlarm:council?.alarmAt,
  belowPopulation:pop<MIND_RUNTIME.minPeople,belowCore:core<MIND_RUNTIME.minCoreBuildings,
  natural:ring?.natural??0,planned:ring?.total??0,enclose:!!council?.agenda.some(a=>a.id==='enclose'),
  built:walls.filter(b=>g.finished(b)).length,sites:walls.filter(b=>!g.finished(b)).length,
  gates:walls.filter(b=>b.type==='gate'&&g.finished(b)).length,closed:ring?.closed??0,
  temporary:adults.filter(u=>u.emergency?.autoArmed||u.demobilizing).length,
  guards:adults.filter(u=>u.standingGuard||onGuardDuty(g,u)).length,
  freeHold:adults.filter(u=>freeWorker(g,u)&&u.order==='hold').length,
  gathering:adults.filter(u=>freeWorker(g,u)&&u.order==='gather').length};
}

// Each emergency is tied to a person. An order change is not proof of a deposit.
export function defenseTracker(){
 const episodes=[],active=new Map(),pending=new Map();
 let sequence=0;
 function observe(g){
  const s=g.state,now=round(s.time);
  for(const [id,e] of pending){
   const u=s.units.find(u=>u.id===id);
   if(!u||u.hp<=0||u.prisoner||u.team!==e.team){e.lostAfter=now;pending.delete(id);}
  }
  for(const [id,episode] of active){
   const u=s.units.find(u=>u.id===id);
   if(!u||u.hp<=0||u.prisoner||u.team!==episode.team){
    episode.lost=now;active.delete(id);continue;
   }
   if(u.emergency||u.demobilizing)continue;
   episode.clear=now;
   episode.atClear={type:u.type,order:u.order,armed:!!u.militia,guard:!!u.standingGuard||onGuardDuty(g,u)};
   active.delete(id);pending.set(id,episode);
  }
  for(const u of s.units){
   if(u.team===3||!liveAdult(g,u))continue;
   if(u.emergency?.defending||u.emergency?.autoArmed||u.demobilizing){
    let e=active.get(u.id);
    if(!e){
     if(pending.has(u.id))pending.get(u.id).nextCall=now;
     pending.delete(u.id);
     e={team:u.team,id:u.id,start:now,wave:s.raidWave,borrowed:false};
     episodes.push(e);active.set(u.id,e);
    }
    if(u.emergency?.autoArmed)e.borrowed=true;
    if(u.demobilizing)e.returning??=now;
   }else if(pending.has(u.id)&&freeWorker(g,u))pending.get(u.id).civilian??=now;
  }
  const log=s.simulationEvents;
  if(!log)return;
  assert.ok(log.nextSequence>=sequence+1,'Simulation journal reset');
  if(log.nextSequence===sequence+1)return;
  for(const event of log.recent){
   if(event.sequence<=sequence)continue;
   assert.equal(event.sequence,++sequence,'Missing simulation event');
   if(event.kind!=='cargo_delivered'||!(event.amount>0))continue;
   const e=pending.get(event.actorId);
   if(!e||e.team!==event.team||round(event.timeSeconds)<e.clear)continue;
   const u=s.units.find(u=>u.id===e.id&&u.team===e.team);
   if(!u||!freeWorker(g,u))continue;
   e.delivery={time:round(event.timeSeconds),resource:event.resource,amount:event.amount};
   pending.delete(e.id);
  }
  assert.equal(sequence+1,log.nextSequence,'Missing simulation event at end of journal');
 }
 return {episodes,observe};
}

export function study(seed,difficulty,horizon,emit){
 assert.ok(Number.isSafeInteger(seed)&&['normal','apocalypse'].includes(difficulty)&&Number.isFinite(horizon)&&horizon>0);
 const old=Math.random;
 try{
  Math.random=seededRandom(seed).next;
  const g=new Game(),args=newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty}));
  g.reset(seed,21,args.request);g.enterIsland();
  if(args.wildCraft)enableWildCraft(g);
  assert.ok(applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true}).accepted);
  const s=g.state;assert.ok(s.fullAutonomy&&s.autoWorkEnabled&&s.mind);
  s.speed=16;s.paused=false;
  const tracker=defenseTracker(),work=traceDefenseWork(g,emit),year=yearSecondsOf(s);
  emit({start:{seed,difficulty,year,horizon,minPeople:MIND_RUNTIME.minPeople,minCore:MIND_RUNTIME.minCoreBuildings}});
  let next=0;
  const sample=()=>emit({samples:s.tribes.filter(t=>t?.alive&&t.id!==3).map(t=>defenseSnapshot(g,t.id))});
  while(s.time<horizon&&!s.ended&&!s.paused){
   if(s.time>=next){sample();next+=60;}
   const before=s.time;
   g.step(1/30);
   assert.deepEqual(g.simulationErrors,[]);
   assert.ok(s.time>before||s.paused||s.ended,'Simulation stalled');
   tracker.observe(g);work.observe();
  }
  sample();
  work.finish();
  const unresolved=tracker.episodes.filter(e=>e.borrowed&&e.civilian===undefined&&e.lost===undefined&&e.lostAfter===undefined&&e.nextCall===undefined).map(e=>{
   const u=s.units.find(u=>u.id===e.id);
   return {id:e.id,start:e.start,type:u?.type,order:u?.order,reason:u?.workReason,armed:!!u?.militia,guard:!!u?.standingGuard||!!u&&onGuardDuty(g,u)};
  });
  emit({unresolved,end:round(s.time),ended:s.ended,paused:s.paused,episodes:tracker.episodes});
  assert.ok(s.ended||s.time>=horizon,'Paused before the requested horizon');
 }finally{Math.random=old;}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [seed,difficulty,horizon='2600']=process.argv.slice(2);
 study(Number(seed),difficulty,Number(horizon),record=>console.log(JSON.stringify(record)));
}
