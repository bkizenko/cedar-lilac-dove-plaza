import {handsOn,machineOn} from './eras/farmMachines';
import {campHome,OWN_CAMP} from './ownCamp';
import {nodeShunned} from './strayPeople';
import {roomForMore} from './mind/outlook';
import {facePlaces} from './rockFace';
import {beginCrewCount,endCrewCount,onceAStep,peopleByTeam,crewRoll,searchesFromRoll} from './practiceBuilderRegistry';
import {mayLeave,spares,breadSeenTo} from './autoWorth';
import {entryMastery,skillAptitude,type SkillId} from './skills';
import {workerAuto,localFoodCrew} from './settlements/localPolicy';
import {labourPriorities,stoneShort} from './autoLabour';
import {autoMayStartBuilding,sharedAuto,perPeople} from './autoScope';
import {knownTo,seenNow} from './autoKnown';
import {timberDetour,LOCAL_TIMBER_RANGE} from './timberDetour';
import {directEnough} from './routeCheck';
import {sharedRoutes} from './entrances';
import {farmYieldFactor,notifyCropYear,notifyFarmWork} from './extensions';
import {rawMeatSaturated} from './production';
import {ageHas} from './ageBenefits';
import {isExcused,excuse,foodGuardHolds,foodGuardFresh,urgentFoodResponse,emergencyFuelWorker} from './foodGuard';
import {voyageFeeding} from './playerSeaVoyages';
import {navalIndependentFood} from './navalFleet';
import {recordDraftTractionWork} from './draftTraction';
import {hideHuntBoost} from './clothingDemand';
import {deepCold,hearthsOf,coldTaskTooFar} from './coldRoutine';
import {SIM_CALENDAR_RULES,yearSecondsOf,yearScaleOf,seasonSecondsOf} from './calendarPacing';
import{hasConstructionWork}from'./constructionTargets';
import{housingFundingIssue,knowsHousing,housingOwnerCanContinue}from'./housing';
import{rawCerealField,collectCerealSheaves,CEREAL_RULES}from'./cerealRules';
import {scoutIndependentNeeds} from './scoutProvisions';
import {constructionPriority,CONSTRUCTION_QUEUE_RULES} from './constructionQueue';
import {coastalIndependentNeeds} from './coastalTrade';
import {sameTypedValues} from './terrainWalkCache';
import {campMoveIndependentNeeds} from './nomadicCamp';
import {societyMissionIndependentNeeds} from './rivalActivity';
import {fieldFed} from './ladder/saltUses';
import {prisonerIndependentNeeds} from './captivity';
import {reserveTreeWorker,treeSlotsFor} from './workAllocation';
import {rivalOperationIntent} from './rivalOperations';
import {difficulty, foodUseScale} from './difficulty';
import {expansionBalance,plotArea,fieldCrewSlots} from './plots';
import {connectedForUnit} from "./waterTravel";
import {assignPlacedConstruction,constructionDemand,freeConstructionHands} from "./construction";
import {autoSiteRules,nearAbandonedSite} from "./stuckSites";
import {rivalForageReach,rivalSowingStillPays,rivalSowingCrewShort,playerSowingRules,RIVAL_GROWTH_RULES} from "./rivalGrowth";
import {rivalWorkRangeContext,rivalMaterialPriority,rivalMaterialTargets,type RivalMaterialKind,RIVAL_RESOURCE_RANGE} from "./rivalDevelopment";
import {huntable,huntTargetBlocked} from "./hunting";
import {farmToolRate,wearFarmTool,draftTractionReady} from "./farmTools";
import {carryingCapacity} from "./haulage";
import {beginExpedition} from "./journeys";
import {bridgeApproach} from './transport';
import {carrierCutter} from './forces/bridges';
import {quarryAvailable} from "./mining";
import {fishingBank,hasFishingGrounds} from "./fishing";
import { predisposition } from "./people";
import { readyNourishment, cooksFirst, preservationAvailable } from "./pantry";
import {fieldTerrain} from "./fieldTerrain";
import {terraceYieldFor,applyYearErosion} from "./terraceRuntime";
import { habitatAt } from "./ecology";
import type { Game } from "./sim";
import type { Building, Unit, ResKind, ResourceNode, Critter } from "./types";
import { LUMBER_R, QUARRY_R, DOCK_R, GATHER_WORK_RATE, CORNERSTONE_R } from "./constants";
import { irrigationYield } from "./irrigation";
import {outlookFoodUrgency,backfillUrgency,cookingWoodShort} from './foodPlan';
import {COOK_WOOD_SLOTS} from './foodSafeguards';
import {plentyOf,resourceFull} from "./storageCaps";
import {foodPlenty} from "./storePlanning";
import {lodeOf} from "./ladder/tinLode";
import {purposeCall,purposeSeams} from "./settlements/purpose";
import {terrainInfluenceActive,terrainInfluenceBuild,terrainInfluenceReader} from "./terrainInfluenceRuntime";
import {scanIndicesIn} from "./resourceGrid";

/** The DEFAULT (Classic) year only. A live game's year is `yearSeconds(g)`; do not use this constant for a running world. */
export const YEAR_SECONDS = SIM_CALENDAR_RULES.yearSeconds;
export const yearSeconds = (g: Game) => yearSecondsOf(g.state);
export const FOOD_PER_PERSON_SECOND = 0.036;
export function calendar(g: Game) {
  const Y = yearSecondsOf(g.state);
  const year = Math.floor(g.state.time / Y);
  const phase = Math.floor((g.state.time % Y) / (Y / 4));
  return {
    year,
    phase,
    month: ["March", "April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February"][Math.floor((g.state.time % Y) / (Y / 12))],
    name: ["Spring", "Summer", "Autumn", "Winter"][phase],
    remaining: Y / 4 - (g.state.time % (Y / 4)),
  };
}
export function isDependent(g: Game, u: Unit) {
  return u.maturesAt !== undefined && u.maturesAt > g.state.time;
}
/** Per-step memo: foodDemand is O(units) and workers ask for it every tick, so a full village was O(n^2) per tick. Only active inside Game.step. */
const demandTick=new WeakMap<Game,Map<string,number>>();
const searchCoverage=new WeakMap<Game,{vision:Uint8Array;complete:boolean}>();
export function beginFoodDemandTick(g:Game){demandTick.set(g,new Map());beginCrewCount(g);}
export function endFoodDemandTick(g:Game){endCrewCount(g);demandTick.delete(g);searchCoverage.delete(g);}

/** A fully explored map has no possible search destination. During a simulation
 * slice observations only add knowledge. Exclude the reversible Lab overlay
 * and never memoize an individual worker's route or a random choice. */
function workSearchTarget(g:Game,u:Unit){
 if(demandTick.has(g)&&!g.revealMap&&g.observedVision()===g.vision){
   let coverage=searchCoverage.get(g);
   if(coverage?.vision!==g.vision){
     coverage={vision:g.vision,complete:!g.vision.includes(0)};
     searchCoverage.set(g,coverage);
   }
   if(coverage.complete)return null;
 }
 return g.findExploreTarget(u);
}
export function foodDemand(g: Game, team = 0, phase = calendar(g).phase) {
  const memo=demandTick.get(g),key=memo?`${team}|${phase}|${g.state.units.length}|${g.state.weather}`:"";
  if(memo){const hit=memo.get(key);if(hit!==undefined)return hit;}
  const value=foodDemandUncached(g,team,phase);
  memo?.set(key,value);
  return value;
}
function foodDemandUncached(g: Game, team: number, phase: number) {
  return foodDemandForResidents(g,g.state.units,team,phase);
}
export function foodDemandForResidents(g:Game,people:readonly Unit[],team:number,phase:number){
  let mouths = 0;
  for (const u of people) {
    if (!(u.team === team && u.hp > 0 && !u.expedition && !fieldFed(u) && !voyageFeeding(g,u)&&!navalIndependentFood(g,u)&&!scoutIndependentNeeds(u)&&!prisonerIndependentNeeds(u)&&!societyMissionIndependentNeeds(g,u)&&!coastalIndependentNeeds(g,u)&&!campMoveIndependentNeeds(g,u))) continue;
    // Keep the original left-to-right sum; only the temporary filtered array goes away.
    mouths = mouths + (isDependent(g, u) ? 0.5 : 1) * predisposition(u).appetite *
      (phase === 3 ? habitatAt(g, u.x, u.z).winterFood : 1);
  }
  const weather = g.state.weather === "drought" ? 1.4 : g.state.weather === "frost" ? 1.15 : 1;
  return mouths * FOOD_PER_PERSON_SECOND * weather * foodUseScale(g,team);
}
/** Storage protects food; it never caps the player's own gathering orders. Hands that Auto places, and every rival's, stop going out for more once there is a year's
 * food and a good reserve (storePlanning.foodPlenty): ripe fields are still brought in, and the people turn to other work. */
function fishCookableForEmergency(g:Game,team:number){return g.state.buildings.some(b=>b.team===team&&FISH_COOKING_SITES.includes(b.type)&&g.finished(b));}
export function foodWorkTarget(g:Game,team=0,u?:Pick<Unit,'jobLock'>){
  if(team!==0)return Math.min(g.stockCap(team),foodPlenty(g,team));
  return g.state.autoWorkEnabled===true&&g.state.laborPolicy!=='food'&&!u?.jobLock?foodPlenty(g,team):Infinity;
}
/** Food reserve (seconds) below which the blocked-build wood anchor stands down and everyone feeds the village. */
export const WOOD_ANCHOR_MIN_RESERVE=60;
export function reserveSeconds(g: Game, team = 0) {
  return readyNourishment(g.tribe(team), team, cooksFirst(g,team)) / Math.max(0.055, foodDemand(g, team));
}
/** Could the stores keep this people, and so many more, through a third of a year? Growing children count for the adults they will be. */
export function canFeedMore(g:Game,team:number,more:number,share=.4):boolean{
 if(!roomForMore(g,team))return false;
  let mouths=0,young=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&!u.prisoner){mouths++;if(isDependent(g,u))young++;}
  return reserveSeconds(g,team)*mouths/Math.max(1,mouths+more+young*.5)>=yearSecondsOf(g.state)*share;
}
/** Shared by real ripening and read-only production forecasts. */
export function farmHarvestEstimate(g:Game,b:Building,planted=1,tended=1,water=b.crop?.water??1){
  const fields=b.team===0&&ageHas(g.state,3,'econ')?1.2:1;
  const land=fieldTerrain(g,b),kind=b.crop?.kind||b.cropType||"grain";
  const yieldFactor=kind==="tubers"?land.tubers:land.grain*(kind==="pulses"?.85:1);
  // the yield is per game year, so a longer year yields proportionally more (per-second food production is unchanged)
  return Math.floor(plotArea(b)*planted*(160+100*tended)*(b.fertility??1)*fields*water*yieldFactor*irrigationYield(g,b)*terraceYieldFor(g,b,kind)*yearScaleOf(g.state)*farmYieldFactor(g,b,kind));
}
/** Seconds of eating a people has put by, counting what still wants cooking at half its worth. A full granary is no hunger, though the pots are empty: families grow and builders build on it. */
export function storedSeconds(g:Game,team:number):number{
 const ready=reserveSeconds(g,team);if(g.state.worldOptions?.flowFieldVersion!==1)return ready;const all=g.tribe(team).food/Math.max(1e-6,foodDemand(g,team));return ready+Math.max(0,all-ready)*.5*Math.min(1,ready/STORED_READY);
}
/** with less ready food than this the raw counts for less and less */
const STORED_READY=90;
/** What stands ripe when winter comes is not gone overnight: some is beaten down by the first frost, and the rest can be brought in for the first part of the winter. */
export const LATE_SHEAVES={share:.55,keeps:.8} as const;
/** Crops ripen a fixed fraction (45%) of the game year after sowing. */
export const cropGrowSeconds = (g: Game) => Math.round(yearSecondsOf(g.state) * 0.45);
/** FOOD1: late crops. Growth share a crop sown at `sownAt` has when the late harvest window opens; below minShare it does not ripen at all. */
export const LATE_CROP_RULES={harvestWindow:.5,minShare:.3} as const;
export function lateCropShare(g:Game,sownAt:number){
  const Y=yearSecondsOf(g.state),S=seasonSecondsOf(g.state),yearStart=Math.floor(sownAt/Y)*Y,windowOpens=yearStart+3*S-LATE_CROP_RULES.harvestWindow*S;
  const share=Math.min(1,(windowOpens-sownAt)/Math.max(1,cropGrowSeconds(g)));
  return share>=LATE_CROP_RULES.minShare?share:0;
}
/** Can a field sown right now still bring in a harvest this year (fully or late)? Spring always; summer while the late window is still ahead. */
export function sowingStillPays(g:Game){
  const c=calendar(g);if(c.phase===0)return true;if(c.phase!==1)return false;
  return lateCropShare(g,g.state.time)>0;
}
export function crop(g: Game, b: Building) {
  const { year, phase } = calendar(g);
  if (!b.crop || b.crop.year !== year) {
    const prevCrop=b.crop;
    if (b.crop)applyYearErosion(g,b,b.crop.planted>0);
    if (b.crop)
      b.fertility = Math.max(
        0.5,
        Math.min(
          1,
          (b.fertility ?? 1) +
            (b.crop.planted > 0
              ? -(b.crop.kind==="pulses"?.03:b.team === 0 && ageHas(g.state,3,'econ') ? 0.05 : 0.07) * b.crop.planted
              : b.team === 0 && ageHas(g.state,3,'econ')
                ? 0.3
                : 0.24),
        ),
      );
    b.crop = { year, planted: 0, tended: 0, remaining: 0, ripened: false, water:1,kind:b.cropType||"grain" };
    if (prevCrop) notifyCropYear(g,b,prevCrop); // FARM1 seam: no-op unless state.farmDepth exists
  }
  // a fixed growing time: sown late in spring it is ready late in autumn, sown in high summer it may not make it before winter
  if (phase === 2 && !b.crop.ripened && (b.crop.sownAt === undefined || g.state.time - b.crop.sownAt >= cropGrowSeconds(g))) {
    b.crop.remaining = farmHarvestEstimate(g,b,b.crop.planted,b.crop.tended,b.crop.water??1);
    b.crop.ripened = true;
  } else if (phase === 2 && !b.crop.ripened && b.crop.sownAt !== undefined && lateCropShare(g,b.crop.sownAt) > 0 && calendar(g).remaining <= LATE_CROP_RULES.harvestWindow * seasonSecondsOf(g.state)) {
    // FOOD1: a crop sown after the full-growth deadline is brought in at the start of the last stretch of autumn, with a harvest in proportion to its growth
    // (a field sown in high summer used to give nothing at all, so a player who learned cultivation late lost the whole year's labour).
    b.crop.remaining = Math.floor(farmHarvestEstimate(g,b,b.crop.planted,b.crop.tended,b.crop.water??1) * lateCropShare(g,b.crop.sownAt));
    b.crop.ripened = true;
  }
  if (phase === 3) {
    const wait=g.state.worldOptions?.flowFieldVersion===1,left=calendar(g).remaining/seasonSecondsOf(g.state);
    if(!wait||left<=1-LATE_SHEAVES.share)b.crop.remaining=0;
    else if(b.crop.remaining>0&&!b.crop.frosted){b.crop.frosted=true;b.crop.remaining=Math.floor(b.crop.remaining*LATE_SHEAVES.keeps);}
  }
  return b.crop;
}
/** Finish one field before starting the next, best soil first, and open no more fields than the town has hands to sow: a hundred corners sown feed nobody.
 *  0 = being sown now, 1 = next, 2 = not this year unless hands are left. Fields left over rest and their soil recovers. Every people alike. */
const sowingOrder=(g:Game,team:number,buildings:readonly Building[])=>{
 const year=calendar(g).year,halls=buildings.filter(b=>b.type==='townhall'&&g.finished(b)),towns=new Map<number,Building[]>(),order=new Map<number,number>();
 const near=(p:{x:number;z:number})=>{let id=-1,d=Infinity;for(const h of halls){const q=(h.x-p.x)**2+(h.z-p.z)**2;if(q<d){d=q;id=h.id;}}return id;};
 const planted=(b:Building)=>b.crop&&b.crop.year===year?b.crop.planted:0;
 for(const b of buildings)if(b.type==='farm'&&g.finished(b)&&b.fallowYear!==year&&planted(b)<1){const k=near(b);let l=towns.get(k);if(!l)towns.set(k,l=[]);l.push(b);}
 if(!towns.size)return order;const hands=new Map<number,number>();
 for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)){const k=halls.some(h=>h.id===u.homeHall)?u.homeHall!:near(u);hands.set(k,(hands.get(k)??0)+1);}
 for(const [k,l] of towns){l.sort((a,b)=>planted(b)-planted(a)||(b.fertility??1)-(a.fertility??1)||a.id-b.id);let places=Math.max(2,(hands.get(k)??0)*.6);
  for(const b of l){order.set(b.id,places>0?planted(b)>0?0:1:2);places-=handsOn(g,b);}}
 return order;
};
const sowingPriority=(order:Map<number,number>,b:Building,reserve:number)=>{const n=order.get(b.id)??2;return reserve<90?[140,110,20][n]:[470,430,140][n];};
/** next year's bread: while food is short a third of the grown people still sow, and the rest find today's meal */
const SOWING_CREW_IN_HUNGER=1500;
export function farmAvailable(g: Game, b: Building) {
  if (b.fallowYear === calendar(g).year) return false;
  const c = crop(g, b),
    p = calendar(g).phase;
  return p === 0
    ? c.planted < 1
    : p === 1
      ? (c.planted < 1 && (c.planted > 0 || rivalSowingStillPays(g, b) && (b.team !== 0 || sowingStillPays(g)))) || (c.planted > 0 && c.tended < 1) // a field laid out after the spring window can still be sown (rival societies skip a sowing that cannot ripen)
      : p === 2 || p === 3
        ? c.remaining > 0
        : false;
}
/** Seconds of one person's work to sow and to tend a plot. At 180 and 220 a village of 300 could sow a sixth of its fields in a spring and every people of the 32 test worlds slid into hunger as it grew. */
export const FIELD_LABOUR={sow:115,tend:140} as const;
export function farmWork(g: Game, u: Unit, b: Building, dt: number) {
  const c = crop(g, b),
    p = calendar(g).phase;
  if (!farmAvailable(g, b)) {
    u.order = "idle";
    u.node = null;
    return;
  }
  u.stride+=dt*8;u.facing=Math.atan2(b.x-u.x,b.z-u.z);
  const sowing = p === 0 || (p === 1 && c.planted < 1);
  u.workReason =
    sowing ? "Sowing the crop" : p === 1 ? "Tending the crop" : "Harvesting before winter";
  const machine=machineOn(g,b),cap=carryingCapacity(u,'food')*(machine?.load??1);
  const open = GATHER_WORK_RATE * (b.team === 0 && ageHas(g.state,3,'econ') ? 1.4 : 1)*farmToolRate(u,p)*(machine?.rate??1);
  const toolSeconds=sowing?Math.min(dt,(1-c.planted)*FIELD_LABOUR.sow*plotArea(b)/open):p===1?Math.min(dt,(1-c.tended)*FIELD_LABOUR.tend*plotArea(b)/open):dt;
  recordDraftTractionWork(u,p,toolSeconds);
  const usesTool=u.farmTool!=='woodenArd'||sowing&&draftTractionReady(u)&&farmToolRate(u,p)>1;
  if(usesTool&&wearFarmTool(u,toolSeconds)&&u.team===0)g.banner('A farming tool broke — hand work continues; repair it at a toolmaking workplace',4);
  if (sowing && c.sownAt === undefined) c.sownAt = g.state.time;
  notifyFarmWork(g,u,b,p,dt,sowing); // FARM1 seam: no-op unless state.farmDepth exists
  if (sowing) c.planted = Math.min(1, c.planted + (dt / (FIELD_LABOUR.sow*plotArea(b))) * open);
  else if (p === 1) c.tended = Math.min(1, c.tended + (dt / (FIELD_LABOUR.tend*plotArea(b))) * open);
  else {
    u.gatherT += dt;
    const pace = 0.8 / open*(machine?Math.max(2,machine.load)/2:1);
    if (u.gatherT >= pace) {
      u.gatherT -= pace;
      const proposed = Math.min(machine?Math.max(2,machine.load):2, c.remaining); // a machine cuts a swath, not a sheaf
      if(rawCerealField(b)&&!machine?.threshes){
        const n=collectCerealSheaves(g,u,proposed,cap);c.remaining-=n;
        u.workReason='Harvesting unthreshed cereal — grain still needs threshing and winnowing';
        if(n<proposed||Object.values(u.itemCargo||{}).reduce((a,v)=>a+(v||0),0)>=cap||c.remaining===0)u.order='return';
        return;
      }
      const n=proposed;
      c.remaining -= n;
      u.carry += n;
      u.carryType = "food";
      u.carryFood = c.kind||"grain";
      g.observeGatheredLoad?.(u,"food",n,b.id);
      if (u.carry >= cap || c.remaining === 0) u.order = "return";
    }
  }
}

type Node = ResourceNode | Building | Critter;
type Task = { node: Node; kind: "build" | ResKind; slots: number; priority: number };
function taskProfession(task:Task):SkillId{
 if(task.kind==='build')return 'building';
 if(task.kind==='wood')return 'woodcutting';
 if(task.kind!=='food')return 'mining';
 const n=task.node;
 if('type' in n)return n.type==='farm'?'farming':n.type==='warehouse'?'cooking':'foraging';
 if('species' in n)return 'hunting';
 return 'kind' in n&&n.kind==='fish'?'fishing':'foraging';
}
type TreeDistricts = {
  halls: { id: number; x: number; z: number }[];
  owners: (number | undefined)[];
};
/** One people's timber work as it stood at the last rebuild. `incl` and `tasks` are shared by every people, so a tree costs one look a second however many
 * peoples there are; `wood` gives the slots and priority of one tree for this people, or null when it is not on offer. */
type TreeSnap = { districts?: TreeDistricts; nodes: readonly Node[]; incl: Uint8Array; mark: Uint32Array; preyStart?: number; tasks: (Task | undefined)[]; at: number;
  wood: (i: number) => { slots: number; priority: number } | null; /** other peoples only: finds, ore and game in reach are looked up when somebody asks for work */ food?: Band[]; ore?: Band[]; oreAt?: number; prey?: Band };
/** Map resources of one kind, offered to one people. Whether each was there is read once a second for everybody (`live`); the rest is worked out only for those in reach. */
type Band = { nodes: readonly Node[]; live: Uint8Array; kind: Task["kind"]; tasks: (Task | undefined)[]; slots: (i: number) => number; priority: (i: number) => number; skip?: (i: number) => boolean };
type Reach = { key: string; lists: Map<readonly Node[], { length: number; ids: number[] }> };
const NAVIGATION_NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
/** Assignments themselves reserve slots, so reservations survive save/load. */
/** Finished sites where a player village turns fresh fish into food it can eat (pantry: raw fish is emergency-only). */
export const FISH_COOKING_SITES:readonly string[]=['hearth','smokehouse','dryrack'];
/** Work-board priority of fishing for a player village with no cooking site: below hunting and foraging, above nothing. */
export const RAW_FISH_PRIORITY=12;
/** Uncooked fish a player village's cooking sites can keep up with; above it more fishing only rots in store. */
export const FISH_BACKLOG_PER_SITE=60;
/** FOOD3 (BT6-6): with Auto work off and ready food thin (reserve under 240 s), the raw-fish backlog a cooking site is allowed before more fishing is a
 * last resort drops to this per site (at least one site's worth): unattended people kept netting fish nobody could eat. Auto work on is unchanged. */
export const FISH_BACKLOG_THIN_PER_SITE=20;
/** Work-board priority taken off a player task inside a peaceful neighbour's claim, so Auto work does not provoke a frontier war. */
export const AUTO_TRESPASS_PENALTY=70;
const RIVAL_MATERIALS:readonly string[]=['wood','stone','copper','iron'],MINED_KINDS:readonly string[]=['stone','copper','iron'];
// Fish banks and forage stay at their map positions. Cache a conservative
// shortlist for nearby workers until the next task list is built. The exact
// check below still reads each worker's position and the live resource.
type FoodBand = {start:number;end:number;cells:Map<string,number[]>};
const FOOD_CELL = 50;
function foodCandidates(band:FoodBand,list:Task[],u:Unit,range:number){
  const x=Math.floor(u.x/FOOD_CELL),z=Math.floor(u.z/FOOD_CELL);
  const key=x+','+z+','+range;
  const known=band.cells.get(key);
  if(known)return known;
  const left=x*FOOD_CELL-range,right=(x+1)*FOOD_CELL+range;
  const top=z*FOOD_CELL-range,bottom=(z+1)*FOOD_CELL+range;
  const indices:number[]=[];
  for(let i=band.start;i<band.end;i++){
    const n=list[i].node;
    if(n.x>=left&&n.x<=right&&n.z>=top&&n.z<=bottom)indices.push(i);
  }
  band.cells.set(key,indices);
  return indices;
}

const NOBODY:ReadonlySet<number|undefined>=new Set();
/** The wild animals as a rebuild finds them: 1 live game, 2 a carcass with meat, 0 neither. What one people may not touch (tamed, protected) is asked per people. */
function wildGame(g:Game){
  const nodes=g.state.wildlife.slice(),live=new Uint8Array(nodes.length);
  for(let i=0;i<nodes.length;i++){const n=nodes[i];if(n.species==="bird"||huntTargetBlocked(g,n.id))continue;live[i]=n.hp>0?1:huntable(g,n)?2:0;}
  return {nodes,live};
}
export class WorkBoard {
  private foodBands = new WeakMap<Task[],FoodBand>();
  // Wildlife moves after the residents' turns, even if the work board is
  // still current. Share positions only within that loop, never across steps.
  private inResidentTurns = false;
  private preyBand?: FoodBand & {list:Task[]};
  beginResidentTurns() {
    this.inResidentTurns = true;
    this.preyBand = undefined;
  }
  endResidentTurns() {
    this.inResidentTurns = false;
    this.preyBand = undefined;
  }
  private tasks = new Map<number, Task[]>();
  private occupiedAt = -1;
  private occupancy = new Map<string, number>();
  private next = 0;
  private revision = -1;
  private nodeComponents = new WeakMap<Node, number>();
  private obstructionWorld: Game["world"] | null = null;
  private obstructionState: Game["state"] | null = null;
  private obstructionFootprints: number[] = [];
  private solidFootprints: Building[] = [];
  private obstructedResources = new WeakMap<Node, { x: number; z: number; blocked: boolean }>();
  /** PERF2: bumps whenever the solid footprints change; per-list blocked flags and the trespass memo are only valid inside one epoch / build. */
  private obstructionEpoch = 0;
  private treeFlags: { list: unknown; len: number; epoch: number; blocked: Uint8Array } | null = null;
  /** Which trees stood, with their slots, at the last rebuild; shared by all peoples together with the task objects assign() fills in for trees in reach. */
  private treeBuffer: { nodes: readonly Node[]; incl: Uint8Array; mark: Uint32Array; tasks: (Task | undefined)[] } | null = null;
  private districtsOf = new Map<number, { nodes: readonly Node[]; districts: TreeDistricts }>();
  /** Task objects of a resource list, reused by every people: only the one being weighed matters. */
  private bandTasks = new WeakMap<readonly Node[], (Task | undefined)[]>();
  private reaches = new Map<number, Reach>();
  private activeSnaps = new Map<number, TreeSnap>();
  private treeIndex: { list: unknown; len: number; byId: Map<number, number> } | null = null;
  private trespassMemo: { state: unknown; key: string; map: Map<Node, boolean> } | null = null;
  private labels = new Int32Array(0);
  private labeledWalk = new Uint8Array(0);
  private labelNavigation(g: Game) {
    if (g.state.walkDirty) g.rebuildWalk();
    if (this.revision === g.navigationRevision()) return;
    this.revision = g.navigationRevision();
    const grid = g.walk,
      n = Math.sqrt(grid.length);
    this.nodeComponents = new WeakMap();
    if(sameTypedValues(grid,this.labeledWalk))return;
    this.labeledWalk=grid.slice();
    this.labels = new Int32Array(grid.length);
    const queue = new Int32Array(grid.length);
    let component = 0;
    for (let start = 0; start < grid.length; start++) {
      if (!grid[start] || this.labels[start]) continue;
      component++;
      let head = 0,
        tail = 0;
      queue[tail++] = start;
      this.labels[start] = component;
      while (head < tail) {
        const at = queue[head++],
          x = at % n,
          z = Math.floor(at / n);
        for (const [dx, dz] of NAVIGATION_NEIGHBORS) {
          const nx = x + dx,
            nz = z + dz;
          if (nx < 0 || nx >= n || nz < 0 || nz >= n) continue;
          const id = nz * n + nx;
          if (grid[id] && !this.labels[id]) {
            this.labels[id] = component;
            queue[tail++] = id;
          }
        }
      }
    }
  }
  private component(g: Game, x: number, z: number) {
    const n = Math.sqrt(g.walk.length),
      cx = Math.floor(((x + (g.world.size/2)) / g.world.size) * n),
      cz = Math.floor(((z + (g.world.size/2)) / g.world.size) * n);
    // Distance zero is already the exact minimum; retain the old nearest-cell
    // search (including its tie order) for obstructed or out-of-bounds centers.
    if (cx >= 0 && cx < n && cz >= 0 && cz < n) {
      const center = this.labels[cz * n + cx];
      if (center) return center;
    }
    let best = 0,
      distance = Infinity;
    for (let dz = -4; dz <= 4; dz++)
      for (let dx = -4; dx <= 4; dx++) {
        const ix = cx + dx,
          iz = cz + dz;
        if (ix < 0 || ix >= n || iz < 0 || iz >= n) continue;
        const label = this.labels[iz * n + ix],
          d = dx * dx + dz * dz;
        if (label && d < distance) {
          best = label;
          distance = d;
        }
      }
    return best;
  }
  /** In a crowd with nothing on offer, everybody asking again every second is most of the work of the world. In a world of many hundreds a fed people asks a little less often: up to two seconds of village time later, a moment nobody can see at the speeds such a town is played. */
  assignIdle(g:Game,u:Unit){
    const before=u.workCheckAt;this.assign(g,u);
    if(u.order!=='idle'||u.workCheckAt===before||u.workCheckAt===undefined||u.jobLock)return;
    const world=g.state.units.length,pop=crewRoll(g,u.team)?.pop??0;if(world<=250||pop<=40||onceAStep(g,'fed',u.team,()=>reserveSeconds(g,u.team))<240)return;
    u.workCheckAt+=Math.min(2,(world-250)/250);
  }
  /** FAM13: cells in the walk region holding (x,z) (0 when it holds none); counted once per navigation revision. */
  componentCells(g: Game, x: number, z: number) {
    this.labelNavigation(g);
    const c = this.component(g, x, z);
    if (!c) return 0;
    if (!this.cellCounts || this.cellCountsFor !== this.labels) {
      const m = new Map<number, number>();
      for (let i = 0; i < this.labels.length; i++) { const l = this.labels[i]; if (l) m.set(l, (m.get(l) || 0) + 1); }
      this.cellCounts = m; this.cellCountsFor = this.labels;
    }
    return this.cellCounts.get(c) || 0;
  }
  private cellCounts: Map<number, number> | null = null;
  private cellCountsFor: Int32Array | null = null;
  /** PERF-EXPLORE: walk-region label under (x,z) (0 = none), the same value connected() compares. */
  componentAt(g: Game, x: number, z: number) { this.labelNavigation(g); return this.component(g, x, z); }
  /** PERF-EXPLORE: identity of the current label array; changes whenever the regions are recomputed. */
  labelsFor(g: Game) { this.labelNavigation(g); return this.labels; }
  connected(g: Game, ax: number, az: number, bx: number, bz: number) {
    this.labelNavigation(g);const a=this.component(g,ax,az);return a!==0&&a===this.component(g,bx,bz);
  }
  closestReachableCell(g: Game, ax: number, az: number, tx: number, tz: number) {
    this.labelNavigation(g);
    const component = this.component(g, ax, az);
    if (!component) return -1;
    const width = Math.sqrt(g.walk.length);
    const cell = g.world.size / width;
    const origin = -g.world.size / 2 + cell / 2;
    let best = -1, distance = Infinity;
    for (let i = 0; i < this.labels.length; i++) {
      if (this.labels[i] !== component) continue;
      const dx = origin + (i % width) * cell - tx;
      const dz = origin + Math.floor(i / width) * cell - tz;
      const candidate = dx * dx + dz * dz;
      if (candidate >= distance) continue;
      best = i;
      distance = candidate;
    }
    return best;
  }

  /** PERF2: true only when both cells are walkable and belong to different 4-connected regions of the labelled walk grid (the same reachability findPath's 8-way moves without corner cutting give).
   * False whenever the labels may not match the grid, so callers fall back to the full search. */
  provablyApart(g: Game, a: number, b: number) {
    const grid = g.walk;
    if (g.state.walkDirty || this.revision !== g.navigationRevision() || this.labels.length !== grid.length) return false;
    if (!grid[a] || !grid[b]) return false;
    const la = this.labels[a], lb = this.labels[b];
    return la !== 0 && lb !== 0 && la !== lb;
  }
  private taskComponent(g: Game, node: Node) {
    let value = this.nodeComponents.get(node);
    if (value === undefined) {
      value = this.component(g, node.x, node.z);
      this.nodeComponents.set(node, value);
    }
    return value;
  }
  private refreshObstructions(g: Game) {
    const solid = g.state.buildings.filter(b => g.solidBuilding(b));
    const footprints: number[] = [];
    for (const b of solid) footprints.push(b.x, b.z, b.w, b.d);
    if (this.obstructionWorld !== g.world || this.obstructionState !== g.state ||
        footprints.length !== this.obstructionFootprints.length ||
        footprints.some((v, i) => v !== this.obstructionFootprints[i])) {
      this.obstructedResources = new WeakMap();
      this.obstructionEpoch++;
      this.obstructionWorld = g.world;
      this.obstructionState = g.state;
      this.obstructionFootprints = footprints;
    }
    this.solidFootprints = solid;
  }
  private blockedResource(node: Node) {
    if ('type' in node || 'species' in node) return false;
    const cached = this.obstructedResources.get(node);
    if (cached && cached.x === node.x && cached.z === node.z) return cached.blocked;
    const blocked = this.solidFootprints.some(b =>
      Math.abs(node.x - b.x) < b.w * .4 && Math.abs(node.z - b.z) < b.d * .4);
    this.obstructedResources.set(node, { x: node.x, z: node.z, blocked });
    return blocked;
  }
  /** PERF2: the tree list as it stood at the last rebuild, kept by identity and length (the list only ever grows; positions never change), so tree indices stay meaningful for a whole second. */
  private treeSnapshot: { source: unknown; len: number; nodes: Node[] } | null = null;
  private treeNodes(g: Game): readonly Node[] {
    const live = g.state.trees, c = this.treeSnapshot;
    if (c && c.source === live && c.len === live.length) return c.nodes;
    const nodes = live.slice() as Node[];
    this.treeSnapshot = { source: live, len: live.length, nodes };
    return nodes;
  }
  // Tree positions are fixed for the lifetime of treeNodes. Recheck the
  // live set of finished halls for each worker, even within one board tick.
  private treeDistricts(snap: TreeSnap, halls: Building[]): TreeDistricts {
    const old = snap.districts;
    if (old && old.halls.length === halls.length && halls.every((h, i) => {
      const prev = old.halls[i];
      return prev.id === h.id && prev.x === h.x && prev.z === h.z;
    })) return old;
    return snap.districts = {
      halls: halls.map(({id, x, z}) => ({id, x, z})),
      owners: new Array<number | undefined>(snap.nodes.length),
    };
  }
  private treeTown(districts: TreeDistricts, nodes: readonly Node[], i: number): number {
    const known = districts.owners[i];
    if (known !== undefined) return known;
    const tree = nodes[i];
    let best = Infinity, owner = Infinity;
    for (const hall of districts.halls) {
      const d = (hall.x - tree.x) ** 2 + (hall.z - tree.z) ** 2;
      if (d < best || (d === best && hall.id < owner)) {
        best = d;
        owner = hall.id;
      }
    }
    return districts.owners[i] = owner;
  }
  private treeIndexById(nodes: readonly Node[]) {
    const c = this.treeIndex;
    if (c && c.list === nodes) return c.byId;
    const byId = new Map<number, number>();
    for (let i = 0; i < nodes.length; i++) byId.set(nodes[i].id, i);
    this.treeIndex = { list: nodes, len: nodes.length, byId };
    return byId;
  }
  /** PERF2: indices (ascending, so list order is kept) of the snapshot trees that could pass assign's range tests for this resident. A tree beyond routine range (100 m, 220 with a timber
   * focus) only passes as settlement work: marked, within a finished lumber camp's or cornerstone's reach (a rival: inside its work range). Anything else is skipped by the full scan
   * before any state is touched, except the starvation guard's time-keyed cache, so when that cache is due for a refresh the first tree on offer anywhere is included. */
  private candidateTrees(g: Game, u: Unit, snap: TreeSnap, lumber: () => Building[], cornerstones: () => Building[], offered?: (i: number) => boolean): number[] {
    const incl = snap.incl, nodes = snap.nodes, out: number[] = [];
    const mark = snap.mark;
    // Overlapping work areas can report the same tree many times. A bit per
    // index keeps one candidate and lets us restore task order without sorting.
    const visit = (i: number) => { if (incl[i]) mark[i >>> 5] |= 1 << (i & 31); };
    const box = (x: number, z: number, r: number) => scanIndicesIn(nodes, x - r, x + r, z - r, z + r, visit);
    // The starvation guard is refreshed by the first timber task that is weighed at all, however far off. That one tree is enough; the rest out of reach change nothing.
    if (u.team === 0 && offered && !foodGuardFresh(g)) for (let i = 0; i < incl.length; i++) if (incl[i] && offered(i)) { visit(i); break; }
    if (u.team === 0) {
      box(u.x, u.z, g.state.laborPolicy === "wood" || (u.jobLock && u.job === "wood") ? 220 : 100);
      if (g.chopMarks.size) { const byId = this.treeIndexById(nodes); for (const id of g.chopMarks) { const i = byId.get(id); if (i !== undefined) visit(i); } }
      for (const b of lumber()) box(b.x, b.z, LUMBER_R);
      for (const b of cornerstones()) box(b.x, b.z, CORNERSTONE_R);
    } else {
      const home = g.campOf(u.team);
      box(home.x, home.z, RIVAL_RESOURCE_RANGE);
      for (const b of g.state.buildings) {
        if (b.team !== u.team || !g.finished(b)) continue;
        if (b.type === "townhall" || b.type === "cornerstone") box(b.x, b.z, 70);
        else if (b.type === "lumber") box(b.x, b.z, LUMBER_R);
      }
    }
    for (let word = 0; word < mark.length; word++) {
      let bits = mark[word];
      if (!bits) continue;
      mark[word] = 0;
      while (bits) {
        out.push(word * 32 + 31 - Math.clz32(bits & -bits));
        bits &= bits - 1;
      }
    }
    return out;
  }
  /** PERF2: the same predicate as blockedResource, once per list identity/length and footprint epoch (resource positions are fixed after world creation). */
  private blockedFlags(list: readonly Node[]) {
    const c = this.treeFlags;
    if (c && c.list === list && c.len === list.length && c.epoch === this.obstructionEpoch) return c.blocked;
    const blocked = new Uint8Array(list.length), solid = this.solidFootprints;
    for (const b of solid) {
      const hw = b.w * .4, hd = b.d * .4;
      scanIndicesIn(list, b.x - hw, b.x + hw, b.z - hd, b.z + hd, i => { const node = list[i]; if (Math.abs(node.x - b.x) < hw && Math.abs(node.z - b.z) < hd) blocked[i] = 1; });
    }
    this.treeFlags = { list, len: list.length, epoch: this.obstructionEpoch, blocked };
    return blocked;
  }
  /** PERF2: trespass verdicts per node, valid while the terrain influence fields are the same build and the claimants are the same set. */
  private trespassCache(g: Game, claimants: readonly { id: number }[]) {
    const key = terrainInfluenceBuild(g) + "|" + claimants.map(r => r.id).join(",");
    const m = this.trespassMemo;
    if (m && m.state === g.state && m.key === key) return m.map;
    const map = new Map<Node, boolean>();
    this.trespassMemo = { state: g.state, key, map };
    return map;
  }
  /** Which trees stand now, and how many hands each takes (0: none left). One pass for all peoples. */
  private treeStand(nodes: readonly Node[]) {
    let b = this.treeBuffer;
    if (!b || b.nodes !== nodes) b = this.treeBuffer = { nodes, incl: new Uint8Array(nodes.length), mark: new Uint32Array(Math.ceil(nodes.length / 32)), tasks: new Array<Task | undefined>(nodes.length) };
    for (let i = 0; i < nodes.length; i++) { const n = nodes[i] as ResourceNode; b.incl[i] = n.amount > 0 ? treeSlotsFor(n) : 0; }
    return b;
  }
  private band(nodes: readonly Node[], live: Uint8Array, kind: Task["kind"], slots: number | ((i: number) => number), priority: (i: number) => number, skip?: (i: number) => boolean): Band {
    let tasks = this.bandTasks.get(nodes);
    if (!tasks) this.bandTasks.set(nodes, tasks = []);
    return { nodes, live, kind, tasks, slots: typeof slots === "number" ? () => slots : slots, priority, skip };
  }
  /** The task for one entry of a band, or null when it is not on offer. */
  private bandTask(band: Band, i: number): Task | null {
    if (!band.live[i] || this.blockedResource(band.nodes[i]) || band.skip?.(i)) return null;
    const node = band.nodes[i];
    let task = band.tasks[i];
    if (!task || task.node !== node) task = band.tasks[i] = { node, kind: band.kind, slots: 0, priority: 0 };
    task.slots = band.slots(i); task.priority = band.priority(i);
    return task;
  }
  /** Entries of a fixed map list that could lie in a people's working range (rivalWorkRangeContext): around its camp and its finished halls and cornerstones. Kept until one of those changes. */
  private inReach(g: Game, team: number, nodes: readonly Node[], food: boolean): number[] {
    const { home, forage, sites, key } = onceAStep(g, 'reach', team, () => {
      const home = g.campOf(team), forage = Math.max(70, rivalForageReach(g, team));
      const sites = g.state.buildings.filter(b => b.team === team && (b.type === "townhall" || b.type === "cornerstone") && g.finished(b));
      let key = `${home.x},${home.z},${forage}`; for (const b of sites) key += `|${b.x},${b.z}`;
      return { home, forage, sites, key };
    });
    let reach = this.reaches.get(team);
    if (!reach || reach.key !== key) this.reaches.set(team, reach = { key, lists: new Map() });
    const known = reach.lists.get(nodes);
    if (known && known.length === nodes.length) return known.ids;
    const found = new Set<number>(), box = (x: number, z: number, r: number) => scanIndicesIn(nodes, x - r, x + r, z - r, z + r, i => { found.add(i); });
    box(home.x, home.z, food ? forage : RIVAL_RESOURCE_RANGE);
    for (const b of sites) box(b.x, b.z, food ? forage : 70);
    const ids = [...found].sort((a, b) => a - b);
    reach.lists.set(nodes, { length: nodes.length, ids });
    return ids;
  }
  /** Every task of a people in the order assign() weighs them, near or far. For tests and tools. */
  everyTask(team: number): Task[] {
    const list = this.tasks.get(team) ?? [], snap = this.activeSnaps.get(team);
    if (!snap) return list;
    const all = (bands?: Band[]) => (bands ?? []).flatMap(b => b.nodes.flatMap((_, i) => { const t = this.bandTask(b, i); return t ? [{ ...t }] : []; }));
    const wood = snap.nodes.flatMap((node, i) => { const o = snap.wood(i); return o ? [{ node, kind: "wood" as const, slots: o.slots, priority: o.priority }] : []; }), ore = snap.oreAt ?? list.length;
    return [...list.slice(0, snap.at), ...all(snap.food), ...wood, ...list.slice(snap.at, ore), ...all(snap.ore), ...list.slice(ore), ...all(snap.prey ? [snap.prey] : [])];
  }
  /** Inventory/actor-task changes do not invalidate unchanged terrain or solid
   * footprints. Still clear node components: wildlife/resource positions may
   * have moved since the last assignment. refreshObstructions checks the exact
   * current footprints again on the next task rebuild. */
  invalidateTasks() {
    this.next=0;
    this.occupiedAt=-1;
    this.tasks.clear();
    this.activeSnaps.clear();
    this.nodeComponents=new WeakMap();
  }
  /** A carrier changes jobs and stock, never terrain or tree locations.
   * Keep the old full reset's fresh claim checks for prey that can move. */
  waterWorkChanged() {
    this.invalidateTasks();
    this.trespassMemo = null;
  }
  reset() {
    this.obstructionWorld = null;
    this.obstructionState = null;
    this.obstructedResources = new WeakMap();
    this.obstructionEpoch++;
    this.treeFlags = null;
    this.treeSnapshot = null;
    this.treeBuffer = null;
    this.districtsOf.clear();
    this.reaches.clear();
    this.activeSnaps.clear();
    this.treeIndex = null;
    this.trespassMemo = null;
    this.solidFootprints = [];
    this.obstructionFootprints = [];
    this.next = 0;
    this.occupiedAt = -1;
    this.tasks.clear();
    this.revision = -1;
  }
  refresh(g: Game) {
    if (g.state.time < this.next && this.obstructionWorld === g.world && this.obstructionState === g.state) return;
    this.next = g.state.time + 1;
    this.tasks.clear();
    this.activeSnaps.clear();
    this.refreshObstructions(g);
    // Read once for all peoples: which finds, ore and trees are there, and which game may be hunted.
    const there=new Map<readonly ResourceNode[],Uint8Array>();let stood:NonNullable<WorkBoard['treeBuffer']>|null=null,game:ReturnType<typeof wildGame>|null=null;
    const standing=(nodes:readonly ResourceNode[],least:0|1)=>{let live=there.get(nodes);if(!live){live=new Uint8Array(nodes.length);for(let i=0;i<nodes.length;i++)live[i]=(least?nodes[i].amount>=1:nodes[i].amount>0)?1:0;there.set(nodes,live);}return live;};
    for (const t of g.state.tribes) {
      if (!t.alive || t.id === 3) continue;
      const list: Task[] = [], reserve=reserveSeconds(g,t.id),phase=calendar(g).phase,
        outlookUrgency=outlookFoodUrgency(g,t.id), // BF2: the player's Auto work fills winter stores from summer on (null otherwise)
        shared=sharedAuto(g,t.id), foodUrgency = shared&&breadSeenTo(g,t.id) ? 20 : Math.max(reserve<90 ? 320 : reserve < 240 ? 180 : 80, outlookUrgency??0, backfillUrgency(g,t.id)??0);
      const buildings = g.state.buildings.filter((b) => b.team === t.id && b.hp > 0);
      // The player's residents can only eat fresh fish once it is cooked, smoked or dried; raw it is a 10% emergency
      // ration that makes people ill. Without such a site, or with more fish waiting than its cooks can keep up with,
      // fishing is a last resort, not the autumn food plan (BF1).
      const cookSites=cooksFirst(g,t.id)?buildings.filter(b=>FISH_COOKING_SITES.includes(b.type)&&g.finished(b)).length:0;
      const fishCookable=!cooksFirst(g,t.id)||cookSites>0&&(t.foodLots?.fish??0)<FISH_BACKLOG_PER_SITE*cookSites&&!(t.id===0&&g.state.autoWorkEnabled===false&&reserve<240&&(t.foodLots?.fish??0)>=FISH_BACKLOG_THIN_PER_SITE*cookSites);
      const needed=new Set((["wood","stone","copper","iron"] as ResKind[]).filter(k=>constructionDemand(g,t.id,k)));
      // Two a rock while it is only one job among many; as many as the face has room for when the rock is really wanted, or when people were told to mine it.
      const told=new Set(g.state.units.filter(u=>u.team===t.id&&u.hp>0&&u.jobLock&&u.job).map(u=>u.job)),stoneWanted=t.id===0&&(g.state.laborPolicy==="stone"||stoneShort(g));
      // A town keeps a few quarrymen through the harvest too, once its yard is empty and nobody goes hungry for it.
      let standingCrew=sharedAuto(g,t.id)&&(t.stone||0)<STANDING_QUARRY.yard&&reserve>=STANDING_QUARRY.reserve&&g.popNow(t.id)>=STANDING_QUARRY.people&&stoneShort(g,t.id)?Math.ceil(g.popNow(t.id)*STANDING_QUARRY.share):0;
      const rockSlots=(n:ResourceNode|Building,kind:ResKind)=>needed.has(kind)||told.has(kind)||kind==="stone"&&stoneWanted?Math.max(1,facePlaces(g,n,t.id)):2;
      // Gathering inside a non-allied neighbour's claim raises its grievance (tickInfluence) until it goes to war; the tour's
      // Auto-work village did that in year 0 against a camp 100 m away. Auto work prefers ground outside such claims (BF1).
      const claimants=t.id===0?g.state.tribes.filter(r=>r.id!==0&&r.id!==3&&r.alive&&!r.ally):[];
      const memoTrespass=claimants.length>0&&terrainInfluenceActive(g); // PERF2: verdicts are constant while the influence fields are one build
      const trespassMemo=memoTrespass?this.trespassCache(g,claimants):null,claims=memoTrespass?terrainInfluenceReader(g):(x:number,z:number,team:number)=>g.influenceAt(x,z,team); // the reader keeps today's fields, so a tree looked at later in this second gets this rebuild's verdict
      const trespass=(node:Node)=>{if(!claimants.length)return false;
        const hit=trespassMemo?.get(node);if(hit!==undefined)return hit;
        const own=Math.max(0,claims(node.x,node.z,0));const verdict=claimants.some(r=>claims(node.x,node.z,r.id)>own);trespassMemo?.set(node,verdict);return verdict;}; // BF3: our own stronger claim is not trespass (tickInfluence agrees)
      // AUTO4 (BT7-3): with Auto work on, logs and stone are not offered while their stores are full: workers walked to the tree, found "Stores full of wood" and parked
      // for 45 s, 12-21 of them at a time, while the larder emptied. The hands stay on food, building and the limiting need until a storehouse (or use) makes room.
      const capped=t.id===0?g.state.autoWorkEnabled===true:sharedAuto(g,t.id);
      const fullKind:{wood?:boolean;stone?:boolean}={}; // PERF1: store fullness is constant within one rebuild
      const add = (node: Node, kind: Task["kind"], slots: number, priority: number) => {
        if(capped&&(kind==='wood'||kind==='stone')&&!lodeOf(node as ResourceNode)&&(fullKind[kind]??=resourceFull(g,t.id,kind)||plentyOf(g,t.id,kind)))return;
        if(!this.blockedResource(node))list.push({ node, kind, slots, priority:priority+(needed.has(kind as ResKind)?90:0)-(claimants.length&&!("type" in node&&(node as Building).team===t.id)&&trespass(node)?AUTO_TRESPASS_PENALTY:0) });
      };
      // PERF2: the finished sites of one type, built once per rebuild (the same filter nearby applied per node).
      const finishedOf=new Map<string,Building[]>();
      const nearby = (n: Node, type: string, r: number) => {
        let sites=finishedOf.get(type);if(!sites){sites=buildings.filter(b=>b.type===type&&g.finished(b));finishedOf.set(type,sites);}
        for(const b of sites)if(Math.hypot(b.x - n.x, b.z - n.z) < r)return true;return false;
      };
      let sowing:Map<number,number>|null=null;
      let cornerstones:Building[]|null=null; // g.cornerstoneAt without the scan of every building per node (same filter, same order, truthiness only)
      const cornerstoneNear=(x:number,z:number)=>{cornerstones??=g.state.buildings.filter(b=>b.team===t.id&&b.type==="cornerstone"&&g.finished(b));for(const b of cornerstones)if(Math.hypot(b.x-x,b.z-z)<=CORNERSTONE_R)return true;return false;};
      for (const b of buildings) {
        if(b.renovation){const p=b.renovation;if(!b.planPaused&&housingOwnerCanContinue(p,b.team)&&(p.paid||!housingFundingIssue(g,b.team,p.quote)))add(b,'build',1,235+(constructionPriority(b)-1)*CONSTRUCTION_QUEUE_RULES.automaticPriorityDelta);continue;}
        if(b.plannedCost)continue;
        if(b.expansion&&(b.expansion.paid||g.canAfford(b.team,expansionBalance(b))))add(b,"build",2,235+(constructionPriority(b)-1)*CONSTRUCTION_QUEUE_RULES.automaticPriorityDelta);
        if (!g.finished(b)) {
          add(b, "build", 2, (reserve < 90 ? shared&&spares(g,t.id,2,30) ? 345 : 120 : 235)+(constructionPriority(b)-1)*CONSTRUCTION_QUEUE_RULES.automaticPriorityDelta);
          continue;
        }
        if (b.type === "farm" && farmAvailable(g, b))
          add(b, "food", handsOn(g,b), phase >= 2 ? 500 : (b.crop?.planted??0)<1 ? sowingPriority(sowing??=sowingOrder(g,t.id,buildings),b,reserve) : reserve<90 ? 100 : 300);
        if (b.type === "dock" && hasFishingGrounds(g,b)) add(b, "food", 2, fishCookable?foodUrgency+65:RAW_FISH_PRIORITY);
        if(b.type==="quarry"&&quarryAvailable(g,b)){
          if(standingCrew>0){const n=Math.min(standingCrew,rockSlots(b,"stone"));standingCrew-=n;add(b,"stone",n,STANDING_QUARRY.priority);}
          add(b,"stone",rockSlots(b,"stone"),Math.max(25,100-t.stone*.35));
        }
        if (preservationAvailable(g, b)) add(b, "food", 1, phase === 2 ? 105 : 85);
      }
      const foodStart=list.length;
      // Every other people works the ground around its own halls. Listing the whole map for each of them once a second cost more the bigger the map was,
      // so for them the finds are looked up when somebody asks for work (assign), with the same slots and priorities.
      const lazy=t.id!==0;let foodBands:Band[]|undefined;
      if(lazy){
        nearby(g.campOf(t.id) as Node,"dock",0); // the finished docks as they stand now
        const fishPriority=fishCookable?foodUrgency-20:RAW_FISH_PRIORITY,newCrops=!t.cultivated?.length,forage=g.state.forage;
        foodBands=[this.band(g.state.fish,standing(g.state.fish,1),"food",1,()=>fishPriority,i=>nearby(g.state.fish[i],"dock",DOCK_R)),
          this.band(forage,standing(forage,0),"food",2,i=>foodUrgency+(newCrops&&forage[i].cropCandidate?35:0))];
      }else{
      for(const n of g.state.fish)if(n.amount>=1&&!nearby(n,"dock",DOCK_R))add(n,"food",1,fishCookable?foodUrgency-20:RAW_FISH_PRIORITY);
      for (const n of g.state.forage) if (n.amount > 0) add(n, "food", 2, foodUrgency+(n.cropCandidate&&!t.cultivated?.length?35:0));
      }
      // Keep the original position between building and timber tasks.
      if(t.id===0&&list.length-foodStart>=64)
        this.foodBands.set(list,{start:foodStart,end:list.length,cells:new Map()});
      const woodPriority=Math.max(15,95-t.wood*.35);
      // BT1-7: a site blocked on wood sat idle for minutes while foragers (180/320) outranked every tree (<=185). While food holds for
      // at least a minute, the tree nearest the camp gets one worker slot above food; the rest of the village keeps eating.
      let woodAnchor:Node|null=null;
      const cookWood=cookingWoodShort(g,t.id); // FAM6: cooks cannot work without firewood
      if(cookWood||needed.has("wood")&&reserve>=WOOD_ANCHOR_MIN_RESERVE&&reserve<240){
        const cp=g.campOf(t.id);let best=Infinity;
        for(const n of g.state.trees)if(n.amount>0){const d=Math.hypot(n.x-cp.x,n.z-cp.z);if(d<best&&!this.blockedResource(n)&&!trespass(n)){best=d;woodAnchor=n;}}
      }
      {
        // PERF2: the tree tasks are not objects (4.5 thousand per people per second): which trees stand is read once for everybody, and slots and priority are worked
        // out for a tree when assign() weighs it. Same inclusion tests, priorities and slots as add() gives, from this rebuild's numbers; list position is recorded.
        const trees=this.treeNodes(g),blocked=this.blockedFlags(trees),woodBonus=needed.has("wood")?90:0;
        if(!stood){stood=this.treeStand(trees);}
        const claimed=claimants.length>0,anchor=woodAnchor,anchorSlots=cookWood?COOK_WOOD_SLOTS:1,anchorPriority=foodUrgency+25,shut=capped&&(fullKind.wood??=resourceFull(g,t.id,"wood")||plentyOf(g,t.id,"wood"));
        const marks=t.id===0&&g.chopMarks.size?new Set(g.chopMarks):null,offer={slots:0,priority:0},{incl,mark,tasks}=stood;
        const away=claimed&&!memoTrespass?trees.map((n,i)=>incl[i]>0&&!blocked[i]&&trespass(n)):null;
        const wood=(i:number)=>{
          if(!incl[i]||blocked[i])return null;const n=trees[i] as ResourceNode;if(shut&&!lodeOf(n))return null;
          offer.slots=n===anchor?anchorSlots:incl[i];
          offer.priority=(n===anchor?anchorPriority:marks?.has(n.id)?140:woodPriority)+woodBonus-(claimed&&(away?away[i]:trespass(n))?AUTO_TRESPASS_PENALTY:0);
          return offer;
        };
        const snap:TreeSnap={nodes:trees,incl,mark,tasks,at:list.length,wood,food:foodBands},old=this.districtsOf.get(t.id);
        if(old?.nodes===trees)snap.districts=old.districts;
        this.activeSnaps.set(t.id,snap);
      }
      const camp=g.campOf(t.id),stonePriority=Math.max(10,65-t.stone*.4);
      let workedStone=false;
      for (const n of g.state.stones)
        if (
          n.amount > 0 &&
          (cornerstoneNear(n.x, n.z) || nearby(n, "quarry", QUARRY_R) ||
            Math.hypot(n.x - camp.x, n.z - camp.z) < 28) &&
          directEnough(g,n,t.id) // PLAY1: shared-routes Auto: no outcrop behind a long detour
        ){
          add(n, "stone", rockSlots(n,"stone"), stonePriority);workedStone=true;}
      // BT3-10: a site blocked on stone with no worked outcrop sat 1000+ s. With Auto work on, the nearest explored outcrop in
      // reach takes two miners until a quarry stands (planPlayerQuarry lays one out); the rest of the village keeps working.
      const needStone=(t.id===0||sharedAuto(g,t.id))&&(needed.has("stone")||stoneShort(g,t.id));
      if((needStone||t.id===0&&(g.state.laborPolicy==="stone"||g.state.units.some(u=>u.team===0&&u.hp>0&&u.jobLock&&u.job==='stone')))&&(reserve>=WOOD_ANCHOR_MIN_RESERVE||sharedAuto(g,t.id)&&spares(g,t.id))){
        const far=stoneReach(g,STONE_SUPPLY_RULES.anchorRange,n=>trespass(n)||list.some(t=>t.kind==='stone'&&t.node.id===n.id),true,t.id);
        if(far)add(far.node,"stone",rockSlots(far.node,"stone"),stonePriority);
        // PLAY1 (BT10-1): one anchor outcrop is two miners at most, and when its path is blocked (retry timer) nobody mines at all: with a site waiting, the next nearest outcrops take
        // two miners each too (shared-routes worlds, Auto work on; the legacy single anchor is untouched elsewhere).
        if(far&&(needStone||!workedStone)){
          const taken=new Set<number>([far.node.id]);
          for(let k=0;k<2;k++){const more=stoneReach(g,STONE_SUPPLY_RULES.anchorRange,n=>trespass(n)||taken.has(n.id)||list.some(t=>t.kind==='stone'&&t.node.id===n.id),true,t.id);if(!more)break;taken.add(more.node.id);add(more.node,"stone",rockSlots(more.node,"stone"),stonePriority);}
        }
      }
      if(lazy){
        const snap=this.activeSnaps.get(t.id)!,ore=(kind:"copper"|"iron",base:number)=>{const nodes=g.state[kind],priority=base+(needed.has(kind)?90:0),places=new Map<number,number>(); // each rock's room is measured once a rebuild, and only when somebody weighs it
          return this.band(nodes,standing(nodes,0),kind,i=>{let n=places.get(i);if(n===undefined)places.set(i,n=rockSlots(nodes[i] as ResourceNode,kind));return n;},()=>priority);};
        snap.oreAt=list.length;snap.ore=[...(t.age>=1?[ore("copper",45-t.copper*.25)]:[]),...(t.age>=2?[ore("iron",40-t.iron*.25)]:[])];
      }else{
      if (t.age >= 1 || t.id===0)
        for (const n of g.state.copper) if (n.amount > 0) add(n, "copper", rockSlots(n,"copper"), 45 - t.copper * 0.25);
      if (t.age >= 2)
        for (const n of g.state.iron) if (n.amount > 0) add(n, "iron", rockSlots(n,"iron"), 40 - t.iron * 0.25);
      }
      for(const n of purposeSeams(g,t.id))add(n,"copper",Math.max(2,rockSlots(n,"copper")),45); // tin, salt springs, silver: only for the town that came for them
      const tamedBy=new Set<number|undefined>(g.state.units.filter(u=>u.hp>0&&u.team===t.id&&u.tamingWork).map(u=>u.tamingWork!.animal)); // PERF2: once per rebuild instead of a scan of every resident per animal
      const hideBoost=reserve>=240?hideHuntBoost(g,t.id):0;
      const protection=new Map<Critter['species'],boolean>();
      const preyStart=list.length;
      if(lazy){
        game??=wildGame(g);const {nodes,live}=game,sated=rawMeatSaturated(g,t.id),winter=phase===3?35:-10;
        if(!sated)for(let i=0;i<nodes.length;i++)if(live[i]===1&&!protection.has(nodes[i].species)&&!huntable(g,nodes[i],t.id,NOBODY,protection)&&protection.get(nodes[i].species)===undefined)protection.set(nodes[i].species,false);
        const carcassPriority=foodUrgency+100+0,gamePriority=foodUrgency+winter+hideBoost;
        this.activeSnaps.get(t.id)!.prey=this.band(nodes,live,"food",i=>live[i]===2?2:1,i=>live[i]===2?carcassPriority:gamePriority,i=>sated||live[i]===1&&(tamedBy.has(nodes[i].id)||protection.get(nodes[i].species)===true));
      }else
      for (const n of g.state.wildlife)
        if (huntable(g,n,t.id,tamedBy,protection)&&!rawMeatSaturated(g,t.id)&&!huntTargetBlocked(g,n.id)) add(n, "food", n.hp<=0?2:1, foodUrgency + (n.hp<=0?100:phase===3?35:-10) + (n.hp>0?hideBoost:0)); // CLOTH2: live game is worth more while many people are bare and hides are short
      if(t.id===0)this.activeSnaps.get(t.id)!.preyStart=preyStart;
      this.tasks.set(t.id, list);
    }
  }
  assign(g: Game, u: Unit) {
    // The cargo-return branch must not replace a committed animal's pen journey.
    if(u.packPastureOrder&&u.packPastureOrder.phase!=='queued')return;
    if(u.housingWorkId!==undefined||u.housingUse&&!u.housingUse.paused)return;
    if(u.coastalCommissionId||u.coastalVoyageId||u.productionProjectId||u.campMoveId||u.seasonCampId||u.contactDemand||u.contactAttackTargetId!==undefined||u.societyMissionId||u.coastalVoyageId||u.coastalCommissionId||u.prisoner||u.escortId!==undefined||u.conflictIntent==='occupy'||u.conflictIntent==='capture')return;
    if(Object.values(u.itemCargo||{}).some(n=>(n||0)>0)){u.order='return';u.node=null;u.workReason='Delivering carried materials before another assignment';return;}
    if(u.team===0&&!u.jobLock&&u.camper===undefined&&!workerAuto(g,u.homeHall)&&g.state.laborPolicy!=='food'){u.order=u.carry>0?'return':'hold';u.node=null;u.workReason=u.carry>0?'Delivering supplies before waiting for your order':'Manual work — select this resident and give an order';return;}
    if(u.prisoner){u.order='hold';u.node=null;u.target=null;u.workReason='Custody and release need their own orders; no automatic labor';return;}
    if(u.waterWork&&!u.waterWork.paused)return;
    if((u.waterWork?.liters??0)>0){u.order='return';u.workReason='Delivering carried drinking water before another assignment';return;}
    if (isDependent(g, u)) {
      u.workReason = "Growing up — supported by the village";
      return;
    }
    if ((u.workCheckAt || 0) > g.state.time) return;
    // Spread retries so a large idle population does not all rescan on one frame.
    u.workCheckAt = g.state.time + 0.75 + (u.id % 17) / 34;
    this.refresh(g);
    this.labelNavigation(g);
    const origin = this.component(g, u.x, u.z);
    const carrierCut = carrierCutter(g, u); // forces layer: null unless a bridge is closed to this carrier
    if (u.carry > 0) {
      u.order = "return";
      u.workReason = "Delivering carried supplies";
      return;
    }
    if(u.team===0&&g.state.laborPolicy==="explore"&&!u.jobLock&&reserveSeconds(g)>=240){
      const adults=g.state.units.filter(p=>p.team===0&&p.hp>0&&p.type==="worker"&&!isDependent(g,p));
      const active=adults.filter(p=>p.expedition&&!p.expedition.returning).length;
      const limit=Math.min(3,Math.max(1,Math.floor(adults.length/4)));
      if(active<limit){const next=g.findExploreTarget(u);if(next&&beginExpedition(g,u)){
        g.interruptMission(u);u.order="explore";u.tx=next.x;u.tz=next.z;u.node=null;u.target=null;u.job=null;u.pillage=-1;u.attackDestination=null;u.workReason="Village exploration focus — searching for resources and neighbours";return;
      }}
    }
    if (this.occupiedAt !== g.state.time) {
      this.occupiedAt = g.state.time;
      this.occupancy.clear();
      for (const other of g.state.units) {
        if (
          other.hp <= 0 ||
          other.emergency ||
          !other.node ||
          !["gather", "build"].includes(other.order)
        )
          continue;
        const key = String(other.node.id)+(other.order==="build"?":build":":gather");
        this.occupancy.set(key, (this.occupancy.get(key) || 0) + 1);
      }
    }
    const list = this.tasks.get(u.team) || [];
    const snap = this.activeSnaps.get(u.team);
    let best = null as Task | null,
      score = -Infinity;
    let occupied = false,
      unsafe = false;
    const materialTargets=u.team===0?null:{...onceAStep(g,'materials',u.team,()=>rivalMaterialTargets(g,u.team))},materialStocks=g.tribe(u.team);
    // One rule for logs and stone (autoLabour.ts) wherever Auto runs; the ruler's own aims enter it as floors. Ore stays with the ruler.
    const shared=u.team!==0&&sharedAuto(g,u.team);
    const materialPriorities = u.team===0 ? null : Object.fromEntries(
      ((shared?["copper","iron"]:["wood","stone","copper","iron"]) as ResKind[]).map(kind=>[kind,rivalMaterialPriority(g,u,kind,materialTargets!)]));
    // These predicates are invariant during one synchronous assignment scan.
    // Rebuild them on every assignment so deaths, diplomacy and completed work
    // are immediately visible without a cross-frame cache.
    // Count the nearby work hazards and search parties in the same live
    // population pass. Nothing is shared with the next worker, even when
    // both turn up at the same simulation time. A search alone never needs
    // diplomacy. Rivals do not use the player's search party limits.
    let foeList:Unit[]|null=null,peopleCounted=false;
    let adults=0,foodScouts=0,cutters=0,miners=0,ownTimber=0;
    const scanPeople=(danger:boolean)=>{
      if(!danger&&u.team===0){const s=searchesFromRoll(g,u);if(s){adults=s.adults;foodScouts=s.food;cutters=s.wood;miners=s.stone;ownTimber=u.hp>0&&u.order==='explore'&&u.searchJob==='wood'?1:0;return;}}
      let lastTeam=u.team,hostile=false;
      for(const p of g.state.units){
        if(p.team===u.team){
          if(u.team!==0||!(p.hp>0))continue;
          if(p.type==="worker"&&!isDependent(g,p))adults++;
          if(p.order!=="explore")continue;
          if(p.id===u.id){
            if(p.searchJob==="wood")ownTimber++;
          }else if(p.searchJob==="food"||p.searchJob==="hunt")foodScouts++;
          else if(p.searchJob==="wood")cutters++;
          else if(p.searchJob==="stone")miners++;
        }else if(danger&&p.hp>0){
          if(p.team!==lastTeam){lastTeam=p.team;hostile=g.isFoe(u.team,p.team);}
          if(hostile)foeList!.push(p);
        }
      }
    };
    const foes=()=>{
      if(!foeList){
        foeList=[];const teams=peopleByTeam(g);
        if(!teams){scanPeople(true);peopleCounted=true;}
        else for(const [team,people] of teams)if(team!==u.team&&g.isFoe(u.team,team))for(const p of people)if(p.hp>0&&p.team===team)foeList.push(p);
      }
      return foeList;
    };
    const workRange=u.team===0?null:onceAStep(g,'range',u.team,()=>rivalWorkRangeContext(g,u.team));
    const forageReach=u.team===0?0:rivalForageReach(g,u.team);
    const sowPush=(u.team!==0||playerSowingRules(g))&&rivalSowingCrewShort(g,u.team);
    let lumberList:Building[]|null=null,quarryList:Building[]|null=null; // PERF2: built on first use
    const lumberSites=()=>lumberList??=g.state.buildings.filter(b=>b.team===u.team&&b.type==='lumber'&&g.finished(b));
    const quarrySites=()=>quarryList??=g.state.buildings.filter(b=>b.team===u.team&&b.type==='quarry'&&g.finished(b));
    // Food stock, household membership and storage stay fixed during scoring.
    // Reuse only within this scan; the next resident sees all live changes.
    let taskFoodTarget: number | undefined, taskReserve: number | undefined;
    const foodTarget = () => taskFoodTarget ??= foodWorkTarget(g, u.team, u);
    const reserve = () => taskReserve ??= reserveSeconds(g, u.team);
    let rawBacklog:boolean|undefined;const cerealBacklog=()=>rawBacklog??=!!((g.tribe(u.team).items?.grainSheaves||0)>=8||(g.tribe(u.team).items?.roughGrain||0)>=6||g.state.units.some(p=>p.team===u.team&&p.hp>0&&(p.itemCargo?.grainSheaves||0)>=8));
    // COLD2: in the coldest weeks routine work stays within reach of a hearth (shared-routes Auto worlds, team 0, not a player-locked job); null otherwise
    const coldHs=!u.jobLock&&deepCold(g,u.team)?hearthsOf(g,u.team):null,coldFuelLow=(g.tribe(u.team).wood||0)<40;
    const urgent=(u.team===0?urgentFoodResponse(g,u)||g.state.laborPolicy==='food'&&reserve()<240:shared&&urgentFoodResponse(g,u))&&!u.jobLock&&!isExcused(g,u)&&(g.state.laborPolicy==='food'&&u.team===0||!sharedAuto(g,u.team)||foodGuardHolds(g,u)||emergencyFuelWorker(g,u)), fuel=urgent&&emergencyFuelWorker(g,u);
    const localFood=localFoodCrew(g,u);
    let emergencyKitchen:boolean|undefined;
    const priorities=labourPriorities(g,u,reserve,!urgent,materialTargets??undefined);
    const heldToFood=shared&&foodGuardHolds(g,u);
    const stoneSupplyNeeded=!urgent&&priorities?.short===true;
    const labour=priorities?.boost??null;
    // where food is dear its call is louder: the few hands the larder can spare (autoWorth.ts) must still hear the other work
    if(labour&&!urgent){const louder=reserve()<90?190:reserve()<240?60:0;if(labour.wood)labour.wood+=louder;if(labour.stone)labour.stone+=louder;}
    // PERF2: wood and stone tasks are most of the list. Once a task is chosen, one that cannot beat it even with no occupancy penalty is skipped before
    // the route, danger and slot tests (they only matter when nothing was chosen). The bound repeats value's own arithmetic, so ties and order are untouched.
    // Team 0 keeps scanning until the starvation guard has been consulted once: that call refreshes a time-keyed cache, so it must happen exactly as before.
    let cornerstoneList:Building[]|null=null; // g.cornerstoneAt reduced to a per-assignment list (same filter; only its truthiness is used)
    const cornerstones=()=>cornerstoneList??=g.state.buildings.filter(b=>b.team===u.team&&b.type==="cornerstone"&&g.finished(b));
    const cornerstoneNear=(x:number,z:number)=>{for(const b of cornerstones())if(Math.hypot(b.x-x,b.z-z)<=CORNERSTONE_R)return true;return false;};
    let guardTouched=u.team!==0;
    const sharedWorkRoutes=g.state.worldOptions?.flowFieldVersion===1;
    const sowingCeiling=sowPush?Math.max(0,RIVAL_GROWTH_RULES.sowingPush):0;
    // A hall's automatic jobs stay inside its district. Directed orders can cross.
    const halls=u.team===0&&!u.jobLock&&u.homeHall!==undefined&&g.state.settlements?.halls.length?
      g.state.buildings.filter(b=>b.type==='townhall'&&b.team===0&&b.hp>0&&g.finished(b)):[];
    const home=halls.length>1?halls.find(h=>h.id===u.homeHall):undefined;
    const tents=campHome(g,u); // who has a camp of their own works round it
    // A profession is a preference, never a lock. Shortages, manual work,
    // and seasonal downtime can still borrow a worker.
    const professionWeights=new Map<SkillId,number>();
    const professionBonus=(task:Task)=>{
      if(u.team!==0&&!shared||u.jobLock||urgent)return 0;
      const skill=taskProfession(task),cached=professionWeights.get(skill);if(cached!==undefined)return cached;
      const record=u.skills,weight=(u.profession===skill?100:0)+(record?Math.round(entryMastery(record,skill)*55+(skillAptitude(record,skill)-.7)*20):0);professionWeights.set(skill,weight);return weight;
    };
    const foodRange=urgent?200:100;
    const call=u.jobLock||urgent?null:purposeCall(g,u,()=>reserve()>=240&&!heldToFood),TOWN_WORK=220; // what the town is there for goes before the other work of a fed town, for at most half its hands
    let detour:ReturnType<typeof timberDetour>|undefined;
    let distant=null as Task|null,distantScore=-Infinity;
    const consider = (task: Task, districtChecked = false): void => {
      if(tents&&!u.jobLock&&(task.node.x-tents.x)**2+(task.node.z-tents.z)**2>OWN_CAMP.reach**2)return;
      if(!districtChecked&&home&&!urgent&&!(task.kind==='wood'&&g.chopMarks.has(task.node.id))){
        const d=(home.x-task.node.x)**2+(home.z-task.node.z)**2;
        for(const h of halls)if(h!==home){
          const other=(h.x-task.node.x)**2+(h.z-task.node.z)**2;
          if(other<d||other===d&&h.id<home.id)return;
        }
      }
      if (best!==null&&guardTouched&&(task.kind==='wood'||task.kind==='stone')) {
        const dist0=Math.hypot(task.node.x - u.x, task.node.z - u.z);
        const bonus0=u.team === 0 && ((g.state.laborPolicy === "wood" && task.kind === "wood") || (g.state.laborPolicy === "stone" && task.kind === "stone") || (g.state.laborPolicy === "hunt" && "species" in task.node))
          ? (reserve()<90?80:240) : 0;
        const ub=task.priority + professionBonus(task) + bonus0 + (labour?labour[task.kind]:0) + sowingCeiling + (materialPriorities?.[task.kind]||0) + (task.kind==='wood'?35:0) + (call?TOWN_WORK:0) - dist0 * 0.8;
        if (ub <= score) return;
      }
      if (u.team === 0 && !("type" in task.node) &&
          ("species" in task.node&&task.node.hp>0 ? !g.visibleAt(task.node.x, task.node.z) : !g.exploredAt(task.node.x, task.node.z))) return;
      if (shared && "species" in task.node && task.node.hp>0 && !seenNow(g,u.team,task.node.x,task.node.z)) return; // game nobody has in sight is not hunted
      const preparingField =
        task.kind==='food' && "type" in task.node && task.node.type === "farm" && calendar(g).phase < 2;
      const harvestingField = task.kind==='food' && "type" in task.node && task.node.type === "farm" && calendar(g).phase>=2;
      const deferredHarvest=harvestingField&&rawCerealField(task.node as Building)&&!u.jobLock&&reserve()<240&&cerealBacklog();
      const preserving = task.kind==='food' && "type" in task.node && task.node.type === "warehouse";
      if (preserving && !preservationAvailable(g, task.node as Building)) return;
      if (!urgent && task.kind === "food" && !preparingField && !harvestingField && !preserving && g.tribe(u.team).food >= foodTarget())
        return;
      if(urgent&&task.kind!=="food"&&!(fuel&&task.kind==="wood"))return;
      if(u.team===0&&g.state.laborPolicy==="food"&&reserve()<240&&task.kind!=="food"&&!u.jobLock&&!(fuel&&task.kind==="wood"))return;
      // Secure-food people never chop logs unless given an explicit timber job.
      if(u.team===0&&g.state.laborPolicy==="food"&&task.kind==="wood"&&!(u.jobLock&&u.job==="wood")&&!fuel)return;
      // Starvation guard: the held share of free hands does food work only.
      if(u.team===0&&task.kind!=="food"&&!(u.jobLock&&u.job===task.kind)&&(guardTouched=true,foodGuardHolds(g,u)))return;
      if(heldToFood&&task.kind!=="food"&&!(u.jobLock&&u.job===task.kind))return;
      if (u.jobLock && u.job && task.kind !== u.job) return;
      const called=!!call&&task.kind!=='build'&&call(task.kind,task.node),seam=task.kind==='copper'&&lodeOf(task.node as ResourceNode)!==null;
      if(seam&&!called&&!u.jobLock)return;
      if(materialTargets&&!u.jobLock&&!seam&&RIVAL_MATERIALS.includes(task.kind)&&materialStocks[task.kind as RivalMaterialKind]>=materialTargets[task.kind as RivalMaterialKind]*(called?3:1))return; // a town that digs for a living digs for trade too
      if (u.huntOnly && !urgent && reserve()>=90 && !("species" in task.node)) return;
      if (u.blockedTask === task.node.id && (u.retryWorkAt || 0) > g.state.time || nodeShunned(g,u.team,task.node.id)) return;
      if ("hp" in task.node && task.node.hp <= 0 && !("species" in task.node&&huntable(g,task.node,u.team))) return;
      if ("amount" in task.node && task.node.amount <= 0) return;
      if(task.kind==='build'){const b=task.node as Building;if(sharedWorkRoutes&&b.sitePreparation&&b.sitePreparation.completedAt===undefined&&b.sitePreparation.cancelledAt===undefined&&(u as {sitePreparationId?:number}).sitePreparationId!==b.id)return; // START1: a site still being cleared takes its clearing crew (capped) from the site review, not idle builders from the board
   if(!hasConstructionWork(b)||b.planPaused||b.renovation&&(!housingOwnerCanContinue(b.renovation,u.team)||b.renovation.mode==='new'&&!knowsHousing(u)))return;}
      if (
        task.kind==='food' && "type" in task.node &&
        task.node.type === "farm" &&
        !farmAvailable(g, task.node as Building)
      )
        return;
      const distance = Math.hypot(task.node.x - u.x, task.node.z - u.z);
      // Routine labor must not chase a herd or successive trees across the world.
      // New settlements have their own hall; scouts and traders travel separately.
      if (u.team !== 0 && !("type" in task.node) &&
          !called&&!workRange!(task.node.x,task.node.z,task.kind as ResKind)) return;
      const lumberWork = task.kind === "wood" && lumberSites().some(b=>Math.hypot(b.x-task.node.x,b.z-task.node.z)<=LUMBER_R);
      // An explicit timber focus may use discovered forests beyond routine range.
      // Connectivity, danger checks and the two-cutter reservation still apply.
      const timberFocus = u.team===0 && task.kind==='wood' &&
        (g.state.laborPolicy==='wood' || (u.jobLock && u.job==='wood'));
      const stoneFocus=task.kind==='stone'&&(stoneSupplyNeeded||u.team===0&&(g.state.laborPolicy==='stone'||u.jobLock&&u.job==='stone'));
      const routineRange = task.kind==='food'?foodRange:stoneFocus?320:timberFocus ? 220 : 100;
      // PERF2: settlement work only matters once a task is beyond routine range, so the (pure) tests for it run only then.
      let settlementWork = false;
      if (distance > routineRange) {
        const markedWork = u.team === 0 && task.kind === "wood" && g.chopMarks.has(task.node.id);
        const rivalOutpostWork = u.team!==0 && (forageReach>70&&task.kind==='food'&&workRange!(task.node.x,task.node.z,'food' as ResKind) || (RIVAL_MATERIALS.includes(task.kind)&&workRange!(task.node.x,task.node.z,task.kind as ResKind)) ||
          (task.kind==='build'&&'type' in task.node&&['lumber','quarry'].includes(task.node.type)&&Math.hypot(task.node.x-g.campOf(u.team).x,task.node.z-g.campOf(u.team).z)<RIVAL_RESOURCE_RANGE));
        // Completed quarries remain real workplaces after a miner unloads at home.
        // All route, danger and worker-slot checks below still apply.
        const quarryWork = MINED_KINDS.includes(task.kind) &&
          ("type" in task.node ? task.node.type === "quarry" && task.node.team === u.team && g.finished(task.node) :
            quarrySites().some(b=>Math.hypot(b.x-task.node.x,b.z-task.node.z)<=QUARRY_R));
        settlementWork = rivalOutpostWork || lumberWork || quarryWork || markedWork || cornerstoneNear(task.node.x, task.node.z) ||
          (task.kind === "build" && "type" in task.node && task.node.type === "cornerstone");
      }
      const bankFish = "kind" in task.node && task.node.kind === "fish";
      if ((distance > routineRange && !settlementWork) || (!bankFish && (u.haulage==="canoe" ? ("type" in task.node ? !g.interactionSpot(u,task.node) : !connectedForUnit(g,u,task.node.x,task.node.z)) : !origin || ("type" in task.node&&task.node.type==="bridge" ? !bridgeApproach(g,u,task.node) : this.taskComponent(g, task.node) !== origin)))) return;
      if (carrierCut && !bankFish && u.haulage !== "canoe" && carrierCut(task.node.x, task.node.z)) return;
      if (
        foes().some(e=>Math.hypot(e.x-task.node.x,e.z-task.node.z)<14)
      ) {
        unsafe = true;
        return;
      }
      if(coldHs&&task.kind!=='build'&&coldTaskTooFar(coldHs,task.node.x,task.node.z,task.kind,reserve(),coldFuelLow))return;
      const count = this.occupancy.get(String(task.node.id)+(task.kind==="build"?":build":":gather")) || 0;
      if (count >= task.slots) {
        occupied = true;
        return;
      }
      const policy = g.state.laborPolicy;
      const bonus =
        u.team === 0 && ((policy === "wood" && task.kind === "wood") || (policy === "stone" && task.kind === "stone") || (policy === "hunt" && "species" in task.node))
          ? (reserve()<90?80:240)
          : u.team===0 && policy === "food" && task.kind === "food"
          ? 70
          : u.team===0 && policy === "build" && task.kind === "build"
            ? 90
            : 0;
      // Existing stored food gets first use of real processing slots. A full
      // kitchen lowers upstream urgency; it must not forbid saving ripe crops.
      const priority=deferredHarvest?Math.min(task.priority,330):task.priority;
      const sowing=sowPush&&preparingField&&((task.node as Building).crop?.year!==calendar(g).year||((task.node as Building).crop?.planted??0)<1||(u.team===0||shared)&&((task.node as Building).crop?.tended??0)<1)?RIVAL_GROWTH_RULES.sowingPush:0;
      // Ready-to-eat food and existing carcasses beat slow sowing and raw backlogs.
      const immediate=urgent?task.kind==='wood'&&fuel?650:task.kind==='food'?
        preparingField?(sowPush?SOWING_CREW_IN_HUNGER:-550):preserving?-350:'kind' in task.node&&task.node.kind==='forage'?250:
        harvestingField&&!rawCerealField(task.node as Building)?280:'species' in task.node&&task.node.hp<=0?230:
        bankFish&&!(emergencyKitchen??=fishCookableForEmergency(g,u.team))?-180:0:0:0;
      // In a shortage compare travel plus processing time before normal work
      // bonuses. A large raw stock cannot feed people waiting for a meal.
      const directMeal=task.kind==='food'&&(('kind' in task.node&&task.node.kind==='forage')||
        (harvestingField&&!rawCerealField(task.node as Building)));
      const quickMeal=urgent&&directMeal&&!fuel?1200-distance*2-count*20:0;
      const value = quickMeal + priority + professionBonus(task) + immediate + bonus + (localFood&&task.kind==="food"?200:0) + (labour&&(task.kind==='wood'||task.kind==='stone'||task.kind==='build')?labour[task.kind]:0) + sowing + (seam?0:materialPriorities?.[task.kind]||0) + (called?TOWN_WORK:0) + (lumberWork ? 35 : 0) - distance * 0.8 - count * 15;
      if(value>score&&sharedWorkRoutes&&task.kind==='wood'&&distance<=LOCAL_TIMBER_RANGE&&
         !u.jobLock&&!u.haulage&&!u.boat&&!u.hullRecovery&&!(u.team===0&&g.chopMarks.has(task.node.id))){
        detour??=timberDetour(g,u);
        if(detour(task.node.x,task.node.z,distance)){
          if(value>distantScore){distant=task;distantScore=value;}
          return;
        }
      }
      if (value > score) {
        if(bankFish&&!fishingBank(g,u,task.node as ResourceNode))return;
        score = value;
        best = task;
      }
    };
    // Only a finished cornerstone can extend the player's food range.
    // Read live positions (especially moving animals) and keep task order.
    // Buildings still run all field, kitchen and preservation checks.
    const scan=(start:number,end:number)=>{
      for(let i=start;i<end;i++){
        const task=list[i],n=task.node;
        if(u.team===0&&task.kind==='food'&&!("type" in n)&&
           (Math.abs(n.x-u.x)>foodRange||Math.abs(n.z-u.z)>foodRange)&&
           !cornerstoneNear(n.x,n.z))continue;
        consider(task);
      }
    };
    if (!snap) scan(0,list.length);
    else {
      // PERF2: the tree tasks sit between the forage and stone tasks, so the scan keeps that position; only trees that can pass the range tests are turned into tasks.
      const band=u.team===0?this.foodBands.get(list):undefined;
      // A cornerstone can extend gathering outside the worker's box.
      // Recheck each exact position and score candidates in source order.
      const scanFood=(section:FoodBand)=>{
        for(const i of foodCandidates(section,list,u,foodRange)){
          const task=list[i],n=task.node;
          if(Math.abs(n.x-u.x)<=foodRange&&Math.abs(n.z-u.z)<=foodRange)consider(task);
        }
      };
      if(band&&!cornerstones().length){
        scan(0,band.start);
        scanFood(band);
      }else scan(0,snap.at);
      const scanBands=(bands:Band[]|undefined,food:boolean)=>{for(const b of bands??[])for(const i of this.inReach(g,u.team,b.nodes,food)){const task=this.bandTask(b,i);if(task)consider(task);}};
      scanBands(snap.food,true);
      const nodes = snap.nodes;
      // These rules disqualify every tree before scoring. Do not allocate a
      // world-sized list for food crews or a society with enough timber.
      // Preserve the first lazy guard check and the order of all other tasks.
      // A locked non-timber worker rejects every tree. A stale food guard
      // still needs the original scan to refresh at the first eligible task.
      const skipWood=(urgent&&!fuel)||
        (u.jobLock&&u.job&&u.job!=='wood'&&(u.team!==0||foodGuardFresh(g)))||
        (u.team===0&&g.state.laborPolicy==='food'&&!fuel&&!(u.jobLock&&u.job==='wood'))||
        heldToFood&&!(u.jobLock&&u.job==='wood')||
        (materialTargets&&!u.jobLock&&materialStocks.wood>=materialTargets.wood*(call?3:1))||
        (u.team===0&&guardTouched&&foodGuardFresh(g)&&!(u.jobLock&&u.job==='wood')&&foodGuardHolds(g,u));
      // Reject other towns' trees before materialising tasks. A live mark
      // overrides the boundary, and urgent or directed crews have no limit.
      const districts = !skipWood && home && !urgent ? this.treeDistricts(snap, halls) : undefined;
      if(districts)this.districtsOf.set(u.team,{nodes,districts});
      const elsewhere=(i:number)=>districts!==undefined&&this.treeTown(districts,nodes,i)!==home!.id&&!g.chopMarks.has(nodes[i].id);
      if(!skipWood)for (const i of this.candidateTrees(g, u, snap, lumberSites, cornerstones, i=>!elsewhere(i)&&snap.wood(i)!==null&&g.exploredAt(nodes[i].x,nodes[i].z))) {
        if (elsewhere(i)) continue;
        const offer = snap.wood(i);
        if (!offer) continue;
        let task = snap.tasks[i];
        if (!task) { task = { node: nodes[i], kind: "wood", slots: 0, priority: 0 }; snap.tasks[i] = task; }
        task.slots = offer.slots; task.priority = offer.priority;
        consider(task, true);
      }
      const start=snap.preyStart;
      if(this.inResidentTurns&&u.team===0&&start!==undefined&&list.length-start>=64&&!cornerstones().length){
        scan(snap.at,start);
        // A reset or a rebuild during another resident's turn replaces the list.
        if(this.preyBand?.list!==list)
          this.preyBand={list,start,end:list.length,cells:new Map()};
        scanFood(this.preyBand);
      }else{
        const ore=snap.oreAt??list.length;
        scan(snap.at,ore);
        scanBands(snap.ore,false);
        scan(ore,list.length);
        const prey=snap.prey;
        if(prey){ // game moves: its place now decides, against the same ground a people hunts (rivalWorkRangeContext)
          const at=g.campOf(u.team),r=Math.max(70,forageReach),spots:{x:number;z:number}[]=[at];
          for(const b of g.state.buildings)if(b.team===u.team&&(b.type==="townhall"||b.type==="cornerstone")&&g.finished(b))spots.push(b);
          let looked=false; // the first live animal on offer is always weighed: that is what keeps this people's picture of what it sees (seenNow) up to date
          for(let i=0;i<prey.nodes.length;i++){
            if(!prey.live[i])continue;const n=prey.nodes[i];
            if(!spots.some(p=>Math.abs(p.x-n.x)<=r&&Math.abs(p.z-n.z)<=r)){if(looked||prey.live[i]!==1||prey.skip?.(i))continue;}
            if(prey.live[i]===1&&!prey.skip?.(i))looked=true;
            const task=this.bandTask(prey,i);if(task)consider(task);
          }
        }
      }
    }
    // A long walk loses to an equivalent local tree. Keep it if it is the
    // only option or carries higher priority, including scarce cooking fuel.
    if(distant&&distantScore>score&&(!best||best.kind!=='wood'||best.priority<distant.priority||
       Math.hypot(u.x-best.node.x,u.z-best.node.z)>LOCAL_TIMBER_RANGE))best=distant;
    if (!best) {
      const otherWork=()=>{
        if(u.jobLock||unsafe||u.carry>0||!sharedAuto(g,u.team)||isExcused(g,u)||!urgent&&!foodGuardHolds(g,u))return false;
        excuse(g,u);u.workCheckAt=0;this.assign(g,u);return true;
      };
      let counted=peopleCounted;
      // bread is seen to: whoever finds nothing at hand looks for what is scarce instead of more game
      const fed=!u.huntOnly&&!u.jobLock&&onceAStep(g,'bread',u.team,()=>breadSeenTo(g,u.team));
      const search=fed?((t=>(t.stone||0)*2<(t.wood||0)||(t.stone||0)<20?"stone":"wood")(g.tribe(u.team))):u.huntOnly||g.state.laborPolicy==="hunt"?"hunt":u.jobLock&&u.job?u.job:reserve()<240||onceAStep(g,'outlook',u.team,()=>outlookFoodUrgency(g,u.team))!==null||backfillUrgency(g,u.team)!==null?"food":g.state.laborPolicy;
      const coldStay=!!coldHs&&reserve()>=240; // COLD2: no searching unknown ground in the coldest weeks while the larder is safe
      if(u.team===0&&!coldStay&&["wood","food","hunt","stone"].includes(search||"")&&!(["food","hunt"].includes(search||"")&&g.tribe(u.team).food>=foodTarget())&&(!occupied||search==="wood"||search==="stone"||(["food","hunt"].includes(search||"")&&reserve()<240))&&!unsafe&&u.carry===0) {
        const foodSearch=["food","hunt"].includes(search||"");
        if(!counted){scanPeople(false);counted=true;}
        // Timber counts the current cutter. Food, stone and the fallback
        // search only count other residents already on that assignment.
        const searchers=foodSearch?foodScouts:search==="wood"?cutters+ownTimber:miners;
        if(foodSearch&&searchers>=Math.max(1,Math.ceil(adults/3))){if(otherWork())return;u.workReason="Food sites occupied — a search party is finding more";return;}
        if(search==="stone"&&searchers>=2){u.workReason="Two miners are already out looking for more stone";return;}
        if(search==="wood"&&searchers>=2){u.workReason="Two cutters per tree — a small party is looking for more timber";return;}
        const destination=u.order==="explore"?{x:u.tx,z:u.tz}:workSearchTarget(g,u);
        if(destination){u.searchJob=search as "wood"|"food"|"hunt"|"stone";u.order="explore";u.node=null;u.tx=destination.x;u.tz=destination.z;u.workReason=`Searching unknown ground for ${search==="hunt"?"herds":search==="wood"?"timber":search==="stone"?"stone outcrops":"food"}`;return;}
      }

      // Nothing known to do and nothing the chosen focus can search for (food stores full, quiet season):
      // look for timber or stone before standing idle, so a resident never waits without purpose.
      // Exploration focus already sent a provisioned party above. Extra
      // timber and stone searches would bypass its leave-at-home limit.
      if(u.team===0&&g.state.laborPolicy!=='explore'&&!urgent&&!u.jobLock&&!unsafe&&!coldStay&&u.carry===0&&!u.huntOnly&&g.state.autoWorkEnabled!==false){
        const need=g.tribe(u.team).wood<=g.tribe(u.team).stone*2?"wood":"stone";
        if(!counted)scanPeople(false);
        const pick=need==="wood"?(cutters<2?"wood":miners<2?"stone":null)
                                :(miners<2?"stone":cutters<2?"wood":null);
        const dest=pick?workSearchTarget(g,u):null;
        if(pick&&dest){u.searchJob=pick;u.order="explore";u.node=null;u.tx=dest.x;u.tz=dest.z;u.workReason=`Searching unknown ground for ${pick==="wood"?"timber":"stone outcrops"} while the work sites are quiet`;return;}
      }

      // Held to food with no food work to be had: other work, not waiting (the way out of hunger may be a store, stone or a roof).
      if(otherWork())return;
      u.workReason =
        g.tribe(u.team).food >= foodTarget() && (u.job === "food" || !u.jobLock)
          ? "There is food for a year and more — free for other work"
          : unsafe
            ? "Waiting for a safe work site"
            : occupied
              ? "All suitable work sites are occupied"
              : u.jobLock
                ? "No available work for the assigned job"
                : "No known reachable work — explore for resources or build an outpost";
      return;
    }
    if(best.kind==='wood'&&'kind' in best.node&&best.node.kind==='tree'&&!reserveTreeWorker(g,best.node as ResourceNode,u)){
      u.workReason='Tree slots reserved — finding another work site';u.node=null;u.order='idle';return;
    }
    const key = String(best.node.id)+(best.kind==="build"?":build":":gather");
    this.occupancy.set(key, (this.occupancy.get(key) || 0) + 1);
    u.searchJob=undefined;
    u.node = best.node;
    u.order = best.kind === "build" ? "build" : "gather";
    u.job = best.kind === "build" ? null : best.kind;
    if(u.team!==3&&!u.jobLock&&!urgent&&!u.profession)u.profession=taskProfession(best);
    u.tx = best.node.x;
    u.tz = best.node.z;
    u.stuckT = 0;
    u.workReason =
      best.kind === "build" ? "Building with a reserved work slot" : `Working: ${best.kind}`;
  }
}

export {emergencyResponse} from './defense';

/** AUTO7 (BT11b-1): `farRange` is how far a shared-routes Auto village looks for stone once nothing is left within `anchorRange`: seed 178642132 quarried out every outcrop within 70 m by t5600 (an outcrop holds 10-18 stone)
 * and stone sat at 22 for 2000 s with sites waiting; the next clusters stand 180-300 m out. */
export const STONE_SUPPLY_RULES={anchorRange:95,quarryRange:70,farRange:320,reviewSeconds:20,foodSeconds:90} as const;
/** Stone the work board already works for this team: an outcrop by a cornerstone, a finished quarry, or within 28 m of camp. */
export function workedOutcropExists(g:Game,team=0){
  const camp=g.campOf(team),quarries=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='quarry'&&g.finished(b));
  return g.state.stones.some(n=>n.amount>0&&(g.cornerstoneAt(n.x,n.z,team)||quarries.some(b=>Math.hypot(b.x-n.x,b.z-n.z)<QUARRY_R)||Math.hypot(n.x-camp.x,n.z-camp.z)<28)&&(team!==0&&!sharedAuto(g,team)||directEnough(g,n,team)));
}
/** Nearest explored, reachable outcrop with stone left within `range` of camp (player only reads explored ground). */
export function nearestOutcrop(g:Game,team:number,range:number,skip?:(n:Node)=>boolean,relaxed=false){
  const camp=g.campOf(team),known=team!==0&&!sharedAuto(g,team)?null:knownTo(g,team);const anchor=g.state.units.find(u=>u.team===team&&u.hp>0&&g.walkable(u.x,u.z)&&Math.hypot(u.x-camp.x,u.z-camp.z)<60)??camp;let best:ResourceNode|null=null,d0=Infinity;
  for(const n of g.state.stones){
    if(n.amount<=0)continue;
    const d=Math.hypot(n.x-camp.x,n.z-camp.z);if(d>range||d>=d0)continue; // distance first: most outcrops of a big map are far out of range
    if(known&&!known(n.x,n.z)||skip?.(n)||team===0&&autoSiteRules(g)&&nearAbandonedSite(g,'quarry',n.x,n.z))continue; // FAM2: not the outcrop a stuck quarry was just given up at
    if(!g.workBoard.connected(g,anchor.x,anchor.z,n.x,n.z))continue;
    if(known&&!relaxed&&!directEnough(g,n,team))continue; // PLAY1: not an outcrop behind a long detour (shared-routes worlds, Auto work on)
    best=n;d0=d;
  }
  return best?{node:best,distance:d0}:null;
}
/** AUTO7: the outcrop Auto work should dig or quarry next: the nearest direct one within `near`; failing that (the near ground is worked out) the nearest direct one within `farRange`, then any reachable one within it
 * (a long walk beats no stone at all). Shared-routes worlds with Auto work on; elsewhere exactly `nearestOutcrop(near)`. */
export function stoneReach(g:Game,near:number,skip?:(n:Node)=>boolean,manualFar=false,team=0){
  const first=nearestOutcrop(g,team,near,skip);
  if(first||!manualFar&&!sharedAuto(g,team))return first;
  return nearestOutcrop(g,team,STONE_SUPPLY_RULES.farRange,skip)??nearestOutcrop(g,team,STONE_SUPPLY_RULES.farRange,skip,true);
}
/** Player-facing reason a stone-blocked site will not fill on its own; null when stone is being worked or not needed. */
export function stoneSupplyHint(g:Game,team=0):string|null{
  if(!constructionDemand(g,team,'stone')||workedOutcropExists(g,team))return null;
  if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='quarry'&&!g.finished(b)))return 'No outcrop is worked yet: finish the quarry so miners can dig stone.';
  const far=nearestOutcrop(g,team,400);
  return far?`No outcrop is worked: build a quarry by the stone ${Math.round(far.distance)} m from camp (Build, Industry), or send miners there.`:'No stone is known nearby: explore for outcrops, then build a quarry.';
}
/** AUTO7: stone is wanted right now: a site waits for it or the stock is under the Auto floor. */
/** `share` of the town at the quarry whatever the season, while fewer than `yard` stones lie ready. */
export const STANDING_QUARRY={people:30,share:.05,yard:60,reserve:100,priority:620} as const;
export const stoneShortage=(g:Game,team=0)=>constructionDemand(g,team,'stone')||stoneShort(g,team);
const quarryReviews=perPeople();
/** A paid-up village begins one work at a time, but a plan that waits for stone must never hold up the quarry that would bring it. */
const stoneRelief=(g:Game,team:number)=>team===0&&!!g.state.fullAutonomy&&!!g.state.autoWorkEnabled&&!g.state.placing&&!g.state.founding&&constructionDemand(g,0,'stone');
/** Keep the normal reach and crew checks for distant quarries, without
 * turning an automatic stone request into a personal order for a food hand. */
export function autoQuarryCrew(g:Game,team=0){
  return freeConstructionHands(g,team).filter(u=>!foodGuardHolds(g,u)&&!urgentFoodResponse(g,u)&&
    !(team===0&&g.state.laborPolicy==='food'&&(u.job==='food'||u.foodRole||u.carryType==='food')));
}
export function placeAutoQuarry(g:Game,x:number,z:number,crew=autoQuarryCrew(g),team=0){
  if(!crew.length)return false;
  const count=g.state.buildings.length;
  if(!g.placeBuilding('quarry',x,z,team,undefined,undefined,false,0,undefined,true))return false;
  const site=g.state.buildings[count];
  if(!site||site.type!=='quarry')return false;
  if(site.build<1)assignPlacedConstruction(g,site,crew);
  return true;
}
/** With Auto work on, a site waiting on stone and no worked outcrop gets a quarry plan by the nearest explored outcrop in reach. */
export function planPlayerQuarry(g:Game,manualAllowed=false,team=0){
  if((team===0?g.state.autoWorkEnabled===false&&!manualAllowed:!sharedAuto(g,team))||g.state.ended||!g.tribe(team)?.alive)return false;
  if(!manualAllowed&&(!autoMayStartBuilding(g,team)&&!stoneRelief(g,team)||!mayLeave(g,team,STONE_SUPPLY_RULES.foodSeconds,2,60)))return false;
  if(!quarryReviews.due(g.state,team,STONE_SUPPLY_RULES.reviewSeconds))return false;
  if(!stoneShortage(g,team)||workedOutcropExists(g,team))return false; // AUTO5: a village short of stone for its own floor lays a quarry too
  if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='quarry'&&!g.finished(b)))return false;
  // Nobody at the face is no reason for another quarry: one that still holds stone serves a dozen people (a camp of seven once dug six).
  if(!manualAllowed&&g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='quarry'&&quarryAvailable(g,b)).length>=1+Math.floor(g.popNow(team)/12))return false;
  const far=stoneReach(g,STONE_SUPPLY_RULES.quarryRange,undefined,manualAllowed,team);if(!far)return false;
  const spot=g.findOpenSpot(far.node.x,far.node.z,'quarry',team);if(!spot)return false;
  const before=g.state.buildings.length;
  const placed=manualAllowed?g.placeBuilding('quarry',spot.x,spot.z,0):placeAutoQuarry(g,spot.x,spot.z,autoQuarryCrew(g,team),team);
  if(!placed||g.state.buildings.length===before)return false;
  if(team===0)g.banner(`${g.state.autoWorkEnabled===false?'A quarry was planned':'Auto work planned a quarry'} by the outcrop ${Math.round(far.distance)} m away: a site is waiting for stone`,4);
  return true;
}

export function neighborIntent(g: Game, team: number): "recover" | "trade" | "defend" | "raid" {
  return rivalOperationIntent(g,team,reserveSeconds(g,team));
}
