/**
 * Levy and aid by real carriers (DESIGN-languages-civs-settlements.md sections 5.2 Levy and Aid, 5.4, 11 settlements-levy-real-goods).
 *
 * Requested taxes use ordinary local gathering before a carrier walks the harvest to the capital.
 * Legacy undirected levies and aid use shared stores. Stores are a society total today (types.ts Tribe), so a levy cannot move goods between two ledgers. What it can do, and does, is
 * make the goods travel: a free resident standing at the hall takes the levy out of the store there and walks it to the capital,
 * where the ordinary deposit (sim.ts order 'return') puts it back. On the road the goods ride on the carrier (carry/carryType) and
 * share the carrier's fate. Aid is the same walk the other way, from the capital to the hall, and it is what the Aid term reads.
 * Nothing is minted: every unit taken from the store is on a body or back in the store. A carrier who dies loses the load with them.
 * Journeys are saved in state.settlements.journeys and checked once per second (a loop over at most 32 records).
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {isDependent} from '../settlement';
import {availableToPlanner} from '../workCommitments';
import {onGuardDuty} from '../guardDuty';
import {activeGovernors} from '../governance';
import {resourceFull} from '../storageCaps';
import {carryingCapacity} from '../haulage';
import {releaseTreeWorker,reserveTreeWorker} from '../workAllocation';
import {lifeEvent} from '../communities';
import {levyStep} from './effects';
import {noteCarried} from './bonds';
import {MAX_JOURNEYS,type HallJourney,type HallRecord} from './schema';

export const LEVY_RULES={intervalSeconds:240,amount:[0,4,8,12],pickupMeters:40,arriveMeters:30,maxAgeSeconds:900,checkSeconds:1,aidMaxGoods:60} as const;
export type LevyGood=HallJourney['good'];
export type LevyResult={ok:boolean;reason:string;journey?:HallJourney};
const GOODS:readonly LevyGood[]=['wood','stone'];

const busy=(u:Unit)=>!!(u.expedition||u.scout||u.visit||u.envoy||u.foundingJourney||u.prisoner||u.trade||u.tributeJourney||u.recalled||u.emergency||u.refugee||u.boat);
/** A resident free to carry: a healthy civilian adult with empty hands, no reserved task, idle or gathering, standing near the pickup. */
export function freeCarrier(g:Game,at:{x:number;z:number},homeHall?:number,allowWaiting=false):Unit|undefined{
 let best:Unit|undefined,bd=Infinity;
 const seated=new Set(activeGovernors(g,0).map(p=>p.unit));
 for(const u of g.state.units){
  if(u.team!==0||u.hp<=0||u.type!=='worker'||u.militia||u.carry!==0||u.jobLock||u.buildOrder!==undefined||u.escortId!==undefined||busy(u)||u.haulage||u.selected||seated.has(u.id)||onGuardDuty(g,u)||!availableToPlanner(u))continue;
  if(homeHall!==undefined&&u.homeHall!==homeHall)continue;
  if(u.order!=='idle'&&u.order!=='gather'&&!(allowWaiting&&u.order==='hold'))continue;
  const d=Math.hypot(u.x-at.x,u.z-at.z);if(d>LEVY_RULES.pickupMeters||isDependent(g,u))continue;
  // Try the ordinary free hands before using unassigned manual-camp holds.
  const rank=d+(u.order==='hold'?LEVY_RULES.pickupMeters+1:0);
  if(rank<bd||(rank===bd&&best&&u.id<best.id)){best=u;bd=rank;}
 }
 return best;
}
const journeysOf=(g:Game)=>g.state.settlements!.journeys??=[];
function start(g:Game,kind:HallJourney['kind'],rec:HallRecord,from:Building,to:Building,want:number,good?:LevyGood):LevyResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 if((st.journeys?.length??0)>=MAX_JOURNEYS)return{ok:false,reason:'Too many carriers already on the road'};
 const t=g.tribe(0),u=freeCarrier(g,from,kind==='levy'?rec.hall:undefined,kind==='aid'||!!rec.taxGood);
 if(!u)return{ok:false,reason:kind==='levy'?rec.taxGood?'Tax set. The next available resident will collect it.':'No free resident at the hall to carry the levy':'All nearby carriers are busy.'};
 const spot=g.interactionSpot(u,to);if(!spot)return{ok:false,reason:'Restore a crossing to the other hall'};
 if(kind==='levy'&&rec.taxGood){
  const k=rec.taxGood;
  if(resourceFull(g,0,k))return{ok:false,reason:'Tax set. Collection resumes when the stores have room.'};
  const nodes=(k==='wood'?g.state.trees:g.state.stones).filter(n=>n.kind===(k==='wood'?'tree':'stone')&&n.amount>=1&&
   Math.hypot(n.x-from.x,n.z-from.z)<=55&&g.exploredAt(n.x,n.z)&&g.workBoard.connected(g,u.x,u.z,n.x,n.z)&&
   !g.state.units.some(v=>v!==u&&v.hp>0&&v.node===n&&v.order==='gather'));
  nodes.sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)||a.id-b.id);
  const node=nodes[0];if(!node)return{ok:false,reason:'Tax set. No accessible '+k+' by this hall yet.'};
  if(k==='wood'&&!reserveTreeWorker(g,node,u))return{ok:false,reason:'Tax set. Waiting for a free tree.'};
  if(k!=='wood')releaseTreeWorker(g,u);
  u.job=k;u.node=node;u.target=null;u.order='gather';u.tx=node.x;u.tz=node.z;u.gatherT=0;g.invalidateRoute(u);
  const amount=Math.min(want,Math.floor(carryingCapacity(u,k)));
  u.workReason='Gathering '+k+' for the capital';
  const j:HallJourney={id:g.id(),kind,hall:rec.hall,unitId:u.id,good:k,amount,to:to.id,at:g.state.time,nodeId:node.id};
  journeysOf(g).push(j);return{ok:true,reason:u.workReason,journey:j};
 }
 const kinds=good?[good]:GOODS.slice().sort((a,b)=>t[b]-t[a]||GOODS.indexOf(a)-GOODS.indexOf(b));
 for(const k of kinds){
  const n=Math.min(want,Math.floor(carryingCapacity(u,k)),Math.floor(t[k]));if(n<=0)continue;
  t[k]-=n;releaseTreeWorker(g,u);u.carry=n;u.carryType=k;u.node=null;u.target=null;u.job=null;
  u.tx=spot.x;u.tz=spot.z;u.order='move';
  u.workReason=kind==='levy'?'Carrying the levy to the capital':'Carrying aid from the capital';g.invalidateRoute(u);
  const j:HallJourney={id:g.id(),kind,hall:rec.hall,unitId:u.id,good:k,amount:n,to:to.id,at:g.state.time};journeysOf(g).push(j);
  return{ok:true,reason:`${n} ${k} on the road`,journey:j};
 }
 return{ok:false,reason:'Not enough wood or stone in the store'};
}
/** Sends this hall's levy if one is due. Returns the journey, or why none left. */
export function dispatchLevy(g:Game,rec:HallRecord,hall:Building,capital:Building):LevyResult{
 const now=g.state.time,due=(rec.levyAt??rec.foundedAt)+LEVY_RULES.intervalSeconds;
 if(now<due)return{ok:false,reason:'Not due yet'};
 const step=levyStep(rec);if(step===0){rec.levyAt=now;return{ok:false,reason:'No levy goes out'};}
 if(journeysOf(g).some(j=>j.kind==='levy'&&j.hall===rec.hall))return{ok:false,reason:'The last levy is still on the road'};
 const r=start(g,'levy',rec,hall,capital,LEVY_RULES.amount[step]);if(r.ok)rec.levyAt=now;return r;
}
/** Player action: a capital resident carries goods to the hall (the Aid term: "send a caravan"). */
export function sendAid(g:Game,hallId:number,good?:LevyGood,amount:number=LEVY_RULES.aidMaxGoods):LevyResult{
 const st=g.state.settlements;if(!st)return{ok:false,reason:'Settlement records are off in this game'};
 const rec=st.halls.find(h=>h.hall===hallId);if(!rec)return{ok:false,reason:'Not one of your tracked halls'};
 const hall=g.state.buildings.find(b=>b.id===hallId&&b.team===0&&b.hp>0&&g.finished(b)),cap=g.state.buildings.find(b=>b.id===st.capital&&b.team===0&&b.hp>0&&g.finished(b));
 if(!hall||!cap)return{ok:false,reason:'Both halls must be standing'};
 return start(g,'aid',rec,cap,hall,Math.max(1,Math.min(LEVY_RULES.aidMaxGoods,Math.floor(amount))),good);
}
// The ordinary gather executor owns yield, depletion, tool wear and capacity.
// Only redirect the matching order, and only after the actor has real cargo.
export function dispatchHarvest(g:Game,u:Unit){
 const j=g.state.settlements?.journeys?.find(j=>j.unitId===u.id&&j.nodeId!==undefined);
 if(!j||j.nodeId!==u.node?.id||u.carryType!==j.good||u.carry<=0||u.jobLock)return false;
 if(u.carry<j.amount&&u.order!=='return')return false;
 const capital=g.state.buildings.find(b=>b.id===j.to&&b.team===0&&g.finished(b));
 const spot=capital&&g.interactionSpot(u,capital);if(!spot)return false;
 j.amount=u.carry;delete j.nodeId;releaseTreeWorker(g,u);
 u.order='move';u.job=null;u.node=null;u.tx=spot.x;u.tz=spot.z;u.workReason='Carrying tax to the capital';g.invalidateRoute(u);
 return true;
}
/** After the ordinary deposit, send the carrier home instead of diverting a
 * new resident to the capital with every collection. */
export function returnHallCarrier(g:Game,u:Unit,drop:{x:number;z:number}){
 const j=g.state.settlements?.journeys?.find(j=>j.unitId===u.id&&j.nodeId===undefined);
 if(!j||u.team!==0||u.jobLock||u.emergency||u.stationOnArrival)return false;
 const to=g.state.buildings.find(b=>b.id===j.to&&b.team===0&&g.finished(b));
 if(!to||Math.hypot(drop.x-to.x,drop.z-to.z)>LEVY_RULES.arriveMeters)return false;
 const home=g.state.buildings.find(b=>b.id===(j.kind==='aid'?g.state.settlements?.capital:j.hall)&&b.team===0&&g.finished(b));
 const spot=home&&g.interactionSpot(u,home);if(!spot)return false;
 u.order='move';u.tx=spot.x;u.tz=spot.z;u.workReason='Returning home after the delivery';g.invalidateRoute(u);
 return true;
}
export type JourneyEnd={journey:HallJourney;outcome:'delivered'|'short'|'lost'};
const lastCheck=new WeakMap<Game,number>();
/** Once per second: carriers that reached the destination are sent to its store; finished journeys are closed. */
export function tickJourneys(g:Game):JourneyEnd[]{
 const st=g.state.settlements,js=st?.journeys;if(!js?.length)return[];
 const now=g.state.time,last=lastCheck.get(g);if(last!==undefined&&now>=last&&now-last<LEVY_RULES.checkSeconds)return[];lastCheck.set(g,now);
 const ended:JourneyEnd[]=[];
 for(let i=js.length-1;i>=0;i--){
  const j=js[i],u=g.state.units.find(x=>x.id===j.unitId),to=g.state.buildings.find(b=>b.id===j.to&&b.hp>0);
  let outcome:JourneyEnd['outcome']|undefined;
  if(!u||u.hp<=0||u.team!==0)outcome='lost';
  else{
   if(j.nodeId!==undefined){
    if(u.order==='gather'&&u.node?.id===j.nodeId&&now-j.at<LEVY_RULES.maxAgeSeconds)continue;
    if(dispatchHarvest(g,u))continue;
    js.splice(i,1);ended.push({journey:j,outcome:'short'});continue;
   }
   const d=to?Math.hypot(u.x-to.x,u.z-to.z):Infinity;
   if(u.carry<=0||u.carryType!==j.good)outcome=d<=LEVY_RULES.arriveMeters+(to?Math.max(to.w,to.d):0)?'delivered':'short';
   else if(d<=LEVY_RULES.arriveMeters&&u.order!=='return'){u.order='return';u.node=null;u.target=null;g.invalidateRoute(u);}
   else if(now-j.at>LEVY_RULES.maxAgeSeconds&&u.order!=='return'){u.order='return';u.node=null;g.invalidateRoute(u);}
   else if(u.order==='idle'&&d>LEVY_RULES.arriveMeters&&to){const spot=g.interactionSpot(u,to)??{x:to.x,z:to.z};u.tx=spot.x;u.tz=spot.z;u.order='move';g.invalidateRoute(u);}
  }
  if(!outcome)continue;
  js.splice(i,1);ended.push({journey:j,outcome});
  const rec=st!.halls.find(h=>h.hall===j.hall),name=g.state.communities?.find(c=>c.hall===j.hall)?.name??'the hall';
  if(outcome==='delivered'&&j.kind==='aid'&&rec){const fresh=rec.aidAt!==undefined&&now-rec.aidAt<900;rec.aidGoods=Math.min(1000,(fresh?rec.aidGoods??0:0)+j.amount);rec.aidAt=now;}
  if(outcome==='delivered')noteCarried(g,g.state.buildings.find(b=>b.id===j.hall&&b.team===0),j.good,j.amount,j.kind==='aid'?'gift':'dues');
  if(outcome==='lost')lifeEvent(g,0,`${j.amount} ${j.good} ${j.kind==='levy'?'of levy from':'of aid for'} ${name} was lost on the road`);
 }
 if(st&&!js.length)delete st.journeys;
 return ended;
}
