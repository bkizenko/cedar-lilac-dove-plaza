/** How a rival society grows when it has a competence profile (rivalCompetence.ts): the three rules that kept strong rivals at 7 to 16 people.
 *
 * 1. Foraging reach. Rival hands used to work wild food only within 70 m of the hall. A society that knows its land forages farther,
 *    scaled by its economy ability (70 to 180 m). The ground inside that reach counts as known; danger, routes and slots still apply, and
 *    the food walked in is the real stock of real patches, so nothing is created.
 * 2. Field headroom. Fields were sized to feed exactly the people already present, so stores never rose to the level births need
 *    (growthFoodNeed) and a society sat at its equilibrium forever. A profiled rival now plans fields for a few households of room it
 *    already has housing for. The fields still cost real seeds, logs and labour, and births still need real stored food.
 * 3. Own birth clock. Births no longer ride the player's birth timer: each rival has its own clock, quicker with a full larder and
 *    free beds, slower when crowded, scaled by its growth ability. A failed attempt (hungry, no room, too many children) retries soon.
 *
 * Worlds without a profile (saves from before competence) keep the old behaviour exactly: every function here returns the legacy value.
 * Pure and seeded: no Math.random, no clock beyond world time. */
import {hash32,makeRng} from './rulerCore';
import {isRivalTeam} from './factions';
import {rivalProfile,rivalMultipliers} from './rivalCompetence';
import {reserveSeconds,calendar,isDependent} from './settlement';
import {cropGrowSeconds,sowingStillPays} from './settlement';
import {seasonSecondsOf} from './calendarPacing';
import type {Building} from './types';
import {rivalDifficulty} from './difficulty';
import {societyMaySpend} from './societyRuntime';
import {buildingCost} from './construction';
import {sharedAuto} from './autoScope';
import type {Game} from './sim';
import {foodInventory,BIRTH_EXTRA_ROUND_PEOPLE} from './pantry';
import {productionFuelAvailable} from './mealFuel';

export const RIVAL_GROWTH_RULES={baseForageReach:70,extraForageReach:110,headroomBase:1,headroomPerGrowth:2,headroomCap:7,
 sowingCrewShare:.65,sowingCrewHungry:.34,sowingPush:260,threshFieldsNeeded:2,maxFloors:2,secondFloorSheaves:96,cerealWorkersPerAdults:4,cerealWorkersMax:4,threshReviewSeconds:30,firstBirthSeconds:60,retrySeconds:45,fullHouseFactor:2.2,tightHouseFactor:1.3} as const;

/** Metres around the hall inside which a rival's hands forage, hunt and fish as familiar ground. 70 without a profile. */
export function rivalForageReach(g:Game,team:number):number{
 const p=rivalProfile(g,team);if(!p)return RIVAL_GROWTH_RULES.baseForageReach;
 return RIVAL_GROWTH_RULES.baseForageReach+Math.round(RIVAL_GROWTH_RULES.extraForageReach*p.economy);
}
/** Extra people a profiled rival keeps fields ready for, never more than its free housing. 0 without a profile. */
export function rivalGrowthHeadroom(g:Game,team:number):number{
 const p=rivalProfile(g,team);if(!p)return 0;
 const R=RIVAL_GROWTH_RULES,want=Math.min(R.headroomCap,Math.round(R.headroomBase+R.headroomPerGrowth*(sharedAuto(g,team)?1:rivalMultipliers(g,team).growth)));
 return Math.max(0,Math.min(want,g.popCap(team)-g.popNow(team)));
}
/** A society that farms knows the sowing window: a crop first sown in summer too late to ripen before winter is lost (and the seed ground
 * tired) for nothing. Profiled rivals leave such a field until spring instead of sowing it; a field already started keeps being sown.
 * Any season but summer: true. In summer no society sows below the late-harvest floor (sowingStillPays); a profiled rival also needs full ripening. */
export function rivalSowingStillPays(g:Game,b:Building):boolean{
 const c=calendar(g);if(c.phase!==1)return true;
 // FOOD3: one floor for every society. A crop that cannot reach even the late-harvest minimum growth (sowingStillPays, the player's rule) is lost
 // whoever sows it; a society without a competence profile used to sow in the last days of summer regardless. Profiled rivals keep their stricter
 // full-ripening rule below, which is never looser than this floor.
 if(b.team!==0&&!sowingStillPays(g))return false;
 if(!rivalProfile(g,b.team))return true;
 return c.remaining+seasonSecondsOf(g.state)>=cropGrowSeconds(g); // end of autumn is the end of summer plus one season
}
/** FAM2: shared-routes Auto worlds only. */
export const playerSowingRules=(g:Game)=> g.state.worldOptions?.flowFieldVersion===1&&g.state.autoWorkEnabled===true;
const crewCache=new WeakMap<Game,Map<number,{t:number;v:boolean}>>();
/** A hungry village lets every hand drift to wild food (urgency 320) while its own fields wait for seed (210, or 100 when stores are bare),
 * and never sows: seed 1 showed 15 bare fields in spring beside seven foragers and nothing in the store. A profiled rival keeps about half its
 * adults on sowing until its open fields are sown. True while that crew is short. Read-only; cached for two seconds of world time. */
export function rivalSowingCrewShort(g:Game,team:number):boolean{
 // FAM2 (BT14-1): shared-routes Auto villages get the same crew rule. At 14 fields, 836 seeds and 32 of 45 people foraging, no field was sown all year: forage urgency (320) beat field work (100 on bare stores).
 if(team===0?!playerSowingRules(g):!sharedAuto(g,team)&&!rivalProfile(g,team))return false;
 const c=calendar(g);if(c.phase>1)return false;
 let m=crewCache.get(g);if(!m){m=new Map();crewCache.set(g,m);}
 const hit=m.get(team);if(hit&&g.state.time-hit.t<2&&g.state.time>=hit.t)return hit.v;
 let unsown=false;
 for(const b of g.state.buildings){
  if(b.team!==team||b.type!=='farm'||b.hp<=0||!g.finished(b)||b.fallowYear===c.year)continue;
  const planted=b.crop&&b.crop.year===c.year?b.crop.planted:0; // last year's crop record says nothing about this year's sowing
  if(planted<1&&(planted>0||rivalSowingStillPays(g,b)&&(team!==0||sowingStillPays(g)))){unsown=true;break;}
  if((team===0||sharedAuto(g,team))&&c.phase===1&&planted>0&&(b.crop?.tended??0)<1){unsown=true;break;} // summer tending is the same crew
 }
 let adults=0,sowing=0;
 if(unsown)for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)){adults++;if(u.order==='gather'&&u.node&&'type' in u.node&&u.node.type==='farm')sowing++;}
 const v=unsown&&sowing<Math.ceil(adults*(reserveSeconds(g,team)<90?RIVAL_GROWTH_RULES.sowingCrewHungry:RIVAL_GROWTH_RULES.sowingCrewShare));
 m.set(team,{t:g.state.time,v});return v;
}
const floorReviews=new WeakMap<Game,Map<number,number>>();
/** The real bottleneck behind starving rivals (seed 3 at 1400 s: 2135 unthreshed sheaves in store, one hand-thresher, grain rotting): rivals only
 * ever processed cereal by hand at a single-slot hearth, about 0.1 grain a second against a need of 0.3 or more, and never built the threshing floor
 * (6 logs, 2 stone, two processing slots, faster work) the player uses. A profiled rival with grain fields now lays out a floor beside its hall
 * once it has two finished fields. It is the ordinary building: same cost, same builders, same site rules, same processing recipes; no grain is
 * created. Returns true when it placed a floor. */
export function developRivalThreshing(g:Game,team:number):boolean{
 if(!isRivalTeam(team)||!rivalProfile(g,team)||!g.tribe(team)?.alive)return false;
 let m=floorReviews.get(g);if(!m){m=new Map();floorReviews.set(g,m);}
 const due=m.get(team)||0;if(due>g.state.time&&due<=g.state.time+RIVAL_GROWTH_RULES.threshReviewSeconds)return false;
 m.set(team,g.state.time+RIVAL_GROWTH_RULES.threshReviewSeconds);
 let fields=0,floors=0;
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0)continue;
  if(b.type==='threshingFloor')floors++;
  if(b.type==='farm'&&g.finished(b))fields++;
 }
 // One floor, and a second when a real backlog of unthreshed sheaves has piled up beside the first.
 if(floors>=RIVAL_GROWTH_RULES.maxFloors||floors>=1&&(g.tribe(team).items?.grainSheaves||0)<RIVAL_GROWTH_RULES.secondFloorSheaves)return false;
 if(fields<RIVAL_GROWTH_RULES.threshFieldsNeeded||reserveSeconds(g,team)<120&&fields<4)return false;
 if(g.state.buildings.some(b=>b.team===team&&b.hp>0&&!g.finished(b)&&b.type!=='farm'&&b.type!=='hut'&&b.type!=='house'))return false; // finish other pending work first
 if(!societyMaySpend(g,team,'threshingFloor')||!g.canAfford(team,buildingCost('threshingFloor',g,team)))return false;
 const hall=g.campOf(team),spot=g.findOpenSpot(hall.x,hall.z,'threshingFloor',team);
 return !!spot&&g.placeBuilding('threshingFloor',spot.x,spot.z,team);
}
/** A food deficit may actually be missing firewood, not missing harvests.
 * Keep one essential fuel worker (two in a mature society) until genuine
 * residue/log stock can pay a household meal. Never grant materials. */
export function rivalMealFuelShort(g:Game,team:number){
 if(!isRivalTeam(team)||!g.tribe(team)?.alive||reserveSeconds(g,team)>=360||productionFuelAvailable(g,team,'cookFish',1))return false;
 const t=g.tribe(team),lots=foodInventory(t);
 return g.state.buildings.some(b=>b.team===team&&b.hp>0&&g.finished(b)&&(
  b.type==='hearth'&&((t.items?.rawMeat??0)>=4||lots.fish>=4||lots.grain>=4&&(t.survival?.waterLiters??0)>=2)||
  b.type==='oven'&&(t.items?.flour??0)>=4));
}

/** Concurrent cereal processing jobs a rival society runs: 2 without a profile (unchanged), up to 4 with one as its adults grow. */
export function rivalCerealJobLimit(g:Game,team:number,legacy:number):number{
 if(!rivalProfile(g,team))return legacy;
 let adults=0;for(const u of g.state.units)if(u.team===team&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.prisoner)adults++;
 return Math.min(RIVAL_GROWTH_RULES.cerealWorkersMax,Math.max(legacy,Math.ceil(adults/RIVAL_GROWTH_RULES.cerealWorkersPerAdults)));
}
/** True when this rival runs its own birth clock (it has a profile). Others stay on the shared timer. */
export const ownsBirthClock=(g:Game,team:number)=>!!rivalProfile(g,team)&&!!g.state.rivalCompetence;

/** Seconds to the next birth attempt after a birth, from the rival's own stores, free beds and growth ability. Pure given (seed, team, time). */
export function rivalBirthInterval(g:Game,team:number,reserve:number,growth:number):number{
 const r=makeRng(hash32('rival-birth',g.state.seed,team,Math.floor(g.state.time)))();
 const base=reserve>1800?70+r*35:reserve>1100?120+r*40:200+r*55;
 const spare=g.popCap(team)-g.popNow(team),R=RIVAL_GROWTH_RULES;
 const housing=spare>=3?1:spare>=1?R.tightHouseFactor:R.fullHouseFactor;
 // Children come from families: a town of forty has more of them than a camp of ten. Same measure as the player's village (one more round for each twenty people).
 const families=1+g.popNow(team)/BIRTH_EXTRA_ROUND_PEOPLE;
 return base*housing/(Math.max(.25,growth)*families);
}
/** Run every profiled rival's own birth clock once. `attempt` is the Game's shared birth gate; it returns true when a child was born. */
export function tickRivalBirths(g:Game,attempt:(team:number)=>boolean){
 const s=g.state.rivalCompetence;if(!s)return;
 const due=s.nextBirth??={},now=g.state.time;
 for(const t of g.state.tribes){
  if(!isRivalTeam(t.id)||!t.alive||!ownsBirthClock(g,t.id))continue;
  const key=String(t.id);
  if(due[key]===undefined)due[key]=RIVAL_GROWTH_RULES.firstBirthSeconds+makeRng(hash32('rival-birth-first',g.state.seed,t.id))()*60;
  if(due[key]>now)continue;
  due[key]=now+(attempt(t.id)?rivalBirthInterval(g,t.id,reserveSeconds(g,t.id),rivalDifficulty(g,t.id).growth):RIVAL_GROWTH_RULES.retrySeconds);
 }
}
