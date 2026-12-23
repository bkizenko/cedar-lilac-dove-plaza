/** Explicit player recruitment is an unpaid order until an existing resident actually
 * completes practice at an owned building. Legacy prepaid queues are not reinterpreted. */
import type {Game} from './sim';
import type {Building,QueueItem,Unit,UnitType} from './types';
import {AGE_STAT,BUILDINGS,UNITS} from './constants';
import {unitEraIssue} from './methodGates';
import {unitItemShortfall,spendUnitItems} from './lateAgeRules';
import {planFoodWithdrawal,commitFoodWithdrawal} from './tradeFood';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {isDependent} from './settlement';
import {mountIssue,mountOf,mountRider} from './siege/riding';

const waiting=new WeakMap<QueueItem,number>();
const outcome=(accepted:boolean,reason:string)=>({accepted,reason});
const costOf=(type:UnitType)=>{const d=UNITS[type];return {food:d.food,wood:d.wood,stone:d.stone,copper:d.copper||0,iron:d.iron||0};};
function ridingIssue(g:Game,u:Unit,type:UnitType){
 if(type!=='cavalry'||!g.state.siege)return null;
 if(mountOf(g.state.siege,u.id))return u.packAnimal?.species==='horse'&&u.packAnimal.hp>0?null:'Needs a living horse';
 return mountIssue(g,u);
}
const eligible=(g:Game,u:Unit,type:UnitType)=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.standingGuard&&!isDependent(g,u)&&availableToPlanner(u)&&!u.prisoner&&!ridingIssue(g,u,type);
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
 b.queue.push({unit:type,t:0,max:UNITS[type].train,recruit:{adultId:null}});
 g.onSfx('click');
 return outcome(true,'Queued '+UNITS[type].name+' · '+(supplyIssue(g,type)??'A free adult will walk to train'));
}
function relinquish(g:Game,u:Unit,reason:string){
 if(u.recruitingAt===undefined)return;
 delete u.recruitingAt;
 if(u.order==='hold'&&!u.emergency&&!u.resting){u.order='idle';u.jobLock=false;u.workCheckAt=0;u.node=null;u.target=null;}
 u.workReason=reason;
 g.invalidateRoute(u);
}
function reset(g:Game,b:Building,q:QueueItem,reason:string){
 const id=q.recruit?.adultId;
 if(id!==null&&id!==undefined){const u=g.state.units.find(u=>u.id===id);if(u?.recruitingAt===b.id)relinquish(g,u,reason);}
 if(q.recruit)q.recruit.adultId=null;
 q.t=0;
}
export function cancelPlayerRecruit(g:Game,id:number){
 const b=g.state.buildings.find(b=>b.id===id&&b.team===0&&b.hp>0),q=b?.queue.find(q=>q.recruit);
 if(!b||!q)return outcome(false,'No unpaid recruitment order to cancel');
 reset(g,b,q,'Recruitment cancelled — returning to work');b.queue.splice(b.queue.indexOf(q),1);
 return outcome(true,'Recruitment cancelled; no supplies spent');
}
export function recruitQueueStatus(g:Game,b:Building){
 const q=b.queue[0];if(!q?.recruit)return null;
 const u=g.state.units.find(u=>u.id===q.recruit!.adultId&&u.recruitingAt===b.id);
 return UNITS[q.unit].name+' · '+(supplyIssue(g,q.unit)??(u?(g.buildingWorkReached(u,b)?'Training '+Math.floor(100*q.t/q.max)+'%':'Walking to train'):(q.unit==='cavalry'&&g.state.siege?'Waiting for a free adult with a healthy horse':'Waiting for a reachable free adult')));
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
 if(supplyIssue(g,q.unit))return;
 const candidates=g.state.units.filter(u=>eligible(g,u,q.unit)).sort((a,c)=>Number(c.selected)-Number(a.selected)||Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)||a.id-c.id);
 const u=candidates.find(u=>!!g.interactionSpot(u,b));if(!u)return;
 g.interruptMission(u);q.recruit.adultId=u.id;u.recruitingAt=b.id;u.order='hold';u.jobLock=true;u.job=null;u.node=null;u.target=null;u.workReason='Walking to train';g.invalidateRoute(u);
}
export function playerRecruitAI(g:Game,u:Unit,dt:number){
 if(u.recruitingAt===undefined)return false;
 const b=g.state.buildings.find(b=>b.id===u.recruitingAt&&b.team===0&&b.hp>0&&g.finished(b)),q=b?.queue[0];
 if(!b||!q?.recruit||q.recruit.adultId!==u.id||u.team!==0||u.prisoner||u.type!=='worker'||u.militia||u.standingGuard||isDependent(g,u)||u.carry>0||u.order!=='hold'||u.emergency||u.resting||u.recalled||hasTaskCommitment(u,'recruitingAt')||ridingIssue(g,u,q.unit)){
  if(b&&q?.recruit&&q.recruit.adultId===u.id)reset(g,b,q,'Training interrupted — no supplies spent');else relinquish(g,u,'Training site unavailable');
  return false;
 }
 const issue=supplyIssue(g,q.unit);
 if(issue){reset(g,b,q,issue+' · queue waiting');return false;}
 if(!g.buildingWorkReached(u,b)){
  const spot=g.interactionSpot(u,b);if(!spot){reset(g,b,q,'No reachable training entrance');return false;}
  u.tx=spot.x;u.tz=spot.z;g.steer(u,dt);u.workReason='Walking to train';return true;
 }
 q.t=Math.min(q.max,q.t+dt);u.workReason='Training '+UNITS[q.unit].name+' · '+Math.floor(100*q.t/q.max)+'%';
 if(q.t<q.max)return true;
 const d=UNITS[q.unit],cost=costOf(q.unit),food=cost.food?planFoodWithdrawal(g,0,cost.food):null;
 if(!g.canAfford(0,cost)||unitItemShortfall(g,0,q.unit)||cost.food&&(!food||!commitFoodWithdrawal(g,0,food))){reset(g,b,q,'Supplies changed — queue waiting');return true;}
 g.spend(0,{...cost,food:0});spendUnitItems(g,0,q.unit);
 if(q.unit==='cavalry'&&g.state.siege&&!mountOf(g.state.siege,u.id))mountRider(g,u.id);
 // Preserve the same living person and wounds, rather than creating or healing a unit.
 const age=g.tribe(0).age,health=u.hp/Math.max(1,u.maxHp),hp=Math.round(d.hp*AGE_STAT[age]);
 relinquish(g,u,'Training complete');u.type=q.unit==='spearman'&&age<3?'worker':q.unit;u.maxHp=hp;u.hp=Math.max(1,Math.min(hp,hp*health));u.speed=d.speed;u.range=d.range;u.dmg=d.dmg*AGE_STAT[age];u.rof=d.rof;u.r=d.r;u.militia=q.unit==='spearman'&&age<3;u.job=null;u.node=null;u.order='idle';
 b.queue.shift();g.onSfx('train');g.addFloater(u.x,u.y+2,u.z,d.name,'#c9e8a0');return true;
}
