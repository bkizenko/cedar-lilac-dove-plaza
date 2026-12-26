/** Roads between the towns of one people. What a mining town digs lies at that town until somebody carries it home; food goes out on the same trip.
 *  Whoever eats from a carried load eats what was really carried. Nothing is made here: every unit leaves one store, rides on a person who can be
 *  robbed or die, and enters another. A town keeps what lies in it when it changes hands. Same rule for every people. docs/DESIGN-ALLEGIANCE.md */
import type {Game} from '../sim';
import type {Building,FoodKind,ResKind,Unit} from '../types';
import type {ItemKind} from '../production';
import type {SupplyDrop} from '../campAnchor';
import {supplyApproach,supplyReached} from '../campAnchor';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {FOOD_KINDS,FOOD_NOURISHMENT} from '../pantry';
import {FOOD_PER_PERSON_SECOND,foodDemand,isDependent,reserveSeconds} from '../settlement';
import {carryingCapacity} from '../haulage';
import {deliverProductionCargo} from '../production';
import {recordCargoDelivery} from '../simulationEvents';
import {availableToPlanner} from '../workCommitments';
import {onGuardDuty} from '../guardDuty';
import {activeGovernors} from '../governance';
import {releaseTreeWorker} from '../workAllocation';
import {seasonSecondsOf} from '../calendarPacing';
import {planFoodWithdrawal,commitFoodWithdrawal,setCarriedFood,carriedFoodLots,receiveFoodLots,type CarriedFoodLots} from '../tradeFood';
import {localAuto,workerAuto} from './localPolicy';
import {localFoodBalance} from './economy';
import {healTown,noteCarried} from './bonds';
import {closestHall,SCOPE_RADIUS} from '../realm/hallGeometry';
import {FAMILY_OF,HAUL_ITEMS,firstTown,isGood,purposeOf,reviewPurposes,GOOD_NAME} from './purpose';

/** What lies at a town, and what has gone each way since it was founded. */
export type TownHold={goods:Record<string,number>;food:CarriedFoodLots;/** goods sent home, and food that came, all told */sent:number;fed:number;sentAt?:number;fedAt?:number};
export type TownRun={from:number;to:number;phase:'out'|'back';at:number;/** sent to make good, not in the ordinary way */gift?:true};
export const RUNS={/** seconds between looks */every:12,/** most of a raw load on one back */load:40,/** a load worth the walk, as a part of a full one */worth:.6,/** goods lie no longer than this part of a year before somebody goes for less */patience:.25,
 /** seconds of food the rest must keep before any is sent */spare:300,/** people who stay behind */home:3,/** seconds before a lost carrier gives up */lost:1500,stuck:20} as const;
export const freshHold=():TownHold=>({goods:{},food:{},sent:0,fed:0});
const RES=new Set<string>(['copper','iron']),sum=(o:Record<string,number|undefined>)=>Object.values(o).reduce<number>((n,v)=>n+(v||0),0);
export const goodsHeld=(b:Building)=>b.townHold?sum(b.townHold.goods):0;
export const larder=(h:TownHold|undefined)=>h?FOOD_KINDS.reduce((n,k)=>n+(h.food[k]||0)*(FOOD_NOURISHMENT[k]??1),0):0;
const hall=(g:Game,id:number|undefined,team:number)=>id===undefined?undefined:g.state.buildings.find(b=>b.id===id&&b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));
const name=(g:Game,b:Building)=>g.state.communities?.find(c=>c.hall===b.id)?.name??'the town';
/** A town whose people see to such things themselves. Where the player gives every order, goods go straight to the common store as before. */
const runsItself=(g:Game,b:Building)=>b.team!==0||localAuto(g,b.id);
const linked=(g:Game,a:Building,b:Building)=>g.workBoard.connected(g,a.x+a.w/2+2,a.z,b.x+b.w/2+2,b.z)||g.workBoard.connected(g,a.x,a.z+a.d/2+2,b.x,b.z+b.d/2+2);

/** Called at the ordinary delivery: what the town came for stays there until it is carried home. The rest goes on to the common store. */
export function keepAtTown(g:Game,u:Unit,drop:SupplyDrop){
 if(!g.state.settlements||drop.kind==='camp'||u.team===3)return;
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===u.team&&b.hp>0&&g.finished(b));if(halls.length<2)return;
 const town=closestHall(halls,drop),good=purposeOf(town);if(!town||!good||Math.hypot(town.x-drop.x,town.z-drop.z)>SCOPE_RADIUS||!runsItself(g,town))return;
 const kinds=HAUL_ITEMS(good);if(!kinds.length)return;const home=firstTown(g,u.team,halls);if(!home||home===town||!linked(g,town,home))return;
 const keep=(k:string,n:number)=>{const h=town.townHold??=freshHold();h.goods[k]=(h.goods[k]??0)+n;};
 if(u.carry>0&&u.carryType&&u.carryType!=='food'&&kinds.includes(u.carryType)){recordCargoDelivery(g,u,drop);keep(u.carryType,u.carry);u.carry=0;u.carryType=null;}
 if(u.itemCargo){for(const k of kinds){const n=u.itemCargo[k as ItemKind]??0;if(n>0){keep(k,n);delete u.itemCargo[k as ItemKind];}}if(!sum(u.itemCargo))u.itemCargo=undefined;}
}

/* ---------------- meals from the town's own larder ---------------- */
const mouths=new WeakMap<object,{at:number;n:Map<number,number>}>();
/** Towns with a carried larder eat from it first. Answers how much less the common store must give, and which towns were wholly fed. */
export function eatAtTowns(g:Game,team:number,upkeep:number,pop:number,dt:number):{less:number;fed:Set<number>}|null{
 let out:{less:number;fed:Set<number>}|null=null;if(!g.state.settlements||pop<=0)return null;
 for(const b of g.state.buildings){
  if(b.team!==team||!b.townHold||b.hp<=0)continue;const have=larder(b.townHold);if(have<=0)continue;
  let c=mouths.get(g.state);if(!c||g.state.time-c.at>=5||g.state.time<c.at){c={at:g.state.time,n:new Map()};for(const u of g.state.units)if(u.hp>0&&u.homeHall!==undefined&&!u.prisoner&&!u.expedition)c.n.set(u.homeHall,(c.n.get(u.homeHall)??0)+1);mouths.set(g.state,c);}
  const need=upkeep*Math.min(1,(c.n.get(b.id)??0)/pop)*dt;if(need<=0)continue;const eat=Math.min(need,have),left=1-eat/have;
  for(const k of FOOD_KINDS)if(b.townHold.food[k]){const n=b.townHold.food[k]!*left;if(n>1e-6)b.townHold.food[k]=n;else delete b.townHold.food[k];}
  out??={less:0,fed:new Set()};out.less+=eat/dt;if(eat>=need-1e-9)out.fed.add(b.id);
 }
 return out;
}

/* ---------------- the trip ---------------- */
function end(g:Game,u:Unit,why='Back from the road'){delete u.townRun;u.node=null;u.target=null;u.order=u.carry>0||u.itemCargo&&sum(u.itemCargo)>0?'return':'idle';u.workReason=why;u.workCheckAt=0;g.invalidateRoute(u);}
export const cancelTownRun=(u:Unit)=>{delete u.townRun;};
function unload(g:Game,u:Unit,at:Building,drop:SupplyDrop):boolean{
 const first=firstTown(g,u.team),town=at!==first&&(!!purposeOf(at)||!!u.townRun?.gift);
 if(u.carry>0&&u.carryType){
  if(u.carryType==='food'){const lots=carriedFoodLots(u);
   if(town){const h=at.townHold??=freshHold();for(const k of FOOD_KINDS)if(lots[k]){h.food[k]=(h.food[k]??0)+lots[k]!;h.fed+=lots[k]!;}h.fedAt=g.state.time;if(u.townRun?.gift){noteCarried(g,at,'food',FOOD_KINDS.reduce((n,k)=>n+(lots[k]||0),0),'gift');healTown(g,at,.35);}}else receiveFoodLots(g,u.team,lots);
  }else{recordCargoDelivery(g,u,drop);g.tribe(u.team)[u.carryType]+=u.carry;}
  u.carry=0;u.carryType=null;u.carryFood=undefined;delete u.carryFoodLots;
 }
 return !u.itemCargo||!sum(u.itemCargo)||deliverProductionCargo(g,u); // false: the store is full, wait at the door
}
/** Take what lies at a town onto one back: refined metal first, then ore. */
function loadGoods(g:Game,u:Unit,b:Building){
 const h=b.townHold;if(!h||u.carry>0)return 0;let room=Math.floor(Math.min(RUNS.load,carryingCapacity(u,'iron')*2)),got=0;
 for(const k of Object.keys(h.goods).sort((a,c)=>Number(RES.has(c))-Number(RES.has(a)))){
  const n=Math.floor(Math.min(room,h.goods[k]));if(n<=0)continue;
  if(RES.has(k)){if(u.carry>0)continue;const m=Math.floor(Math.min(n,carryingCapacity(u,k as ResKind)));if(m<=0)continue;u.carry=m;u.carryType=k as ResKind;take(h,k,m);room-=m;got+=m;}
  else{u.itemCargo??={};u.itemCargo[k as ItemKind]=(u.itemCargo[k as ItemKind]??0)+n;take(h,k,n);room-=n;got+=n;}
 }
 if(got){h.sent+=got;h.sentAt=g.state.time;}return got;
}
const take=(h:TownHold,k:string,n:number)=>{h.goods[k]-=n;if(h.goods[k]<1e-6)delete h.goods[k];};
function loadFood(g:Game,u:Unit,want:number){
 if(u.carry>0||want<=0)return 0;const n=Math.floor(Math.min(want,carryingCapacity(u,'food'),g.tribe(u.team).food));if(n<1)return 0;
 const lots=planFoodWithdrawal(g,u.team,n);if(!lots||!commitFoodWithdrawal(g,u.team,lots))return 0;setCarriedFood(u,lots);return n;
}
/** Food a town should still be sent: a season's meals, less what it brings in itself and what lies there. */
export function foodWanted(g:Game,b:Building):number{
 const good=purposeOf(b);if(!good||good==='soil'||good==='fish')return 0;const f=localFoodBalance(g,b),own=f.hasFoodHistory?f.localFood/Math.max(.01,f.demandPerMinute):.5;
 return Math.max(0,f.demandPerMinute/60*seasonSecondsOf(g.state)*(1-Math.min(1,own))-larder(b.townHold));
}
/** One load of food from one town to another, whatever either is for. Answers how much left the store. */
export function sendFood(g:Game,u:Unit,from:Building,to:Building,want:number):number{
 releaseTreeWorker(g,u);g.interruptMission(u);const n=loadFood(g,u,want);if(!n)return 0;
 u.job=null;u.townRun={from:from.id,to:to.id,phase:'out',at:g.state.time,gift:true};u.order='move';u.node=null;u.target=null;u.stuckT=0;u.stationOnArrival=false;g.invalidateRoute(u);return n;
}
const spare=(g:Game,team:number)=>reserveSeconds(g,team)>=RUNS.spare?Math.max(0,g.tribe(team).food-foodDemand(g,team)*RUNS.spare):0;

export function townRunAI(g:Game,u:Unit,dt:number):boolean{
 const r=u.townRun;if(!r)return false;
 const from=hall(g,r.from,u.team),to=hall(g,r.to,u.team),dest=r.phase==='out'?to:from;
 if(!dest||!from||g.state.time-r.at>RUNS.lost||u.stuckT>RUNS.stuck){end(g,u,'Turned back on the road');return false;}
 const spot=supplyApproach(g,u,dest);if(!spot){end(g,u,'No way through to '+name(g,dest));return false;}
 u.order='move';u.node=null;u.target=null;u.tx=spot.x;u.tz=spot.z;
 const laden=u.carryType==='food'?'food':u.carry>0||u.itemCargo&&sum(u.itemCargo)?'goods':'';
 u.workReason=laden?`Carrying ${laden} to ${name(g,dest)}`:`On the way to ${name(g,dest)}`;
 if(!supplyReached(g,u,dest,spot)){g.steer(u,dt);return true;}
 if(!unload(g,u,dest,dest)){if(g.state.time-r.at>RUNS.lost/2)end(g,u);return true;}
 if(r.phase==='out'){
  r.phase='back';r.at=g.state.time;
  if(goodsHeld(dest))loadGoods(g,u,dest);else if(purposeOf(from))loadFood(g,u,Math.min(foodWanted(g,from),spare(g,u.team)));
  g.invalidateRoute(u);return true;
 }
 end(g,u,'Home from the road');return true;
}

/** A town that no longer trusts its capital keeps its goods and sends nobody. */
export const holdsBack=(g:Game,b:Building)=>{const st=b.team===0?g.state.settlements?.halls.find(h=>h.hall===b.id)?.stage:g.state.rulers?.decisions?.breakaways.find(x=>x.hall===b.id&&x.parent===b.team&&!x.resolution)?.stage;return st==='autonomous'||st==='breakaway';};
const due=new WeakMap<object,Map<number,number>>();
/** Who is free to walk, and stays free of other promises. The one with a cart or a beast goes first. */
function carrier(g:Game,home:Building,seated:Set<number>):Unit|undefined{
 const local=g.state.units.filter(u=>u.team===home.team&&u.hp>0&&u.homeHall===home.id&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)&&!u.townRun);if(local.length<=RUNS.home)return;
 return local.filter(u=>!u.militia&&!u.selected&&!u.standingGuard&&!u.foodRole&&u.hp>u.maxHp*.6&&(u.hunger??0)<30&&u.pregnantUntil===undefined&&!seated.has(u.id)&&availableToPlanner(u)&&!onGuardDuty(g,u)&&workerAuto2(g,u)&&Math.hypot(u.x-home.x,u.z-home.z)<=SCOPE_RADIUS)
  .sort((a,b)=>carryingCapacity(b,'food')-carryingCapacity(a,'food')||Number(a.order==='gather')-Number(b.order==='gather')||a.id-b.id)[0];
}
const workerAuto2=(g:Game,u:Unit)=>u.team!==0||workerAuto(g,u.homeHall);
export function sendRuns(g:Game,team:number){
 const halls=g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));if(halls.length<2)return;
 const first=firstTown(g,team,halls);if(!first)return;const seated=new Set(activeGovernors(g,team).map(x=>x.unit)),year=seasonSecondsOf(g.state)*4;
 for(const t of halls){
  if(t===first||!purposeOf(t)&&!goodsHeld(t)||!runsItself(g,t)||!linked(g,t,first))continue;
  if(holdsBack(g,t))continue; // it keeps what it digs
  const onRoad=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.townRun&&(u.townRun.to===t.id||u.townRun.from===t.id)).length,folk=g.state.units.filter(u=>u.hp>0&&u.team===team&&u.homeHall===t.id).length;
  if(onRoad>=1+Math.floor(folk/10))continue;
  const held=goodsHeld(t),h=t.townHold,waited=held>=1&&g.state.time-(h?.sentAt??t.townPurpose?.since??0)>year*RUNS.patience,goods=held>=RUNS.load*RUNS.worth*(onRoad+1)||waited&&!onRoad;
  const want=Math.min(foodWanted(g,t),spare(g,team)),trip=2*Math.hypot(t.x-first.x,t.z-first.z)/2.2*FOOD_PER_PERSON_SECOND,food=want>=16&&want>2*trip;
  if(!goods&&!food)continue;
  // food comes from the nearest town that has it: a farming town before the capital, when it brings in more than it eats
  const sources=halls.filter(o=>o!==t&&linked(g,o,t)&&(o===first||['fields','wilds'].includes(FAMILY_OF[purposeOf(o)??'stone'])&&(b=>b.hasFoodHistory&&b.localFood>b.demandPerMinute*1.2)(localFoodBalance(g,o)))).sort((a,b)=>Math.hypot(a.x-t.x,a.z-t.z)-Math.hypot(b.x-t.x,b.z-t.z));
  let u:Unit|undefined,from:Building|undefined;for(const s of sources){u=carrier(g,s,seated);if(u){from=s;break;}}
  if(!u&&goods){u=carrier(g,t,seated);from=t;}
  if(!u||!from)continue;
  if(from!==t&&!g.interactionSpot(u,t))continue;
  releaseTreeWorker(g,u);g.interruptMission(u);u.job=null;u.townRun={from:from.id,to:from===t?first.id:t.id,phase:'out',at:g.state.time};
  if(from===t)loadGoods(g,u,t);else if(food||want>=8)loadFood(g,u,want);
  u.order='move';u.node=null;u.target=null;u.stuckT=0;u.stationOnArrival=false;g.invalidateRoute(u);
 }
}
registerTickHook('settlements:towns',g=>{
 if(!g.state.settlements)return;let m=due.get(g.state);if(!m)due.set(g.state,m=new Map());
 for(const t of g.state.tribes){if(t.id===3||!t.alive||(m.get(t.id)??0)>g.state.time)continue;m.set(t.id,g.state.time+RUNS.every+t.id*.13);reviewPurposes(g,t.id);sendRuns(g,t.id);}
});

/** One short line for the town's card. */
export function townRoadLine(g:Game,b:Building):string{
 const good=purposeOf(b),h=b.townHold;if(!good)return'';const lies=Math.floor(goodsHeld(b)),eats=localFoodBalance(g,b).demandPerMinute/60,meals=eats>0?larder(h)/eats:0,walkers=g.state.units.filter(u=>u.hp>0&&u.townRun&&(u.townRun.to===b.id||u.townRun.from===b.id)).length;
 return[lies?`${lies} ${GOOD_NAME[good].toLowerCase()} waiting to go home`:'',meals>=30?`larder for ${Math.round(meals/60)} min`:'',walkers?`${walkers} on the road`:''].filter(Boolean).join(' · ');
}

/** Repair what a save holds; never refuse it. */
const ok=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
registerStateSanitizer('settlements:towns',s=>{
 for(const b of s.buildings??[]){
  if(!b)continue;const p=b.townPurpose as Partial<{good:unknown;by:unknown;since:unknown}>|undefined;
  if(p!==undefined)if(b.type==='townhall'&&p&&typeof p==='object'&&(p.good==='all'||isGood(p.good)))b.townPurpose={good:p.good,by:p.by==='ruler'?'ruler':'people',since:ok(p.since)?p.since:0};else delete b.townPurpose;
  const h=b.townHold as Partial<TownHold>|undefined;if(h===undefined)continue;if(b.type!=='townhall'||!h||typeof h!=='object'){delete b.townHold;continue;}
  const clean=freshHold();for(const [k,n] of Object.entries(h.goods&&typeof h.goods==='object'?h.goods:{}))if(/^[A-Za-z]{2,24}$/.test(k)&&ok(n)&&n>0)clean.goods[k]=n;
  for(const k of FOOD_KINDS as readonly FoodKind[]){const n=(h.food as CarriedFoodLots|undefined)?.[k];if(ok(n)&&n>0)clean.food[k]=n;}
  clean.sent=ok(h.sent)?h.sent:0;clean.fed=ok(h.fed)?h.fed:0;if(ok(h.sentAt))clean.sentAt=h.sentAt;if(ok(h.fedAt))clean.fedAt=h.fedAt;b.townHold=clean;
 }
 for(const u of s.units??[]){const r=u?.townRun;if(r?.gift!==undefined&&r.gift!==true)delete r.gift;if(r!==undefined&&!(r&&Number.isSafeInteger(r.from)&&Number.isSafeInteger(r.to)&&(r.phase==='out'||r.phase==='back')&&ok(r.at)))delete u.townRun;}
});
