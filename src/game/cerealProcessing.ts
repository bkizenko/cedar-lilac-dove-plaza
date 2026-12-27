import {seasonSecondsOf} from './calendarPacing';
import {LATE_SHEAVES} from './settlement';
import {handsOn} from './eras/farmMachines';
import {sharedAuto,autoOn} from './autoScope';
import {mindReserved} from './mind/runtime';
import {localAuto,workerAuto} from './settlements/localPolicy';
import {territoryHall} from './settlements/hearthCap';
import {onGuardDuty} from './guardDuty';
import {fieldCrewMember} from './fieldTransit';
import {fieldCrewSlots} from './plots';
import {urgentFoodResponse} from './foodGuard';
import{rivalCerealJobLimit}from'./rivalGrowth';
import {productionFuelAvailable} from './mealFuel';
import {autoMayStartBuilding,STEADY_STATE_FOOD_FLOOR} from './autoScope';
import {millIssue} from './millPower';
import type{Game}from'./sim';import type{Unit,Building}from'./types';
import{FAM6_RULES,FAM9_RULES,FAM9_HOLD_RESERVE}from'./foodSafeguards';
import{autoHearthCap,COOK_RULES,CEREAL_RULES,CEREAL_STORAGE_RULES,cerealWeatherIssue,isCerealRecipe,rawCerealField,storedCerealKinds}from'./cerealRules';
import{capByproductStock,beginProduction,unloadProductionProject,resumeProduction,interruptedProduction,startFloorCereal,productionInputIssue,productionIssue,grainBatchIssue,productionSlots,occupiedProductionSlots,productionSlotSnapshot,productionFoodOutput,exposedHarvestUnits,PRODUCTION_RECIPES,type ProductionRecipe}from'./production';
import{foodInventory,FOOD_NOURISHMENT,receiveFood,manageKitchens}from'./pantry';
import{calendar,farmAvailable,isDependent,reserveSeconds,foodDemand}from'./settlement';import{hasTaskCommitment}from'./workCommitments';
import{isRivalTeam}from'./factions';import{rivalKnows}from'./rivalDevelopment';
import{supplyDrops,supplyApproach,supplyReached,atSupplyDrop}from'./campAnchor';import{buildingCost}from'./construction';
const reviews=new WeakMap<Game,{state:Game['state'];teams:Map<number,number>}>();
/** Resource-search orders belong to the food scheduler, unlike a player's
 * Explore, a goat search or an expedition. Existing task/lock checks still apply. */
const automaticFoodSearch=(u:Unit)=>u.order==='explore'&&u.searchJob==='food'&&u.goatSearchPen===undefined&&!u.huntOnly;
function nearestPickupFirst(workers:Unit[],drops:ReturnType<typeof supplyDrops>){
 const distance=(u:Unit)=>drops.reduce((best,d)=>Math.min(best,Math.hypot(d.x-u.x,d.z-u.z)),Infinity);
 return workers.slice().sort((a,b)=>distance(a)-distance(b));
}

/** MAN2 / BT9-6: in shared-routes worlds a player who locked everyone to Food still has cooks once raw food piles up: a Food gatherer lends hands to the hearth (the lock stays). */
const lockedCook=(g:Game,u:Unit)=>u.team===0&&u.jobLock===true&&u.job==='food'&&g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===false&&uncookedFoodUnits(g,0)>=AUTO_HEARTH_RULES.backlogPerHearth;
function availableCook(g:Game,u:Unit,projectId?:number){return !u.stationOnArrival&&!u.constructionQueue&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)&&(!u.jobLock||u.foodRole===true&&!u.huntOnly||lockedCook(g,u)||projectId!==undefined&&u.productionProjectId===projectId)&&!u.buildOrder&&!u.recalled&&!u.emergency&&!u.resting&&!u.shelterId&&!u.expedition&&!u.envoy&&!u.visit&&!u.scout&&!u.foundingJourney&&!u.tributeJourney&&!u.trade&&u.drill==null&&!hasTaskCommitment(u,projectId!==undefined&&u.productionProjectId===projectId?'productionProjectId':undefined)&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0);}
const MAY_WAIT=['sitePreparationId','clayWork','fibreWork','practicalHelper'] as const;
/** Busy only with something that loses nothing by waiting. */
function canWait(g:Game,u:Unit){return u.order!=='hold'&&!u.carry&&!Object.values(u.itemCargo??{}).some(n=>(n??0)>0)&&!u.militia&&!u.boat&&!u.resting&&!u.shelterId&&!u.emergency&&!u.recalled&&!u.trade&&!u.envoy&&!u.visit&&!u.scout&&!u.expedition&&!u.foundingJourney&&(MAY_WAIT.some(k=>(u as unknown as Record<string,unknown>)[k]!==undefined&&!hasTaskCommitment(u,k))||u.buildOrder!==undefined&&!hasTaskCommitment(u));}
function free(g:Game,u:Unit,projectId?:number){
 return u.carry===0&&(['idle','hold','gather'].includes(u.order)||automaticFoodSearch(u))&&availableCook(g,u,projectId);
}
const atCache=(g:Game,u:Unit)=>atSupplyDrop(g,u,u.team);
const cerealPickupReason='Returning to load the actual unprocessed cereal batch';
const mealPickupReason='Returning to collect food processing inputs';
const rawFoodGatherer=(u:Unit)=>u.order==='gather'&&u.job==='food'&&!!u.node&&('kind'in u.node&&u.node.kind==='fish'||'type'in u.node&&rawCerealField(u.node as Building));
const forageFoodGatherer=(u:Unit)=>u.order==='gather'&&u.job==='food'&&!!u.node&&'kind'in u.node&&u.node.kind==='forage';
export const isCerealPickup=(u:Unit)=>u.order==='return'&&u.workReason===cerealPickupReason;
function activePickup(g:Game,team:number,reason:string){
 return g.state.units.some(u=>u.team===team&&u.hp>0&&u.order==='return'&&u.workReason===reason&&
  !u.carry&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0)&&u.stuckT<=CEREAL_RULES.reviewSeconds);
}
function sendForInputs(g:Game,u:Unit,reason:string){
 const foodRole=u.foodRole===true;
 g.interruptMission(u);
 if(foodRole)u.foodRole=true;
 u.order='return';
 u.node=null;
 u.target=null;
 u.job=foodRole?'food':null;
 u.workReason=reason;
 g.invalidateRoute(u);
 g.workBoard.reset();
 return true;
}
/** One real processing dispatch per society review. Direct locks and paused
 * player batches are preserved; a material total is never credited as food. */
export function reviewCerealProcessing(g:Game,team:number,eventActorId?:number,floorsOnly=false){
 const t=g.tribe(team);if(!t?.alive||team!==0&&!isRivalTeam(team))return false;
 if(!g.state.cerealProcessing&&(t.items?.grainSheaves||0)<CEREAL_RULES.rawBatch&&(t.items?.roughGrain||0)<CEREAL_RULES.roughBatch)return false;
 let c=reviews.get(g);if(!c||c.state!==g.state){c={state:g.state,teams:new Map()};reviews.set(g,c);}const due=c.teams.get(team)??-Infinity;if(eventActorId===undefined&&due>g.state.time&&due<=g.state.time+CEREAL_RULES.reviewSeconds)return false;c.teams.set(team,g.state.time+CEREAL_RULES.reviewSeconds);
 const jobs=g.state.production?.projects.filter(p=>p.team===team&&isCerealRecipe(p.recipe)&&!['complete','lost'].includes(p.phase))||[];
 const paused=jobs.find(p=>['paused','stored'].includes(p.phase));if(paused&&team!==0){const p=paused;const retained=p.actorId===null?undefined:g.state.units.find(u=>u.id===p.actorId&&u.team===team&&free(g,u,p.id)),u=retained||g.state.units.find(u=>u.team===team&&free(g,u)&&atCache(g,u));return!!u&&resumeProduction(g,p.id,u.id);}
 const active=jobs.filter(p=>!['paused','stored'].includes(p.phase)).length;
 const limit=team===0?Math.min(40,Math.max(CEREAL_RULES.maximumAutomaticWorkers,
  Math.ceil(g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner).length/3))):rivalCerealJobLimit(g,team,CEREAL_RULES.maximumAutomaticWorkers);
 if(active>=limit)return false;
 const rough=(t.items?.roughGrain||0)>=CEREAL_RULES.roughBatch,raw=(t.items?.grainSheaves||0)>=CEREAL_RULES.rawBatch;
 const winnow=rough&&!cerealWeatherIssue(g,'winnowCerealFloor');
 if(!winnow&&!raw)return false;
 // Perishable actual meat is a faster immediate meal; leave its real hearth
 // and workers to the existing kitchen plan before processing stored crops.
 const urgent=reserveSeconds(g,team)<240;const candidates=g.state.units.filter(u=>u.team===team&&free(g,u)&&!(urgent&&u.order==='gather'&&u.job==='food'&&!u.foodRole&&u.node&&!("type"in u.node&&rawCerealField(u.node as Building))&&!(team===0&&(g.state.laborPolicy==='food'||urgent)&&forageFoodGatherer(u))));if(team!==0&&urgent&&active>0&&candidates.length<=1)return false;
 // That holds only while there is one pair of hands to spare. A people with raw meat always about used to leave a thousand sheaves unthreshed and go hungry beside them.
 if(team!==0&&candidates.length<=1&&(t.items?.rawMeat||0)>=4&&reserveSeconds(g,team)<CEREAL_RULES.foodTargetSeconds)return false;
 const workers=candidates.filter(u=>eventActorId===undefined||u.id===eventActorId);if(!workers.length)return false;
 const sites=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&!b.plannedCost&&(b.type==='threshingFloor'||!floorsOnly&&b.type==='hearth')),finished=sites.filter(b=>g.finished(b)).sort((a,b)=>Number(b.type==='threshingFloor')-Number(a.type==='threshingFloor'));
 if(!finished.length){
  if(team===0)return false;let site=sites.find(b=>b.type==='hearth');if(site&&g.state.units.some(u=>u.team===team&&u.hp>0&&u.order==='build'&&u.node?.id===site!.id))return false;
  const builder=workers.find(u=>!site||g.interactionSpot(u,site));if(!builder)return false;
  if(!site){const cost=buildingCost('hearth',g,team);if(!g.canAfford(team,cost))return false;const home=g.campOf(team),point=g.findOpenSpot(home.x,home.z,'hearth',team);if(!point||!rivalKnows(g,team,point.x,point.z))return false;if(!g.placeBuilding('hearth',point.x,point.z,team))return false;site=g.state.buildings.find(b=>b.team===team&&b.type==='hearth'&&b.x===point.x&&b.z===point.z&&!g.finished(b));if(!site)return false;}
  if(!g.interactionSpot(builder,site))return false;g.interruptMission(builder);builder.order='build';builder.node=site;builder.job=null;builder.jobLock=false;builder.target=null;builder.workReason='Building a real hearth to hand-process the cereal harvest';g.invalidateRoute(builder);g.workBoard.reset();return true;
 }
 const recipe=winnow?'winnowCerealHand':'threshCerealHand';
 const occupied=productionSlotSnapshot(g);
 const eligible=finished.filter(b=>(occupied.get(b.id)??0)<productionSlots(b));
 if(!eligible.length)return false;
 for(const maker of workers){
  if(!atCache(g,maker))continue;
  for(const b of eligible){
   if(b.type==='threshingFloor'){if(startFloorCereal(g,b,maker,winnow))return true;continue;}
   if(!productionIssue(g,recipe,b.id,maker.id))return beginProduction(g,recipe,b.id,maker.id);
  }
 }
 if(eventActorId!==undefined||activePickup(g,team,cerealPickupReason))return false;
 const drops=supplyDrops(g,team);
 const carrier=nearestPickupFirst(workers,drops).find(u=>(u.order!=='gather'||u.foodRole===true||(team===0&&g.state.laborPolicy==='food'||urgent)&&u.job!=='food'||team===0&&(g.state.laborPolicy==='food'||urgent)&&forageFoodGatherer(u))&&(!atCache(g,u)||automaticFoodSearch(u))&&
  drops.some(d=>supplyApproach(g,u,d))&&eligible.some(b=>g.interactionSpot(u,b)));
 return !!carrier&&sendForInputs(g,carrier,cerealPickupReason);
}

/** One stable instruction for the most urgent processing backlog. The alert
 * disappears as the stock clears, while ordinary progress stays in the ledger. */
export function harvestBacklogAlert(g:Game){
 const t=g.tribe(0),items=t.items;
 const sheaves=items?.grainSheaves??0,rough=items?.roughGrain??0;
 const flour=items?.flour??0,grain=t.foodLots?.grain?foodInventory(t).grain:0;
 const thresh=sheaves>=CEREAL_RULES.rawBatch,winnow=rough>=CEREAL_RULES.roughBatch;
 const grind=grain>=PRODUCTION_RECIPES.grindGrainStation.grain,bake=flour>=(PRODUCTION_RECIPES.bakeBreadOven.inputs.flour??4);
 if(!thresh&&!winnow&&!grind&&!bake)return null;
 const recentRisk=storedCerealKinds.some(kind=>(items?.[kind]??0)>0&&t.itemFreshness?.[kind]!==undefined&&
  g.state.time-t.itemFreshness[kind]!>=CEREAL_STORAGE_RULES[kind].coveredGraceSeconds-CEREAL_STORAGE_RULES.spoilageWarningLeadSeconds);
 const exposed=(thresh||winnow)&&exposedHarvestUnits(g,0)>=CEREAL_RULES.rawBatch;
 if(!recentRisk&&!exposed&&sheaves<32&&rough<24&&reserveSeconds(g)>=CEREAL_STORAGE_RULES.urgentReserveSeconds)return null;
 const sites=g.state.buildings.filter(b=>b.team===0&&g.finished(b));
 const has=(kind:Building['type'])=>sites.some(b=>b.type===kind);
 const hearth=has('hearth');
 const hand=hearth;
 const oven=has('oven');
 const projects=g.state.production?.projects.filter(p=>p.team===0&&p.phase!=='complete'&&p.phase!=='lost')??[];
 const prefix=recentRisk||exposed?'Harvest at risk':'Harvest backlog';
 const alert=(action:string)=>`${prefix} · ${action}`;
 let recipes:readonly ProductionRecipe[];
 if(bake){
  if(!oven&&!hand)return alert('finish a bread oven to bake the stored flour');
  recipes=breadRecipes;
 }else if(grind){
  if(!oven&&!hand&&!hearth)return alert('finish a cooking hearth or bread oven');
  if(!has('grindingStone')&&!has('watermill')&&!has('windmill')&&!hand&&!hearth)return alert('finish a grinding stone or cook grain at a hearth');
  recipes=[...grindingRecipes,'cookPorridge'];
 }else{
  if(!has('threshingFloor')&&!hand)return alert('finish a threshing floor to start processing');
  if(winnow&&cerealWeatherIssue(g,'winnowCerealFloor'))return alert('winnowing resumes in dry weather');
  recipes=winnow?['winnowCerealHand','winnowCerealFloor','winnowCerealFloorDouble','winnowCerealFloorBulk']:['threshCerealHand','threshCerealFloor','threshCerealFloorDouble','threshCerealFloorBulk'];
 }
 const grainProjects=projects.filter(p=>recipes.includes(p.recipe));
 if(grainProjects.some(p=>!p.blockedReason&&p.actorId!==null&&p.phase!=='paused'&&p.phase!=='stored'))return recentRisk||exposed?alert('processing underway · check storage and workplace capacity'):null;
 if(grainProjects.some(p=>p.phase==='paused'||p.phase==='stored'))return alert('resume a paused grain batch at its workplace');
 if(bake||grind){
  const meal=grind&&hearth?PRODUCTION_RECIPES.cookPorridge:PRODUCTION_RECIPES.bakeBreadOven;
  if((t.survival?.waterLiters??0)<meal.water)return alert('collect drinking water for grain meals');
  if(!productionFuelAvailable(g,0,'cookPorridge',meal.wood))return alert('gather firewood or use delivered cereal residues for meals');
 }
 return alert('keep a worker and a clear route available');
}

const mealClocks=new WeakMap<object,Map<number,number>>();
/** Each people's kitchens have their own clock. */
const mealReviews={next:(g:Game,team:number)=>mealClocks.get(g.state)?.get(team),set:(g:Game,team:number,at:number)=>{let m=mealClocks.get(g.state);if(!m)mealClocks.set(g.state,m=new Map());m.set(team,at);}};
const meatRecipes: ProductionRecipe[] = ['cookMeatBulk', 'cookMeat', 'smokeMeat'];
const fishRecipes: ProductionRecipe[] = ['cookFishBulk', 'cookFish', 'smokeFish', 'airDryFish', 'manualSmokeFish'];
export const breadRecipes: ProductionRecipe[] = ['bakeBreadBulk','bakeBreadDouble','bakeBreadOven', 'bakeBread'];
export const grindingRecipes: ProductionRecipe[] = ['grindGrainWatermill','grindGrainWindmill','grindGrainBulk','grindGrainDouble','grindGrainStation', 'grindGrain'];

/** Dispatch one existing paid recipe after a delivery or during the normal review. */
/** Auto work (the player opted in): fresh fish, raw meat and grain feed a player village only once cooked; raw they are a 10%
 * emergency ration that makes people ill. The first play-test tour's Auto-work village filled its stores with ~300 fresh fish, had no
 * hearth, and starved in its first winter with "food" in store. With such food in store and no hearth at all (not even a plan), Auto
 * work plans one cooking hearth beside the hall, as a rival plans its kitchen; materials and labour follow the normal construction path. */
export const AUTO_HEARTH_RULES={rawFoodUnits:8,reviewSeconds:20,peoplePerHearth:5,maximumHearths:3,backlogPerHearth:24} as const;
const hearthReviews=new WeakMap<Game['state'],number>();
export function uncookedFoodUnits(g:Game,team=0){const t=g.tribe(team);if(!t)return 0;const lots=foodInventory(t);return (lots.fish||0)+(lots.grain||0)+(t.items?.rawMeat||0)+(t.items?.roughGrain||0)+(t.items?.grainSheaves||0)+(t.items?.flour||0);}
/** A grain backlog is a mill/oven problem once a real bread chain exists;
 * only fish and meat then request more hearths. Pulses and roots are edible
 * directly and never require a new kitchen. */
export function hearthBacklog(g:Game,team=0){
 const t=g.tribe(team);if(!t)return 0;const lots=foodInventory(t);
 const sites=g.state.buildings.filter(b=>b.team===team&&b.hp>0);
 const breadChain=sites.some(b=>b.type==='oven')&&sites.some(b=>['grindingStone','windmill','watermill'].includes(b.type));
 return lots.fish+(t.items?.rawMeat??0)+(breadChain?0:lots.grain+(t.items?.roughGrain??0)+(t.items?.grainSheaves??0));
}
/** FAM9: true when an extra hearth (count at or past the floor) should wait: urgent reserve and a finished hearth with a free cook slot. */
export function holdExtraHearths(g:Game,count:number,pop:number,team=0){
 if(!FAM9_RULES.holdHearthsWhenUrgent||!sharedAuto(g,team))return false;
 if(count<Math.max(2,1+Math.floor(pop/10))||reserveSeconds(g,team)>=FAM9_HOLD_RESERVE)return false;
 return g.state.buildings.some(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b)&&occupiedProductionSlots(g,b)<productionSlots(b));
}
export function planPlayerCookingHearth(g:Game){
 if(!autoMayStartBuilding(g,0)&&(g.state.fullAutonomy||reserveSeconds(g,0)>=STEADY_STATE_FOOD_FLOOR))return false;
 // MAN2 / BT9-6: with Auto off, shared-routes worlds still plan the cooking hearth: a manual village sat at 19-20 people for 1400 s beside 1000+ raw fish on three hearths.
 const flow=g.state.worldOptions?.flowFieldVersion===1;
 if(g.state.autoWorkEnabled===false&&!flow||g.state.ended||!g.tribe(0)?.alive)return false;
 if((hearthReviews.get(g.state)??-Infinity)>g.state.time)return false;hearthReviews.set(g.state,g.state.time+AUTO_HEARTH_RULES.reviewSeconds);
 const R=AUTO_HEARTH_RULES,mine=g.state.buildings.filter(b=>b.team===0&&b.hp>0),hearths=mine.filter(b=>b.type==='hearth');
 // One cook per hearth slot: a growing village with a backlog of uncooked food gets another hearth, one at a time, up to a few.
 if(hearths.some(b=>!g.finished(b)||b.plannedCost))return false;
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner).length,raw0=hearthBacklog(g,0),want=flow?Math.min(4+Math.floor(raw0/(FAM6_RULES.cookSlots?100:300)),Math.max(Math.min(R.maximumHearths,Math.max(1,Math.ceil(people/R.peoplePerHearth))),1+Math.floor(people/6)+Math.floor(raw0/(FAM6_RULES.cookSlots?100:200)))):Math.min(R.maximumHearths,Math.max(1,Math.ceil(people/R.peoplePerHearth)));
 // HOUSE2 (BT13-2): the raw-food term (4 + raw/300 and raw/200) had no ceiling: 50 people with a big raw stock got 12 hearths and packed the ring so no hut site was left. A cook can only keep one hearth, so a shared-routes village keeps at most 1+people/10 hearths (BT15-6: the old minimum of 2 put a second hearth at pop 5-6).
 if(flow&&hearths.length>=(g.state.autoWorkEnabled===true?autoHearthCap(people,raw0,FAM6_RULES.cookSlots):1+Math.floor(people/10)))return false;
 if(hearths.length>=want)return false;
 if(flow&&holdExtraHearths(g,hearths.length,people))return false;
 const hall=mine.find(b=>b.type==='townhall'&&g.finished(b))??(flow?g.campOf(0):undefined);if(!hall)return false;
 if(raw0<(hearths.length?R.backlogPerHearth*hearths.length:R.rawFoodUnits))return false;
 let point:{x:number;z:number}|null=null;
 // COOK2: with a big raw backlog (Auto, shared routes) the new hearth stands beside the finished storehouse farthest from the existing hearths, so cooks' carrying trips are short.
 if(flow&&g.state.autoWorkEnabled===true&&raw0>=COOK_RULES.nearStoreRaw){
  const stores=mine.filter(b=>b.type==='warehouse'&&g.finished(b)),hs=hearths.filter(b=>g.finished(b)),far=(w:Building)=>hs.length?Math.min(...hs.map(h=>Math.hypot(h.x-w.x,h.z-w.z))):0;
  const best=stores.sort((a,b)=>far(b)-far(a)||a.id-b.id)[0];
  if(best)for(let r=6;r<=22&&!point;r+=3)for(let k=0;k<16;k++){const a=k/16*Math.PI*2,x=best.x+Math.cos(a)*r,z=best.z+Math.sin(a)*r;if(g.placementIssue('hearth',x,z,0)===null&&!(g.state.mind&&mindReserved(g,0,x,z,'hearth'))){point={x,z};break;}}
 }
 for(let r=7;r<=40&&!point;r+=3)for(let k=0;k<16;k++){const a=k/16*Math.PI*2,x=hall.x+Math.cos(a)*r,z=hall.z+Math.sin(a)*r;if(g.placementIssue('hearth',x,z,0)===null&&!(g.state.mind&&mindReserved(g,0,x,z,'hearth'))){point={x,z};break;}}
 if(!point||!g.placeBuilding('hearth',point.x,point.z,0))return false;
 if(mine.length===g.state.buildings.filter(b=>b.team===0&&b.hp>0).length)return false;
 g.banner(g.state.autoWorkEnabled===false?'Raw fish and grain are piling up: another cooking hearth was planned. Keep a cook at each hearth.':'Auto work planned a cooking hearth: fresh fish and grain must be cooked to feed people',4);
 return true;
}
// A full council should staff its kitchens before hunger accumulates. Only
// move free workers and reserve real ingredients through the production API.
const COUNCIL_MEALS={reserveSeconds:120,startsPerReview:3,refillSeconds:.25,retrySeconds:1} as const;
export function councilNeedsMeals(g:Game,team=0){
 if(!manageKitchens(g,team))return false;
 const t=g.tribe(team);
 return !!t?.alive&&((t.foodLots?.fish??0)>=4||(t.items?.rawMeat??0)>=4||(t.items?.flour??0)>=4||(t.foodLots?.grain??0)>=4)
  &&reserveSeconds(g,team)<COUNCIL_MEALS.reserveSeconds;
}
function emptyFoodPriority(g:Game,team=0){
 return team===0&&g.state.laborPolicy==='food'&&reserveSeconds(g,team)<=0;
}
export function reviewAutomaticFoodProcessing(g:Game, team: number, eventActorId?: number) {
 // one kitchen for every people: the same cooks, stoves and queue (autoScope.sharedAuto)
 const own=team===0||sharedAuto(g,team);
 if(team===0){simplifyCerealStock(g,0);autoUnloadCarriers(g,0);servePendingGrainRequests(g);if(eventActorId===undefined)planPlayerCookingHearth(g);}
 // Give seasonal crews their own review even when a busy kitchen succeeds.
 const fieldDispatched=own&&eventActorId===undefined&&reviewSeasonalFields(g,team);
 // Ready meals take the next free hands and kitchen slots before restoring
 // slower upstream work. Existing paid batches retain every input and actor.
 const council=own&&councilNeedsMeals(g,team);
 const priority=team===0&&emptyFoodPriority(g,team);
 if(own&&(priority||council||urgentFoodResponse(g,undefined,team))&&urgentReadyMealInputs(g,team)){
  // Reserve all currently usable urgent kitchen batches before this same
  // simulation step consumes emergency raw rations. Only follow-up admissions
  // bypass the normal review timer, and the shared worker cap bounds the loop.
  let dispatched=false;
  const prior=mealReviews.next(g,team);
  const due=eventActorId!==undefined||prior===undefined||prior<=g.state.time;
  // Starting a batch changes the occupied places, not the number of adults.
  // Share only the workforce ceiling within this review. Every new delivery
  // counts again, including changes to militia or residents in the same step.
  const workerLimit=mealWorkerLimit(g,team);
  const limit=due?Math.min(workerLimit,council?(eventActorId===undefined?COUNCIL_MEALS.startsPerReview:1):6):0;
  for(let i=0;i<limit;i++){
   if(!reviewPlayerMeals(g,i===0?eventActorId:undefined,i>0,workerLimit,team))break;
   dispatched=true;
  }
  if((priority||council)&&due&&eventActorId===undefined){
   mealReviews.set(g,team,g.state.time+(dispatched?COUNCIL_MEALS.refillSeconds:COUNCIL_MEALS.retrySeconds));
  }
  if(dispatched)return true;
  if(reviewInterruptedFoodProcessing(g,team,eventActorId,activeFoodWorkers(g,team)<workerLimit))return true;
  // A full kitchen must not freeze separate threshing floors. Keep their
  // independent workforce bound, and reserve hearths for the waiting meals.
  if(reviewCerealProcessing(g,team,eventActorId,true))return true;
  return fieldDispatched;
 }
 if (reviewInterruptedFoodProcessing(g,team,eventActorId)) return true;
 if(own&&reviewPlayerMeals(g,eventActorId,undefined,undefined,team)){if(eventActorId===undefined)for(let i=0;i<3;i++){if(!reviewPlayerMeals(g,undefined,true,undefined,team))break;}return true;}
 if (reviewCerealProcessing(g, team, eventActorId)) return true;
 return fieldDispatched;
}

function mealWorkerLimit(g:Game,team=0){const adults=g.state.units.filter(u=>u.team===team&&u.hp>0&&u.type==='worker'&&!u.militia&&!u.prisoner&&!isDependent(g,u)).length;return Math.min(CEREAL_RULES.maximumAutomaticMealJobs,Math.max(1,Math.ceil(adults<=24?adults/CEREAL_RULES.adultsPerAutomaticMealJob:8+(adults-24)/8)));}
function activeFoodWorkers(g:Game,team=0){return(g.state.production?.projects||[]).filter(p=>p.team===team&&p.actorId!==null&&!['paused','stored','complete','lost'].includes(p.phase)&&
 !isCerealRecipe(p.recipe)&&!['grindingStone','oven'].includes(PRODUCTION_RECIPES[p.recipe].workplace)&&(productionFoodOutput(p)>0||PRODUCTION_RECIPES[p.recipe].grain>0||!!PRODUCTION_RECIPES[p.recipe].outputs.flour)).length;}
/** Pure shared admission policy: payable ready meals have priority over optional wild crafts. */
export function urgentReadyMealInputs(g:Game,team=0){
 if(!urgentFoodResponse(g,undefined,team)&&!councilNeedsMeals(g,team)&&!emptyFoodPriority(g,team))return false;
 const t=g.tribe(team),food=foodInventory(t);
 return (['cookFishBulk','cookMeatBulk','cookFish','cookMeat','cookPorridge',...breadRecipes,'smokeFish','smokeMeat']as ProductionRecipe[]).some(recipe=>{
  const r=PRODUCTION_RECIPES[recipe];return productionFuelAvailable(g,team,recipe,r.wood)&&(t.survival?.waterLiters??0)>=r.water&&food.grain>=r.grain&&
   Object.entries(r.foodInputs).every(([kind,n])=>(food[kind as keyof typeof food]||0)>=(n||0))&&Object.entries(r.inputs).every(([kind,n])=>((t.items as Record<string,number>|undefined)?.[kind]||0)>=(n||0))&&
   g.state.buildings.some(b=>b.team===team&&g.finished(b)&&!b.plannedCost&&b.type===r.workplace&&!grainBatchIssue(g,team,recipe,b));
 });
}

const recoveryReviews=new WeakMap<Game,{state:Game['state'];teams:Map<number,number>}>();
/** Resume incidental interruptions, never a player's explicit Pause or Unload.
 * Legacy saves used text for every pause, so recognize only known incidental
 * reasons and retain that classification before a failed retry changes it. */
function reviewInterruptedFoodProcessing(g:Game,team:number,eventActorId?:number,allowKitchen=true){
 const projects=g.state.production?.projects;if(!projects?.length)return false;
 let review=recoveryReviews.get(g);if(!review||review.state!==g.state){review={state:g.state,teams:new Map()};recoveryReviews.set(g,review);}
 const due=review.teams.get(team)??-Infinity;if(eventActorId===undefined&&due>g.state.time&&due<=g.state.time+CEREAL_RULES.reviewSeconds)return false;
 // After a raid many already-paid kitchens can lose their makers together.
 // Use the existing emergency admission budget rather than serializing those
 // batches behind a five-second timer. Failed attempts also retry sooner
 // while survivors are leaving shelter; no stock, progress or route is granted.
 const urgent=reserveSeconds(g,team)<COUNCIL_MEALS.reserveSeconds&&
  (team!==0||g.state.autoWorkEnabled===true||g.state.laborPolicy==='food'||g.state.advisors?.food==='auto');
 const limit=urgent&&eventActorId===undefined?COUNCIL_MEALS.startsPerReview:1;
 let resumed=0,waiting=false;
 for(const p of projects){
  if(p.team!==team||!['paused','stored'].includes(p.phase)||p.pauseCause==='manual'||!allowKitchen&&!isCerealRecipe(p.recipe)&&!['grindingStone','oven'].includes(PRODUCTION_RECIPES[p.recipe].workplace))continue;
  const spec=PRODUCTION_RECIPES[p.recipe];
  if(!isCerealRecipe(p.recipe)&&!spec.grain&&!productionFoodOutput(p)&&!spec.outputs.flour)continue;
  if(!interruptedProduction(p))continue;
  waiting=true;p.pauseCause='interrupted';
  if(p.actorId===null)for(const maker of p.practiceWorkers||[]){
   const u=g.state.units.find(u=>u.id===maker.id&&u.team===team);
   // Older releases removed the project link but left the maker locked. Only
   // repair a recorded former maker with no new job or stationed order.
   if(!u||!u.jobLock||u.productionProjectId!==undefined||u.job||u.node||u.target||u.stationOnArrival||!['idle','hold'].includes(u.order))continue;
   u.jobLock=false;if(!free(g,u)){u.jobLock=true;continue;}
   u.workReason='Available again after an interrupted paid food batch';
  }
  if(p.resumePhase==='curing'){
   if(resumeProduction(g,p.id)&&++resumed>=limit)break;
   continue;
  }
  // Keep the same player kitchen workforce limit during emergency refills;
  // a retained carrier already owns their paid load, not another worker slot.
  if(urgent&&(team===0||sharedAuto(g,team))&&p.actorId===null&&!isCerealRecipe(p.recipe)&&
     !['grindingStone','oven'].includes(spec.workplace)&&activeFoodWorkers(g,team)>=mealWorkerLimit(g,team))continue;
  const workers=g.state.units.filter(u=>u.team===team&&(eventActorId===undefined||u.id===eventActorId)&&
   (p.actorId===null||p.actorId===u.id)&&free(g,u,p.id));
  for(const u of workers)if(resumeProduction(g,p.id,u.id)){resumed++;break;}
  if(resumed>=limit)break;
 }
 // A carrier arriving at a cache gets one opportunity. Its event must not
 // continually postpone or consume the ordinary emergency recovery review.
 if(!urgent||eventActorId===undefined)review.teams.set(team,g.state.time+(urgent&&waiting?
  (resumed?COUNCIL_MEALS.refillSeconds:COUNCIL_MEALS.retrySeconds):CEREAL_RULES.reviewSeconds));
 return resumed>0;
}

const harvestReviews=new WeakMap<object,Map<number,{phase:number;next:number}>>();
/** Hand-seconds to cut and carry in one unit of food (measured over 32 watched worlds: 2 to 4), and the most of a town that reaps at once. */
export const REAPING={secondsPerFood:6,most:.8} as const;
/** Seasonal crew allocation is independent of the cooking queue. Workers
 * with explicit orders, paid work, cargo and journeys are never reassigned. */
export function reviewSeasonalFields(g:Game,team=0){
 const {phase,remaining:season}=calendar(g),remaining=phase===3?season-seasonSecondsOf(g.state)*(1-LATE_SHEAVES.share):season;
 // farmAvailable distinguishes late sowing from care of a crop already in
 // the ground. Do not shut down every summer row at the sowing deadline.
 if(g.state.ended||phase===3&&remaining<=0)return false;
 const looks=harvestReviews.get(g.state)??new Map<number,{phase:number;next:number}>();harvestReviews.set(g.state,looks);
 const previous=looks.get(team);if(previous?.phase===phase&&previous.next>g.state.time)return false;
 looks.set(team,{phase,next:g.state.time+10});
 const s=g.state,st=s.settlements,halls=st?s.buildings.filter(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b)):[];
 const capital=(team===0?halls.find(h=>h.id===st?.capital):undefined)?.id??halls[0]?.id;
 const district=(u:{homeHall?:number;x:number;z:number})=>halls.find(h=>h.id===u.homeHall)?.id??territoryHall(halls,u)?.id;
 const enabled=(id?:number)=>team!==0||(id!==undefined&&id!==capital?localAuto(g,id):s.autoWorkEnabled===true||s.advisors?.food==='auto');
 const emergency=urgentFoodResponse(g,undefined,team);if(emergency&&phase<2)return false;
 // Clearing a plot, clay, bast and a new shed can wait until the bread is in.
 const reap=phase>=2&&sharedAuto(g,team);
 type Crew={id:number|undefined;adults:Unit[];pool:Unit[];fields:Building[];left:number};
 const groups=new Map<number|undefined,Crew>(),occupied=new Map<number,number>(),vacancies=new Map<number,number>();
 for(const u of s.units){
  if(u.team!==team||u.hp<=0||u.type!=='worker'||u.prisoner||u.militia||isDependent(g,u))continue;
  // Count travelling/returning farmers and manual rows too. Even a crew
  // from another district can occupy real row capacity; a loaded farmer
  // is still doing harvest work until they deliver.
  const f=u.node&&'type' in u.node&&u.node.type==='farm'&&fieldCrewMember(g,u,u.node)?u.node:undefined;
  if(f)occupied.set(f.id,(occupied.get(f.id)??0)+1);
  const id=district(u),home=halls.find(h=>h.id===id);if(!enabled(id)||home&&Math.hypot(u.x-home.x,u.z-home.z)>120)continue;
  let q=groups.get(id);if(!q)groups.set(id,q={id,adults:[],pool:[],fields:[],left:0});
  q.adults.push(u);
  if(f){q.left--;continue;}
  // An idle food hand or an unsuccessful automatic search is not an
  // immediate food source. Redirect those hands to ripe rows in a crisis,
  // but keep active fishing/foraging and paid processing on their own work.
  const unproductiveFoodOrder=u.order==='idle'||u.order==='hold'||automaticFoodSearch(u);
  if((free(g,u)||reap&&canWait(g,u))&&!u.jobLock&&!u.selected&&!u.foodRole&&!u.huntOnly&&!u.standingGuard&&!onGuardDuty(g,u)&&u.escortId===undefined&&!u.target&&!u.tradeReservation&&!u.tradeCargoPending&&(!emergency||u.job!=='food'||unproductiveFoodOrder))q.pool.push(u);
 }
 for(const f of s.buildings){
  if(f.team!==team||f.hp<=0||f.type!=='farm'||!g.finished(f)||!farmAvailable(g,f))continue;
  const left=handsOn(g,f)-(occupied.get(f.id)??0);
  const q=groups.get(district(f));if(left<=0||!q)continue;
  vacancies.set(f.id,left);q.fields.push(f);
 }
 const crews=[...groups.values()].filter(q=>{
  // What stands ripe is lost when winter comes, and nothing feeds a hand better: as many reap as it takes to bring it in, up to all who can be spared from the fires and the watch.
  const ripe=phase>=2?s.buildings.reduce((n,f)=>n+(f.team===team&&f.type==='farm'&&f.hp>0&&(f.crop?.remaining??0)>0&&district(f)===q.id?f.crop!.remaining:0),0):0;
  const reapers=ripe*REAPING.secondsPerFood/Math.max(20,remaining),share=phase>=2?Math.max(.38,sharedAuto(g,team)?Math.min(REAPING.most,reapers/Math.max(1,q.adults.length)):0):.32;
  q.left+=Math.max(1,Math.floor(q.adults.length*share));
  q.fields.sort((a,b)=>phase>=2?(b.crop?.remaining??0)-(a.crop?.remaining??0)||(a.id-b.id):(a.crop?.planted??0)-(b.crop?.planted??0)||(a.id-b.id));
  return q.left>0&&q.pool.length>0&&q.fields.length>0;
 }).sort((a,b)=>(a.id??-1)-(b.id??-1));
 // Rotate equally eligible districts rather than have a big capital win
 // every bounded admission. At most five new assignments per review.
 let left=Math.max(5,sharedAuto(g,team)&&phase>=2?Math.ceil(crews.reduce((n,q)=>n+q.adults.length,0)*.2):0),assigned=false,examined=0;
 const shift=crews.length?Math.floor(s.time/10)%crews.length:0;
 while(left>0&&examined<Math.max(16,left*3)&&crews.some(q=>q.left>0&&q.pool.length&&q.fields.length)){
  for(let j=0;j<crews.length&&left>0&&examined<Math.max(16,left*3);j++){
   const q=crews[(j+shift)%crews.length];if(q.left<=0||!q.pool.length||!q.fields.length)continue;
   const f=q.fields.shift()!;examined++;
   const rank=(u:Unit)=>Math.hypot(u.x-f.x,u.z-f.z)+(u.order==='gather'?30:0)+(u.job==='food'?45:0)-(u.profession==='farming'?100:0);
   q.pool.sort((a,b)=>rank(a)-rank(b)||a.id-b.id);
   const i=q.pool.slice(0,8).findIndex(u=>!(u.blockedTask===f.id&&(u.retryWorkAt??0)>s.time)&&!!g.interactionSpot(u,f));if(i<0)continue;
   const [u]=q.pool.splice(i,1);g.interruptMission(u);if(reap&&hasTaskCommitment(u)){q.fields.push(f);continue;}if(reap){delete u.buildOrder;}u.node=f;u.order='gather';u.job='food';u.gatherT=0;
   if(!u.profession)u.profession='farming';
   u.workReason=phase>=2?'Seasonal harvest crew':(f.crop?.planted??0)<1?'Seasonal sowing crew':'Seasonal field care';g.invalidateRoute(u);
   assigned=true;left--;q.left--;
   const open=(vacancies.get(f.id)??0)-1;vacancies.set(f.id,open);
   // Give other fields a first hand, then fill the additional usable rows
   // within the same town budget and bounded global review.
   if(open>0)q.fields.push(f);
  }
 }
 if(assigned)g.workBoard.reset();return assigned;
}


// A cook can tie up a hearth for the whole walk from another town.
// Look for a closer delivery of a full batch. This is a preference for
// this dispatch only, never a reservation or an early deposit of food.
function incomingCooks(g:Game,halls:Building[],worker:Unit,team=0){
 const incoming=new Map<Building,Unit[]>();
 const fish=PRODUCTION_RECIPES.cookFish.foodInputs.fish!;
 const porridge=PRODUCTION_RECIPES.cookPorridge;
 const water=g.tribe(team).survival?.waterLiters??0;
 for(const u of g.state.units){
  if(u.team!==team||u.order!=='return'||u.carryType!=='food'||u.jobLock||u.selected||u.huntOnly||
     u.stuckT>CEREAL_RULES.reviewSeconds)continue;
  if(!(u.carryFood==='fish'&&u.carry>=fish||
       u.carryFood==='grain'&&u.carry>=porridge.grain&&water>=porridge.water))continue;
  if(!workerAuto(g,u.homeHall)||!availableCook(g,u))continue;
  const hall=territoryHall(halls,u);
  if(!hall||!workerAuto(g,hall.id)||Math.hypot(u.x-hall.x,u.z-hall.z)>=Math.hypot(worker.x-hall.x,worker.z-hall.z))continue;
  const crew=incoming.get(hall);
  if(crew)crew.push(u);else incoming.set(hall,[u]);
 }
 return incoming;
}

function reviewPlayerMeals(g:Game, eventActorId?: number, urgentFollowup=false, workerLimit?:number,team=0) {
 const tribe = g.tribe(team);
 if (!tribe?.alive) return false;
 const raw = tribe.items?.rawMeat ?? 0;
 const fish = tribe.foodLots?.fish ?? 0;
 const flour = tribe.items?.flour ?? 0;
 const grain = tribe.foodLots?.grain ?? 0;
 const milk = (tribe.foodLots?.milk ?? 0) >= 8 && (tribe.items?.saltLoaf ?? 0) >= 1;
 if (raw < 4 && fish < 4 && flour < 4 && grain < 4 && !milk) return false;
 const previous=mealReviews.next(g,team);
 if(!urgentFollowup&&eventActorId===undefined&&previous!==undefined&&previous>g.state.time)return false;
 const council=councilNeedsMeals(g,team);
 if(!council||eventActorId===undefined)mealReviews.set(g,team,g.state.time+CEREAL_RULES.reviewSeconds);

 const active = g.state.production?.projects.filter(p => p.team === team && p.phase !== 'complete' && p.phase !== 'lost') ?? [];
 const sites = g.state.buildings.filter(b => b.team === team && b.hp > 0 && !b.plannedCost && g.finished(b));
 const canPay = (recipe: ProductionRecipe) => {
  const spec = PRODUCTION_RECIPES[recipe];
  return !grainBatchIssue(g,team,recipe) && productionFuelAvailable(g,team,recipe,spec.wood) && (tribe.survival?.waterLiters ?? 0) >= spec.water;
 };
 const urgent = reserveSeconds(g,team) < CEREAL_RULES.foodTargetSeconds,flow1=g.state.worldOptions?.flowFieldVersion===1;
 // COOK1: ready reserve under COOK_RULES.starvingReserve (400 s) with a raw backlog waiting (seed 178642132: grain eaten raw at 10% once the ready food ran out): any food hand may be pulled to a hearth, not only fish/cereal/forage gatherers. Auto, shared-routes worlds.
 const starvingWithRaw=flow1&&autoOn(g,team)&&reserveSeconds(g,team)<COOK_RULES.starvingReserve&&uncookedFoodUnits(g,team)>=COOK_RULES.starvingRaw;
 const emergency=council||urgentFoodResponse(g,undefined,team)||emptyFoodPriority(g,team);
 const quickMeals=emergency&&urgentReadyMealInputs(g,team);
 const grainLimit=workerLimit??mealWorkerLimit(g,team);
 const kitchenOpen=!urgent||activeFoodWorkers(g,team)<grainLimit;
 const recipes: ProductionRecipe[] = [];
 if (kitchenOpen && raw >= 4 && (urgent || raw >= 48 || !active.some(p => meatRecipes.includes(p.recipe) || p.recipe === 'manualSmokeMeat' || p.recipe === 'airDryMeat'))) {
  recipes.push(...(urgent ? meatRecipes : ['saltCureMeat', 'smokeMeat', 'cookMeatBulk', 'cookMeat'] as const));
 }
 if (kitchenOpen && fish >= 4 && (urgent || fish >= 48 || !active.some(p => fishRecipes.includes(p.recipe)))) {
  recipes.push(...(urgent ? fishRecipes : ['saltCureFish', 'smokeFish', 'airDryFish', 'cookFishBulk', 'cookFish'] as const));
 }
 if (milk && !urgent && kitchenOpen && !active.some(p => p.recipe === 'saltCheese')) recipes.push('saltCheese');
 const baking = breadRecipes;
 const grinding = grindingRecipes;
 const canBake = baking.some(r => canPay(r) && sites.some(b => b.type === PRODUCTION_RECIPES[r].workplace));
 const cleanGrain=grain>=4&&foodInventory(tribe).grain>=4;
 const canGrind=grinding.some(r=>sites.some(b=>b.type===PRODUCTION_RECIPES[r].workplace));
 const grainJobs=active.filter(p=>breadRecipes.includes(p.recipe)||grindingRecipes.includes(p.recipe)||p.recipe==='cookPorridge');
 const assignedGrainJobs=grainJobs.filter(p=>p.actorId!==null&&p.phase!=='paused'&&PRODUCTION_RECIPES[p.recipe].workplace==='hearth').length;
 const dedicatedOvens=sites.filter(b=>b.type==='oven');
 // Flour is a short working buffer, not the whole grain harvest. Count paid
 // milling outputs too so independent stations cannot each reserve the same
 // apparent shortage. Existing reserved inputs and batches remain untouched.
 const futureFlour=flour+active.reduce((n,p)=>n+(PRODUCTION_RECIPES[p.recipe].outputs.flour||0),0);
 const flourTarget=Math.max(4,foodDemand(g,team)*CEREAL_RULES.flourBufferSeconds/(FOOD_NOURISHMENT.bread??1),
  dedicatedOvens.reduce((n,b)=>n+productionSlots(b),0)*4*CEREAL_RULES.flourBatchesPerOvenSlot);
 if (canBake && flour >= 4) recipes.push(...baking.filter(recipe=>
  flour>=(PRODUCTION_RECIPES[recipe].inputs.flour??0)&&
  (PRODUCTION_RECIPES[recipe].workplace==='oven'||kitchenOpen&&assignedGrainJobs<grainLimit)));
 if(cleanGrain){
  const millReady=sites.some(b=>['grindingStone','watermill','windmill'].includes(b.type));
  // A hearth can hand-grind and bake, but direct cooking is the quicker first meal.
  const hearthOnly=!millReady&&dedicatedOvens.length===0;
  if(kitchenOpen&&assignedGrainJobs<grainLimit&&(emergency||starvingWithRaw||hearthOnly||!canGrind&&!canBake)&&(emergency||starvingWithRaw||!grainJobs.some(p=>p.recipe==='cookPorridge')))recipes.push('cookPorridge');
  // Keep a single working batch at a dedicated mill even when the oven
  // is waiting for fuel. Avoid milling the whole harvest into perishable flour.
  if(canGrind&&(!emergency||canBake||millReady)&&futureFlour<flourTarget)recipes.push(...grinding.filter(recipe=>
   grain>=PRODUCTION_RECIPES[recipe].grain&&
   (['grindingStone','watermill','windmill'].includes(PRODUCTION_RECIPES[recipe].workplace)&&(!quickMeals||dedicatedOvens.length>0)||
    !quickMeals&&canBake&&kitchenOpen&&assignedGrainJobs<grainLimit)));
 }
 if(emergency)recipes.sort((a,b)=>{const x=PRODUCTION_RECIPES[a],y=PRODUCTION_RECIPES[b];
  if(x.workplace===y.workplace&&(['grindingStone','oven'].includes(x.workplace)||x.food>0&&y.food>0&&x.workplace==='hearth'))return (x.workSeconds+x.exposureSeconds)/(x.food||x.outputs.flour||1)-(y.workSeconds+y.exposureSeconds)/(y.food||y.outputs.flour||1);
  return x.workSeconds+x.exposureSeconds-y.workSeconds-y.exposureSeconds;
 });
 // Get one quick serving out before optimizing throughput. Keep bulk runs
 // for staffed council kitchens with enough stock for consecutive large batches.
 const shortQueue=urgent&&!council&&Math.max(raw,fish)<grainLimit*PRODUCTION_RECIPES.cookFishBulk.food
  &&sites.filter(b=>b.type==='hearth').length>=grainLimit&&tribe.wood>=grainLimit;
 if(shortQueue||(urgent&&reserveSeconds(g,team)<=0&&!active.some(p=>p.phase!=='paused'&&productionFoodOutput(p)>0))){
  const quick=fish>=4&&(!council||fish<2*PRODUCTION_RECIPES.cookFishBulk.food)?'cookFish':
   raw>=4&&(!council||raw<2*PRODUCTION_RECIPES.cookMeatBulk.food)?'cookMeat':null;
  if(quick&&recipes.includes(quick)){recipes.splice(recipes.indexOf(quick),1);recipes.unshift(quick);}
 }
 // COOK1: fish (16 s) always sorted ahead of porridge (18 s), so grain was never cooked while any fish waited (seed 178642132: grain 468 -> 1038, porridge 0, all later lost). With the larger raw stock in grain, porridge goes first.
 if(emergency&&flow1&&autoOn(g,team)&&grain>Math.max(fish,raw)&&recipes.includes('cookPorridge')){recipes.splice(recipes.indexOf('cookPorridge'),1);recipes.unshift('cookPorridge');}
 {const slots=recipes.map((r,i)=>stationRank(r)<10?i:-1).filter(i=>i>=0),ordered=slots.map(i=>recipes[i]).sort((a,b)=>stationRank(a)-stationRank(b));slots.forEach((i,k)=>{recipes[i]=ordered[k];});}
 // Preserve oven slots for flour when a long fish backlog could otherwise
 // take every dispatch. Prefer the fastest available recipe at each oven.
 if(council&&canBake&&dedicatedOvens.length)recipes.sort((a,b)=>
  Number(PRODUCTION_RECIPES[b].workplace==='oven')-Number(PRODUCTION_RECIPES[a].workplace==='oven'));
 const payable=recipes.filter(canPay);
 if(!payable.length)return false;
 const occupied=productionSlotSnapshot(g);
 const options = payable.flatMap(recipe => sites
  .filter(site => site.type === PRODUCTION_RECIPES[recipe].workplace&&!grainBatchIssue(g,team,recipe,site)&&!millIssue(g,site)&&(occupied.get(site.id)??0)<productionSlots(site))
  .map(site => ({recipe, site})));
 if (!options.length) return false;
 const workers = g.state.units.filter(u => u.team === team && (eventActorId === undefined || u.id === eventActorId) && free(g, u) &&
  (emergency||!(u.order==='gather'&&u.node&&'type' in u.node&&u.node.type==='farm'&&farmAvailable(g,u.node as Building))) &&
  (u.order !== 'gather' || u.foodRole===true || !urgent || u.job !== 'food'||rawFoodGatherer(u)||((team===0&&g.state.laborPolicy==='food')||urgent)&&forageFoodGatherer(u)||starvingWithRaw));
 // A dedicated oven always gets the flour before hearth bread. Keep the
 // hearth available for porridge, fish and meat. If flour is the only
 // payable meal and the pantry is empty, use spare hearths too.
 if(!workers.length)return false;
 const breadOnly=canBake&&reserveSeconds(g,team)<=0&&!options.some(({recipe})=>
  !breadRecipes.includes(recipe)&&PRODUCTION_RECIPES[recipe].food>0);
 const ovenWorks=recipes.includes('bakeBread')&&dedicatedOvens.some(b=>
  breadOnly?options.some(o=>o.site===b&&breadRecipes.includes(o.recipe))&&workers.some(u=>!!g.interactionSpot(u,b)):
  workers.some(u=>!!g.interactionSpot(u,b))||active.some(p=>p.workplace===b.id));
 // In ordinary Auto the returning worker already stands at supplies.
 // Prefer an equivalent kitchen in the same town before sending food away.
 // Keep the recipe queue and the usual fallback when no local site works.
 let defer:(site:Building)=>boolean=()=>false;
 if(!council&&eventActorId!==undefined&&flow1&&autoOn(g,team)){
  const halls=sites.filter(b=>b.type==='townhall');
  if(halls.length>1){
   const here=territoryHall(halls,workers[0]);
   const local=new Set(options.filter(o=>territoryHall(halls,o.site)===here).map(o=>o.site));
   options.sort((a,b)=>recipes.indexOf(a.recipe)-recipes.indexOf(b.recipe)||
    Number(local.has(b.site))-Number(local.has(a.site)));
   let incoming:ReturnType<typeof incomingCooks>|undefined;
   const decisions=new Map<Building,boolean>();
   defer=site=>{
    if(site.type!=='hearth'||local.has(site))return false;
    const previous=decisions.get(site);
    if(previous!==undefined)return previous;
    if((occupied.get(site.id)??0)+1<productionSlots(site))return false;
    const hall=territoryHall(halls,site);
    if(!hall)return false;
    incoming??=incomingCooks(g,halls,workers[0],team);
    const distance=Math.hypot(workers[0].x-site.x,workers[0].z-site.z);
    const closer=incoming.get(hall)?.some(u=>Math.hypot(u.x-site.x,u.z-site.z)<distance)??false;
    decisions.set(site,closer);
    return closer;
   };
  }
 }
 // The first hearth in building order may be hundreds of metres from a
 // returning cook. Estimate the worker → nearest store → kitchen trip before
 // spending a free person. Keep the recipe preference within a local cluster.
 // Normal production still checks access, real stores, fuel and ownership.
 const trips=new Map<Building,Map<Unit,number>>();
 if(council){
  const stores=supplyDrops(g,team);
  const pickup=workers.map(u=>{
   let nearest=Infinity,drop:{x:number;z:number}=u;
   for(const d of stores){
    const dist=(u.x-d.x)**2+(u.z-d.z)**2;
    if(dist<nearest){nearest=dist;drop=d;}
   }
   return {u,drop,walk:drop===u?0:Math.sqrt(nearest)};
  });
  const zone=new Map<Building,number>();
  for(const {site} of options){
   if(zone.has(site))continue;
   const costs=new Map<Unit,number>();let best=Infinity;
   for(const {u,drop,walk} of pickup){
    const d=walk+Math.hypot(drop.x-site.x,drop.z-site.z);
    costs.set(u,d);best=Math.min(best,d);
   }
   trips.set(site,costs);zone.set(site,Math.floor(best/60));
  }
  options.sort((a,b)=>zone.get(a.site)!-zone.get(b.site)!);
 }
 for (const {recipe, site} of options) {
  if(recipe==='bakeBread'&&ovenWorks)continue;
  // Smoking fish on the same fire would also occupy its last slot.
  if(!breadRecipes.includes(recipe)&&defer(site))continue;
  // Avoid sorting the whole workforce and retrying the same missing
  // ingredients for every adult. A single delivery already checks once.
  if(workers.length>1&&productionInputIssue(g,site,PRODUCTION_RECIPES[recipe]))continue;
  const trip=trips.get(site);
  const rank=(u:Unit)=>{
   const skill=(u.profession==='cooking'?80:0)+Math.min(100,(u.productionSkills?.[recipe]?.successfulBatches??0)*5);
   return trip?trip.get(u)!-Math.min(12,skill*.1):Math.hypot(u.x-site.x,u.z-site.z)-skill;
  };
  const ordered=workers.slice().sort((a,b)=>rank(a)-rank(b));
  for (const worker of ordered) {
   if (!productionIssue(g, recipe, site.id, worker.id)){const ok=beginProduction(g,recipe,site.id,worker.id);if(ok&&!worker.profession)worker.profession='cooking';return ok;}
  }
 }
 // Only an active food pickup reserves this dispatch. Other deliveries
 // can stall independently and may be on another landmass.
 if (eventActorId !== undefined || activePickup(g,team,mealPickupReason)) return false;
 const drops = supplyDrops(g,team);
 const carrier = nearestPickupFirst(workers,drops).find(u => (u.order !== 'gather' || u.foodRole===true || (team===0&&g.state.laborPolicy === 'food' || urgent) && u.job !== 'food'||urgent&&rawFoodGatherer(u)||((team===0&&g.state.laborPolicy==='food')||urgent)&&forageFoodGatherer(u)||starvingWithRaw) && (!atCache(g, u)||automaticFoodSearch(u)) &&
  drops.some(drop => !!supplyApproach(g, u, drop)) &&
  options.some(({site,recipe}) => !(recipe==='bakeBread'&&ovenWorks)&&!!g.interactionSpot(u, site)));
 return !!carrier && sendForInputs(g,carrier,mealPickupReason);
}


/** Lower is better: windmill > watermill > grinding stone > hand grind; oven > hearth.
 * Larger batches at the same station keep their existing order (stable sort). */
const STATION_RANK:Partial<Record<string,number>>={windmill:0,watermill:1,grindingStone:2,oven:2,hearth:5};
export function stationRank(recipe:ProductionRecipe){
 const w=PRODUCTION_RECIPES[recipe]?.workplace;
 if(!breadRecipes.includes(recipe)&&!grindingRecipes.includes(recipe))return 10;
 return STATION_RANK[w]??8;
}

/** Threshing and winnowing are part of the grain chain, not separate stocks.
 * Sheaves and rough grain (including those in old saves) convert to clean grain,
 * straw, chaff and seed grain using the recipe ratios. The legacy item fields
 * stay valid but drain to zero, so old saves keep loading. */
export function simplifyCerealStock(g:Game,team:number){
 // Tests of the retired separate threshing chain set this flag.
 if((globalThis as any).__legacyCereal)return false;
 const t=g.tribe(team);if(!t?.items)return false;
 const sheaves=t.items.grainSheaves||0,rough=t.items.roughGrain||0;
 if(sheaves<=1e-9&&rough<=1e-9)return false;
 const R=CEREAL_RULES;
 const roughFromSheaves=sheaves*R.roughBatch/R.rawBatch,totalRough=rough+roughFromSheaves;
 const clean=totalRough*R.cleanGrainPerBatch/R.roughBatch,seed=clean*R.seedFraction;
 t.items.grainSheaves=0;t.items.roughGrain=0;
 t.items.straw=(t.items.straw||0)+sheaves*R.strawPerBatch/R.rawBatch;
 t.items.chaff=(t.items.chaff||0)+totalRough*R.chaffPerBatch/R.roughBatch;
 t.seeds=(t.seeds||0)+seed;
 const m=g.state.cerealProcessing;if(m)m.cleanedGrain+=clean;
 receiveFood(g,team,clean-seed,'grain','production');
 capByproductStock(g,team);
 return true;
}

/** Carriers holding paid inputs or finished goods unload at the cache on their
 * own; the player never has to press "Unload batch at cache". */
export function autoUnloadCarriers(g:Game,team:number){
 let any=false;
 for(const p of g.state.production?.projects||[]){
  if(p.team!==team||p.actorId===null||p.pauseCause==='manual')continue;
  const paused=p.phase==='paused';
  const phase=paused?p.resumePhase:p.phase;
  if(!paused||!['carrying','unloading','returning'].includes(phase))continue;
  const ok=unloadProductionProject(g,p.id);
  // Keep the batch eligible for automatic resumption after it is parked.
  p.pauseCause='interrupted';
  any=any||ok;
 }
 return any;
}

/** Non-persisted queue of clicked recipes waiting on earlier chain steps. */
const pending=new WeakMap<Game,{state:Game['state'];list:{recipe:ProductionRecipe;site:number}[]}>();
export const isGrainChainRecipe=(r:string)=>breadRecipes.includes(r as ProductionRecipe)||grindingRecipes.includes(r as ProductionRecipe);
export function pendingGrainRequests(g:Game){const c=pending.get(g);return c&&c.state===g.state?c.list:[];}
function bestGrind(g:Game,grain:number){
 const sites=g.state.buildings.filter(b=>b.team===0&&b.hp>0&&g.finished(b)&&!b.plannedCost);
 const occupied=productionSlotSnapshot(g);
 return grindingRecipes.slice().sort((a,b)=>stationRank(a)-stationRank(b)).flatMap(recipe=>sites.filter(b=>b.type===PRODUCTION_RECIPES[recipe].workplace&&!millIssue(g,b)&&(occupied.get(b.id)??0)<productionSlots(b)).map(site=>({recipe,site})))
  .find(o=>grain+1e-9>=PRODUCTION_RECIPES[o.recipe].grain);
}
/** Always-clickable recipe request: start it if it can run, otherwise run the
 * earlier step that is possible now and keep the request queued for the rest. */
export function requestGrainRecipe(g:Game,recipe:ProductionRecipe,siteId:number){
 simplifyCerealStock(g,0);
 if(!productionIssue(g,recipe,siteId))return beginProduction(g,recipe,siteId)?'started':'blocked';
 let c=pending.get(g);if(!c||c.state!==g.state){c={state:g.state,list:[]};pending.set(g,c);}
 if(!c.list.some(r=>r.recipe===recipe&&r.site===siteId))c.list.push({recipe,site:siteId});
 const spec=PRODUCTION_RECIPES[recipe];
 if(breadRecipes.includes(recipe)&&(g.tribe(0).items?.flour||0)<(spec.inputs.flour||0)){
  const o=bestGrind(g,foodInventory(g.tribe(0)).grain);
  if(o&&!productionIssue(g,o.recipe,o.site.id)&&beginProduction(g,o.recipe,o.site.id)){g.banner('Queued: grinding first, then baking',4);return 'queued';}
 }
 g.banner('Queued: waiting for earlier steps (harvested grain, then flour); it starts automatically',5);
 return 'queued';
}
function servePendingGrainRequests(g:Game){
 const c=pending.get(g);if(!c||c.state!==g.state||!c.list.length)return;
 for(const r of c.list.slice()){
  const b=g.state.buildings.find(b=>b.id===r.site&&b.hp>0&&g.finished(b));
  if(!b){c.list.splice(c.list.indexOf(r),1);continue;}
  if(!productionIssue(g,r.recipe,r.site)){if(beginProduction(g,r.recipe,r.site))c.list.splice(c.list.indexOf(r),1);continue;}
  if(breadRecipes.includes(r.recipe)){
   const o=bestGrind(g,foodInventory(g.tribe(0)).grain);
   if(o&&(g.tribe(0).items?.flour||0)<(PRODUCTION_RECIPES[r.recipe].inputs.flour||0)&&!(g.state.production?.projects||[]).some(p=>p.team===0&&grindingRecipes.includes(p.recipe)&&!['complete','lost'].includes(p.phase))&&!productionIssue(g,o.recipe,o.site.id))beginProduction(g,o.recipe,o.site.id);
  }
 }
}
