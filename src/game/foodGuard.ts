import {larderOf,cookingOnly} from './autoWorth';
import type {Game} from './sim';
import type {Unit} from './types';
import {isDependent,reserveSeconds} from './settlement';
import {growthTips} from './growthTip';
import {releaseTreeWorker} from './workAllocation';
import {releaseConstructionWorker} from './constructionOwnership';
import {FAM5_SAFEGUARDS} from './foodSafeguards';
import {fuelStarved,FUEL_STARVED_RULES,timberFirst,logsGone} from './autoLabour';
import {cookingWoodShort} from './foodPlan';
import {hasTaskCommitment} from './workCommitments';
import {onGuardDuty} from './guardDuty';
import {workerAuto,localTownFoodEmergency} from './settlements/localPolicy';
import {autoOn,sharedAuto} from './autoScope';
import {governsItself} from './warLead';
import {rivalMealFuelShort} from './rivalGrowth';

/** Starvation guard. Runtime-only: it is recomputed from live state every few
 * game seconds, so nothing here is saved or needs persistence validation. */
export const FOOD_GUARD_RULES={engageSeconds:600,releaseSeconds:900,workerShare:.4,/** a self-run people that does not yet live from its fields gathers from the first day, not when the bags it came with run low */wild:{engageSeconds:1700,releaseSeconds:2200,workerShare:.4},/** BT13-1: shared-routes Auto villages with under this many seconds of ready food hold this share of free hands to food work (building, timber and stone wait) */starvingShare:.20,emergencySeconds:15,emergencyShare:1,recomputeSeconds:3} as const;
/** FAM5 (c): collapse guard. Shared-routes Auto worlds: when the larder is empty and the village is shrinking, every adult takes food work (building, timber, stone and far trips stop) until about two minutes of food are back. Runtime-only; recomputed from live state. */
export const COLLAPSE_GUARD_RULES={foodBelow:1,fallWindowSeconds:240,releaseSeconds:120} as const;
export const collapseGuardRules=(g:Game,team=0)=>sharedAuto(g,team)&&FAM5_SAFEGUARDS.collapse;
/** One record for each people, so a famine in one village never sends another's hands to the fields. */
const perTeam=<T,>()=>{const all=new WeakMap<Game,Map<number,T>>();return{get:(g:Game,team:number)=>all.get(g)?.get(team),set:(g:Game,team:number,v:T)=>{let m=all.get(g);if(!m)all.set(g,m=new Map());m.set(team,v);},clear:(g:Game)=>{all.delete(g);}};};
const popPeaks=perTeam<{state:Game['state'];samples:{t:number;n:number}[]}>();
function popFalling(g:Game,team:number){
  let r=popPeaks.get(g,team);if(!r||r.state!==g.state){r={state:g.state,samples:[]};popPeaks.set(g,team,r);}
  const n=g.state.units.filter(u=>u.team===team&&u.hp>0).length,t=g.state.time;
  if(!r.samples.length||t-r.samples[r.samples.length-1].t>=5||t<r.samples[r.samples.length-1].t)r.samples.push({t,n});
  while(r.samples.length&&r.samples[0].t<t-COLLAPSE_GUARD_RULES.fallWindowSeconds)r.samples.shift();
  return r.samples.some(x=>x.n>n);
}
type Cache={state:Game['state'];at:number;active:boolean;held:Set<number>;blocked:string[];collapse:boolean;urgent:boolean;fuel:Set<number>};
const caches=perTeam<Cache>();

/** Away on the ruler's business: not hands the larder can call on. */
const onErrand=(u:Unit)=>!!(u.societyMissionId||u.coastalVoyageId||u.coastalCommissionId||u.visit||u.trade||u.foundingJourney||u.tributeJourney||u.escortId!==undefined);
const civilian=(g:Game,u:Unit,team=0)=>u.team===team&&(team===0||!onErrand(u))&&u.hp>0&&!u.standingGuard&&(u.type==='worker'&&!u.militia||u.militia&&(u.huntOnly||u.order==='hold'||u.order==='idle')&&!onGuardDuty(g,u))&&!u.prisoner&&!isDependent(g,u)&&!u.boat&&!u.emergency&&!u.expedition&&!u.envoy&&!u.scout&&!u.scoutProvisions&&!u.seaExplorationId&&!u.recalled&&!(u.order==='explore'&&!u.searchJob);
/** Already doing food work (field, forage, fish, hunt, search, food-role kitchen hand). */
const doingFood=(u:Unit)=>u.foodRole===true||u.order==='gather'&&u.job==='food'||u.order==='explore'&&(u.searchJob==='food'||u.searchJob==='hunt')||u.huntOnly===true&&u.order!=='idle';
const committed=(u:Unit)=>u.productionProjectId!==undefined||u.buildOrder!==undefined||u.carry>0||u.order==='build'||u.order==='trade';

function compute(g:Game,team:number):Cache{
  const prior=caches.get(g,team),wasActive=prior?.state===g.state?prior.active:false;
  const reserve=reserveSeconds(g,team);
  const enabled=team===0?g.state.starvationAlarm!==false:sharedAuto(g,team);
  // Count dependents too. A child losing health is a real demand for meals.
  let residents=0,starving=0;
  for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner&&u.type!=='leader'){
    residents++;if((u.hunger??0)>=60)starving++;
  }
  const widespread=starving>0&&starving>=residents*FOOD_GUARD_RULES.starvingShare;
  const rule=governsItself(g.state,team)&&sharedAuto(g,team)&&!timberFirst(g,team)&&g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b)).length*5<residents?FOOD_GUARD_RULES.wild:FOOD_GUARD_RULES;
  const active=enabled&&(widespread||!(governsItself(g.state,team)&&logsGone(g,team))&&(wasActive?reserve<rule.releaseSeconds:reserve<rule.engageSeconds));
  const held=new Set<number>(),fuel=new Set<number>();
  const focus=team===0&&g.state.laborPolicy==='food';
  const endangered=g.state.units.some(u=>civilian(g,u,team)&&(u.hunger??0)>=45);
  // Hunger is a saved cumulative meal deficit: 60 seconds is when HP damage starts.
  const urgent=enabled&&(focus||autoOn(g,team))&&(widespread||(reserve<FOOD_GUARD_RULES.emergencySeconds&&endangered)||prior?.state===g.state&&prior.urgent&&(sharedAuto(g,team)?reserve<60&&!(reserve>=30&&larderOf(g,team).trend>=0):reserve<120));
  const blocked:string[]=[];
  let collapse=urgent&&widespread;
  if(!collapse&&enabled&&collapseGuardRules(g,team)){
    const falling=popFalling(g,team),food=g.tribe(team).food;
    collapse=prior?.state===g.state&&prior.collapse?reserve<COLLAPSE_GUARD_RULES.releaseSeconds:food<COLLAPSE_GUARD_RULES.foodBelow&&falling&&endangered;
  }
  const civ=g.state.units.filter(u=>civilian(g,u,team)&&(team!==0||localTownFoodEmergency(g,u.homeHall)!==false));
  for(const u of civ){
    const r=u.workReason||'';
    if(/route blocked|cannot reach|no reachable|unreachable/i.test(r)&&(u.job==='food'||u.huntOnly||/hunt|food|catch|forag|fish|field/i.test(r)))blocked.push(r);
  }
  if((active||collapse)&&civ.length){
    const emergency=urgent;
    // Even in want a few keep at the work that ends it (a store, a kitchen, a warm roof), unless many are already starving or the last bowl is empty.
    const wayOut=sharedAuto(g,team)&&!widespread&&reserve>=5&&civ.length>=6?1-1/8:1;
    // Plenty in the house, but raw: hold the cooks, not a crowd of gatherers who can bring nothing sooner.
    const kitchen=sharedAuto(g,team)&&cookingOnly(g,team)?Math.ceil(larderOf(g,team).cooks*1.25):Infinity;
    const need=kitchen<Infinity?Math.min(civ.length,kitchen):collapse?civ.length:Math.ceil(civ.length*(emergency?FOOD_GUARD_RULES.emergencyShare*wayOut:FOOD_GUARD_RULES.workerShare));
    const out=new Set(civ.filter(u=>!doingFood(u)&&isExcused(g,u)).map(u=>u.id));
    for(const u of civ)if(doingFood(u))held.add(u.id);
    if(held.size<need){
      const rest=civ.filter(u=>!held.has(u.id)&&!out.has(u.id)).sort((a,b)=>Number(committed(a))-Number(committed(b))||a.id-b.id);
      for(const u of rest){if(held.size>=need)break;held.add(u.id);}
    }
  }
  // AUTO6: with the logs out and plenty of (raw) food in store, the guard lets a bounded crew go and cut (see fuelStarved); the wood crew bonus then draws them
  if(active&&(fuelStarved(g,team)||cookingWoodShort(g,team)||rivalMealFuelShort(g,team))){
    // A small fuel crew prevents a raw-food/cooking deadlock. Prefer people already cutting.
    const crew=civ.filter(u=>!u.militia&&!u.jobLock&&!committed(u)&&!hasTaskCommitment(u)&&!onGuardDuty(g,u)).sort((a,b)=>Number(b.job==='wood')-Number(a.job==='wood')||a.id-b.id);
    const limit=Math.max(1,Math.ceil(civ.length*FUEL_STARVED_RULES.crewShare));
    for(const u of crew.slice(0,limit)){held.delete(u.id);fuel.add(u.id);}
  }
  const next={state:g.state,at:g.state.time,active:active||collapse,held,blocked,collapse,urgent,fuel};caches.set(g,team,next);return next;
}
function cache(g:Game,team=0){
  const c=caches.get(g,team);
  return c&&c.state===g.state&&g.state.time>=c.at&&g.state.time-c.at<FOOD_GUARD_RULES.recomputeSeconds?c:compute(g,team);
}
/** PERF2: true while the cached verdict is still inside its window, i.e. a read now would not recompute it. */
export const foodGuardFresh=(g:Game,team=0)=>{const c=caches.get(g,team);return !!c&&c.state===g.state&&g.state.time>=c.at&&g.state.time-c.at<FOOD_GUARD_RULES.recomputeSeconds;};
export const collapseGuardActive=(g:Game,team=0)=>cache(g,team).collapse;
export const urgentFoodResponse=(g:Game,u?:Unit,team=u?.team??0)=>u&&team===0?(localTownFoodEmergency(g,u.homeHall)??cache(g).urgent):cache(g,team).urgent;
export const emergencyFuelWorker=(g:Game,u:Unit)=>cache(g,u.team).fuel.has(u.id);
/** Nothing to gather, sow or cook just now: a pair of hands that would only stand and wait is let go to other work for a while. */
const excused=new WeakMap<Unit,number>();
export const EXCUSED_SECONDS=45;
export const excuse=(g:Game,u:Unit)=>{excused.set(u,g.state.time+EXCUSED_SECONDS);cache(g,u.team).held.delete(u.id);};
export const isExcused=(g:Game,u:Unit)=>{const t=excused.get(u);return t!==undefined&&t>g.state.time&&t<=g.state.time+EXCUSED_SECONDS;};
export const invalidateFoodGuard=(g:Game)=>{caches.clear(g);pulls.clear(g);};
export const foodGuardActive=(g:Game,team=0)=>cache(g,team).active;
/** True when this person is part of the minimum food crew while the guard is on. */
export const foodGuardHolds=(g:Game,u:Unit)=>(u.team===0||sharedAuto(g,u.team))&&cache(g,u.team).held.has(u.id);
export const foodGuardLabel=(g:Game)=>urgentFoodResponse(g)?'Food emergency · All available hands on immediate meals and essential supplies':foodGuardActive(g)?`Food guard active · reserve under ${Math.round(FOOD_GUARD_RULES.releaseSeconds/60)} min, about ${Math.round(FOOD_GUARD_RULES.workerShare*100)}% of free hands held to food work`:null;
/** Distinct reasons food workers are blocked, so the alert strip can show them. */
export const foodBlockedReasons=(g:Game)=>[...new Set(cache(g).blocked)];
export function foodAlerts(g:Game){const out:string[]=[];const l=foodGuardActive(g)?'Food guard active':null;if(l)out.push(l);const b=foodBlockedReasons(g);if(b.length)out.push(b[0]+(b.length>1?` (+${b.length-1} more)`:''));if(g.state.worldOptions?.flowFieldVersion===1)out.push(...growthTips(g));return out;}

/** Auto-assigned (board) timber, stone, ore and building work. Player-directed work is never touched:
 * explicit job locks, ordered builds (buildOrder), paid production projects, carried goods and journeys all stay. */
const autoNonFood=(u:Unit)=>u.buildOrder===undefined&&!u.constructionQueue&&u.sitePreparationId===undefined&&u.productionProjectId===undefined&&!u.jobLock&&u.carry===0&&!Object.values(u.itemCargo||{}).some(n=>(n||0)>0)&&
  (u.order==='gather'&&!!u.job&&u.job!=='food'&&!(u.node&&'species' in u.node)||u.order==='build'&&u.job!=='food');
const pulls=perTeam<{state:Game['state'];next:number}>();
/** While the guard is on, move held people off auto-assigned non-food work so the board re-offers them food work. Returns how many were moved. */
export function foodGuardPullHands(g:Game,team=0){
  if(team!==0&&!sharedAuto(g,team))return 0;
  const p=pulls.get(g,team);if(p&&p.state===g.state&&g.state.time<p.next)return 0;
  pulls.set(g,team,{state:g.state,next:g.state.time+FOOD_GUARD_RULES.recomputeSeconds});
  const c=cache(g,team);if(!c.active)return 0;
  let n=0;
  for(const u of g.state.units){
    if(!civilian(g,u,team)||team===0&&(localTownFoodEmergency(g,u.homeHall)===false||!workerAuto(g,u.homeHall)&&g.state.laborPolicy!=='food'))continue;
    if(isExcused(g,u))continue;
    if(urgentFoodResponse(g,u)&&(c.held.has(u.id)||c.fuel.has(u.id))&&!u.jobLock&&!u.stationOnArrival&&!u.buildOrder&&!u.constructionQueue&&!hasTaskCommitment(u)&&!onGuardDuty(g,u)&&!u.carry&&!Object.values(u.itemCargo||{}).some(Boolean)&&!u.resting&&!u.shelterId&&u.escortId===undefined){
      const fuel=c.fuel.has(u.id)&&!u.militia;
      const nonFood=u.order==='hold'||u.order==='idle'&&u.workReason?.startsWith('Manual work')||u.order==='gather'&&(fuel?u.job!=='wood':u.job!=='food')||u.order==='build'||u.order==='explore'&&!!u.searchJob&&!['food','hunt'].includes(u.searchJob);
      if(nonFood){if(u.militia)u.huntOnly=true;if(u.order==='build')releaseConstructionWorker(g,u);else releaseTreeWorker(g,u);u.node=null;u.job=null;u.order='idle';u.gatherT=0;u.workCheckAt=0;u.searchJob=undefined;u.workReason=fuel?'Food emergency: fuel for cooking':'Food emergency: finding the quickest meal';n++;continue;}
    }
    if(!c.held.has(u.id))continue;
    if(c.collapse&&!cookingOnly(g,team)){ // Reassign automatic work in a famine. Preserve direct builds and their queues.
      if(u.buildOrder!==undefined||u.constructionQueue||u.sitePreparationId!==undefined)continue;
      const awayFromFood=!u.jobLock&&u.carry===0&&!Object.values(u.itemCargo||{}).some(k=>(k||0)>0)&&(u.order==='build'||u.order==='gather'&&!!u.job&&u.job!=='food'&&!(u.node&&'species' in u.node)||u.order==='explore'&&!!u.searchJob&&!['food','hunt'].includes(u.searchJob));
      if(!awayFromFood)continue;
      if(u.order==='build'){releaseConstructionWorker(g,u);u.buildOrder=undefined;}else if(u.order==='gather')releaseTreeWorker(g,u);
      u.node=null;u.job=null;u.order='idle';u.gatherT=0;u.workCheckAt=0;u.searchJob=undefined;u.workReason='Collapse guard: the larder is empty and people are dying, everyone is on food';n++;continue;
    }
    if(!autoNonFood(u))continue;
    if(u.order==='build')releaseConstructionWorker(g,u);else releaseTreeWorker(g,u);
    u.node=null;u.job=null;u.order='idle';u.gatherT=0;u.workCheckAt=0;u.workReason='Food guard: reserves are low, moving to food work';n++;
  }
  if(n){g.workBoard.invalidateTasks();}
  return n;
}
