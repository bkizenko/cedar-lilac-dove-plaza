import {knownSettlementSite} from './barter';
import {freshWaterNearby} from './waterNearby';
import {pursuedAmount} from './strategy/state';
import {hearthLedger,territoryHall} from './settlements/hearthCap';
import {preferredRivalHome,beginEraUpgrade,housingFundingIssue} from './housing';
import {eraUpgradeIssue,ERA_UPGRADE_RULES,homeStoreys,homeFloorLimit} from './buildingFabric';
import {buildingEraIssue} from './methodGates';
import {siteReachable} from './settlements/siteReach';
import {planFacilityScale} from './facilityScale';
import {isStoneCamp} from './stoneStages';
import {ageCostFor} from './ladder/ladderE';
import {copperOreEnabled} from './copperMetallurgy';
import {copperIndustrySupply} from './copperIndustrySupply';
import {societyMaySpend} from './societyRuntime';
import{rawCerealField,CEREAL_RULES}from'./cerealRules';
import {rivalTradeReserve} from './rivalTrade';
import {knownRivalExportDemand} from './tradeIntel';
import {availableToPlanner,hasTaskCommitment} from './workCommitments';
import {releaseTreeWorker} from './workAllocation';
import {SURVIVAL_RULES,ambientTemperature} from './survivalNeeds';
import {COASTAL_BOOTSTRAP_RULES,coastalMaterialTarget,knownCoastalLaunchSites,recordCoastalReview} from './coastalStrategy';
import {planExpansion} from './plotExpansion';
import {planBetterWalls} from './betterWalls';
import {expansionCost,expansionBalance,plotArea} from './plots';
import {assignWoodlandPlanting} from './cultivation';
import {connectedForUnit} from './waterTravel';
import {resumeWeaponWork} from './warfare';
import {beginPackTaming} from './packAnimals';
import {HAULAGE,beginHaulageWork,resumeHaulageWork} from "./haulage";
import {FARM_TOOLS,beginFarmToolWork,resumeFarmToolWork} from "./farmTools";
import {buildingCost} from "./construction";
import {isRivalTeam} from "./factions";
import {rivalHousingLead} from './difficulty';
import {rivalForageReach,rivalGrowthHeadroom,rivalMealFuelShort} from './rivalGrowth';
import {missingAgeBuildings,AGE_FOOD_BUFFER_SECONDS} from './advancement';
import type { Game } from './sim';
import type { BldType, ResKind, Unit, Building } from './types';
import { BUILDINGS, GATHER, LUMBER_R, QUARRY_R } from './constants';
import { isDependent, reserveSeconds, foodDemand, farmHarvestEstimate, foodDemandForResidents, sowingStillPays } from './settlement';
import {mayLeave,mealsFor} from './autoWorth';
import { seasonSecondsOf } from './calendarPacing';
import {wallSite,sharedAuto} from './autoScope';
import {labourFloors} from './autoLabour';
import {plannedFoodRoom,storageTarget,enlargeStore} from './storePlanning';
import { rivalAgePopulation } from './rivalAges';
import {activeCampaign} from './rivalInvasion';
import {returnArmedWeapon} from './armingCall';
import {UNITS} from './constants';

import {gatherersFromRoll,onceAStep} from './practiceBuilderRegistry';
export const RIVAL_RESOURCE_RANGE=320;
/** Keep a full harvest cycle plus losses; half-year storage silently capped growth. */
export function rivalStorageTarget(g:Game,team:number){
  return storageTarget(g,team);
}

/** PERF-SEA: rivalKnows with the per-team unit, building and cell lists gathered once, for callers that test many points against one unchanged state. Same answers. */
/** The ground a people knows. The player's people know what their map shows; others what they walked and what their houses look out on. */
export function rivalKnowsFn(g:Game,team:number):(x:number,z:number)=>boolean{
 if(team===0)return (x,z)=>g.exploredAt(x,z);
 const us=g.state.units.filter(u=>u.team===team&&u.hp>0),bs=g.state.buildings.filter(b=>b.team===team&&['townhall','cornerstone','lumber','quarry'].includes(b.type)&&g.finished(b)),cells=g.state.rivalKnowledge?.find(m=>m.team===team)?.cells,set=cells?new Set(cells):undefined,size=g.world.size;
 return (x:number,z:number)=>{
  const cx=Math.floor((x+(size/2))/size*32),cz=Math.floor((z+(size/2))/size*32);
  if(cx>=0&&cx<32&&cz>=0&&cz<32&&set?.has(cz*32+cx))return true;
  for(const b of bs)if(Math.hypot(b.x-x,b.z-z)<55)return true;
  for(const u of us)if(Math.hypot(u.x-x,u.z-z)<26)return true;
  return false;
 };
}
/** Local familiarity plus actual scouting records; never inspect unknown distant nodes. */
export function rivalKnows(g:Game,team:number,x:number,z:number){
  if(g.state.units.some(u=>u.team===team&&u.hp>0&&Math.hypot(u.x-x,u.z-z)<26))return true;
  if(g.state.buildings.some(b=>b.team===team&&['townhall','cornerstone','lumber','quarry'].includes(b.type)&&Math.hypot(b.x-x,b.z-z)<55&&g.finished(b)))return true;
  const cx=Math.floor((x+(g.world.size/2))/g.world.size*32),cz=Math.floor((z+(g.world.size/2))/g.world.size*32);
  return cx>=0&&cx<32&&cz>=0&&cz<32&&!!g.state.rivalKnowledge?.find(m=>m.team===team)?.cells.includes(cz*32+cx);
}

export function rivalWorkRange(g:Game,team:number,x:number,z:number,kind:ResKind){
  // Timber does not require a camp. A known nearby forest can fund the next
  // outpost even when the last local tree was cut and the treasury is empty.
  const home=g.campOf(team);
  // Small camps can subsist and rebuild before any resource institution exists.
  if(Math.hypot(x-home.x,z-home.z)<=70&&rivalKnows(g,team,x,z))return true;
  if(kind==='food'&&Math.hypot(x-home.x,z-home.z)<=rivalForageReach(g,team))return true;
  // Competent societies know the subsistence ground of all their inhabited halls, not just the capital.
  if(kind==='food'&&rivalForageReach(g,team)>70&&g.state.buildings.some(b=>b.team===team&&b.type==='townhall'&&g.finished(b)&&Math.hypot(x-b.x,z-b.z)<=rivalForageReach(g,team)&&g.state.units.some(u=>u.team===team&&u.hp>0&&!u.prisoner&&(u.homeHall===b.id||Math.hypot(u.x-b.x,u.z-b.z)<38))))return true;
  if((['wood','copper','iron'].includes(kind)||kind==='stone'&&sharedAuto(g,team))&&Math.hypot(x-home.x,z-home.z)<=RIVAL_RESOURCE_RANGE&&rivalKnows(g,team,x,z))return true;
  return g.state.buildings.some(b=>b.team===team&&
    (['townhall','cornerstone'].includes(b.type)&&Math.hypot(b.x-x,b.z-z)<70||
      kind==='wood'&&b.type==='lumber'&&Math.hypot(b.x-x,b.z-z)<=LUMBER_R||
      kind==='stone'&&b.type==='quarry'&&Math.hypot(b.x-x,b.z-z)<=QUARRY_R)&&g.finished(b));
}

/** A snapshot for one synchronous work-board assignment only. Membership and
 * knowledge are rebuilt for the next resident, so diplomacy, completed sites,
 * deaths and discoveries never wait for a cross-frame cache to expire. */
export function rivalWorkRangeContext(g:Game,team:number){
  const home=g.campOf(team),half=g.world.size/2,stoneToo=sharedAuto(g,team);
  const residents=g.state.units.filter(u=>u.team===team&&u.hp>0);
  const sites=g.state.buildings.filter(b=>b.team===team&&
    ['townhall','cornerstone','lumber','quarry'].includes(b.type)&&g.finished(b));
  const knownCells=new Set(g.state.rivalKnowledge?.find(m=>m.team===team)?.cells||[]),foodReach=rivalForageReach(g,team);
  const occupiedHalls=foodReach>70?sites.filter(b=>b.type==='townhall'&&residents.some(u=>!u.prisoner&&(u.homeHall===b.id||Math.hypot(u.x-b.x,u.z-b.z)<38))):[];
  const knows=(x:number,z:number)=>{ // the scouts' map first: one look, where people and sites are a list each
    const cx=Math.floor((x+half)/g.world.size*32),cz=Math.floor((z+half)/g.world.size*32);
    if(cx>=0&&cx<32&&cz>=0&&cz<32&&knownCells.has(cz*32+cx))return true;
    return sites.some(b=>Math.hypot(b.x-x,b.z-z)<55)||residents.some(u=>Math.hypot(u.x-x,u.z-z)<26);
  };
  return (x:number,z:number,kind:ResKind)=>{
    const distance=Math.hypot(x-home.x,z-home.z);
    if(distance<=70&&knows(x,z))return true;
    if(kind==='food'&&(distance<=foodReach||occupiedHalls.some(b=>Math.hypot(b.x-x,b.z-z)<=foodReach)))return true; // a profiled rival's familiar foraging ground (rivalGrowth.ts); 70 without a profile
    if((kind==='wood'||kind==='copper'||kind==='iron'||kind==='stone'&&stoneToo)&&distance<=RIVAL_RESOURCE_RANGE&&knows(x,z))return true;
    return sites.some(b=>
      ['townhall','cornerstone'].includes(b.type)&&Math.hypot(b.x-x,b.z-z)<70||
      kind==='wood'&&b.type==='lumber'&&Math.hypot(b.x-x,b.z-z)<=LUMBER_R||
      kind==='stone'&&b.type==='quarry'&&Math.hypot(b.x-x,b.z-z)<=QUARRY_R);
  };
}

export function rivalDevelopmentPlan(g:Game,team:number){
  const t=g.tribe(team),next=ageCostFor(g,t.age+1);
  const count=(type:BldType)=>g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type===type).length;
  const fields=count('farm'),stores=count('warehouse'),pop=g.popNow(team);
  const standing=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='farm');
  const averageYield=standing.length?standing.reduce((sum,b)=>sum+farmHarvestEstimate(g,b,1,1,1)*(rawCerealField(b)?1-CEREAL_RULES.seedFraction:1),0)/standing.length:180;
  // Fund fields for all seasons and storage losses, using this biome's actual
  // output rather than assuming every farm produces the same 200 food.
  // A profiled rival also plans for the few people its free housing can still take (rivalGrowth.ts), so stores can rise to what births need.
  const annualNeed=[0,1,2,3].reduce((sum,phase)=>sum+foodDemand(g,team,phase)*seasonSecondsOf(g.state),0)*1.3*(1+rivalGrowthHeadroom(g,team)/Math.max(1,pop));
  const foodFields=Math.max(3,Math.ceil(annualNeed/Math.max(70,averageYield)));
  return {next,fields,stores,pop,foodFields,saving:!!next&&pop>=5&&fields>=2&&stores>=1&&reserveSeconds(g,team)>240};
}

/** A band needs a fire for cooking and a roof for its first household. Fund one
 * real job at a time, retry a stranded site, and keep the rest of the band foraging.
 * Reserves for later halls and farms cannot take priority over these first needs. */
export function developRivalCamp(g:Game,team:number){
  if(!isRivalTeam(team)||!isStoneCamp(g.state,team))return false;
  const home=g.campOf(team);
  const sites=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&(b.type==='hearth'||b.type==='hut'));
  const pending=sites.find(b=>!g.finished(b)&&!b.planPaused);
  if(pending){
    if(!g.state.units.some(u=>u.team===team&&u.hp>0&&u.order==='build'&&u.node?.id===pending.id))g.assignBuilders(pending);
    return false;
  }
  for(const type of ['hearth','hut'] as const){
    if(sites.some(b=>b.type===type)||!g.canAfford(team,buildingCost(type,g,team)))continue;
    const spot=g.findOpenSpot(home.x,home.z,type,team);
    if(spot&&g.placeBuilding(type,spot.x,spot.z,team))return true;
  }
  return false;
}

/** Ordinary expansion may spend a surplus, not repeatedly consume the same age reserve.
 * Necessary shelter, food infrastructure and resource access still take precedence. */
export function rivalCanInvest(g:Game,team:number,type:BldType){
  if(isStoneCamp(g.state,team))return (type==='hut'||type==='hearth')&&!g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type===type)&&g.canAfford(team,buildingCost(type,g,team));
  if(!societyMaySpend(g,team,type))return false; // a committed plan's reserve is not spent on something else
  const t=g.tribe(team),d=BUILDINGS[type],p=rivalDevelopmentPlan(g,team);
  if(!g.canAfford(team,buildingCost(type,g,team)))return false;
  const pending=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!wallSite(b)&&(!g.finished(b)||b.expansion||b.renovation));
  if(pending.length>=2||pending.some(b=>b.type===type))return false;
  if(type==='lumber'||type==='quarry'||type==='cornerstone'||missingAgeBuildings(g,team).includes(type))return true;
  // Shelter grows ahead of actual households, not all the way to the next era's population.
  if(type==='hut'||type==='house')return g.popCap(team)<p.pop+rivalHousingLead(g,team);
  if(type==='farm'&&(p.fields<p.foodFields||reserveSeconds(g,team)<300&&p.fields<Math.ceil(p.pop/2)))return true;
  if(type==='warehouse'){
    const capacity=plannedFoodRoom(g,team);
    const essential=Math.max(p.next?.food||0,foodDemand(g,team)*AGE_FOOD_BUFFER_SECONDS)+40;
    if(p.stores<1||capacity<essential)return true;
    // Annual storage is a useful target, not an emergency that may consume
    // every timber delivery forever as new families arrive. Once the community
    // has the people and safe food buffer for its next age, save that timber.
    if(capacity<rivalStorageTarget(g,team)&&(!p.saving||!p.next||p.pop<rivalAgePopulation(g,t.age+1)))return true;
  }
  // Leave enough for a timber camp or stone quarry before luxury expansion.
  if(!p.saving||!p.next)return t.wood-(d.wood||0)>=BUILDINGS.lumber.wood+BUILDINGS.quarry.wood;
  return (['wood','stone','copper','iron'] as ResKind[]).every(k=>t[k]-(d[k]||0)>=(p.next![k]||0));
}

export const RIVAL_MATERIAL_RULES={deliveryBufferLoads:1,coldFuelReserveSeconds:450,reviewSeconds:12,maximumReassignmentsPerReview:2} as const;
export type RivalMaterialKind='wood'|'stone'|'copper'|'iron';
export type RivalMaterialTargets=Record<RivalMaterialKind,number>;
/** Stocks already paid into a foundation/project are not demanded a second
 * time. These are finite working needs, not a quota to erase existing wealth. */
export function rivalMaterialReserves(g:Game,team:number):RivalMaterialTargets{
 const t=g.tribe(team),next=ageCostFor(g,t.age+1),planned:RivalMaterialTargets={wood:0,stone:0,copper:0,iron:0};
 for(const b of g.state.buildings){if(b.team!==team||b.hp<=0||b.planPaused)continue;
  for(const k of ['wood','stone','copper','iron'] as const)planned[k]+=b.plannedCost?.[k]||0;
  if(b.renovation&&!b.renovation.paid&&!b.plannedCost){planned.wood+=b.renovation.quote.wood;planned.stone+=b.renovation.quote.stone;}
  if(b.expansion&&!b.expansion.paid){const due=expansionBalance(b);planned.wood+=due.wood||0;planned.stone+=due.stone||0;}
 }
 const cold=g.state.survivalVersion===1&&ambientTemperature(g)<SURVIVAL_RULES.coldThresholdCelsius,residents=cold?g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.expedition&&!u.visit).length:0;
 const fuel=residents*SURVIVAL_RULES.woodPerPersonColdSecond*RIVAL_MATERIAL_RULES.coldFuelReserveSeconds;
 const working:RivalMaterialTargets={wood:BUILDINGS.lumber.wood+BUILDINGS.quarry.wood,stone:HAULAGE.canoe.stone+FARM_TOOLS.stoneHoe.stone,copper:FARM_TOOLS.copperTools.copper,iron:FARM_TOOLS.ironTools.iron};
 const targets={} as RivalMaterialTargets;
 for(const k of ['wood','stone','copper','iron'] as const){if(k==='copper'&&t.age<1||k==='iron'&&t.age<2){targets[k]=0;continue;}
  targets[k]=Math.ceil(Math.max(working[k],next?.[k]||0)+planned[k]+(k==='wood'?fuel:0));
 }
 // what the ruler is after is a working need like any other: gatherers, smelters and traders all read it here
 for(const k of ['stone','copper','iron'] as const)targets[k]=Math.max(targets[k],pursuedAmount(g.state,team,k));
 return targets;
}

/** Does not consult exports or partner reports: callers may safely use this
 * own reserve while evaluating a physically returned trade report. */
export function rivalMaterialReserve(g:Game,team:number,kind:RivalMaterialKind){return rivalMaterialReserves(g,team)[kind];}
export function rivalMaterialTargets(g:Game,team:number):RivalMaterialTargets{
 const reserves=rivalMaterialReserves(g,team),next=ageCostFor(g,g.tribe(team).age+1),ownReserves={...reserves,food:rivalTradeReserve(g,team,'food')};
 const working:RivalMaterialTargets={wood:BUILDINGS.lumber.wood+BUILDINGS.quarry.wood,stone:HAULAGE.canoe.stone+FARM_TOOLS.stoneHoe.stone,copper:FARM_TOOLS.copperTools.copper,iron:FARM_TOOLS.ironTools.iron};
 for(const k of ['wood','stone','copper','iron'] as const){if(reserves[k]===0)continue;const unpaidCoast=Math.max(0,coastalMaterialTarget(g,team,k)-Math.max(working[k],next?.[k]||0));reserves[k]+=Math.max(unpaidCoast,knownRivalExportDemand(g,team,k,ownReserves))+GATHER[k].carry*RIVAL_MATERIAL_RULES.deliveryBufferLoads;}
 return reserves;
}

/** A bounded share of the workforce secures missing materials while others grow food. */
export function rivalMaterialPriority(g:Game,u:Unit,kind:ResKind,targets?:RivalMaterialTargets){
  if(!isRivalTeam(u.team)||kind==='food')return 0;
  if(reserveSeconds(g,u.team)<360){
   if(kind!=='wood'||!rivalMealFuelShort(g,u.team))return 0;
   const residents=g.state.units.filter(v=>v.team===u.team&&v.hp>0&&v.type==='worker'&&!v.militia&&!v.prisoner&&!isDependent(g,v));
   const crew=residents.filter(v=>v!==u&&v.order==='gather'&&v.job==='wood').length;
   return residents.length>=3&&crew<Math.min(2,Math.max(1,Math.floor(residents.length/8)))?500:0;
  }
  const t=g.tribe(u.team),target=(targets||onceAStep(g,'materials',u.team,()=>rivalMaterialTargets(g,u.team)))[kind as RivalMaterialKind];
  const supplied=kind==='copper'&&copperOreEnabled(g,u.team)?onceAStep(g,'copper',u.team,()=>copperIndustrySupply(g,u.team)).effectiveMetal:t[kind];
  if(!target||supplied>=target||kind==='copper'&&t.age<1||kind==='iron'&&t.age<2)return 0;
  if(kind==='copper'&&copperOreEnabled(g,u.team)&&!g.state.buildings.some(b=>b.team===u.team&&b.type==='kiln'&&g.finished(b)))return 0;
  let workers=0,already=0,materialCrew=0;
  const roll=gatherersFromRoll(g,u);if(roll){workers=roll.workers;already=roll.at(kind);materialCrew=roll.notFood;}
  else for(const v of g.state.units){
   if(v.team!==u.team||!(v.hp>0)||v.type!=='worker'||isDependent(g,v))continue;workers++;
   if(v===u||v.order!=='gather'||!v.job)continue;if(v.job===kind)already++;if(v.job!=='food')materialCrew++;
  }
  if(kind==='copper'&&copperOreEnabled(g,u.team)&&already>=1)return 0;
  if(already>=Math.max(1,Math.floor(workers/4))||materialCrew>=Math.max(1,Math.floor(workers/3)))return 0;
  return kind==='wood'?250:240;
}

const visits=new WeakMap<Game,Map<number,number>>();
/** Place actual paid, reachable workplaces near discovered materials. Builders and
 * carriers use existing simulation orders; there is no remote income or auto-completion. */
export function developRivalResources(g:Game,team:number){
  if(!isRivalTeam(team)||reserveSeconds(g,team)<300)return false;
  let timers=visits.get(g);if(!timers){timers=new Map();visits.set(g,timers);}
  const due=timers.get(team)||0;
  if(due>g.state.time&&due<=g.state.time+25)return false;
  timers.set(team,g.state.time+25);
  const home=g.campOf(team),t=g.tribe(team),next=ageCostFor(g,t.age+1);
  // A hall center is occupied by its building. Survey access from real residents,
  // otherwise an enclosed center falsely makes every forest unreachable.
  const residents=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u))
    .sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z));
  // A coastal resident can reach a different shore even when the nearest walkers cannot.
  const surveyors=residents.filter((u,i)=>i<3||u.haulage==='canoe');
  const known=(x:number,z:number)=>Math.hypot(x-home.x,z-home.z)<RIVAL_RESOURCE_RANGE&&rivalKnows(g,team,x,z)&&surveyors.some(u=>connectedForUnit(g,u,x,z));
  const timberCamps=g.state.buildings.filter(b=>b.team===team&&b.type==='lumber'&&g.finished(b));
  const localWood=g.state.trees.filter(n=>n.amount>0&&(Math.hypot(n.x-home.x,n.z-home.z)<70||timberCamps.some(b=>Math.hypot(b.x-n.x,b.z-n.z)<=LUMBER_R))).reduce((n,p)=>n+p.amount,0);
  const types:('lumber'|'quarry')[]=sharedAuto(g,team)?['lumber']:localWood<Math.max(100,(next?.wood||150)-t.wood)?['lumber','quarry']:['quarry','lumber'];
  for(const type of types){
    if(!rivalCanInvest(g,team,type))continue;
    if(type==='lumber'&&(t.wood>=Math.max(100,next?.wood||0)+50||localWood>=Math.max(100,(next?.wood||150)-t.wood)))continue;
    if(type==='quarry'&&t.stone>=Math.max(60,next?.stone||0))continue;
    const existing=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type===type);
    if(existing.some(b=>!g.finished(b)))continue;
    if(type==='quarry'&&existing.some(b=>b.excavation?(b.excavation.remaining>0):g.height(b.x,b.z)>=10||g.state.stones.some(n=>n.amount>0&&Math.hypot(n.x-b.x,n.z-b.z)<=QUARRY_R)))continue;
    const nodes=(type==='lumber'?g.state.trees:g.state.stones).filter(n=>n.amount>5&&known(n.x,n.z)&&
      !existing.some(b=>Math.hypot(b.x-n.x,b.z-n.z)<(type==='lumber'?LUMBER_R:QUARRY_R)))
      .sort((a,b)=>Math.hypot(a.x-home.x,a.z-home.z)-Math.hypot(b.x-home.x,b.z-home.z));
    const sites=nodes.slice(0,14).map(n=>({x:n.x,z:n.z}));
    // A known exposed mountainside is also a valid finite stone seam.
    if(type==='quarry')for(let r=30;r<=150;r+=30)
      for(let i=0;i<16;i++){const a=i*Math.PI/8,x=home.x+Math.cos(a)*r,z=home.z+Math.sin(a)*r;if(g.height(x,z)>=10&&known(x,z))sites.push({x,z});}
    // Prefer a substantial known stand/seam to repeatedly paying for tiny
    // scattered outcrops; distance remains part of that economic decision.
    const source=type==='lumber'?g.state.trees:g.state.stones;
    const resourceScore=(site:{x:number;z:number})=>
      (type==='quarry'&&g.height(site.x,site.z)>=10?320:source.filter(n=>n.amount>0&&Math.hypot(n.x-site.x,n.z-site.z)<(type==='lumber'?LUMBER_R:QUARRY_R)&&rivalKnows(g,team,n.x,n.z)).reduce((sum,n)=>sum+n.amount,0))-
      Math.hypot(site.x-home.x,site.z-home.z)*.8;
    const orderedSites=sites.map(site=>({...site,score:resourceScore(site)})).sort((a,b)=>b.score-a.score);
    for(const node of orderedSites){
      const site=g.findDryFoundation(type,node.x,node.z,14,(x,z)=>g.placementValid(type,x,z,team)&&known(x,z)&&
        !g.state.units.some(e=>e.hp>0&&g.isFoe(team,e.team)&&Math.hypot(e.x-x,e.z-z)<20));
      if(site&&g.placeBuilding(type,site.x,site.z,team))return true;
    }
  }
  // A distant established timber camp can justify a paid local unloading point.
  if(t.wood>=BUILDINGS.cornerstone.wood+24&&rivalCanInvest(g,team,'cornerstone')){
    for(const camp of g.state.buildings.filter(b=>b.team===team&&b.type==='lumber'&&g.finished(b))){
      if(Math.hypot(camp.x-home.x,camp.z-home.z)<85||g.state.buildings.some(b=>b.team===team&&b.hp>0&&['townhall','cornerstone','warehouse'].includes(b.type)&&Math.hypot(b.x-camp.x,b.z-camp.z)<45))continue;
      if(g.state.trees.filter(n=>n.amount>0&&Math.hypot(n.x-camp.x,n.z-camp.z)<30).reduce((sum,n)=>sum+n.amount,0)<100)continue;
      const site=g.findDryFoundation('cornerstone',camp.x,camp.z,18,(x,z)=>g.placementValid('cornerstone',x,z,team)&&known(x,z));
      if(site&&g.placeBuilding('cornerstone',site.x,site.z,team))return true;
    }
  }
  return false;
}

const districtReviews=new WeakMap<Game,Map<number,number>>();
/** Multi-hall rivals no longer spend every construction decision on their
 * ancestral capital. Daughter settlements are budgeted as actual households
 * and acquire their own productive fields, roofs and basic institutions. */
export function developRivalDistricts(g:Game,team:number){
 if(!isRivalTeam(team)||!g.tribe(team)?.alive)return false;
 const reserve=reserveSeconds(g,team),subsistenceOnly=reserve<450;
 const halls=g.state.buildings.filter(b=>b.team===team&&b.type==='townhall'&&g.finished(b));
 if(halls.length<2)return false;
 let due=districtReviews.get(g);if(!due){due=new Map();districtReviews.set(g,due);}
 const previous=due.get(team)??-Infinity;if(previous>g.state.time&&previous<=g.state.time+30)return false;
 due.set(team,g.state.time+30);
 const rows=hearthLedger(g,team),own=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
 if(own.filter(b=>!g.finished(b)&&!b.planPaused).length>=2)return false;
 const t=g.tribe(team);
 for(const row of rows.filter(r=>r.residents>=4).sort((a,b)=>a.room/Math.max(1,a.residents)-b.room/Math.max(1,b.residents))){
  const hall=halls.find(h=>h.id===row.hall);if(!hall)continue;
  const members=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.homeHall===hall.id&&!u.prisoner);
  const localBuilders=members.filter(u=>u.type==='worker'&&!u.militia&&!u.standingGuard&&!isDependent(g,u)&&!u.selected&&availableToPlanner(u));
  // A real crew must be able to staff the new project while other adults keep working.
  if(localBuilders.length<2)continue;
  const local=own.filter(b=>territoryHall(halls,b)===hall);
  const has=(type:BldType)=>local.some(b=>b.type===type);
  const need=members.length;
  const wants:BldType[]=[];
  if(row.room<=Math.ceil(need*.12))wants.push(preferredRivalHome(g,team));
  if(!has('well')&&need>=6&&!freshWaterNearby(g,hall,team)&&(!subsistenceOnly||(t.survival?.waterLiters??Infinity)<g.popNow(team)*2))wants.push('well');
  const annual=[0,1,2,3].reduce((n,p)=>n+foodDemandForResidents(g,members,team,p)*seasonSecondsOf(g.state),0);
  const yieldForecast=local.filter(b=>b.type==='farm').reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1,1),0);
  if(t.cultivated?.length&&sowingStillPays(g)&&(t.seeds??0)>=4&&yieldForecast<annual*1.25&&(!subsistenceOnly||reserve>=120))wants.push('farm');
  if(!has('warehouse')&&need>=8)wants.push('warehouse');
  if((row.civic.contentment<60||need>=12)&&!has('temple'))wants.push('temple');
  if(need>=15&&!has('market'))wants.push('market');
  for(const type of wants){
   if(subsistenceOnly&&type!=='farm'&&type!=='well')continue;
   if(buildingEraIssue(g,type,team)||!g.canAfford(team,buildingCost(type,g,team))||!societyMaySpend(g,team,type)||local.some(b=>b.type===type&&!g.finished(b)&&!b.planPaused))continue;
   // Local subsistence growth may spend a modest surplus, but preserve
   // upcoming age needs and do not bypass the military or council budget.
   const cost=buildingCost(type,g,team),plan=rivalDevelopmentPlan(g,team);
   if(plan.saving&&plan.next&&type!=='farm'&&type!=='hut'&&type!=='house'&&type!=='well'&&(['wood','stone','copper','iron'] as const).some(k=>t[k]-(cost[k]||0)<(plan.next?.[k]||0)))continue;
   const point=g.findOpenSpot(hall.x,hall.z,type,team);
   if(!point||territoryHall(halls,point)!==hall||!siteReachable(g,hall,point)||!localBuilders.some(u=>g.workBoard.connected(g,u.x,u.z,point.x,point.z)))continue;
   if(g.placeBuilding(type,point.x,point.z,team)){
    const site=g.state.buildings.find(b=>b.team===team&&b.type===type&&b.x===point.x&&b.z===point.z&&b.hp>0);
    if(site&&!g.finished(site)){
     // Generic rival placement can select the first workers in the empire.
     // Release only orders just assigned to this freshly paid project; do not
     // drag capital workers across an ocean or steal existing work.
     for(const u of g.state.units)if(u.team===team&&u.order==='build'&&u.node===site&&(!localBuilders.includes(u)||!g.interactionSpot(u,site))){u.order='idle';u.node=null;u.job=null;u.workCheckAt=0;g.invalidateRoute(u);}
     if(!localBuilders.some(u=>u.order==='build'&&u.node===site)){const u=localBuilders.find(u=>availableToPlanner(u)&&!!g.interactionSpot(u,site));if(u){releaseTreeWorker(g,u);g.interruptMission(u);u.order='build';u.node=site;u.job=null;u.target=null;u.workReason='Building a local district project';g.invalidateRoute(u);}}
     g.workBoard.reset();
    }
    return true;
   }
  }
 }
 return false;
}

/** Prefer actual paid upper floors in crowded rival districts, while preserving
 * meals, maintenance and advancement reserves. The old roof remains usable
 * until the physical housing job completes; no new places are minted here. */
export function planRivalHomeFloor(g:Game,team:number){
 const t=g.tribe(team),q=ERA_UPGRADE_RULES.rebuild;
 if(!isRivalTeam(team)||!t?.alive||t.age<1||housingFundingIssue(g,team,q)||!societyMaySpend(g,team,'house'))return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
 if(own.some(b=>b.renovation&&(b.type==='house'||b.type==='hut'))||own.filter(b=>!g.finished(b)&&!b.planPaused).length>=2)return false;
 const plan=rivalDevelopmentPlan(g,team);
 if(plan.saving&&plan.next&&(['wood','stone'] as const).some(k=>t[k]-q[k]<(plan.next?.[k]||0)))return false;
 const halls=own.filter(b=>b.type==='townhall'&&g.finished(b));
 const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&!u.expedition&&!u.foundingJourney);
 const rows=hearthLedger(g,team);
 for(const row of rows.filter(r=>r.residents>=4&&r.room<=Math.ceil(r.residents*.12)).sort((a,b)=>a.room/Math.max(1,a.residents)-b.room/Math.max(1,b.residents))){
  const hall=halls.find(h=>h.id===row.hall);if(!hall)continue;
  const local=people.filter(u=>(u.homeHall===hall.id||u.homeHall===undefined&&territoryHall(halls,u)===hall)&&Math.hypot(u.x-hall.x,u.z-hall.z)<=90);
  if(local.length<4)continue;
  const builders=local.filter(u=>u.type==='worker'&&!u.militia&&!isDependent(g,u)&&!u.selected&&!u.foodRole&&u.job!=='food'&&availableToPlanner(u));
  if(!builders.length)continue;
  const homes=own.filter(b=>b.type==='house'&&g.finished(b)&&territoryHall(halls,b)===hall&&homeStoreys(b)<homeFloorLimit(g,b)).sort((a,b)=>homeStoreys(a)-homeStoreys(b)||a.id-b.id);
  for(const home of homes){
   const builder=builders.find(u=>!!g.interactionSpot(u,home));
   if(!builder||eraUpgradeIssue(g,home.id,'rebuild',undefined,team)||!beginEraUpgrade(g,home.id,'rebuild',undefined,team).accepted)continue;
   // The generic NPC allocation iterates the entire faction. Restrict this
   // new job to local available builders before anyone collects its packet.
   for(const u of people)if(u.order==='build'&&u.node===home&&!builders.includes(u)){u.order='idle';u.node=null;u.job=null;u.workCheckAt=0;g.invalidateRoute(u);}
   if(!builders.some(u=>u.order==='build'&&u.node===home)){releaseTreeWorker(g,builder);g.interruptMission(builder);builder.order='build';builder.node=home;builder.job=null;builder.target=null;builder.workReason='Adding paid housing storeys in the district';g.invalidateRoute(builder);}
   g.workBoard.reset();return true;
  }
 }
 return false;
}

/** Progression prerequisites consume real stock and builder time too. */
export function developRivalInstitutions(g:Game,team:number){
  if(!isRivalTeam(team))return false;
  if(planRivalHomeFloor(g,team))return true;
  if(reserveSeconds(g,team)<600)return developRivalDistricts(g,team);
  const t=g.tribe(team),home=g.campOf(team);
  const type=missingAgeBuildings(g,team).find(type=>BUILDINGS[type].age<=t.age&&rivalCanInvest(g,team,type));
  if(!type)return developRivalDistricts(g,team);
  const site=g.findOpenSpot(home.x,home.z,type,team);
  return !!site&&!!g.placeBuilding(type,site.x,site.z,team)||developRivalDistricts(g,team);
}

const laborReviews=new WeakMap<Game,Map<number,number>>();
/** Surplus food must release some labor for growth; persistent food orders
 * otherwise occupy the whole workforce even when a material shortage blocks it. */
/** In a small people the warrior is also the hunter. Fighters nobody needs at arms put the spear in the store and work; the horn arms them again.
 * In long test worlds a seventh of all rivals' people were spearmen, and they spent nine tenths of their lives walking about while bands starved. */
function standDownIdleFighters(g:Game,team:number,workers:number,reserve:number):boolean{
  const mine=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner&&['spearman','archer','swordsman'].includes(u.type));if(!mine.length)return false;
  if(activeCampaign(g,team)||mine.some(u=>u.emergency||u.target))return false;
  const home=g.campOf(team);if(g.state.units.some(u=>u.hp>0&&g.isFoe(team,u.team)&&u.type!=='worker'&&Math.hypot(u.x-home.x,u.z-home.z)<130))return false;
  const keep=reserve<200?0:Math.floor((workers+mine.length)/(reserve<500?8:5)),free=mine.filter(u=>!u.standingGuard&&!u.societyMissionId&&!u.tradeNeedsId&&!u.foundingJourney&&!u.tributeJourney&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.trade&&!u.boat&&u.escortId===undefined&&!u.conflictIntent&&!u.carry&&u.drill==null&&Math.hypot(u.x-home.x,u.z-home.z)<130);
  let n=mine.length-keep;for(const u of free){if(n--<=0)break;
    g.interruptMission(u);returnArmedWeapon(g,u);const d=UNITS.worker;u.type='worker';u.militia=false;u.range=d.range;u.dmg=d.dmg;u.rof=d.rof;u.order='idle';u.job=null;u.jobLock=false;u.node=null;u.target=null;u.workCheckAt=0;g.invalidateRoute(u);}
  g.workBoard.reset();return false;
}
export function rebalanceRivalLabor(g:Game,team:number){
  if(!isRivalTeam(team))return;
  let reviews=laborReviews.get(g);if(!reviews){reviews=new Map();laborReviews.set(g,reviews);}
  const due=reviews.get(team)||0;if(due>g.state.time&&due<=g.state.time+RIVAL_MATERIAL_RULES.reviewSeconds)return;
  reviews.set(team,g.state.time+RIVAL_MATERIAL_RULES.reviewSeconds);
  const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u));
  const reserves=reserveSeconds(g,team);
  if(standDownIdleFighters(g,team,adults.length,reserves))return;
  const foodWorkers=adults.filter(u=>['gather','idle'].includes(u.order)&&u.job==='food');
  // the hungrier, the more hands go out; a starving band does nothing else
  // Where the shared Auto runs, foodGuard.ts holds hands to food and autoLabour.ts sets the stock of logs and stone; this only lets go of finished work.
  const shared=sharedAuto(g,team);
  const foodEmergency=!shared&&reserves<300&&foodWorkers.length<Math.ceil(adults.length*(reserves<120?.9:.65));
  const spare=reserves>=600?Math.max(0,Math.min(2,foodWorkers.length-Math.ceil(adults.length/2))):0;
  const t=g.tribe(team),targets=rivalMaterialTargets(g,team);
  if(shared){const floor=labourFloors(g,g.popNow(team),team);targets.wood=Math.max(targets.wood,Math.ceil(floor.wood));targets.stone=Math.max(targets.stone,Math.ceil(floor.stone));}
  const fuelShort=rivalMealFuelShort(g,team);
  const surplusWorkers=adults.filter(u=>u.order==='gather'&&u.job&&u.job!=='food'&&!(fuelShort&&u.job==='wood')&&(foodEmergency||t[u.job]>=targets[u.job]));
  const eligible=[...surplusWorkers,...(spare>0?foodWorkers:[])].filter(u=>!hasTaskCommitment(u)&&!u.militia&&!u.prisoner&&!u.resting&&!u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId&&!u.jobLock&&!u.plantingWork&&!u.copperStudy&&!u.buildOrder&&!u.tamingWork&&!u.husbandryWork&&!u.tributeJourney&&Object.values(u.itemCargo||{}).every(n=>!n)&&!u.emergency&&!u.envoy&&!u.scout&&!u.visit&&!u.expedition&&
    !u.foundingJourney&&!u.weaponWork&&!u.farmToolWork&&!u.haulageWork&&!u.studyCrop&&u.drill==null);
  let moved=0;
  for(const u of eligible){
    if(moved>=RIVAL_MATERIAL_RULES.maximumReassignmentsPerReview)break;
    if(!surplusWorkers.includes(u)&&moved>=spare)continue;
    if(u.carry>0){if(surplusWorkers.includes(u)){releaseTreeWorker(g,u);u.node=null;u.order='return';u.workReason='Working stock ready — delivering the real carried surplus';moved++;}continue;}
    const materials=(['wood','stone','copper','iron'] as ResKind[]).some(k=>shared&&(k==='wood'||k==='stone')?t[k]<targets[k]:rivalMaterialPriority(g,u,k,targets)>0);
    const unfinished=g.state.buildings.some(b=>b.team===team&&b.hp>0&&(!g.finished(b)||b.expansion||b.renovation)&&!b.plannedCost);
    if(!materials&&!unfinished&&!surplusWorkers.includes(u))continue;
    releaseTreeWorker(g,u);u.node=null;u.job=null;u.gatherT=0;u.jobLock=false;u.order='idle';u.workCheckAt=0;
    g.workBoard.reset();g.workBoard.assign(g,u);moved++;
  }
}


/** Prosperous rivals improve actual residents, not faction-wide production multipliers. */
export function developRivalEquipment(g:Game,team:number){
 if(!isRivalTeam(team)||reserveSeconds(g,team)<600)return false;
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.prisoner);
 if(adults.length<COASTAL_BOOTSTRAP_RULES.minimumWorkingAdults||adults.some(u=>u.weaponWork&&!u.weaponWork.paused||u.haulageWork&&!u.haulageWork.paused||u.farmToolWork&&!u.farmToolWork.paused||u.tamingWork&&!u.tamingWork.paused||u.husbandryWork&&!u.husbandryWork.paused))return false;
 const eligible=adults.filter(u=>!u.societyMissionId&&!u.coastalVoyageId&&!u.coastalCommissionId&&!u.seaExplorationId&&!u.boat&&!u.jobLock&&!u.plantingWork&&!u.copperStudy&&!u.buildOrder&&!u.tributeJourney&&!u.emergency&&!u.recalled&&!u.envoy&&!u.trade&&!u.visit&&!u.scout&&!u.expedition&&!u.foundingJourney&&!u.studyCrop&&u.drill==null&&u.carry===0&&['idle','gather'].includes(u.order));
 // Resume paid projects before reserving any new materials.
 for(const u of eligible){
  if(u.weaponWork?.paused&&resumeWeaponWork(g,u))return true;
  if(u.haulageWork?.paused&&resumeHaulageWork(g,u))return true;
  if(u.farmToolWork?.paused&&resumeFarmToolWork(g,u))return true;
 }
 const t=g.tribe(team),plan=rivalDevelopmentPlan(g,team);
 const dock=g.state.buildings.find(b=>b.team===team&&b.type==='dock'&&g.finished(b));
 if(dock&&!adults.some(u=>u.haulage==='canoe')&&t.wood>=HAULAGE.canoe.wood+COASTAL_BOOTSTRAP_RULES.minimumWorkingWoodAfterCanoe&&t.stone>=HAULAGE.canoe.stone){
  for(const u of eligible.filter(u=>!u.haulage))if(beginHaulageWork(g,'canoe',team,dock.id,u.id)){recordCoastalReview(g,team,'scout-canoe-paid');return true;}
 }
 if(adults.length<8)return false;
 const affordable=(cost:{wood:number;stone:number;copper?:number;iron?:number})=>(['wood','stone','copper','iron'] as const).every(k=>
  t[k]-(cost[k]||0)>=(plan.saving?(plan.next?.[k]||0):k==='wood'?40:k==='stone'?6:0));
 const fields=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&g.finished(b)).length;
 const toolTarget=Math.min(fields,Math.max(1,Math.floor(adults.length/3)));
 const shared=sharedAuto(g,team); // hoes, sleds and carts: autoFarmTools.ts and autoWorks.ts
 if(!shared)for(const kind of ['ironTools','copperTools','stoneHoe'] as const){
  const spec=FARM_TOOLS[kind];if(t.age<spec.age||!affordable(spec))continue;
  if(adults.filter(u=>u.farmTool&&FARM_TOOLS[u.farmTool].cultivation>=spec.cultivation).length>=toolTarget)continue;
  const farmers=[...eligible].sort((a,b)=>Number(b.job==='food')-Number(a.job==='food'));
  for(const u of farmers)if(beginFarmToolWork(g,kind,team,undefined,u.id))return true;
 }
 const transportTarget=Math.max(1,Math.floor(adults.length/4));
 // A discovered goat is a real alternative to manufactured hauling equipment.
 // Keep the same treasury reserve and only one resident away from production.
 if(adults.filter(u=>!!u.haulage).length<transportTarget&&affordable({wood:2,stone:0})){
  const hearth=g.state.buildings.find(b=>b.team===team&&g.finished(b)&&['townhall','workshop'].includes(b.type));
  if(hearth)for(const u of eligible)if(beginPackTaming(g,hearth.id,team,u.id))return true;
 }
 for(const kind of shared?['canoe'] as const:['canoe','cart','sled'] as const){
  const funded=kind==='canoe'?t.wood>=HAULAGE.canoe.wood+16&&t.stone>=HAULAGE.canoe.stone:affordable(HAULAGE[kind]);
  if(!funded||adults.filter(u=>kind==='canoe'?u.haulage==='canoe':kind==='cart'?u.haulage==='cart':!!u.haulage).length>=(kind==='canoe'?1:transportTarget))continue;
  const haulers=[...eligible].sort((a,b)=>Number(b.job==='wood'||b.job==='stone')-Number(a.job==='wood'||a.job==='stone'));
  for(const u of haulers)if(beginHaulageWork(g,kind,team,undefined,u.id))return true;
 }
 return false;
}


const coastalReviews=new WeakMap<Game,Map<number,number>>();
/** Fund a reachable local landing and its first boat before inland timber runs out. */
export function developRivalCoast(g:Game,team:number,observedPartnerDock?:{x:number;z:number;team:number;alternatives?:{x:number;z:number}[]}){
 if(!isRivalTeam(team)||!g.tribe(team).alive)return false;
 let reviews=coastalReviews.get(g);if(!reviews){reviews=new Map();coastalReviews.set(g,reviews);}
 const due=reviews.get(team)||0;if(due>g.state.time&&due<=g.state.time+45)return false;reviews.set(team,g.state.time+45);
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.prisoner);
 if(adults.length<COASTAL_BOOTSTRAP_RULES.minimumWorkingAdults){recordCoastalReview(g,team,'coast','Too few hands: three must stay at work while one builds or explores');return false;}
 if(!mayLeave(g,team,mealsFor(g,COASTAL_BOOTSTRAP_RULES.homeMealSeconds),1,120)){recordCoastalReview(g,team,'coast','Home meals below the coastal investment buffer');return false;}
 const docks=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='dock');
 if(docks.length&&(!observedPartnerDock||docks.length>=COASTAL_BOOTSTRAP_RULES.maximumDocks))return false;
 if(observedPartnerDock&&(!observedPartnerDock.alternatives?.length&&!rivalKnows(g,team,observedPartnerDock.x,observedPartnerDock.z)&&!knownSettlementSite(g,observedPartnerDock.team,team)||g.isFoe(team,observedPartnerDock.team)))return false;
 const t=g.tribe(team),cost=buildingCost('dock',g,team);
 if(t.wood<(cost.wood||0)+HAULAGE.canoe.wood+16||!g.canAfford(team,cost)){recordCoastalReview(g,team,'coast','Collect the real dock and scout canoe costs while keeping working timber');return false;}
 if(g.state.buildings.filter(b=>b.team===team&&b.hp>0&&(!g.finished(b)||b.expansion||b.renovation)).length>=Math.max(2,Math.ceil(adults.length/5))){recordCoastalReview(g,team,'coast','Existing paid construction needs its builders first');return false;}
 const known=rivalWorkRangeContext(g,team),best=knownCoastalLaunchSites(g,team,(x,z)=>known(x,z,'wood'),observedPartnerDock)[0];
 if(!best){recordCoastalReview(g,team,'coast','No observed reachable gentle launch shore for this water route');return false;}
 const built=!!g.placeBuilding('dock',best.x,best.z,team);recordCoastalReview(g,team,built?'dock-paid':'coast',built?'':'The actual dock construction command was blocked');return built;
}


const forestryReviews=new WeakMap<Game,Map<number,number>>();
/** Reuse physical seed-funded planting; standing timber still needs to grow,
 * be felled, carried and deposited by actual residents. */
export function developRivalForestry(g:Game,team:number){
 if(!isRivalTeam(team)||!g.tribe(team).alive||reserveSeconds(g,team)<600)return false;
 const t=g.tribe(team);
 if((t.seeds||0)<=4||t.wood>=Math.max(100,ageCostFor(g,t.age+1)?.wood||0))return false;
 let timers=forestryReviews.get(g);if(!timers){timers=new Map();forestryReviews.set(g,timers);}
 const due=timers.get(team)||0;if(due>g.state.time&&due<=g.state.time+60)return false;
 timers.set(team,g.state.time+60);
 for(const b of g.state.buildings)if(b.team===team&&g.finished(b)&&['townhall','lumber'].includes(b.type)&&assignWoodlandPlanting(g,b.id,team,4,(x,z)=>rivalKnows(g,team,x,z))>0)return true;
 return false;
}

const plotReviews=new WeakMap<Game,Map<number,number>>();
/** Prefer extending an existing productive plot when there is safe clear ground.
 * It uses the same pending footprint, materials and builder labor as player work. */
export function developRivalPlots(g:Game,team:number){
 if(!isRivalTeam(team)||sharedAuto(g,team)||reserveSeconds(g,team)<600||g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.expansion))return false; // autoGrowth.ts enlarges and betters what stands
 let reviews=plotReviews.get(g);if(!reviews){reviews=new Map();plotReviews.set(g,reviews);}
 const due=reviews.get(team)||0;if(due>g.state.time&&due<=g.state.time+30)return false;
 reviews.set(team,g.state.time+30);
 if(planFacilityScale(g,team))return true;
 const p=rivalDevelopmentPlan(g,team),t=g.tribe(team);
 // A storehouse is not a food source. Put actual crop throughput first
 // when the annual field plan is short, unless seed is the bottleneck.
 const type=!sharedAuto(g,team)&&p.fields<p.foodFields&&(t.seeds||0)>4?'farm':g.stockCap(team)<rivalStorageTarget(g,team)?'warehouse':null;
 if(!type)return societyMaySpend(g,team,'house')&&!(p.saving&&p.next&&(['wood','stone'] as const).some(k=>t[k]-ERA_UPGRADE_RULES.rebuild[k]<(p.next?.[k]||0)))&&planBetterWalls(g,team);
 if(!rivalCanInvest(g,team,type))return false;
 if(type==='warehouse')return enlargeStore(g,team);
 const plots=g.state.buildings.filter(b=>b.team===team&&b.type===type&&g.finished(b)).sort((a,b)=>plotArea(a)-plotArea(b));
 for(const b of plots)for(const axis of (b.w/BUILDINGS[type].w<=b.d/BUILDINGS[type].d?['w','d'] as const:['d','w'] as const)){
  const size={w:b.w,d:b.d};size[axis]+=BUILDINGS[type][axis];
  const cost=expansionCost(b,size);
  if(!g.canAfford(team,cost)||type==='farm'&&(t.seeds||0)-(cost.seeds||0)<4)continue;
  if(planExpansion(g,b,axis,team))return true;
 }
 return false;
}
