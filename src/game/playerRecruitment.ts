/** Explicit player recruitment is an unpaid order until an existing resident actually
 * completes practice at an owned building. Legacy prepaid queues are not reinterpreted. */
import type {Game} from './sim';
import type {Building,Livestock,QueueItem,Unit,UnitType} from './types';
import {AGE_STAT,BUILDINGS,UNITS} from './constants';
import {unitEraIssue} from './methodGates';
import {unitItemShortfall,spendUnitItems} from './lateAgeRules';
import {planFoodWithdrawal,commitFoodWithdrawal} from './tradeFood';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import {mountIssue,mountOf,mountRider,dismountRider} from './siege/riding';
import {siegeGate} from './siege/gates';
import {SIEGE_RULES} from './siege/rules';
import {herdMaturity,herdRules} from './animalSpecies';
import {assignHusbandry,husbandryAI} from './husbandry';
import {insidePen} from './penGeometry';

const waiting=new WeakMap<QueueItem,number>();
const outcome=(accepted:boolean,reason:string)=>({accepted,reason});
const costOf=(type:UnitType)=>{const d=UNITS[type];return {food:d.food,wood:d.wood,stone:d.stone,copper:d.copper||0,iron:d.iron||0};};
const waitingReason=new WeakMap<QueueItem,string>();
const healthyHorse=(a:{species?:string;hp:number;maxHp:number})=>a.species==='horse'&&a.hp>0&&a.hp>=a.maxHp*SIEGE_RULES.riding.minHorseShare;
function ridingIssue(g:Game,u:Unit,type:UnitType){
 if(type!=='cavalry')return null;
 if(!u.packAnimal||!healthyHorse(u.packAnimal))return 'Needs a healthy horse';
 if(!g.state.siege||mountOf(g.state.siege,u.id))return null;
 return mountIssue(g,u);
}
const freeAdult=(g:Game,u:Unit)=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.standingGuard&&!isDependent(g,u)&&availableToPlanner(u)&&!u.prisoner&&u.enslavedFrom===undefined;
function adultCandidates(g:Game,b:Building){
 return g.state.units.filter(u=>freeAdult(g,u)).sort((a,c)=>Number(c.selected)-Number(a.selected)||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)||a.id-c.id);
}
type RecruitPlan={u:Unit;horse?:Livestock}|{issue:string};
function recruitPlan(g:Game,b:Building,type:UnitType):RecruitPlan{
 const candidates=adultCandidates(g,b);
 if(!candidates.length)return {issue:'Need a free adult; let a worker finish their current order'};
 const ready=candidates.find(u=>!ridingIssue(g,u,type)&&!!g.interactionSpot(u,b));
 if(ready)return {u:ready};
 if(type!=='cavalry')return {issue:'No free adult has a reachable training entrance'};
 if(g.state.siege){
  const gate=siegeGate(g,0,'ride:horseback');if(gate)return {issue:gate};
  if(g.state.siege.mounts.length>=SIEGE_RULES.maxMounts)return {issue:'Rider limit reached; dismount a rider first'};
 }
 const empty=candidates.filter(u=>!u.haulage&&!u.packAnimal&&!!g.interactionSpot(u,b));
 if(!empty.length)return {issue:'Need a reachable adult without another pack animal or cart'};
 const reserved=new Set<number>();
 for(const u of g.state.units)if(u.hp>0){if(u.husbandryWork?.animal!==undefined)reserved.add(u.husbandryWork.animal);if(u.tamingWork)reserved.add(u.tamingWork.animal);}
 const pens=new Map(g.state.buildings.filter(p=>p.type==='pen'&&p.team===0&&p.hp>0&&g.finished(p)).map(p=>[p.id,p]));
 const horses=(g.state.livestock||[]).filter(a=>{
  const p=pens.get(a.pen);
  return !!p&&a.team===0&&healthyHorse(a)&&a.ledBy===undefined&&!reserved.has(a.id)&&
   g.state.time-a.born>=herdMaturity('horse',g.state)&&!a.pregnancy&&insidePen(p,a.x,a.z);
 }).sort((a,c)=>Number(a.sex==='female')-Number(c.sex==='female')||a.id-c.id);
 if(!horses.length)return {issue:'Capture or breed a healthy adult horse in an owned pen'};
 let extraWood=Infinity;
 for(const a of horses){
  const p=pens.get(a.pen)!;
  if(!g.workBoard.connected(g,p.x,p.z,b.x,b.z))continue;
  const u=empty.find(u=>g.workBoard.connected(g,u.x,u.z,p.x,p.z));if(!u)continue;
  const extra=a.packHarness?0:herdRules('horse').harnessWood;
  const missing=costOf(type).wood+extra-g.tribe(0).wood;
  if(missing>1e-8){extraWood=Math.min(extraWood,missing);continue;}
  return {u,horse:a};
 }
 return {issue:Number.isFinite(extraWood)?'Need '+Math.ceil(extraWood)+' more wood for the horse harness and rider':'Connect a horse pen to the stable with a reachable land route'};
}
function supplyIssue(g:Game,type:UnitType){
 const gate=unitEraIssue(g,type,0);if(gate)return gate;
 const cost=costOf(type),tr=g.tribe(0);
 for(const kind of ['food','wood','stone','copper','iron'] as const){const missing=cost[kind]-tr[kind];if(missing>1e-8)return 'Need '+Math.ceil(missing)+' more '+kind;}
 if(cost.food&&!planFoodWithdrawal(g,0,cost.food))return 'Need available food in the pantry';
 return unitItemShortfall(g,0,type);
}
function buildingFor(g:Game,type:UnitType,id?:number){
 const valid=(b:Building)=>b.team===0&&b.hp>0&&g.finished(b)&&b.type===UNITS[type].from;
 if(id!==undefined)return g.state.buildings.find(b=>b.id===id&&valid(b));
 const selected=g.state.selBld;
 return selected&&valid(selected)?selected:g.state.buildings.find(valid);
}
export function queuePlayerRecruit(g:Game,type:UnitType,id?:number){
 if(!Object.hasOwn(UNITS,type)||type==='worker'||type==='leader')return outcome(false,'Families grow through birth and migration');
 const b=buildingFor(g,type,id);
 if(!b)return outcome(false,'Choose a completed owned '+BUILDINGS[UNITS[type].from].name);
 const gate=unitEraIssue(g,type,0);if(gate)return outcome(false,gate);
 if(b.queue.length>=5)return outcome(false,'Recruitment queue is full (5 orders)');
 const q:QueueItem={unit:type,t:0,max:UNITS[type].train,recruit:{adultId:null}};b.queue.push(q);
 const issue=supplyIssue(g,type);
 let reason=issue;
 if(!reason&&type==='cavalry'){
  const plan=recruitPlan(g,b,type);reason='issue' in plan?plan.issue:plan.horse?'A free adult will lead a horse to the stable':null;
 }
 if(reason)waitingReason.set(q,reason);
 g.onSfx('click');
 return outcome(true,'Queued '+UNITS[type].name+' · '+(reason??'A free adult will walk to train'));
}
function relinquish(g:Game,u:Unit,reason:string){
 if(u.recruitingAt===undefined)return;
 delete u.recruitingAt;
 if(u.order==='hold'&&!u.emergency&&!u.resting){u.order='idle';u.jobLock=false;u.workCheckAt=0;u.node=null;u.target=null;}
 u.workReason=reason;
 g.invalidateRoute(u);
}
/** Release only this queue's pack custody. On ordinary cancellation or a
 * destroyed stable a free handler walks the original horse home first.
 * Manual moves and emergencies retain priority; the ordinary keeper's stray
 * recovery can collect a released animal instead. No position is teleported. */
function releasePreparation(g:Game,u:Unit,returnHorse:boolean){
 const w=u.husbandryWork;if(w?.action!=='pack')return;
 const a=g.state.livestock?.find(a=>a.id===w.animal&&a.hp>0&&a.team===u.team&&a.pen===w.pen&&a.ledBy===undefined);
 const pen=g.state.buildings.find(p=>p.id===w.pen&&p.team===u.team&&p.type==='pen'&&p.hp>0&&g.finished(p));
 delete u.husbandryWork;g.workBoard.reset();
 if(returnHorse&&a&&pen&&!insidePen(pen,a.x,a.z)&&g.workBoard.connected(g,u.x,u.z,pen.x,pen.z)){
  u.tamingWork={animal:a.id,pen:pen.id,progress:herdRules(a.species).tamingSeconds};
  u.order='hold';u.jobLock=false;u.node=null;u.target=null;u.workReason='Returning the horse to its pen';g.invalidateRoute(u);
 }
}
function reset(g:Game,b:Building,q:QueueItem,reason:string){
 const id=q.recruit?.adultId;
 if(id!==null&&id!==undefined){
  const u=g.state.units.find(u=>u.id===id),w=u?.husbandryWork;
  // Don't erase an unrelated new manual assignment. A paused, exact preparation
  // belongs to this order; the living horse stays where it actually travelled.
  const owned=u?.recruitingAt===b.id,returnHorse=!!(owned&&u&&u.order==='hold'&&u.hp>0&&u.team===0&&!u.prisoner&&!u.emergency&&!u.resting);
  if(owned&&u)relinquish(g,u,reason);
  if(u&&w?.action==='pack'&&w.animal===q.recruit?.horseId&&(owned||w.paused))releasePreparation(g,u,returnHorse);
 }
 if(q.recruit){q.recruit.adultId=null;delete q.recruit.horseId;}
 waitingReason.set(q,reason);
 q.t=0;
}
export function cancelPlayerRecruit(g:Game,id:number){
 const b=g.state.buildings.find(b=>b.id===id&&b.team===0&&b.hp>0),q=b?.queue.find(q=>q.recruit);
 if(!b||!q)return outcome(false,'No unpaid recruitment order to cancel');
 reset(g,b,q,'Recruitment cancelled — returning to work');b.queue.splice(b.queue.indexOf(q),1);
 return outcome(true,q.unit==='cavalry'?'Recruitment cancelled; no rider training supplies spent. Any prepared horse keeps its harness':'Recruitment cancelled; no supplies spent');
}
export function recruitQueueStatus(g:Game,b:Building){
 const q=b.queue[0];if(!q?.recruit)return null;
 const u=g.state.units.find(u=>u.id===q.recruit!.adultId&&u.recruitingAt===b.id);
 const prep=u?.husbandryWork?.action==='pack'&&u.husbandryWork.animal===q.recruit.horseId;
 return UNITS[q.unit].name+' · '+(supplyIssue(g,q.unit)??(u?(prep?(u.workReason||'Preparing a horse'):(g.buildingWorkReached(u,b)?'Training '+Math.floor(100*q.t/q.max)+'%':'Walking to train')):(waitingReason.get(q)??(q.unit==='cavalry'?'Waiting for a free adult and a horse':'Waiting for a reachable free adult'))));
}
/** Called from the queue pass; only the head can reserve a person. */
export function reviewPlayerRecruit(g:Game,b:Building,q:QueueItem){
 if(!q.recruit)return;
 if(b.team!==0||b.hp<=0||!g.finished(b)){reset(g,b,q,'Training site no longer available');b.queue.shift();return;}
 const current=g.state.units.find(u=>u.id===q.recruit!.adultId&&u.recruitingAt===b.id&&u.hp>0&&u.team===0&&!u.prisoner);
 if(current)return;
 if(q.recruit.adultId!==null)reset(g,b,q,'Training interrupted');
 if((waiting.get(q)??-1)>g.state.time)return;
 waiting.set(q,g.state.time+1);
 const issue=supplyIssue(g,q.unit);if(issue){waitingReason.set(q,issue);return;}
 const plan=recruitPlan(g,b,q.unit);if('issue' in plan){waitingReason.set(q,plan.issue);return;}
 const {u,horse}=plan;
 if(horse){
  if(!assignHusbandry(g,horse.pen,'pack','horse',p=>p.id===u.id,{animalId:horse.id,stableId:b.id})){
   waitingReason.set(q,'Need a free horse handler and reachable owned stable');return;
  }
 }else g.interruptMission(u);
 if(q.unit==='cavalry')q.recruit.horseId=horse?.id??u.packAnimal?.id;
 q.recruit.adultId=u.id;u.recruitingAt=b.id;u.order='hold';u.jobLock=true;u.job=null;u.node=null;u.target=null;
 u.workReason=horse?'Collecting the pasture horse':'Walking to train';g.invalidateRoute(u);
 waitingReason.delete(q);
}
export function playerRecruitAI(g:Game,u:Unit,dt:number){
 if(u.recruitingAt===undefined)return false;
 const b=g.state.buildings.find(b=>b.id===u.recruitingAt&&b.team===0&&b.hp>0&&g.finished(b)),q=b?.queue[0];
 const prep=!!q?.recruit&&q.unit==='cavalry'&&q.recruit.horseId!==undefined&&u.husbandryWork?.action==='pack'&&u.husbandryWork.animal===q.recruit.horseId;
 if(!b||!q?.recruit||q.recruit.adultId!==u.id||u.team!==0||u.prisoner||u.enslavedFrom!==undefined||u.type!=='worker'||u.militia||u.standingGuard||isDependent(g,u)||u.carry>0||u.order!=='hold'||u.emergency||u.resting||u.recalled||hasTaskCommitment(prep?{...u,husbandryWork:undefined}:u,'recruitingAt')||!prep&&(ridingIssue(g,u,q.unit)||q.recruit.horseId!==undefined&&u.packAnimal?.id!==q.recruit.horseId)){
  if(b&&q?.recruit&&q.recruit.adultId===u.id)reset(g,b,q,'Training interrupted — no rider supplies spent');else{
   const prepOwned=u.husbandryWork?.action==='pack'&&u.husbandryWork.stable===u.recruitingAt,returnHorse=u.order==='hold'&&u.hp>0&&u.team===0&&!u.prisoner&&!u.emergency&&!u.resting;
   relinquish(g,u,'Training site unavailable');if(prepOwned)releasePreparation(g,u,returnHorse);
  }
  return false;
 }
 const issue=supplyIssue(g,q.unit);
 if(issue){reset(g,b,q,issue+' · queue waiting');return false;}
 if(prep){
  const w=u.husbandryWork!,a=g.state.livestock?.find(a=>a.id===w.animal&&a.team===0&&a.pen===w.pen&&a.ledBy===undefined);
  if(w.paused||!a||!healthyHorse(a)||u.packAnimal){reset(g,b,q,'Horse preparation interrupted — queue waiting');return false;}
  const extra=a.packHarness?0:herdRules('horse').harnessWood;
  if(g.tribe(0).wood<costOf(q.unit).wood+extra){reset(g,b,q,'Need wood for the harness and rider — queue waiting');return false;}
  if(g.state.siege&&(siegeGate(g,0,'ride:horseback')||g.state.siege.mounts.length>=SIEGE_RULES.maxMounts)){reset(g,b,q,'Horseback riding unavailable — queue waiting');return false;}
  husbandryAI(g,u,dt);
  if(!u.husbandryWork){
   // Husbandry owns the physical transfer and pays only for a real harness.
   // Its normal return order is superseded by the queued rider practice.
   if((u.packAnimal as Unit['packAnimal'])?.id===q.recruit.horseId){u.order='hold';u.jobLock=true;u.workReason='Horse prepared — walking to rider training';}
   else reset(g,b,q,'Horse or stable lost — queue waiting');
  }
  return true;
 }
 if(!g.buildingWorkReached(u,b)){
  const spot=g.interactionSpot(u,b);if(!spot){reset(g,b,q,'No reachable training entrance');return false;}
  u.tx=spot.x;u.tz=spot.z;g.steer(u,dt);u.workReason='Walking to train';return true;
 }
 q.t=Math.min(q.max,q.t+dt);u.workReason='Training '+UNITS[q.unit].name+' · '+Math.floor(100*q.t/q.max)+'%';
 if(q.t<q.max)return true;
 const d=UNITS[q.unit],cost=costOf(q.unit),food=cost.food?planFoodWithdrawal(g,0,cost.food):null;
 if(!g.canAfford(0,cost)||unitItemShortfall(g,0,q.unit)||cost.food&&!food){reset(g,b,q,'Supplies changed — queue waiting');return true;}
 const needsMount=q.unit==='cavalry'&&!!g.state.siege&&!mountOf(g.state.siege,u.id);
 if(needsMount){
  const result=mountRider(g,u.id);if(!result.accepted){reset(g,b,q,result.reason+' · queue waiting');return true;}
 }
 if(food&&!commitFoodWithdrawal(g,0,food)){
  if(needsMount)dismountRider(g,u.id);
  reset(g,b,q,'Food stock changed — queue waiting');return true;
 }
 g.spend(0,{...cost,food:0});spendUnitItems(g,0,q.unit);
 // Preserve the same living person and wounds, rather than creating or healing a unit.
 const age=g.tribe(0).age,health=u.hp/Math.max(1,u.maxHp),hp=Math.round(d.hp*AGE_STAT[age]);
 relinquish(g,u,'Training complete');u.type=q.unit==='spearman'&&age<3?'worker':q.unit;u.maxHp=hp;u.hp=Math.max(1,Math.min(hp,hp*health));u.speed=d.speed;u.range=d.range;u.dmg=d.dmg*AGE_STAT[age];u.rof=d.rof;u.r=d.r;u.militia=q.unit==='spearman'&&age<3;u.job=null;u.node=null;u.order='idle';
 b.queue.shift();g.onSfx('train');g.addFloater(u.x,u.y+2,u.z,d.name,'#c9e8a0');return true;
}
