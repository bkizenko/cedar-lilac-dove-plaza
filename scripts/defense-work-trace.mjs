// Disposable playtests only. No observations are serialized into a village.
import assert from 'node:assert/strict';
import {onGuardDuty} from '../src/game/guardDuty.ts';
import {isDependent} from '../src/game/settlement.ts';
import {localDeliveryReceipt} from './helpers/local-delivery.mjs';

function weapons(t){
 return {spears:t.spears,bows:t.bows,blades:t.blades,bronzeBlade:t.items?.bronzeBlade??0,
  ironBlade:t.items?.ironBlade??0,steelBlade:t.items?.steelBlade??0};
}
function changes(before,after){
 return Object.fromEntries(Object.keys(before).filter(k=>before[k]!==after[k]).map(k=>[k,after[k]-before[k]]));
}
const work=u=>({job:u.job,locked:!!u.jobLock});
const civilian=(g,u)=>u.team===0&&u.hp>0&&!u.prisoner&&!isDependent(g,u)&&u.type==='worker'&&!u.militia&&
 !u.demobilizing&&!u.emergency&&!u.standingGuard&&!onGuardDuty(g,u);

// A loan starts at the store, possibly several ticks after the alarm.
// Keep one active attempt per actor. Earning a receipt requires continuous custody.
export function traceDefenseWork(g,emit=()=>{}){
 const episodes=[],active=new Map();
 let sequence=(g.state.simulationEvents?.nextSequence??1)-1;
 assert.ok(!g.observeDefenseKit&&!g.observeGatheredLoad&&!g.observeUnloading);
 const previousDelivery=g.onProductionDelivery;
 g.onProductionDelivery=delivery=>{
  const row=active.get(delivery.carrierId);
  if(row?.returned&&delivery.team===0&&row.project?.id===delivery.projectId&&row.project.recipe===delivery.recipe){
   row.batch=delivery;
   // releaseMaker clears the project lock just before the delivery callback.
   // A standing food role stays locked. Never infer a release from elapsed time.
   const maker=g.state.units.find(u=>u.id===row.actor);
   if(row.saved.locked&&!row.firstJobChange&&delivery.deliveredAt===g.state.time&&maker&&
      maker.productionProjectId===undefined&&!maker.foodRole&&!maker.jobLock&&maker.job===null){
    row.projectReleasedAt=delivery.deliveredAt;
   }
  }
  previousDelivery?.call(g,delivery);
 };
 const stop=(row,reason)=>{
  row.stop=reason;active.delete(row.actor);emit({defenseWork:row});
 };
 g.observeDefenseKit=(action,u,drop)=>{
  if(u.team!==0||action==='return'&&!active.has(u.id))return ()=>{};
  const stock=weapons(g.tribe(u.team)),time=g.state.time;
  const store=drop.kind==='camp'?{type:'camp',x:drop.x,z:drop.z}:{type:drop.type,id:drop.id};
  const saved=work(u.emergency??u);
  return ()=>{
   const transfer={time,store,delta:changes(stock,weapons(g.tribe(u.team)))};
   const prior=active.get(u.id);
   if(action==='borrow'){
    if(prior)stop(prior,'another loan');
    const row={actor:u.id,name:u.name,home:u.homeHall,wave:g.state.raidWave,saved,loan:transfer};
    const p=g.state.production?.projects.find(p=>p.id===u.productionProjectId&&p.actorId===u.id&&p.team===u.team);
    if(p)row.project={id:p.id,recipe:p.recipe,phase:p.phase,progress:p.progress};
    episodes.push(row);active.set(u.id,row);
    emit({loan:row.actor,name:row.name,time,wave:row.wave,delta:transfer.delta});
    return;
   }
   prior.returned={...transfer,...work(u)};
   const delta=prior.loan.delta;
   if(Object.keys(transfer.delta).length!==Object.keys(delta).length||!Object.keys(delta).length||!Object.keys(delta).every(k=>delta[k]<0&&transfer.delta[k]===-delta[k])){
    stop(prior,'weapon mismatch');return;
   }
   if(prior.saved.locked&&(!u.jobLock||prior.saved.job!==u.job))stop(prior,'assignment changed');
  };
 };
 g.observeUnloading=(u,drop)=>{
  const row=active.get(u.id);
  if(!row?.gather||!civilian(g,u))return;
  row.unloading={...work(u),time:g.state.time,storeId:drop.id,amount:u.carry,resource:u.carryType};
 };
 g.observeGatheredLoad=(u,resource,amount,source)=>{
  const row=active.get(u.id);
  if(!row?.returned||!civilian(g,u)||!(amount>0))return;
  if(u.carry===amount)row.gather={time:g.state.time,source,resource,amount,...work(u)};
  else if(row.gather?.resource===resource&&Math.abs(row.gather.amount+amount-u.carry)<1e-7)row.gather.amount+=amount;
  else delete row.gather;
 };
 function observe(){
  const s=g.state,log=s.simulationEvents;
  if(log&&log.nextSequence!==sequence+1){
   for(const event of log.recent){
    if(event.sequence<=sequence)continue;
    assert.equal(event.sequence,++sequence,'missing event in defense work trace');
    if(event.kind!=='cargo_delivered'||event.team!==0)continue;
    const row=active.get(event.actorId);
    if(!row?.returned)continue;
    const load=row.gather,drop=row.unloading;delete row.gather;delete row.unloading;
    if(!drop||drop.time!==event.timeSeconds||drop.storeId!==event.storeId||drop.resource!==event.resource||drop.amount!==event.amount)continue;
    if(!load||event.timeSeconds<load.time||load.resource!==event.resource||Math.abs(load.amount-event.amount)>1e-7)continue;
    const u=s.units.find(u=>u.id===row.actor);
    if(!u||!civilian(g,u)||u.homeHall!==row.home)continue;
    const halls=s.buildings.filter(b=>b.team===0&&b.type==='townhall'&&g.finished(b));
    const receipt=localDeliveryReceipt(g,halls,u,event);
    if(!receipt)continue;
    row.gather=load;row.unloading=drop;row.receipt=receipt;row.afterDelivery=work(u);
    if(row.saved.locked&&row.saved.job!==load.resource){
     const afterProject=row.projectReleasedAt!==undefined&&row.projectReleasedAt<=load.time;
     stop(row,afterProject?'post-production delivery':'different work delivered');continue;
    }
    stop(row,'local delivery');
   }
   assert.equal(sequence+1,log.nextSequence,'missing tail of defense work journal');
  }
  for(const row of active.values()){
   const u=s.units.find(u=>u.id===row.actor);
   if(!u||u.team!==0||u.hp<=0||u.prisoner){stop(row,'lost');continue;}
   if(!row.returned)continue;
   if(!row.firstJobChange&&(u.job!==row.returned.job||!!u.jobLock!==row.returned.locked)){
    row.firstJobChange={time:s.time,...work(u),reason:u.workReason};
   }
   if(u.emergency||u.militia||u.demobilizing){stop(row,'new call');continue;}
   if(row.gather&&(u.carryType!==row.gather.resource||Math.abs(u.carry-row.gather.amount)>1e-7))delete row.gather;
  }
 }
 return {observe,episodes,finish(){
  for(const row of active.values())stop(row,'observation ended');
  g.onProductionDelivery=previousDelivery;
  delete g.observeDefenseKit;delete g.observeGatheredLoad;delete g.observeUnloading;
 }};
}
