import {sharedAuto} from './autoScope';
import {simplifyCerealStock} from './cerealProcessing';
import {BUILDINGS} from './constants';
import {foodInventory} from './pantry';
import {breadExpansionNeed} from './foodCapacity';
import {closestHall} from './realm/hallGeometry';
import {buildingEraIssue} from './methodGates';
import {productionFuelAvailable} from './mealFuel';
import type {Game} from './sim';
import type {Unit,Building,BldType} from './types';
import {isRivalTeam} from './factions';
import {isDependent,reserveSeconds,sowingStillPays} from './settlement';
import {hasTaskCommitment} from './workCommitments';
import {rivalKnowsFn} from './rivalDevelopment';
import {windmillSite,nearestFreshWater} from './waterWorks';
import {poweredWatermillSpot} from './autoWatermill';
import {millWorkRate} from './millPower';
import {societyMaySpend} from './societyRuntime';
import {rivalMealFuelShort} from './rivalGrowth';
import {buildingCost} from './construction';
import {beginProduction,resumeProduction,PRODUCTION_RECIPES,productionIssue,canMakeHere,productionSlots,occupiedProductionSlots,type ProductionRecipe} from './production';
import {supplyDrops,supplyApproach,atSupplyDrop} from './campAnchor';

export const RIVAL_FOOD_PROCESSING_RULES={version:1,reviewSeconds:5,targetMealSeconds:600,rawSpoilageRiskUnits:16,maximumSiteRadiusMeters:24,siteStepMeters:4,siteDirections:16} as const;
const reviews=new WeakMap<Game,{state:Game['state'];teams:Map<number,number>}>();
function eligible(g:Game,u:Unit,ownProjectId?:number){return u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&!u.jobLock&&!u.buildOrder&&!u.recalled&&!u.emergency&&!u.resting&&!u.shelterId&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.foundingJourney&&!u.tributeJourney&&!u.trade&&u.drill==null&&!hasTaskCommitment(u,ownProjectId!==undefined&&u.productionProjectId===ownProjectId?'productionProjectId':undefined)&&u.carry===0&&!Object.values(u.itemCargo||{}).some(n=>n>0)&&['idle','hold','gather'].includes(u.order);}
const atCache=(g:Game,u:Unit)=>atSupplyDrop(g,u,u.team);
/** Subsistence construction must not be cancelled by the generic food-shortage
 * reassignment that was written for discretionary buildings. Also retain
 * actual firewood gathering when the meal furnace is otherwise idle. No fake job flag. */
export function rivalFoodConstructionActive(g:Game,u:Unit){
 if(isRivalTeam(u.team)&&u.type==='worker'&&!u.prisoner&&!u.emergency&&u.order==='gather'&&u.job==='wood'&&rivalMealFuelShort(g,u.team))return true;
 const b=u.order==='build'&&u.node&&'type'in u.node?u.node:null;
 if(!isRivalTeam(u.team)||u.type!=='worker'||u.prisoner||u.emergency||!b||b.team!==u.team||b.hp<=0||g.finished(b)||b.plannedCost)return false;
 const t=g.tribe(u.team),items=t?.items;
 const sheaves=items?.grainSheaves||0,rough=items?.roughGrain||0,grain=t?foodInventory(t).grain:0,flour=items?.flour||0,meat=items?.rawMeat||0;
 // Don't cancel the very processing station needed to end a famine.
 switch(b.type){
 case 'hearth':return meat>0||sheaves>=8||rough>=6||grain>=4||flour>=4||!!t&&foodInventory(t).fish>=4;
 case 'threshingFloor':return sheaves>=8||rough>=6;
 case 'grindingStone':case 'watermill':case 'windmill':return grain>=4;
 case 'oven':return flour>=4||grain>=8;
 case 'well':return !!t?.survival&&t.survival.waterLiters<g.popNow(u.team)*2;
 case 'farm':return !!t?.cultivated?.length&&sowingStillPays(g)&&(reserveSeconds(g,u.team)>=120||b.build>=.65);
 default:return false;
 }
}
/** Choose the nearest reachable district for a paid subsistence workplace.
 * Prioritize a site with working residents, not the location of the capital. */
function commissionFoodSite(g:Game,team:number,type:BldType,workers:Unit[],own:Building[]){
 const t=g.tribe(team),cost=buildingCost(type,g,team);
 if(buildingEraIssue(g,type,team)||!g.canAfford(team,cost)||!societyMaySpend(g,team,type)||type==='hearth'&&t.wood<(cost.wood||0)+1)return false;
 const pending=own.find(b=>b.type===type&&!g.finished(b)&&!b.planPaused&&!b.plannedCost);
 if(pending){
  if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.order==='build'&&u.node===pending))return false;
  const builder=workers.slice().sort((a,b)=>Math.hypot(a.x-pending.x,a.z-pending.z)-Math.hypot(b.x-pending.x,b.z-pending.z)).find(u=>!!g.interactionSpot(u,pending));
  if(!builder)return false;
  assignFoodBuilder(g,builder,pending);return true;
 }
 // Allow just one newly paid food site at a time. This prevents rapid plans
 // consuming the entire building budget while existing builders are travelling.
 if(own.some(b=>!g.finished(b)&&!b.planPaused&&['hearth','grindingStone','oven','watermill','windmill'].includes(b.type)))return false;
 const knows=rivalKnowsFn(g,team),powered=type==='watermill'||type==='windmill';
 const halls=own.filter(b=>b.type==='townhall'&&g.finished(b));
 const districts=halls.length?halls.map(h=>({home:h,workers:workers.filter(u=>u.homeHall===h.id||u.homeHall===undefined&&closestHall(halls,u)===h),count:own.filter(b=>b.type===type&&closestHall(halls,b)===h).length})):
  [{home:g.campOf(team),workers,count:own.filter(b=>b.type===type).length}];
 districts.sort((a,b)=>b.workers.length/(1+b.count)-a.workers.length/(1+a.count));
 for(const {home,workers:local} of districts){
  if(!local.length||type==='watermill'&&!nearestFreshWater(g,home.x,home.z,80))continue;
  let point:{x:number;z:number}|undefined,builder:Unit|undefined;
  if(type==='watermill'){ // the best stretch of the stream, chosen the way every people chooses it (autoWatermill.ts)
   const at=poweredWatermillSpot(g,team,home,p=>!halls.length||closestHall(halls,p)===home);if(!at)continue;
   const spec=BUILDINGS[type],probe:Building={id:-1,kind:'building',type,team,...at,y:g.height(at.x,at.z),w:spec.w,d:spec.d,hp:spec.hp,maxHp:spec.hp,selected:false,queue:[],rally:null,cd:0,build:0,reclaimed:false};
   builder=local.find(u=>!!g.interactionSpot(u,probe));if(!builder)continue;point=at;
  }
  for(let r=8;r<=(powered?64:RIVAL_FOOD_PROCESSING_RULES.maximumSiteRadiusMeters)&&!point;r+=powered?8:RIVAL_FOOD_PROCESSING_RULES.siteStepMeters)
   for(let i=0;i<RIVAL_FOOD_PROCESSING_RULES.siteDirections&&!point;i++){
    const a=i*Math.PI*2/RIVAL_FOOD_PROCESSING_RULES.siteDirections,x=home.x+Math.cos(a)*r,z=home.z+Math.sin(a)*r;
    if(!knows(x,z)||powered&&halls.length>0&&closestHall(halls,{x,z})!==home||g.state.units.some(u=>u.hp>0&&Math.hypot(u.x-x,u.z-z)<4)||!g.placementValid(type,x,z,team))continue;
    // A paid motor must turn at economically useful speed, not simply
    // fit on a nominal river bank. A stationary hand stone is the fallback.
    if(powered&&(windmillSite(g,x,z,team).issues.length||millWorkRate(g,{type,x,z})<.6))continue;
    const spec=BUILDINGS[type],probe:Building={id:-1,kind:'building',type,team,x,y:g.height(x,z),z,w:spec.w,d:spec.d,hp:spec.hp,maxHp:spec.hp,selected:false,queue:[],rally:null,cd:0,build:0,reclaimed:false};
    builder=local.find(u=>!!g.interactionSpot(u,probe));if(builder)point={x,z};
   }
  if(!point||!builder)continue;
  if(!g.placeBuilding(type,point.x,point.z,team))continue;
  const site=g.state.buildings.find(b=>b.team===team&&b.type===type&&b.x===point!.x&&b.z===point!.z&&b.hp>0&&!g.finished(b));
  if(!site)return false;
  // placeBuilding may already assign ordinary builders; preserve their work.
  for(const u of g.state.units)if(u.team===team&&u.order==='build'&&u.node===site&&(!local.includes(u)||!g.interactionSpot(u,site))){u.order='idle';u.node=null;u.job=null;u.workCheckAt=0;g.invalidateRoute(u);}
  if(!local.some(u=>u.hp>0&&u.order==='build'&&u.node===site))assignFoodBuilder(g,builder,site);
  return true;
 }
 return false;
}
function assignFoodBuilder(g:Game,builder:Unit,site:Building){
 g.interruptMission(builder);builder.order='build';builder.node=site;builder.job=null;builder.jobLock=false;builder.target=null;
 builder.workReason='Building local food processing';g.invalidateRoute(builder);g.workBoard.reset();
}
const FOOD_JOBS:readonly ProductionRecipe[]=['cookMeat','cookMeatBulk','cookFish','cookFishBulk','smokeMeat','smokeFish','saltCureMeat','saltCureFish','saltCheese','cookPorridge','bakeBread','bakeBreadOven','bakeBreadDouble','bakeBreadBulk','grindGrain','grindGrainStation','grindGrainDouble','grindGrainBulk','grindGrainWatermill','grindGrainWindmill'];
/** An ordinary local plan pays shared construction/production costs and uses
 * existing bodies, physical cache loading, work ownership and saved projects.
 * Large societies keep multiple existing kitchens active while small camps
 * continue to use a single ordinary hearth. */
export function reviewRivalFoodProcessing(g:Game,team:number){
 const t=g.tribe(team);if(!isRivalTeam(team)||!t?.alive)return false;
 // One grain chain for every people. Threshing was folded into the harvest for the player's village alone; rivals went on needing it with four hands at most, and towns of a hundred starved beside thousands of sheaves.
 simplifyCerealStock(g,team);if(sharedAuto(g,team)||t.animalProcessingVersion!==1)return false; // one kitchen for every people: reviewAutomaticFoodProcessing
 let c=reviews.get(g);if(!c||c.state!==g.state){c={state:g.state,teams:new Map()};reviews.set(g,c);}const due=c.teams.get(team)??-Infinity;if(due>g.state.time&&due<=g.state.time+RIVAL_FOOD_PROCESSING_RULES.reviewSeconds)return false;c.teams.set(team,g.state.time+RIVAL_FOOD_PROCESSING_RULES.reviewSeconds);
 const jobs=g.state.production?.projects.filter(p=>p.team===team&&FOOD_JOBS.includes(p.recipe)&&!['complete','lost'].includes(p.phase))||[];
 const workers=g.state.units.filter(u=>u.team===team&&eligible(g,u));
 const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)).length;
 const limit=Math.min(12,Math.max(1,Math.floor(adults/5)));
 const active=jobs.filter(p=>!['paused','stored'].includes(p.phase)).length;
 if(active>=limit)return false;
 for(const p of jobs.filter(p=>['paused','stored'].includes(p.phase))){
  const retained=p.actorId===null?undefined:g.state.units.find(u=>u.id===p.actorId&&u.team===team&&eligible(g,u,p.id));
  const candidate=p.actorId===null?workers.find(u=>atCache(g,u))?.id:retained?.id;
  if(candidate!==undefined&&resumeProduction(g,p.id,candidate))return true;
 }
 // Do not replace a paused paid batch with new spending in a small camp.
 if(jobs.length>=limit||!workers.length)return false;
 const lots=foodInventory(t),raw=t.items?.rawMeat||0,flour=t.items?.flour||0,grain=lots.grain,fish=lots.fish;
 const urgent=reserveSeconds(g,team)<RIVAL_FOOD_PROCESSING_RULES.targetMealSeconds;
 const cheese=!urgent&&lots.milk>=16&&(t.items?.saltLoaf||0)>=1;if(raw<4&&fish<4&&flour<4&&grain<4&&!cheese)return false;
 const own=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
 const sites=own.filter(b=>g.finished(b)&&!b.plannedCost);
 const has=(type:BldType)=>sites.some(b=>b.type===type);
 const oven=has('oven'),mill=has('grindingStone')||has('watermill')||has('windmill');
 const household=adults>=12,bulk=household;
 const recipes:ProductionRecipe[]=[];
 if(raw>=4&&(urgent||raw>=RIVAL_FOOD_PROCESSING_RULES.rawSpoilageRiskUnits)){
  if(!urgent)recipes.push('saltCureMeat');
  if(!urgent&&has('smokehouse'))recipes.push('smokeMeat');
  if(bulk&&raw>=12)recipes.push('cookMeatBulk');recipes.push('cookMeat');
 }
 if(fish>=4&&(urgent||fish>=RIVAL_FOOD_PROCESSING_RULES.rawSpoilageRiskUnits)){
  if(!urgent)recipes.push('saltCureFish');
  if(!urgent&&has('smokehouse'))recipes.push('smokeFish');
  if(bulk&&fish>=12)recipes.push('cookFishBulk');recipes.push('cookFish');
 }
 if(cheese)recipes.push('saltCheese');
 if(flour>=4)recipes.push('bakeBreadBulk','bakeBreadDouble','bakeBreadOven',...(!oven?['bakeBread'] as const:[]));
 const futureFlour=flour+jobs.reduce((sum,p)=>sum+(PRODUCTION_RECIPES[p.recipe].outputs.flour||0),0);
 if(grain>=4){
  if(urgent&&(!oven||!mill))recipes.push('cookPorridge');
  if(futureFlour<Math.max(4,adults,sites.filter(b=>b.type==='oven').reduce((sum,b)=>sum+productionSlots(b)*8,0)))
   recipes.push('grindGrainWindmill','grindGrainWatermill','grindGrainBulk','grindGrainDouble','grindGrainStation',...(!mill&&(!urgent||!recipes.length)?['grindGrain'] as const:[]));
 }
 // Bread infrastructure is an investment, not an emergency-only reaction;
 // draw on the real existing grain and forecast capacity.
 const breadNeed=household?breadExpansionNeed(g,team,own):null;
 // Use the powered facility only when stored grain warrants the investment;
 // otherwise preserve working materials and fund the simple grinding stone.
 // A failed survey cannot delay the next real food job.
 if(breadNeed==='grindingStone'&&grain>=Math.max(32,adults)&&reserveSeconds(g,team)>=240&&t.age>=2&&!own.some(b=>['grindingStone','watermill','windmill'].includes(b.type)&&!g.finished(b))){
  if(commissionFoodSite(g,team,'watermill',workers,own)||commissionFoodSite(g,team,'windmill',workers,own))return true;
 }
 const hearthNeed=raw+fish>=4&&!has('hearth')||grain>=4&&!mill&&!oven&&!has('hearth');
 if(hearthNeed&&commissionFoodSite(g,team,'hearth',workers,own))return true;
 if(breadNeed&&commissionFoodSite(g,team,breadNeed,workers,own))return true;
 if(household&&raw+fish>=64&&own.filter(b=>b.type==='hearth').length<Math.min(6,Math.ceil(adults/12))&&commissionFoodSite(g,team,'hearth',workers,own))return true;
 for(const recipe of recipes){
  const spec=PRODUCTION_RECIPES[recipe];if(!productionFuelAvailable(g,team,recipe,spec.wood))continue;
  const options=sites.filter(b=>b.type===spec.workplace&&occupiedProductionSlots(g,b)<productionSlots(b));
  for(const b of options){
   if(productionIssue(g,recipe,b.id,undefined,false,undefined,true))continue; // the same for every hand
   const ordered=workers.slice().sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)||a.id-c.id);
   const maker=ordered.find(u=>atCache(g,u)&&canMakeHere(g,b,u))??ordered.find(u=>canMakeHere(g,b,u));
   if(maker&&beginProduction(g,recipe,b.id,maker.id)){if(!maker.profession)maker.profession='cooking';return true;}
  }
 }
 // A physical cache trip is part of cooking. One pending trip reserves
 // admission only until it unloads; paid work still starts at a real store.
 if(g.state.units.some(u=>u.team===team&&u.hp>0&&u.order==='return'&&u.workReason==='Returning to load a real cooking batch at camp'))return false;
 const drops=supplyDrops(g,team);
 const carrier=workers.filter(u=>!atCache(g,u)).find(u=>drops.some(d=>!!supplyApproach(g,u,d))&&recipes.some(recipe=>sites.some(b=>b.type===PRODUCTION_RECIPES[recipe].workplace&&occupiedProductionSlots(g,b)<productionSlots(b)&&!!g.interactionSpot(u,b))));
 if(!carrier)return false;
 g.interruptMission(carrier);carrier.recalled=true;carrier.order='return';carrier.target=null;carrier.node=null;carrier.job=null;carrier.workReason='Returning to load a real cooking batch at camp';g.invalidateRoute(carrier);g.workBoard.reset();return true;
}
