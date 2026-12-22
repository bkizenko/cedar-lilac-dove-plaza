import type {Building,Unit} from './types';
import type {Game} from './sim';
import {closestHall,SCOPE_RADIUS} from './realm/hallGeometry';
import {workerAuto,localTownFoodEmergency} from './settlements/localPolicy';
import {isDependent,reserveSeconds} from './settlement';
import {onGuardDuty} from './guardDuty';
import {hasTaskCommitment} from './workCommitments';
import {siteConnected} from './settlements/siteReach';
import {supplyApproach} from './campAnchor';

type Kind='wood'|'stone';
export type TownResourceDelivery={from:number;to:number;kind:Kind;startedAt:number};
export type TownResourceFlow={team:number;woodIn:number;stoneIn:number;woodOut:number;stoneOut:number};
export const TOWN_RESOURCE_RULES={minAdults:4,maxRange:650,timeout:900,minReserveSeconds:90} as const;
const id=(n:unknown)=>Number.isSafeInteger(n)&&Number(n)>0;
const finite=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e12;
const material=(v:unknown):v is Kind=>v==='wood'||v==='stone';
export function validTownResourceDelivery(raw:unknown,now:number){
 if(raw===undefined||raw===null)return true;
 const r=raw as TownResourceDelivery;return !!r&&id(r.from)&&id(r.to)&&r.from!==r.to&&material(r.kind)&&finite(r.startedAt)&&r.startedAt<=now;
}
export function validTownResourceFlow(raw:unknown){
 if(raw===undefined)return true;const r=raw as TownResourceFlow;
 return !!r&&Number.isSafeInteger(r.team)&&r.team>=0&&r.team<=255&&[r.woodIn,r.stoneIn,r.woodOut,r.stoneOut].every(finite);
}
const distance=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
const nearHome=(h:Building,u:Unit)=>distance(h,u)<=SCOPE_RADIUS;
const halls=(g:Game,team=0)=>g.state.buildings.filter(b=>b.type==='townhall'&&b.team===team&&b.hp>0&&g.finished(b));
/** A manual order or interrupted cargo must not leave an old automatic
 * destination alive. Existing ordinary material custody remains authoritative. */
export function clearInvalidTownResourceDelivery(g:Game,u:Unit){
 const route=u.townResourceDelivery;
 if(route===undefined)return;
 if(u.order!=='return'||u.team!==0||u.carry<=0||!material(u.carryType)||u.prisoner||u.recalled||u.emergency||u.jobLock||route&&route.kind!==u.carryType)delete u.townResourceDelivery;
}
function admitted(g:Game,u:Unit){
 return !!g.state.settlements&&u.team===0&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.selected&&!u.jobLock&&!u.standingGuard&&!u.prisoner&&!u.target&&!u.tradeReservation&&!u.tradeCargoPending&&!u.packJourneySupplies&&!u.constructionQueue&&!u.productionProjectId&&!u.boat&&!u.expedition&&!u.recalled&&!u.emergency&&material(u.carryType)&&u.carry>0&&u.job===u.carryType&&u.order==='return'&&u.buildOrder===undefined&&!u.stationOnArrival&&!u.trade&&!u.refugee&&!u.huntOnly&&!onGuardDuty(g,u)&&!hasTaskCommitment(u);
}
function need(b:Building,kind:Kind,stock:number){
 if(b.planPaused||b.sitePreparation?.paused||b.renovation?.phase==='paused')return 0;
 const cost=b.plannedCost?.[kind]??(b.renovation&&!b.renovation.paid?b.renovation.quote[kind]:0);
 return Math.max(0,cost-stock);
}
/** One real already gathered load per source/target. A null decision is saved
 * for this load; an unavailable site is not re-searched every movement frame.
 * Communal stock remains conserved: no material is added before actual arrival. */
export function townResourceDestination(g:Game,u:Unit){
 const st=g.state.settlements,kind=u.carryType;
 if(!st||!material(kind)||u.carry<=0||u.townResourceDelivery===null)return;
 let route=u.townResourceDelivery;
 if(route===undefined){
  if(!admitted(g,u))return;
  u.townResourceDelivery=null;
  const all=halls(g),source=all.find(b=>b.id===u.homeHall);
  if(!source||!workerAuto(g,source.id)||!nearHome(source,u)||closestHall(all,u.node??u)!==source||distance(source,u.node??u)>SCOPE_RADIUS)return;
  // An assigned absentee cannot provide labor/security to the source town.
  // No fresh optional export in famine or with fewer than four physically
  // present civilian adults; already dispatched loads keep their custody.
  if(reserveSeconds(g)<TOWN_RESOURCE_RULES.minReserveSeconds||localTownFoodEmergency(g,source.id)===true)return;
  const adults=g.state.units.filter(x=>x.hp>0&&x.team===0&&x.homeHall===source.id&&nearHome(source,x)&&x.type==='worker'&&!x.militia&&!x.prisoner&&!x.standingGuard&&!x.emergency&&!x.expedition&&!x.boat&&!isDependent(g,x)&&!onGuardDuty(g,x));
  if(adults.length<TOWN_RESOURCE_RULES.minAdults)return;
  const active=g.state.units.filter(x=>x!==u&&x.hp>0&&x.order==='return'&&x.townResourceDelivery).map(x=>x.townResourceDelivery!);
  if(active.some(x=>x.from===source.id))return;
  const dests=all.filter(h=>h!==source&&(h.id===st.capital||workerAuto(g,h.id))&&distance(source,h)<=TOWN_RESOURCE_RULES.maxRange&&!active.some(x=>x.to===h.id&&x.kind===kind));
  if(!dests.length)return;
  const deficits=new Map<number,number>(),stock=g.tribe(0)[kind];
  for(const b of g.state.buildings){
   if(b.team!==0||b.hp<=0)continue;
   const deficit=need(b,kind,stock);if(!deficit)continue;
   const dest=closestHall(all,b);
   // A real outstanding project in the source outranks optional
   // exports. These are currently shared scalar stores: the arrival
   // location and physical custody are real, not stock ownership.
   if(dest===source&&distance(source,b)<=SCOPE_RADIUS)return;
   if(dest&&dests.includes(dest)&&distance(dest,b)<=SCOPE_RADIUS)deficits.set(dest.id,Math.max(deficits.get(dest.id)??0,deficit));
  }
  for(const dest of dests.filter(h=>deficits.has(h.id)).sort((a,b)=>Number(b.id===st.capital)-Number(a.id===st.capital)||distance(source,a)-distance(source,b)||a.id-b.id)){
   const spot=supplyApproach(g,u,dest);
   if(!spot||!siteConnected(g,source,dest))continue;
   route=u.townResourceDelivery={from:source.id,to:dest.id,kind,startedAt:g.state.time};
   return{drop:dest,spot};
  }
  return;
 }
 // Continue a shipped load through saves even if a different delivery has
 // since funded the plan. Fall back locally on capture, destruction or blockage.
 const all=halls(g),source=all.find(h=>h.id===route!.from),dest=all.find(h=>h.id===route!.to);
 if(!source||!dest||route.kind!==kind||g.state.time-route.startedAt>TOWN_RESOURCE_RULES.timeout||!workerAuto(g,source.id)||u.jobLock){
  u.townResourceDelivery=null;return;
 }
 const spot=supplyApproach(g,u,dest);
 if(!spot){u.townResourceDelivery=null;return;}
 return{drop:dest,spot};
}
const flow=(h:Building)=>h.townResourceFlow?.team===h.team?h.townResourceFlow:(h.townResourceFlow={team:h.team,woodIn:0,stoneIn:0,woodOut:0,stoneOut:0});
/** Called only by the normal physical delivery seam, before the actual carried
 * scalar is zeroed. These counters are receipts, never private inventories. */
export function receiveTownResource(g:Game,u:Unit,drop:Building){
 const r=u.townResourceDelivery;delete u.townResourceDelivery;
 if(!r||drop.id!==r.to||drop.team!==u.team||u.carryType!==r.kind||u.carry<=0||!g.buildingWorkReached(u,drop))return;
 const source=halls(g).find(h=>h.id===r.from);
 if(!source)return;
 const n=u.carry;flow(drop)[r.kind==='wood'?'woodIn':'stoneIn']+=n;flow(source)[r.kind==='wood'?'woodOut':'stoneOut']+=n;
 return source;
}

/** Physical material movement and completed receipts, not local ownership.
 * Read-only; loading an interface never creates routes or assigns a worker. */
export function townMaterialMovement(g:Game,hall:Building){
 const owned=halls(g,hall.team),ids=new Set(owned.map(b=>b.id)),received={wood:0,stone:0},sent={wood:0,stone:0},inTransit={wood:0,stone:0},outTransit={wood:0,stone:0};
 const ledger=hall.townResourceFlow;
 if(ledger?.team===hall.team){received.wood=ledger.woodIn;received.stone=ledger.stoneIn;sent.wood=ledger.woodOut;sent.stone=ledger.stoneOut;}
 for(const u of g.state.units){const r=u.townResourceDelivery;
  if(!r||u.hp<=0||u.team!==hall.team||u.order!=='return'||u.carry<=0||u.carryType!==r.kind||!ids.has(r.from)||!ids.has(r.to))continue;
  if(r.to===hall.id)inTransit[r.kind]+=u.carry;
  if(r.from===hall.id)outTransit[r.kind]+=u.carry;
 }
 return {received,sent,inTransit,outTransit};
}
