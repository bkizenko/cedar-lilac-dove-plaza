import {roomForMore} from './mind/outlook';
import {sharedAuto} from './autoScope';
import {noteBroughtIn} from './foragers/state';
import {FOOD_ROOM,homeKeepsFood,storeFoodRoom} from './storeRoom';
import {productionFoodOutput,PRODUCTION_RECIPES} from './production';
import {productionFuelAvailable} from './mealFuel';
import {recordLocalFood} from './settlements/economy';
import {ageCostFor} from './ladder/ladderE';
import {storageLossFactor} from './extensions';
import {BREWING_RULES} from './brewing';
import {ageHas} from './ageBenefits';
import {FOOD_TASTE,RAW_ITEM_TASTE,recordFoodExperience} from './foodExperience';
import {CURD_RULES} from './curds';
import {DAIRY_RULES} from './dairy';
import{FOOD_KINDS}from'./foodKinds';
export{FOOD_KINDS}from'./foodKinds';
import {recordSimulationEvent} from './simulationEvents';
import {tableSalted} from './ladder/saltUses';
import {difficulty, foodUseScale} from './difficulty';
import { hasTradition } from "./discovery";
import type { Game } from "./sim";
import type { Building, Unit, FoodKind, Tribe } from "./types";
import {yearScaleOf,yearSecondsOf,seasonSecondsOf} from './calendarPacing';
import { calendar, foodDemand, reserveSeconds,storedSeconds, isDependent, FOOD_PER_PERSON_SECOND } from "./settlement";
import { predisposition } from "./people";
import {FAM5_SAFEGUARDS,FAM6_RULES,FAM6_RAW_RATION,FAM6_BIRTH_FLOOR,birthLarder} from './foodSafeguards';
import { habitatAt } from "./ecology";

/** Growth must cover children becoming adults before the next harvest, not
 * merely today's smaller appetites. No future harvest is credited in advance. */
export const AUTO_BIRTH_HORIZON_SECONDS=420;
/** BIRTH1 (MAN3: manual play too, a first-timer village stalled at 5-9 because its larder could never hold the whole until-harvest need): in shared-routes worlds the food a family must hold is capped to one season of appetite (about the 480 s ready-reserve floor): an
 * annual field cycle made the full until-harvest horizon thousands of food in autumn and froze a healthy village for thousands of seconds.
 * The 480 s ready reserve, housing and the children-to-adults ratio still gate every birth. Only worlds opted into shared routes (worldOptions.flowFieldVersion 1, which every New-game-form world carries) use it: legacy and headless default worlds (par1/farm-depth digests) also have Auto on, so Auto alone cannot tell them apart and they keep the full horizon (bit-identical digests). */
export function autoBirthHorizon(g:Game){return g.state.worldOptions?.flowFieldVersion===1?AUTO_BIRTH_HORIZON_SECONDS:Infinity;}
/** POP1: the ready reserve (seconds of eating) a birth needs. 480 s everywhere; in shared-routes worlds a larder holding at least twice what a family must keep in store (growthFoodNeed) opens it from 300 s, because
 * the seasonal swing of the reserve (880 s in autumn, 110 s before the harvest) kept a stocked village of 43 under the 480 s line for minutes at a time. Housing, the family food floor and the child ratio still gate every birth. */
export const BIRTH_EXTRA_ROUND_PEOPLE=20;
export const BIRTH_RESERVE_SECONDS=480,BIRTH_RESERVE_RICH_SECONDS=300,BIRTH_RICH_FOOD_FACTOR=2;
export function birthReserveOpen(g:Game,team:number,reserve:number,food:number,need:()=>number):boolean{
  // Few people with two seasons of food in store have children whatever the look ahead fears: five pairs of hands are the greater danger.
  if(!roomForMore(g,team)&&!(g.popNow(team)<20&&reserve>=900))return false;
  if(reserve>=BIRTH_RESERVE_SECONDS)return true;
  if(g.state.worldOptions?.flowFieldVersion!==1)return false;
  if(FAM6_RULES.births&&sharedAuto(g,team)&&Math.max(reserve,storedSeconds(g,team))>=birthLarder(g.popNow(team)))return true;
  if(reserve<BIRTH_RESERVE_RICH_SECONDS)return false;
  return food>=BIRTH_RICH_FOOD_FACTOR*need();
}
/** FAM5 (a): graded birth throttle. Stored food against the eating projected until the next expected harvest (the same horizon growthFoodNeed uses, without its margins): a share of birth rounds equal to that coverage goes ahead,
 * so a village that harvested less than it will eat slows in proportion instead of stopping. 1 = no slowing. Shared-routes worlds only. */
export const BIRTH_COVERAGE_MARGIN=1.5;
export function birthFoodCoverage(g:Game,team:number):number{
  if(!FAM5_SAFEGUARDS.births||g.state.worldOptions?.flowFieldVersion!==1)return 1;
  const {phase,remaining}=calendar(g),S=seasonSecondsOf(g.state),untilHarvest=phase===0?remaining+S:phase===1?remaining:phase===2?remaining+3*S:remaining+2*S;
  const projected=foodDemand(g,team)*untilHarvest*BIRTH_COVERAGE_MARGIN; // winter appetite, spoilage and the new child's own growing-up: the same cushion the field planner asks for
  const cover=projected>0?Math.max(0,Math.min(1,g.tribe(team).food/projected)):1;
  return FAM6_RULES.births&&sharedAuto(g,team)&&storedSeconds(g,team)>=birthLarder(g.popNow(team))?Math.max(cover,FAM6_BIRTH_FLOOR):cover;
}
export function growthFoodNeed(g:Game,team:number) {
  const {phase,remaining}=calendar(g);
  const S=seasonSecondsOf(g.state),untilHarvest=phase===0?remaining+S:phase===1?remaining:phase===2?remaining+3*S:remaining+2*S;
  const horizon=Math.min(autoBirthHorizon(g),Math.max(600,untilHarvest+180));
  const people=g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.expedition);
  let food=16;
  for(let at=0;at<horizon;at+=30){
    const dt=Math.min(30,horizon-at),time=g.state.time+at+dt/2;
    const winter=Math.floor((time%yearSecondsOf(g.state))/S)===3;
    const mouths=people.reduce((n,u)=>n+(u.maturesAt!==undefined&&time<u.maturesAt?0.5:1)*predisposition(u).appetite*(winter?habitatAt(g,u.x,u.z).winterFood:1),0);
    food+=(mouths+(at<360?.5:1))*FOOD_PER_PERSON_SECOND*dt;
  }
  return Math.ceil(food*1.12*foodUseScale(g,team)+20);
}
import { climateAt } from "./ecology";
import { wonderEffect } from "./wonderEffects";

export function storehouses(g:Game, team: number) {
  return g.state.buildings.filter(b => b.team === team && b.hp>0 && b.type === "warehouse" && g.finished(b));
}
/** Game-balance nourishment knob; physical food counts and recorded eaten units remain separate. */
export const FOOD_NOURISHMENT:Partial<Record<FoodKind,number>>={bread:1.3,freshCurd:CURD_RULES.curdNourishment,whey:CURD_RULES.wheyNourishment,smallBeer:.6,beer:.9,cheese:2};

export const FOOD_NAMES:Record<FoodKind,string>={provisions:'provisions',berries:'berries',fish:'fresh fish',meat:'cooked meat',grain:'grain',pulses:'pulses',tubers:'tubers',milk:'milk',bread:'bread',driedMeat:'dried meat',driedFish:'dried fish',smokedMeat:'smoked meat',smokedFish:'smoked fish',cookedFish:'cooked fish',porridge:'porridge',fermentedMilk:'fermented milk',freshCurd:'fresh cultured curd',whey:'acid whey',smallBeer:'small beer',beer:'malt beer',driedBerries:'dried berries',jam:'berry jam',tallow:'rendered tallow',eggs:'eggs',cheese:'salted cheese'};
/** The existing food total remains the save/trade facade; lots refine its contents. */
export function foodInventory(t:Tribe) {
  const lots=Object.fromEntries(FOOD_KINDS.map(k=>[k,Math.max(0,t.foodLots?.[k]||0)])) as Record<FoodKind,number>;
  const total=FOOD_KINDS.reduce((n,k)=>n+lots[k],0);
  if(total>t.food&&total>0)for(const k of FOOD_KINDS)lots[k]*=t.food/total;
  else lots.provisions+=Math.max(0,t.food-total);
  return lots;
}
const weightedFoodKinds=FOOD_KINDS.filter(kind=>(FOOD_NOURISHMENT[kind]??1)!==1);
const playerReadyKinds = FOOD_KINDS.filter(kind => kind !== 'grain' && kind !== 'fish');
function nourishmentOf(lots: Record<FoodKind,number>, kinds: readonly FoodKind[]) {
  return kinds.reduce((total, kind) => total + lots[kind] * (FOOD_NOURISHMENT[kind] ?? 1), 0);
}
export function readyFoodStock(tribe: Tribe) {
  const lots=foodInventory(tribe);
  return {units:playerReadyKinds.reduce((total,kind)=>total+lots[kind],0),nourishment:nourishmentOf(lots,playerReadyKinds)};
}
/** Fish and grain are no meal until they are cooked. In worlds with the shared Auto that holds for every people (`raw`); in older ones only for the player. */
export const cooksFirst=(g:Game,team:number)=>team===0||sharedAuto(g,team);
export function readyNourishment(tribe: Tribe, team: number, raw=team===0) {
  const lots = tribe.foodLots;
  if (!weightedFoodKinds.some(kind=>(lots?.[kind]||0)>0) && (!raw || (!lots?.fish && !lots?.grain))) return tribe.food;
  return nourishmentOf(foodInventory(tribe), raw ? playerReadyKinds : FOOD_KINDS);
}
/** Remove one identified edible lot and the legacy food facade together, once. */
export function takeFoodLot(g:Game,team:number,kind:FoodKind,amount:number){
 if(!Number.isFinite(amount)||amount<0)return false;const t=g.tribe(team),lots=foodInventory(t);if(lots[kind]+1e-9<amount)return false;
 lots[kind]=Math.max(0,lots[kind]-amount);t.food=Math.max(0,t.food-amount);t.foodLots=lots;return true;
}
export function receiveFood(g:Game,team:number,amount:number,kind:FoodKind="provisions",source:'receipt'|'production'='receipt',point?:{x:number;z:number}) {
  if(g.state.foragers&&(point||source==='production'))noteBroughtIn(g,team,kind,amount,source==='production');
  if(point)recordLocalFood(g,team,point,amount,kind,FOOD_NOURISHMENT[kind]??1);
  recordSimulationEvent(g,'food_received',team,'food',amount);
  if(kind!=='grain'&&kind!=='fish'){
    recordSimulationEvent(g,'ready_food_received',team,'food',amount);
    recordSimulationEvent(g,'ready_nourishment_received',team,'food',amount*(FOOD_NOURISHMENT[kind]??1));
    if(source==='production'){recordSimulationEvent(g,'ready_food_produced',team,'food',amount);recordSimulationEvent(g,'ready_nourishment_produced',team,'food',amount*(FOOD_NOURISHMENT[kind]??1));}
  }
  const t=g.tribe(team),lots=foodInventory(t);lots[kind]+=amount;t.food+=amount;t.foodLots=lots;
}
/** What ways of keeping food do to its loss changes with crafts, services and rulers, not from one step to the next: asked once a second. */
const keeping=new WeakMap<object,Map<number,{at:number;f:Record<string,number>}>>();
function keepingFactors(g:Game,team:number){
 let m=keeping.get(g.state);if(!m)keeping.set(g.state,m=new Map());const at=Math.floor(g.state.time),had=m.get(team);if(had&&had.at===at)return had.f;
 const f:Record<string,number>={};for(const k of FOOD_KINDS)f[k]=storageLossFactor(g,team,k);m.set(team,{at,f});return f;
}
function lossRates(g:Game,team:number,food:number,phase:number,includeOverflow:boolean) {
  const stores=storehouses(g,team),scale=yearScaleOf(g.state);
  // Food volume is proportional to the actual floor area, matching stockCap.
  // A large protected granary must not spoil food as though it was one hut.
  const covered=stores.reduce((n,b)=>n+storeFoodRoom(b)*scale,0);
  // jars, chests and the family's own pit keep food dry too, a home's worth each
  const homes=g.state.buildings.reduce((n,b)=>n+(b.team===team&&b.hp>0&&homeKeepsFood(b.type)&&g.finished(b)?FOOD_ROOM.home:0),0)*scale;
  const indoor=Math.min(1,(covered+homes)/Math.max(1,food));
  const prepared=Math.min(indoor,stores.reduce((n,b)=>n+(b.storeCare||0)*storeFoodRoom(b)*scale,0)/Math.max(1,food));
  const home=g.campOf(team),Y=yearSecondsOf(g.state),time=phase===calendar(g).phase?g.state.time:Math.floor(g.state.time/Y)*Y+(phase+.5)*(Y/4);
  const {temperature,humidity}=climateAt(g,home.x,home.z,time);
  const climate=Math.max(.12,Math.min(2.8,Math.pow(2,(temperature-12)/12)*(.65+humidity*.7)));
  const protectedRate=(1-indoor)+(indoor-prepared)*.25+prepared*.05;
  const knowledge=(team===0&&ageHas(g.state,0,'econ')?.35:1)*(team===0&&hasTradition(g,"winter-stores")?.75:1)*(1-wonderEffect(g.state,team,'storage'));
  const base:Record<FoodKind,number>={provisions:.00012,berries:.00024,fish:.00055,meat:.0004,grain:.00006,pulses:.00007,tubers:.00013,milk:.00065,bread:.00018,driedMeat:.000045,driedFish:.000045,smokedMeat:.000065,smokedFish:.000065,cookedFish:.0004,porridge:.0005,fermentedMilk:DAIRY_RULES.spoilPerSecond,freshCurd:CURD_RULES.curdSpoilPerSecond,whey:CURD_RULES.wheySpoilPerSecond,smallBeer:BREWING_RULES.spoilRates.smallBeer,beer:BREWING_RULES.spoilRates.beer,driedBerries:.00005,jam:.00008,tallow:.00007,eggs:.0005,cheese:.00005};
  const outside=includeOverflow?Math.max(0,food-g.stockCap(team))/Math.max(1,food):0;
  const kept=keepingFactors(g,team),all=climate*knowledge*(team===0?difficulty(g).spoil:1);
  return Object.fromEntries(FOOD_KINDS.map(k=>[k,(base[k]*protectedRate+outside*.0005)*all*kept[k]])) as Record<FoodKind,number>;
}
export function foodSpoilage(g:Game, team = 0, food = g.tribe(team).food, phase = calendar(g).phase, includeOverflow = true) {
  const t=g.tribe(team),lots=foodInventory(t),rates=lossRates(g,team,food,phase,includeOverflow);
  if(t.food<=0)return food*rates.provisions;
  const total=Math.max(1,t.food);
  return FOOD_KINDS.reduce((n,k)=>n+food*lots[k]/total*rates[k],0);
}
/** FAM6 ration: in a shared-routes Auto village the last-resort raw ration (grain, fish, meat) gives FAM6_RAW_RATION nourishment per unit instead of .1: the village burned 880 raw units in 150 s for about 90 nourishment. */
export function emergencyNourishment(g:Game,team:number){return FAM6_RULES.ration&&sharedAuto(g,team)?FAM6_RAW_RATION:EMERGENCY_RATIONS.nourishment;}
export const EMERGENCY_RATIONS = {nourishment: 0.1, illnessPerRawUnit: 0.025, illnessSeconds: 120,processingGrainBuffer:4};

// Full council and explicit Food priority both authorize kitchen work.
// The latter does not give the council permission to plan buildings.
export function manageKitchens(g:Game,team=0){
 if(team!==0)return sharedAuto(g,team);
 const s=g.state;
 return s.autoWorkEnabled===true&&(s.fullAutonomy===true||s.laborPolicy==='food'||s.advisors?.food==='auto');
}

// At an empty pantry, eating a whole catch raw can exhaust the next several
// shifts' ingredients before the first cooks walk back. During Full Automation,
// wait inside the existing hunger grace period only for a substantial, staffed
// kitchen run. Never count those meals as eaten until they physically arrive.
export function mealsDueSoon(g:Game,demand:number,dt:number,team=0){
 if(!manageKitchens(g,team)||dt>=40||demand<=0)return false;
 const projects=g.state.production?.projects;
 if(!projects?.length)return false;
 let output=0;
 const assigned=new Set<number>();
 for(const p of projects){
  if(p.team!==team||p.actorId===null||p.blockedReason||p.autoTownDelivery||assigned.has(p.actorId)||
     (p.phase!=='working'&&p.phase!=='returning')||
     !/^(?:cookFish|cookMeat|bakeBread|cookPorridge|smokeFish|smokeMeat)/.test(p.recipe))continue;
  const cook=g.state.units.find(u=>u.id===p.actorId);
  if(!cook||cook.team!==team||cook.hp<=0||cook.productionProjectId!==p.id||cook.emergency)continue;
  assigned.add(cook.id);output+=productionFoodOutput(p);
  if(output>=demand*12){
   // Hunger still accumulates. Leave at least 20 seconds before health loss.
   return !g.state.units.some(u=>u.team===team&&u.hp>0&&(u.hunger||0)+dt>=40);
  }
 }
 return false;
}

// The banner has room for one cause and one immediate remedy. Check the
// kitchen only after illness, using the same fuel rules as a real batch.
function rawIllnessNotice(g:Game,team:number,fish:boolean,meat:boolean){
  const food=fish?(meat?'fish and meat':'fish'):'meat';
  const cause=`Raw ${food} caused illness.`;
  let unfinished=false;
  for(const b of g.state.buildings){
    if(b.team!==team||b.type!=='hearth'||b.hp<=0)continue;
    if(!g.finished(b)){unfinished=true;continue;}
    const recipe=fish?'cookFish':'cookMeat';
    const fuel=productionFuelAvailable(g,team,recipe,PRODUCTION_RECIPES[recipe].wood);
    return cause+(fuel?' Cook at the hearth.':' Bring fuel to the hearth.');
  }
  return cause+(unfinished?' Finish the hearth.':' Build a cooking hearth.');
}

export function consumeAndSpoilFood(g:Game,team:number,demand:number,dt:number) {
  const t=g.tribe(team),lots=foodInventory(t),rates=lossRates(g,team,t.food,calendar(g).phase,true),before=t.food;
  const rawRules=cooksFirst(g,team),en=emergencyNourishment(g,team);
  const normalKinds=rawRules?playerReadyKinds:FOOD_KINDS;
  for(const k of FOOD_KINDS)lots[k]*=Math.max(0,1-rates[k]*dt);
  const left=FOOD_KINDS.reduce((n,k)=>n+lots[k],0);
  const nourishment=nourishmentOf(lots,normalKinds);
  const required=demand*dt,share=Math.max(0,1-required/Math.max(.0001,nourishment));
  let eatenNourishment=0,hedons=0,rawUnits=0;
  for(const k of normalKinds){const eaten=lots[k]*(1-share),nutrition=eaten*(FOOD_NOURISHMENT[k]??1);eatenNourishment+=nutrition;hedons+=nutrition*FOOD_TASTE[k]*tableSalted(t,g.state.time,k);if(k==='grain'||k==='fish')rawUnits+=eaten;lots[k]*=share;}
  let deficit=Math.max(0,required-nourishment),risky=0,emergencyUnits=0;
  let ateFish=false,ateMeat=false;
  const consumeEmergency=(available:number,nutrition:number,unsafe=false,taste=0)=>{
    const eaten=Math.min(available,deficit/nutrition);
    deficit=Math.max(0,deficit-eaten*nutrition);
    if(unsafe)risky+=eaten;
    eatenNourishment+=eaten*nutrition;rawUnits+=eaten;hedons+=eaten*nutrition*taste;
    return eaten;
  };
  if(rawRules&&deficit>0){
    // A basic winnowing batch yields 3.68 food grain after seed retention,
    // below a four-grain cooking/milling batch. Do not eat that working buffer
    // raw while rough grain/sheaves can cover this same emergency ration.
    const roughNutrition=(t.items?.roughGrain||0)*en+(t.items?.grainSheaves||0)*en*.5;
    let hearth=false,mill=false,oven=false;
    if(lots.grain>0&&roughNutrition>=deficit)for(const b of g.state.buildings)if(b.team===team&&g.finished(b)){hearth||=b.type==='hearth';mill||=b.type==='grindingStone'||b.type==='watermill'||b.type==='windmill';oven||=b.type==='oven';}
    const workingGrain=roughNutrition>=deficit&&(hearth||mill&&oven)?Math.min(lots.grain,EMERGENCY_RATIONS.processingGrainBuffer):0;
    lots.grain-=consumeEmergency(Math.max(0,lots.grain-workingGrain),en);
    for(const kind of ['roughGrain','grainSheaves'] as const){
      if(t.items?.[kind]){const eaten=consumeEmergency(t.items[kind]!,en*(kind==='grainSheaves'?.5:1));t.items[kind]!-=eaten;emergencyUnits+=eaten;}
    }
    // If alternative rations cannot cover the need, the buffer is edible too.
    lots.grain-=consumeEmergency(lots.grain,en);
    if(deficit>0&&(lots.fish>0||t.items?.rawMeat)&&!mealsDueSoon(g,demand,dt,team)){
      const fish=consumeEmergency(lots.fish,en,true,FOOD_TASTE.fish);
      lots.fish-=fish;ateFish=fish>0;
      if(t.items?.rawMeat){const eaten=consumeEmergency(t.items.rawMeat,en,true,RAW_ITEM_TASTE.rawMeat);t.items.rawMeat-=eaten;emergencyUnits+=eaten;ateMeat=eaten>0;}
    }
  }
  if(risky>0&&Math.random()<1-Math.exp(-risky*EMERGENCY_RATIONS.illnessPerRawUnit)){
    const resident=g.state.units.find(u=>u.team===team&&u.hp>0&&!u.sickUntil&&!u.expedition&&!u.prisoner&&!u.visit);
    if(resident){
      resident.sickUntil=g.state.time+EMERGENCY_RATIONS.illnessSeconds;
      resident.hp=Math.max(1,resident.hp-resident.maxHp*.12);
      if(team===0)g.banner(rawIllnessNotice(g,team,ateFish,ateMeat),6);
    }
  }
  t.food=FOOD_KINDS.reduce((n,k)=>n+lots[k],0);t.foodLots=lots;
  recordFoodExperience(t,g.state.time,dt,required,eatenNourishment,hedons,rawUnits);
  recordSimulationEvent(g,'food_spoiled',team,'food',Math.max(0,before-left));
  recordSimulationEvent(g,'food_consumed',team,'food',Math.max(0,left-t.food)+emergencyUnits);
  return required>0?Math.min(1,deficit/required):0;
}
export function preservationTimberReserve(g:Game,team:number){return Math.max(16,ageCostFor(g,g.tribe(team).age+1)?.wood||0);}
export function preservationAvailable(g:Game, b: Building) {
  return b.type === "warehouse" && g.finished(b) && (b.storeCare || 0) < 0.95 &&
    g.tribe(b.team).wood >= preservationTimberReserve(g,b.team)+1 && reserveSeconds(g, b.team) >= 240;
}
export function preserveFood(g:Game, u: Unit, b: Building, dt: number) {
  if (isDependent(g, u) || !preservationAvailable(g, b)) {
    u.order = "idle"; u.node = null; u.gatherT = 0; return;
  }
  u.workReason = "Drying and smoking stored food · uses timber";
  u.gatherT += dt;
  if (u.gatherT >= 8) {
    u.gatherT = 0;
    g.tribe(b.team).wood -= 1;
    b.storeCare = Math.min(1, (b.storeCare || 0) + 0.2);
  }
}
export function winterOutlook(g:Game, team = 0) {
  const phase = calendar(g).phase;
  const seconds = phase === 3 ? calendar(g).remaining : seasonSecondsOf(g.state);
  const demand = foodDemand(g, team, 3);
  // Estimate a no-income winter using current people, weather and maintained stores.
  const survives = (starting: number) => {
    let food = starting;
    for (let t = 0; t < seconds; t += 5) {
      food -= (demand + foodSpoilage(g, team, food, 3, false)) * Math.min(5, seconds - t);
      if (food < 0) return false;
    }
    return true;
  };
  let low = 0, high = Math.max(1, demand * seconds * 2);
  while (!survives(high) && high < 100000) high *= 2;
  for (let i = 0; i < 16; i++) {
    const mid = (low + high) / 2;
    if (survives(mid)) high = mid; else low = mid;
  }
  const needed = Math.ceil(high);
  return { needed, shortage: Math.max(0, Math.ceil(needed - g.tribe(team).food)),
    capacityShortfall: Math.max(0, needed - g.stockCap(team)), seconds };
}
