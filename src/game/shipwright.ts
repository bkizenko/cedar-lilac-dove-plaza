/** Asking for a ship, and knowing when one is wanted. One door for the player's button, for Auto and for every other people.
 * Ask, and the best hull these people know how to build and can pay for is begun; if it cannot be, one plain reason comes back.
 * Nobody builds for the sake of it: a people wants a ship when somebody it could deal with is only reachable, or better reached, by water,
 * when its boats are all out and goods are waiting, or when its cargoes keep filling the hull it has. */
import {openWater} from './waterNavigation';
import type {Game} from './sim';
import type {Building} from './types';
import {beginBoatService,beginRiverboat,riverboatWaterPoint} from './boats';
import {BOAT_CLASSES,boatClass,boatClassIssue,type BoatClass} from './boatClasses';
import {beginSailRig,sailRigIssue} from './boatSailing';
import {holdLoads,holdOf} from './shipHold';
import {courseTo,courseSeconds,idleHulls,joinedByLand,voyageSeconds,type HallSite} from './tradeByWater';
import {knownCoastalLaunchSites} from './coastalStrategy';
import {rivalKnowsFn} from './rivalDevelopment';
import {knownSettlementSite} from './barter';
import {navalBuilderAvailable} from './navalPorts';
import {planWork,shipPromise,voyageDemand} from './sea/shipChoice';
import {hullLimit} from './sea/harbour';
import {beginSectionalBuild,resumeSectionalBuild,sectionalBuildIssue,PLAN_TEMPLATES,planTemplate,sectionDef,shipsOn} from './ships/index';
import {sectionGoodsIssue} from './ships/yard';
import {haulageRouteBlocked,resumeHaulageProject} from './haulage';
import {availableToPlanner} from './workCommitments';
import {isDependent,reserveSeconds} from './settlement';
import {mayLeave,mealsFor} from './autoWorth';
import {buildingCost} from './construction';
import {buildingEraIssue} from './methodGates';
import {yearSecondsOf} from './calendarPacing';
import {UNITS} from './constants';
import {autoMayStartBuilding} from './autoScope';
import type {TradeOffer} from './tradeNeeds';

export const SHIPWRIGHT_RULES={reviewSeconds:60,homeMealSeconds:300,adultsPerHull:6,/** years of present traffic in which a ship must repay the work of building it */paybackYears:2,sailCloth:4,serviceBelow:.6} as const;
const R=SHIPWRIGHT_RULES,dist=(a:{x:number;z:number},b:{x:number;z:number})=>Math.hypot(a.x-b.x,a.z-b.z);
export type ShipAnswer={ok:boolean;reason:string};
const yes=(reason:string):ShipAnswer=>({ok:true,reason}),no=(reason:string):ShipAnswer=>({ok:false,reason});
const hulls=(g:Game,team:number)=>(g.state.boats??[]).filter(b=>b.team===team&&b.hp>0);
const launchWater=(g:Game,d:Building)=>riverboatWaterPoint(g,d.x,d.z);
const builders=(g:Game,team:number,at:Building,automatic=false)=>g.state.units.filter(u=>u.team===team&&(!automatic||!haulageRouteBlocked(u))&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.haulage&&!isDependent(g,u)&&availableToPlanner(u)&&!!g.interactionSpot(u,at)).sort((a,b)=>Number(a.job==='food')-Number(b.job==='food')||dist(a,at)-dist(b,at)||a.id-b.id);
export const shipUnderWay=(g:Game,team:number)=>g.state.haulageProjects?.find(p=>p.team===team&&p.work.vessel&&!p.work.sailRigOrder&&p.work.hullOrder?.mode!=='service');
type Choice={name:string;loads:number;/** hold and pace together */worth:number;work:number;issue:string|null;plan?:string;kind?:BoatClass};
/** Every hull there is, biggest hold first, with the one thing that stands in its way. */
export function hullChoices(g:Game,team:number,dock?:Building):Choice[]{
 const t=g.tribe(team),out:Choice[]=[];
 for(const kind of Object.keys(BOAT_CLASSES) as BoatClass[]){const s=BOAT_CLASSES[kind],short=[t.wood<s.wood&&`${s.wood} logs`,t.stone<s.stone&&`${s.stone} stone`,(t.items?.cordage??0)<s.cordage&&`${s.cordage} cord`].filter(Boolean);
  out.push({name:s.name,kind,loads:holdLoads({hullClass:kind==='riverboat'?undefined:kind}),worth:holdLoads({hullClass:kind==='riverboat'?undefined:kind})*s.speed,work:s.seconds+s.wood*2+s.stone*2+s.cordage*6,issue:boatClassIssue(g,kind,team)??(short.length?`Needs ${short.join(', ')}`:null)});}
 if(shipsOn(g)&&dock)for(const p of Object.values(PLAN_TEMPLATES)){if(p.war)continue;const why=sectionalBuildIssue(g,dock.id,p.id,[-1],team);out.push({name:p.name,plan:p.id,loads:holdLoads({planId:p.id}),worth:holdLoads({planId:p.id})*boatClass({planId:p.id}).speed,work:planWork(p),issue:(why&&/builder/i.test(why)?null:why)??planTemplate(p.id)!.sections.map(id=>sectionGoodsIssue(g,team,sectionDef(id)!)).find(Boolean)??null});}
 return out.sort((a,b)=>b.worth-a.worth);
}
/** Build me a ship. Takes the work as far as it can go now: a dock first if there is none, then the hull. */
export function askForShip(g:Game,team:number,dockId?:number,/** only a hull with more room than this is wanted */over=0,automatic=false):ShipAnswer{
 const t=g.tribe(team);if(!t?.alive)return no('Nobody is left to build it');
 if(hulls(g,team).length>=hullLimit(g,team))return no('No berth is free. More berths make room');
 const own=g.state.buildings.filter(b=>b.team===team&&b.type==='dock'&&b.hp>0&&(dockId===undefined||b.id===dockId)),ready=own.filter(d=>g.finished(d)),dock=ready.find(d=>!!launchWater(g,d));
 const half=shipUnderWay(g,team),slip=g.state.ships?.builds.find(b=>b.team===team);
 if(half&&!half.work.paused||slip&&slip.phase!=='paused')return yes(slip?.waiting??'A boat is being built');
 if(half){const at=dock??ready[0],hand=at&&builders(g,team,at,automatic)[0];return hand&&resumeHaulageProject(g,half.id,hand.id,at.id,automatic?'automatic':'direct')?yes('Work on the boat goes on'):no('Nobody is free to finish the boat');}
 if(slip){const at=g.state.buildings.find(d=>d.id===slip.dockId),hands=at?g.state.units.filter(u=>navalBuilderAvailable(g,u,team)).sort((a,b)=>dist(a,at)-dist(b,at)).slice(0,2).map(u=>u.id):[];return hands.length&&resumeSectionalBuild(g,slip.id,hands,team).accepted?yes('Work on the boat goes on'):no('Nobody is free to finish the boat');}
 if(!dock){
  if(ready.length)return no('The water at the dock is too shallow for a boat');
  if(own.length)return raise(g,team,own[0]);
  const why=buildingEraIssue(g,'dock',team);if(why)return no(why);
  const cost=buildingCost('dock',g,team);if(!g.canAfford(team,cost))return no(`A dock comes first: needs ${Object.entries(cost).filter(([,n])=>n).map(([k,n])=>`${n} ${k}`).join(', ')}`);
  const site=knownCoastalLaunchSites(g,team,team===0?(x,z)=>g.exploredAt(x,z):rivalKnowsFn(g,team)).sort((a,b)=>Number(openWater(g,b.launch))-Number(openWater(g,a.launch)))[0];if(!site)return no('We know no shore where a dock could stand');
  if(!g.placeBuilding('dock',site.x,site.z,team))return no('The dock could not be placed');
  const b=g.state.buildings.at(-1)!;return b.type==='dock'&&b.team===team?raise(g,team,b):no('The dock could not be placed');
 }
 const all=hullChoices(g,team,dock).filter(c=>c.loads>over),open=all.filter(c=>!c.issue),need=automatic?voyageDemand(g,team):0,
  // left to themselves people build what the trade needs, not the biggest thing they can
  pick=need>0?[...open].filter(c=>c.loads>=need).sort((a,b)=>a.work-b.work)[0]??open[0]:open[0];
 if(!pick){const plain=all.find(c=>c.kind==='riverboat')??all.at(-1);return no(plain?`${plain.name}: ${plain.issue![0].toLowerCase()+plain.issue!.slice(1)}`:'We know of no bigger boat');}
 const hands=builders(g,team,dock,automatic);if(!hands.length)return no('Nobody is free to build it');
 if(pick.plan){const r=beginSectionalBuild(g,dock.id,pick.plan,hands.filter(u=>navalBuilderAvailable(g,u,team)).slice(0,2).map(u=>u.id),team);return r.accepted?yes(`${pick.name}: work has begun`):no(r.reason);}
 return beginRiverboat(g,dock.id,team,hands[0].id,pick.kind==='riverboat'?undefined:pick.kind as Exclude<BoatClass,'riverboat'>)?yes(`${pick.name}: work has begun`):no('The bench at the dock is taken');
}
function raise(g:Game,team:number,dock:Building):ShipAnswer{
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&(u.buildOrder===dock.id||u.order==='build'&&u.node?.id===dock.id)))return yes('The dock is being built first');
 const u=builders(g,team,dock)[0];if(!u)return no('Nobody is free to build the dock');
 g.interruptMission(u);u.order='build';u.node=dock;u.tx=dock.x;u.tz=dock.z;u.workReason='Building a dock for our boats';return yes('The dock is being built first');
}
export type ShipUse={why:'reach'|'cheaper'|'more'|'bigger';partner:number;over:number};
const recent=(g:Game,team:number,other?:number)=>(g.state.tradeNeeds?.offers??[]).filter(o=>(o.from===team||o.to===team)&&(other===undefined||o.from===other||o.to===other)&&!['declined','failed'].includes(o.phase)&&g.state.time-o.createdAt<yearSecondsOf(g.state));
/** Water these people could set out from: their boats, their docks, or a shore where a dock could go. */
function launches(g:Game,team:number){const own=g.state.buildings.filter(b=>b.team===team&&b.type==='dock'&&b.hp>0).map(d=>launchWater(g,d)).filter(p=>!!p);
 return own.length?own:knownCoastalLaunchSites(g,team,team===0?(x,z)=>g.exploredAt(x,z):rivalKnowsFn(g,team)).filter((s,i)=>i<1||openWater(g,s.launch)).slice(0,4).map(s=>s.launch);}
/** Why this people wants a ship it does not have, or null when it has no use for one. */
export function shipUse(g:Game,team:number):ShipUse|null{
 const mine=hulls(g,team),offers=(g.state.tradeNeeds?.offers??[]).filter(o=>o.from===team);
 if(mine.length){
  const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)).length,waiting=offers.find(o=>o.phase==='proposed'&&!!o.water&&g.state.time>o.answerAt-31);
  if(waiting&&!idleHulls(g,team).length&&mine.length<Math.floor(adults/R.adultsPerHull))return{why:'more',partner:waiting.to,over:0};
  const room=Math.max(...mine.map(holdLoads)),full=offers.filter(o=>o.phase==='complete'&&filled(o)>=.85);
  if(full.length>=2&&mine.length<Math.max(2,Math.floor(adults/R.adultsPerHull)))return{why:'bigger',partner:full.at(-1)!.to,over:room};
  const p=mine.length<Math.max(2,Math.floor(adults/R.adultsPerHull))?shipPromise(g,team,launches(g,team)[0]):null;if(p&&p.loads>room)return{why:'bigger',partner:p.partner,over:room};
  return null;
 }
 const sites=g.state.tribes.filter(p=>p.id!==team&&p.id!==3&&p.alive&&!g.isFoe(team,p.id)).map(p=>knownSettlementSite(g,p.id,team)).filter((s):s is NonNullable<typeof s>=>!!s);if(!sites.length)return null;
 let from:ReturnType<typeof launches>|undefined;
 for(const s of sites.filter(s=>!joinedByLand(g,team,s)))if((from??=launches(g,team)).some(p=>courseTo(g,team,p,s)))return{why:'reach',partner:s.team,over:0};
 for(const s of sites){const trips=recent(g,team,s.team).length;if(trips<2||!joinedByLand(g,team,s))continue;
  for(const p of from??=launches(g,team)){const saved=savedByWater(g,team,p,s);if(saved*trips*R.paybackYears>BOAT_CLASSES.riverboat.seconds+(BOAT_CLASSES.riverboat.wood+BOAT_CLASSES.riverboat.stone)*2)return{why:'cheaper',partner:s.team,over:0};}}
 const p=shipPromise(g,team,(from??=launches(g,team))[0]);if(p)return{why:'cheaper',partner:p.partner,over:0};
 return null;
}
const filled=(o:TradeOffer)=>o.water?o.water.room>0?Math.max((o.quoted?.giveAmount??0)/capOf(o,'give'),(o.quoted?.getAmount??0)/capOf(o,'get')):0:0;
const capOf=(o:TradeOffer,side:'give'|'get')=>Math.max(1,holdOf(o.water!.room,o[side].kind));
/** Seconds of people's walking one ordinary bargain with that hall would save by going in a small ferry instead. */
function savedByWater(g:Game,team:number,from:{x:number;z:number},hall:HallSite){
 const c=courseTo(g,team,from,hall);if(!c)return 0;const probe={id:0,team,dock:0,x:from.x,y:0,z:from.z,facing:0,hp:300,capacity:5} as import('./boats').Riverboat;
 if(!Number.isFinite(courseSeconds(g,c.points,probe,2)))return 0;
 const walk=3*2*dist(g.campOf(team),hall)*1.35/(UNITS.worker.speed*.85);return walk-2*voyageSeconds(g,team,probe,c,hall,3).total;
}
/** Keep the boats a people has in use fit to sail: mend a worn hull, and rig a sail once rowing has taught them enough. */
export function tendHulls(g:Game,team:number){
 for(const b of idleHulls(g,team)){const dock=g.state.buildings.find(d=>d.team===team&&d.type==='dock'&&g.finished(d)&&dist(d,b)<=18);if(!dock)continue;
  if(b.hullClass&&b.hp<boatClass(b).maxHp*R.serviceBelow&&(g.tribe(team).items?.cordage??0)>0){
   const u=builders(g,team,dock,true)[0];
   if(u&&beginBoatService(g,b.id,dock.id,team,u.id))return true;
  }
  if(!b.sailRig&&!b.planId&&(g.tribe(team).items?.cloth??0)>=8+R.sailCloth&&sailRigIssue(g,b.id,dock.id)===null){const u=builders(g,team,dock,true)[0];if(u&&beginSailRig(g,b.id,dock.id,team,u.id))return true;}}
 return false;
}
const reviews=new WeakMap<Game['state'],Map<number,number>>();
/** What each people last heard about its wish for a ship; read by tests and advisers, never saved. */
export const shipNews=new WeakMap<Game['state'],Map<number,ShipAnswer&{why:string}>>();
export function reviewShips(g:Game){
 let due=reviews.get(g.state);if(!due)reviews.set(g.state,due=new Map());let news=shipNews.get(g.state);if(!news)shipNews.set(g.state,news=new Map());
 for(const t of g.state.tribes){if(t.id===3||!t.alive||t.id===0&&g.state.autoWorkEnabled!==true||g.state.time<(due.get(t.id)??90+t.id*7))continue;due.set(t.id,g.state.time+R.reviewSeconds);
  if(!mayLeave(g,t.id,mealsFor(g,R.homeMealSeconds),1,120))continue;
  if(t.id!==0&&!hulls(g,t.id).length)continue; // its first boat is coastalCommission.ts's business, which asks shipUse too
  if(t.id===0&&!g.state.buildings.some(b=>b.team===0&&b.type==='dock'&&b.hp>0)&&!autoMayStartBuilding(g,0)&&!(g.state.fullAutonomy&&!g.state.placing&&!g.state.founding))continue; // Auto raises new buildings only with full charge of the village; there is always some roof half built, and the way to other peoples does not wait for the last of them
  const use=shipUse(g,t.id);if(!use){tendHulls(g,t.id);continue;}
  news.set(t.id,{...askForShip(g,t.id,undefined,use.over,true),why:use.why});}
}
