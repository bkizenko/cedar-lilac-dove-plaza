// Follow a generated study world or a checkpoint written by this script.
// node --experimental-strip-types --import ./scripts/game-loader.mjs scripts/hunger-work-trace.mjs 2030 10 600
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {Game} from '../src/game/sim.ts';
import {enableWildCraft} from '../src/game/wildCraft.ts';
import {applyEngineCommand} from '../src/game/engineDispatch.ts';
import {coreStartOptions,defaultStartOptions,newWorldArgs} from '../src/game/startOptions.ts';
import {mulberry32} from '../src/game/rng.ts';
import {encodeGame,decodeGame,validateGameSnapshotForWrite} from '../src/game/persistence.ts';
import {readyFoodStock} from '../src/game/pantry.ts';
import {validYearLength} from '../src/game/calendarPacing.ts';
import {calendar,foodDemandForResidents,reserveSeconds} from '../src/game/settlement.ts';
import {onHenTrip} from '../src/game/henTrips.ts';
import {COMMITTED_TASKS,hasTaskCommitment} from '../src/game/workCommitments.ts';
import {deathCauseOf} from '../src/game/deathCause.ts';
import assert from 'node:assert/strict';

// Optional HUNGER_CHECKPOINTS directory writes new annual study snapshots only.
// The fourth argument reloads one of those snapshots. Years are absolute.
// A reload reconstructs transient plans, so compare changes from the same save.
const [seed=2030,years=10,Y=600,resume=0]=process.argv.slice(2).map(Number);
assert.ok([seed,years,Y,resume].every(Number.isSafeInteger)&&resume>=0&&years>resume&&validYearLength(Y));
const dir=process.env.HUNGER_CHECKPOINTS;
const details=process.env.HUNGER_DETAILS==='1';
const file=year=>dir+'/'+seed+'-'+Y+'-'+year+'.json';
let draws=0,g;
// Resume the study's mulberry32 stream after any work done by the loader.
const startRandom=n=>{
 const next=mulberry32(seed+Math.imul(n,0x6d2b79f5));
 draws=n;
 Math.random=()=>{draws++;return next();};
};
startRandom(0);
if(resume){
 assert.ok(dir);
 const record=JSON.parse(readFileSync(file(resume),'utf8'));
 assert.equal(record.seed,seed);assert.equal(record.seconds,Y);
 assert.ok(Number.isSafeInteger(record.draws)&&record.draws>=0);
 assert.ok(record.raw.state.time>=resume*Y&&record.raw.state.time<(resume+1)*Y);
 validateGameSnapshotForWrite(structuredClone(record.raw));
 g=decodeGame(record.raw);
 startRandom(record.draws);
}else{
 g=new Game();
 g.reset(seed,21,{...newWorldArgs(coreStartOptions({...defaultStartOptions(),difficulty:'normal',yearLength:Y})).request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1});
 g.enterIsland();enableWildCraft(g);
 applyEngineCommand(g,{kind:'set-full-autonomy',enabled:true});
 if(dir)mkdirSync(dir,{recursive:true});
}
g.checkVictory=()=>{};
Object.assign(g.state,{speed:512,paused:false});
const round=n=>Math.round(n*10)/10;
const totals={},positions=new Map();
const residents=()=>g.state.units.filter(u=>u.team===0&&u.hp>0);
const count=items=>{
 const counts={};
 for(const k of items)counts[k]=(counts[k]??0)+1;
 return counts;
};
let year=resume+1;
console.log(JSON.stringify({seed,years,Y,resume,start:g.state.time,pop:g.popNow()}));
while(g.state.time<years*Y&&!g.state.ended){
 if(g.state.encounter)applyEngineCommand(g,{kind:'answer-encounter',choice:'observe'});
 g.state.paused=false;
 const before=residents(),time=g.state.time;
 g.step(1/30);
 const s=g.state,t=g.tribe(0),people=residents();
 assert.ok(s.time>time);
 assert.deepEqual(g.simulationErrors,[]);
 for(const u of before)if(u.hp<=0&&u.type!=='leader'){
  const cause=deathCauseOf(u);totals[cause]=(totals[cause]??0)+1;
 }
 const workers=people.filter(u=>u.type==='worker'&&!(u.maturesAt>s.time));
 const ready=readyFoodStock(t);
 const adults=people.filter(u=>u.type!=='leader'&&!(u.maturesAt>s.time)&&!u.prisoner);
 const still=[];
 for(const u of adults){
  const p=positions.get(u.id);
  if(!p||Math.hypot(p.x-u.x,p.z-u.z)>1)positions.set(u.id,{x:u.x,z:u.z,time:s.time});
  else if(s.time-p.time>=60)still.push(u);
 }
 const events=s.simulationEvents?.totals??{};
 const info={time:round(s.time),year:round(s.time/Y),pop:g.popNow(),deaths:totals,food:round(t.food),ready:round(ready.units),wood:round(t.wood),
  adults:adults.length,armed:adults.filter(u=>u.militia||u.type!=='worker').length,
  defense:adults.filter(u=>u.emergency).length,hungry:people.filter(u=>u.hunger>=45).length,workers:workers.length,
  orders:count(workers.map(u=>u.order)),jobs:count(workers.map(u=>u.job??'free')),still:still.length,
  delivered:round(events['cargo_delivered:0:food']??0),received:round(events['ready_food_received:0:food']??0),
  produced:round(events['ready_food_produced:0:food']??0),consumed:round(events['food_consumed:0:food']??0)};
 if(details||ready.units<people.length*3||info.hungry||s.time>=year*Y){
  info.maxHunger=round(Math.max(0,...people.map(u=>u.hunger??0)));
  if(details){
   // Match actual village demand, including children. An explorer running out
   // of provisions is not evidence that the village has run out of meals.
   const phase=calendar(g).phase;
   const local=new Set(people.filter(u=>foodDemandForResidents(g,[u],0,phase)>0));
   info.reserve=round(reserveSeconds(g,0));
   info.meals={mouths:local.size,exposed:[...local].filter(u=>u.hunger>=45).length,
    max:round(Math.max(0,...Array.from(local,u=>u.hunger??0))),
    awayMax:round(Math.max(0,...people.filter(u=>!local.has(u)).map(u=>u.hunger??0)))};
   // Loss rows identify the actual fatal hit. The older deaths column
   // estimates a cause from exposure and remains for comparison with study.mjs.
   info.fatal=(s.villageLosses??[]).filter(loss=>loss.at>time);
   info.spoiled=round(events['food_spoiled:0:food']??0);
   info.water=round(t.survival.waterLiters);
   info.waterDelivered=round(t.survival.waterDeliveredLiters);
   info.stranded=workers.filter(u=>u.waterWork&&!u.waterWork.paused&&u.order==='idle'&&!u.emergency).map(u=>u.id);
   info.fields=s.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0).map(b=>[b.id,b.crop?.kind,round(b.crop?.planted??0),round(b.crop?.tended??0),round(b.crop?.remaining??0)]);
   info.hands=adults.map(u=>({
    id:u.id,type:u.type,job:u.job,order:u.order,node:u.node?.id,reason:u.workReason,
    x:round(u.x),z:round(u.z),targetX:round(u.tx),targetZ:round(u.tz),
    hold:round(s.time-positions.get(u.id).time),hunger:round(u.hunger??0),
    carried:u.carry?round(u.carry):undefined,kind:u.carryFood??u.carryType??undefined,
    water:u.waterWork?.phase,liters:u.waterWork?.liters,paused:u.waterWork?.paused,
    independent:!local.has(u)||undefined,armed:u.militia||u.type!=='worker'||undefined,
    committed:hasTaskCommitment(u)||undefined,
    records:[...COMMITTED_TASKS.filter(k=>u[k]),...(onHenTrip(u)?['henTrip']:[])],
    emergency:u.emergency?.defending,home:u.homeHall,locked:u.jobLock||undefined,
    routeFailed:g.peekMovementRoute(u.id)?.failed||undefined
   }));
  }
  info.lots=Object.fromEntries(Object.entries(t.foodLots??{}).filter(([,n])=>n>0).map(([k,n])=>[k,round(n)]));
  info.military=count(adults.filter(u=>u.type!=='worker').map(u=>u.workReason||u.order));
  info.losses=s.villageLosses?.slice(-3);
  info.reasons=count(workers.map(u=>u.workReason||u.order));
  info.standing=count(still.map(u=>u.workReason||u.order));
  info.farms=count(s.buildings.filter(b=>b.team===0&&b.type==='farm'&&b.hp>0).map(b=>g.finished(b)?'ready':'building'));
  info.cargo=count(adults.filter(u=>u.carry>0).map(u=>u.carryFood||u.carryType));
 }
 console.log(JSON.stringify(info));
 if(s.time>=year*Y){
  if(dir&&!resume){
   const n=draws;
   const raw=JSON.parse(JSON.stringify(encodeGame(g)));
   validateGameSnapshotForWrite(structuredClone(raw));
   writeFileSync(file(year),JSON.stringify({seed,seconds:Y,draws:n,raw}),{flag:'wx'});
   startRandom(n);
  }
  year++;
 }
 if(!people.length)break;
}
const finalDraws=draws;
const snapshot=JSON.parse(JSON.stringify(encodeGame(g)));
validateGameSnapshotForWrite(structuredClone(snapshot));
const restored=decodeGame(snapshot);
assert.equal(restored.popNow(),g.popNow());
assert.equal(restored.state.time,g.state.time);
console.log(JSON.stringify({end:g.state.time,pop:g.popNow(),deaths:totals,draws:finalDraws}));
