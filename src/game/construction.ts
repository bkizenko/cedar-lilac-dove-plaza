import {borrowGatherers,rememberWork} from './borrowedHands';
import {noTimber} from './eras/solar/airless';
import{commandIssued,commandOwnerBefore}from'./commandExecution';
import {pendingSitePreparation,assignSitePreparation,sitePreparationStatus} from './sitePreparation';
import{housingStatus}from'./housing';
import{hasConstructionWork}from'./constructionTargets';
import{fibreOrderIssue}from'./fibre';
import{productionOwnershipIssue}from'./productionOwnership';
import {recordImmediateConstruction,constructionPriority,queueConstruction} from './constructionQueue';
import {reserveConstructionWorker,releaseConstructionWorker} from './constructionOwnership';
import {releaseTreeWorker} from './workAllocation';
import {towerPlatformSpec,towerBuildConfiguration} from './towerPlatforms';
import {discountQuarryPlans} from "./mining";
import {expansionBalance,expansionStatus,fundExpansion,plotArea,penFenceWood,type PlotSize} from './plots';
import type {Game} from './sim';
import type {Building,BldType,Cost,ResKind,Unit} from './types';
import {BUILDINGS} from './constants';
import {foodDemand,isDependent,stoneSupplyHint} from './settlement';
import {bridgeApproach,type BridgeSpan} from './transport';
import {attachBridgeTechnique,bridgeCost,bridgeCrew} from './bridgeSpans';
import {hasTaskCommitment} from './workCommitments';

export const BUILD_MATERIALS:ResKind[]=['food','wood','stone','copper','iron'];
export function buildingCost(type:BldType,g?:Game,team=0,size?:PlotSize,span?:BridgeSpan):Cost {
  const d=BUILDINGS[type];
  const cost:Cost=Object.fromEntries(BUILD_MATERIALS.map(k=>[k,d[k]||0]));
  if(type==='watchtower'&&g)Object.assign(cost,towerPlatformSpec(towerBuildConfiguration(g,team)).cost);
  if(type==='bridge'&&span)Object.assign(cost,bridgeCost(g?attachBridgeTechnique(g,team,span)!:span)); // span ladder (bridgeSpans.ts): beam keeps the legacy length scale
  if(type==='farm')cost.seeds=4;
  if(type==='townhall'&&g){
    const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0).length;
    cost.wood=halls===0?(team===0?0:20):40+20*(halls-1);
  }
  if(size){const area=plotArea({type,...size});for(const key of Object.keys(cost) as (keyof Cost)[])cost[key]=Math.ceil((cost[key]||0)*area);}
  if(type==='pen'&&size)cost.wood=penFenceWood(size);
  return g?noTimber(g.state,cost):cost;
}
/** Rebalance unpaid drawings only; never refund already-used construction materials. */
export function discountTownhallPlans(g:Game){
  const counts=new Map<number,number>();
  for(const b of g.state.buildings){
    if(b.type!=='townhall'||b.hp<=0)continue;
    const previous=counts.get(b.team)||0;counts.set(b.team,previous+1);
    if(b.plannedCost)b.plannedCost.wood=Math.min(b.plannedCost.wood||0,40+20*Math.max(0,previous-1)+(b.site?.wood||0));
  }
}
export function planMissing(g:Game,b:Building){
  const t=g.tribe(b.team);
  return [...BUILD_MATERIALS,'seeds' as const].map(kind=>({kind,amount:Math.max(0,Math.ceil((b.plannedCost?.[kind]||0)-(t?.[kind]||0)))})).filter(n=>n.amount>0);
}
export function constructionDemand(g:Game,team:number,kind:ResKind){
  return g.state.buildings.some(b=>b.team===team&&b.hp>0&&((b.renovation&&!b.planPaused&&!b.renovation.paid&&b.renovation.custodyTeam===team&&(kind==='wood'||kind==='stone')&&b.renovation.quote[kind]>g.tribe(team)[kind])||(b.plannedCost&&!b.planPaused&&(b.plannedCost[kind]||0)>g.tribe(team)[kind])||(b.expansion&&!b.expansion.paid&&(kind==='wood'||kind==='stone')&&(expansionBalance(b)[kind]||0)>g.tribe(team)[kind])));
}
/** Sites somebody walked up to and found no way in. One person learning it is enough: the village stops sending others until the
 * time is up, longer after each try, so a boxed-in post can never hold a crew (study of 2026-12-24: 34 of 69 stood by one post and starved). */
const noWay=new WeakMap<Game['state'],Map<number,{until:number;tries:number}>>();
export const NO_WAY={firstSeconds:60,mostSeconds:600} as const;
export function reportNoWay(g:Game,b:Building){
  let m=noWay.get(g.state);if(!m)noWay.set(g.state,m=new Map());const was=m.get(b.id),tries=(was?.tries??0)+1;
  m.set(b.id,{tries,until:g.state.time+Math.min(NO_WAY.mostSeconds,NO_WAY.firstSeconds*2**(tries-1))});
}
export const noWayTries=(g:Game,b:Building)=>noWay.get(g.state)?.get(b.id)?.tries??0;
export const noWayIn=(g:Game,b:Building)=>(noWay.get(g.state)?.get(b.id)?.until??0)>g.state.time;
/** UI4 / BT9-3,4: plain words for a raised-but-unfinished site that nobody can reach (read only). Null when no one has reported it blocked. */
export function siteBlockedWords(g:Game,b:Building):string|null{
  if(b.hp<=0||b.build>=1||b.plannedCost||b.renovation||pendingSitePreparation(b))return null;
  const blocked=g.state.units.some(u=>u.team===b.team&&u.hp>0&&u.blockedTask===b.id);
  return blocked?'Nobody can reach it: it is boxed in. Move or demolish a crowding building to open a path.':null;
}
export function planStatus(g:Game,b:Building){
  if(pendingSitePreparation(b)){const status=sitePreparationStatus(g,b);return status.issue||`Clearing site · ${status.remaining.length} resources remain`;}
  if(b.expansion)return expansionStatus(g,b);
  if(b.renovation)return housingStatus(g,b)||"Housing work queued";
  if(!b.plannedCost){if(g.finished(b))return 'Complete';const stuck=siteBlockedWords(g,b);return `Building ${Math.floor(b.build*100)}%`+(stuck?` — ${stuck}`:'');}
  if(b.planPaused)return 'Paused — materials remain available for other projects';
  const missing=planMissing(g,b);
  if(missing.length){const stone=missing.some(n=>n.kind==='stone')?stoneSupplyHint(g,b.team):null;return 'Waiting for '+missing.map(n=>`${n.amount} ${n.kind==='wood'?'logs':n.kind}`).join(' · ')+(stone&&b.team===0?` · ${stone}`:'');}
  if(g.state.weather==='storm')return 'Materials ready — waiting for the storm to pass';
  if(b.type!=='dock'&&b.type!=='bridge'&&!g.dryFoundation(b.type,b.x,b.z,0,b))return 'Waiting for the foundation to become dry again';
  if((b.plannedCost.food||0)>0&&g.tribe(b.team).food-(b.plannedCost.food||0)<foodDemand(g,b.team)*90)return 'Materials ready — preserving the village meal reserve';
  if(b.type!=='bridge'&&g.state.units.some(u=>u.hp>0&&Math.abs(u.x-b.x)<b.w*.5+u.r&&Math.abs(u.z-b.z)<b.d*.5+u.r))return 'Materials ready — clear people from the planned footprint';
  return 'Materials ready — waiting for a reachable, available adult';
}
/** Pay once, only from actual stores. Unfunded drawings grant no building benefits. */
const bridgeReview=new WeakMap<Building,number>();
function staffPaidBridge(g:Game,b:Building){
  if(b.team!==0||!g.state.autoWorkEnabled||b.planPaused||b.build>=1||b.hp<=0||!b.bridge)return;
  const due=bridgeReview.get(b)??0;
  if(due>g.state.time&&due<=g.state.time+5)return;
  bridgeReview.set(b,g.state.time+5);
  if(g.state.units.some(u=>u.team===0&&u.hp>0&&(u.buildOrder===b.id||u.order==='build'&&u.node===b||u.constructionQueue?.sites.includes(b.id))))return;
  assignPlacedConstruction(g,b);
}
export function fundConstructionPlans(g:Game,preferred?:Building){
  discountTownhallPlans(g);
  discountQuarryPlans(g);
  // Convert only unpaid old farm drawings. Completed farms keep their progress.
  for(const b of g.state.buildings)if(b.type==='farm'&&b.plannedCost){b.plannedCost.wood=0;b.plannedCost.seeds=Math.ceil(4*plotArea(b));}
  if(g.state.weather==='storm')return;
  const sites=preferred?[preferred]:g.state.buildings.some(b=>(b.plannedCost||b.expansion)&&b.constructionPriority!==undefined)?[...g.state.buildings].sort((a,b)=>constructionPriority(b)-constructionPriority(a)):g.state.buildings;
  for(const b of sites){
    const cost=b.plannedCost;
    if(b.renovation||pendingSitePreparation(b))continue;
    if(b.expansion){fundExpansion(g,b);continue;}
    if(!preferred&&!cost&&b.type==='bridge')staffPaidBridge(g,b);
    if(!cost||b.hp<=0||b.planPaused||!g.canAfford(b.team,cost))continue;
    if(b.type!=='dock'&&b.type!=='bridge'&&!g.dryFoundation(b.type,b.x,b.z,0,b))continue;
    if((cost.food||0)>0&&g.tribe(b.team).food-(cost.food||0)<foodDemand(g,b.team)*90)continue;
    if(b.type!=='bridge'&&g.state.units.some(u=>u.hp>0&&Math.abs(u.x-b.x)<b.w*.5+u.r&&Math.abs(u.z-b.z)<b.d*.5+u.r))continue;
    const available=g.state.units.some(u=>u.team===b.team&&u.type==='worker'&&u.hp>0&&!isDependent(g,u)&&u.carry===0&&
      !u.envoy&&!u.scout&&!u.expedition&&!u.foundingJourney&&!u.visit&&!u.recalled&&!u.studyCrop&&!u.weaponWork&&!u.haulageWork&&!u.farmToolWork&&
      ['idle','gather','build'].includes(u.order)&&
      (b.type==='bridge'?!!bridgeApproach(g,u,b):g.workBoard.connected(g,u.x,u.z,b.x,b.z)));
    if(!available)continue;
    g.spend(b.team,cost);if(b.type==="townhall"&&b.team===0)b.hallPaidCost={...cost};b.plannedCost=undefined;b.planPaused=undefined;
    g.state.walkDirty=true;g.workBoard.reset();
    if(!preferred&&b.type==='bridge')staffPaidBridge(g,b);
    if(b.team===0){g.banner(`${BUILDINGS[b.type].name}: materials reserved — construction can begin`,3);g.onSfx('place');}
  }
}

export function freeConstructionHands(g:Game,team=0){
  // An unassigned site can borrow an ordinary gatherer after the idle hands.
  // Only an explicit order to named workers can supersede their standing job.
  return g.state.units.filter(u =>
    u.team===team && u.type==='worker' && u.hp>0 && !isDependent(g,u) &&
    ['idle','hold','gather','return'].includes(u.order) &&
    !u.jobLock && !u.huntOnly && !u.stationOnArrival && !u.resting && u.buildOrder===undefined &&
    !u.constructionQueue && !u.shelterId && !u.prisoner && !u.emergency && !u.militia &&
    !u.recalled && !u.tributeJourney && !u.trade && !u.envoy && !u.scout && !u.expedition &&
    !u.foundingJourney && !u.visit && u.drill==null && u.escortId===undefined && !hasTaskCommitment(u)
  );
}

/** Placement itself orders construction. Only free residents may take it. */
export function assignPlacedConstruction(g: Game, b: Building, available=freeConstructionHands(g)) {
  if(b.team===0&&!available.length)available=borrowGatherers(g,b);
  const idle = (u:Unit) => (u.order==='idle'||u.order==='hold') && !u.carry;
  // Idle hands first, but not from the other end of the realm: a neighbour at the woodpile beats an idler in the next town.
  const cost = (u:Unit) => Math.hypot(u.x-b.x,u.z-b.z)+(idle(u)?0:70);
  available.sort((a,c) => cost(a)-cost(c) || a.id-c.id);
  const builders: Unit[] = [];
  const crew = b.bridge ? bridgeCrew(b.bridge) : 2;
  for(const resident of available){
    if(!g.buildingWorkReached(resident,b) && !g.interactionSpot(resident,b))continue;
    builders.push(resident);
    if(builders.length>=crew)break;
  }
  if (!builders.length) return;
  if(b.team===0)rememberWork(g,builders);
  if (b.plannedCost) queueConstruction(g, b, builders);
  else orderConstruction(g, b, builders);
}

/** Both direct orders and queue dispatch use the existing construction owner and cargo return. */
function startBuilder(g:Game,b:Building,u:Unit,immediate:boolean){
  const priorOwner=commandOwnerBefore(g,u);
  g.interruptMission(u);
  if(immediate)recordImmediateConstruction(g,u,b);
  else if(u.constructionQueue)delete u.constructionQueue.paused; // interruptMission pauses a queue for external orders
  u.buildOrder=b.id;u.job=null;u.jobLock=false;u.huntOnly=false;
  u.order=u.carry>0?'return':'build';u.node=u.carry>0?null:b;reserveConstructionWorker(g,u,b,u.carry>0?'returning':'reserved');u.workReason=u.carry>0?'Delivering cargo, then building':'Assigned to this construction';
  if(!b.expansion&&!b.renovation)commandIssued(g,u,'build',b,priorOwner);
}

/** The queue has already checked worker eligibility, funding and access. A clearing
 * attempt may still fail on the crew cap, a missing source or an unreachable tree.
 * Use the same admission as the site reviewer before changing the worker's mission. */
export function assignQueuedConstruction(g:Game,b:Building,u:Unit){
  if(productionOwnershipIssue(g,u)||fibreOrderIssue(u))return false;
  if(b.renovation?.actorId!=null&&b.renovation.actorId!==u.id)return false;
  if(pendingSitePreparation(b)){
    if(!assignSitePreparation(g,u,b))return false;
    if(!u.node||!('kind' in u.node)||u.node.kind!=='tree')releaseTreeWorker(g,u);
    g.invalidateRoute(u);
    return true;
  }
  b.planPaused=b.plannedCost?false:undefined;
  startBuilder(g,b,u,false);
  return true;
}

/** A direct RTS order supersedes ordinary jobs while retaining carried/paid goods. */
export function orderConstruction(g:Game,b:Building,workers:Unit[]=g.selectedUnits()){
  if(b.team!==0||b.hp<=0||!hasConstructionWork(b))return false;
  if(pendingSitePreparation(b)&&b.sitePreparation?.paused){g.banner('Resume site clearing before assigning builders',3);return false;}
  if(b.renovation?.actorId!==undefined&&b.renovation.actorId!==null&&!workers.some(u=>u.id===b.renovation!.actorId)){g.banner('One builder owns this housing workspot. Queue the site or pause before assigning a replacement.',4);return false;}
  // Select usable adults before the nearest-two limit; paid makers and loaded
  // carriers must not hide a free builder farther from the selected building.
  const reachable=workers.length&&b.type==='bridge'?workers.filter(u=>!!bridgeApproach(g,u,b)):workers.length&&noWayIn(g,b)?workers.filter(u=>g.buildingWorkReached(u,b)||!!g.interactionSpot(u,b)):workers;
  if(workers.length&&!reachable.length){g.banner(b.type==='bridge'?'No selected builder can reach a dry bank. Choose someone on either shore.':'Nobody can reach it: it is boxed in.',4);return false;}
  const chosen=(workers.length?reachable:g.state.units.filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!isDependent(g,u)&&!u.prisoner&&!u.militia&&!u.emergency&&
    !u.jobLock&&!u.huntOnly&&!u.buildOrder&&(!u.constructionQueue||!u.constructionQueue.paused&&u.constructionQueue.sites.includes(b.id))&&!u.stationOnArrival&&!u.resting&&!u.shelterId&&!u.recalled&&!u.envoy&&!u.scout&&!u.expedition&&!u.visit&&!u.foundingJourney&&!u.tributeJourney&&u.escortId===undefined&&u.drill==null&&
    !hasTaskCommitment(u)&&['idle','hold','gather','return'].includes(u.order)&&
    (b.type==='bridge'?!!bridgeApproach(g,u,b):g.buildingWorkReached(u,b)||!!g.interactionSpot(u,b)))
    .sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)).slice(0,b.bridge?bridgeCrew(b.bridge):2))
    .filter(u=>u.team===0&&u.type==='worker'&&u.hp>0&&!isDependent(g,u)).filter(u=>{const reason=productionOwnershipIssue(g,u)||fibreOrderIssue(u);if(reason){u.workReason=reason;g.banner(reason,4);return false;}return true;}).slice(0,b.renovation?1:undefined);
  if(!chosen.length){if(!workers.some(u=>productionOwnershipIssue(g,u)||fibreOrderIssue(u)))if(workers.length)g.banner('Select adult residents to build this project.',3);return false;}
  b.planPaused=b.plannedCost?false:undefined;
  for(const u of chosen){
    if(pendingSitePreparation(b)){g.interruptMission(u);recordImmediateConstruction(g,u,b);if(u.carry>0||Object.values(u.itemCargo||{}).some(n=>n>0)){u.sitePreparationId=b.id;u.order='return';u.node=null;}else assignSitePreparation(g,u,b);queueConstruction(g,b,[u]);continue;}
    startBuilder(g,b,u,true);
  }
  g.workBoard.reset();g.banner(`${chosen.length} builders assigned to ${BUILDINGS[b.type].name}. ${planStatus(g,b)}`,4);return true;
}
export function directedConstruction(g:Game,u:Unit,dt:number){
  if(u.buildOrder===undefined||u.emergency)return false;
  const b=g.state.buildings.find(b=>b.id===u.buildOrder&&b.team===u.team&&b.hp>0);
  if(!b||!hasConstructionWork(b)){releaseConstructionWorker(g,u);u.buildOrder=undefined;u.node=null;u.order=u.carry>0?'return':'idle';return false;}
  if(pendingSitePreparation(b)){if(!assignSitePreparation(g,u,b))u.workReason=sitePreparationStatus(g,b).issue||'Waiting for site clearance';return true;}
  if(u.carry>0){reserveConstructionWorker(g,u,b,'returning');u.order='return';u.node=null;return false;}
  u.order='build';u.node=b;
  if(b.planPaused){releaseConstructionWorker(g,u);u.workReason='Construction plan paused';return true;}
  if(!reserveConstructionWorker(g,u,b)){u.workReason='Construction waiting for the resident’s current commitment';return true;}
  if(b.renovation){g.buildAI(u,dt);return true;}
  if(b.plannedCost){
    // Walk outside the footprint first, so funding cannot turn a drawing into
    // a solid obstacle around the very person ordered to build it.
    if(b.type!=='bridge'&&Math.abs(u.x-b.x)<b.w*.5+u.r&&Math.abs(u.z-b.z)<b.d*.5+u.r){
      const exits=Array.from({length:32},(_,i)=>{const a=i*Math.PI/16,sx=Math.sin(a),sz=Math.cos(a),r=Math.min((b.w*.5+u.r+1.2)/(Math.abs(sx)||1e-6),(b.d*.5+u.r+1.2)/(Math.abs(sz)||1e-6));return {x:b.x+sx*r,z:b.z+sz*r};})
        .filter(p=>g.walkable(p.x,p.z)&&g.workBoard.connected(g,u.x,u.z,p.x,p.z)&&g.canStep(u,p.x,p.z))
        .sort((a,c)=>Math.hypot(u.x-a.x,u.z-a.z)-Math.hypot(u.x-c.x,u.z-c.z));
      const at=exits[0];if(at){u.tx=at.x;u.tz=at.z;g.steer(u,dt);}u.workReason='Clearing the planned footprint';return true;
    }
    fundConstructionPlans(g,b);
    if(b.plannedCost){u.workReason=planStatus(g,b);return true;}
  }
  g.buildAI(u,dt);return true;
}
