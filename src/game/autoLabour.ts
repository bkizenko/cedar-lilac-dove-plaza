import {FIRST_YEARS} from './firstYears';
import {wishOf} from './ages/metalWork';
// AUTO5 (BT9-7): Auto work left wood and stone starved. BT9 seed 178642132: jobs were 24-30 food of 30-37, 0-6 wood, 0-2 stone from t2754 on, a lookout trial waited on 2 stone for 4000 s,
// and in winter 15 of 37 were cold. The work board scores timber at 95 - 0.35 x stock and stone at 65 - 0.4 x stock against forage at 80+, so a village with a hundred logs and a few
// stone never sends anyone. Here the player society's Auto work names a stock floor for each (a few logs per head, more as the cold season nears; a little stone) and, while the stock is
// under its floor and food is safe, lends a bounded crew a priority bonus above routine food work. Shared-routes worlds with Auto work on only (default/hash worlds are untouched).
import {spares,savingFor,cookingOnly} from './autoWorth';
import type {Game} from './sim';
import type {Unit} from './types';
import {calendar,isDependent,reserveSeconds,foodDemand} from './settlement';
import {sharedAuto} from './autoScope';
import {handsToSpare} from './mind/outlook';
import {rivalMaterialReserves,type RivalMaterialTargets} from './rivalDevelopment';
import {onceAStep,practiceBuilder,crewRoll,crewFromRoll,type CrewCount} from './practiceBuilderRegistry';

export const AUTO_LABOUR_RULES={woodBase:40,woodPerPerson:4,/** extra logs per head from autumn: winter heating draws on the same stock */coldSeasonPerPerson:4,stoneBase:30,stonePerPerson:1.5,
 /** priority added to the board's score for a task of an under-floor kind; routine food work scores ~80-210, a food emergency 180-320 and still wins */boost:130,
 /** the largest share of the adults the bonus may draw to one kind at a time */woodShare:.25,stoneShare:.15,/** below this many seconds of ready food nothing is boosted */minReserve:240} as const;
const R=AUTO_LABOUR_RULES;
/** AUTO6: the fuel deadlock. Cooking burns logs; with no logs the raw catch and grain pile up uncooked, the READY reserve stays under the 240 s line, the starvation guard then holds every
 * hand on food and the wood crew bonus switched itself off for the same reason (seed 178642132: 15 of 15 on food for 1500 s, food 456, wood 0.5, ready reserve 44 s, no hut, no growth). True when
 * the logs are nearly out, the village holds at least `stockSeconds` of food in all (raw included) and the ready reserve is the thin part. Auto work, shared-routes worlds. Pure read. */
export const FUEL_STARVED_RULES={woodShare:.25,stockSeconds:400,crewShare:.25} as const;
export function fuelStarved(g:Game,team=0):boolean{
 if(!sharedAuto(g,team))return false;const t=g.tribe(team);if(!t)return false;
 return fuelShortfall(g,t.wood||0,t.food||0,labourFloors(g,g.popNow(team),team).wood,reserveSeconds(g,team),team);
}
function enoughStockForFuelCrew(g:Game,food:number,team:number){
 return food>0&&food/Math.max(.055,foodDemand(g,team))>=FUEL_STARVED_RULES.stockSeconds;
}
function fuelShortfall(g:Game,wood:number,food:number,floor:number,reserve:number,team:number){
 return wood<floor*FUEL_STARVED_RULES.woodShare&&reserve<R.minReserve&&
  enoughStockForFuelCrew(g,food,team);
}
export type LabourBoost={wood:number;stone:number;build:number};
/** AUTO6 (BT9-7 follow-up): timber frame (build.lookout) needs one person at 15% building mastery. Construction was spread over whoever stood nearest, so the best builder sat at 11.6% at t3400
 * and no lookout, barracks or tower ever stood. While the method is not working, one adult (the best builder so far, lowest id on a tie) is the practice builder: construction work
 * scores `practiceBoost` higher for that person, so the practice is concentrated on one pair of hands instead of diluted across the village. Pure read; null when nothing is wanted. */
/** `learnRate`: real construction is a few hundred work-seconds in a whole early game (a hut is 8 s, a hearth 10 s), too little for 15% mastery by itself, so the practice builder is the one
 * who is shown the work and learns it at this multiple of the clock (an apprentice's pace); `maxMetres` bounds how far a site is worth a walk; `minReserve` keeps hands on food in a thin larder. */
export const PRACTICE_BUILDER_RULES={method:'build.lookout',boost:150,minAdults:4,learnRate:3,maxMetres:120,minReserve:240} as const;
/** The picker lives in autoDefence.ts (it reads the methods layer, which cannot be imported from here without a module cycle through settlement.ts); it registers itself on load. */
export {registerPracticeBuilderPicker,practiceBuilder} from './practiceBuilderRegistry';
/** PLAY1 (BT10-1): sites waiting for a material are demand too. The barracks sat 1300 s on 16 stone because the stock (9-25) was 'near' a floor sized for the head count and the crew
 * cap (15% of the adults) was tuned for upkeep, not for a 40-stone building: a site that cannot pay now raises the target to everything the waiting plans cost together,
 * lowers the food-reserve bar and widens the crew. Plans pay in full from stock, so the stock has to reach their sum, not their shortfall. */
export const SITE_LABOUR_RULES={/** food reserve (seconds) below which even a waiting site does not draw hands */minReserve:120,woodShare:.45,stoneShare:.4,/** at least this many hands on a material a site is waiting for */minCrew:3,/** stock held above the plans' sum so the next plan is not starved the moment one pays */slack:6} as const;
// A blocked plan counts its full bill towards both stock targets. Only
// materials it cannot currently pay for should widen their gathering crew.
/** Timber and stone that people working on something new are waiting for (methods/tinker.ts tells). A need like any other plan's. */
export type CraftAim={type:string;wood:number;stone:number;until:number};
export const craftStuff=new WeakMap<Game,Map<number,{wood:number;stone:number;aim?:CraftAim}>>();
/** Homes, fires and fields are never put off for a workshop. */
const FIRST:ReadonlySet<string>=new Set(['hut','house','hearth','farm','townhall','well','gate','palisade','bridge']);
export const craftAim=(g:Game,team:number)=>{const a=craftStuff.get(g)?.get(team)?.aim;return a&&a.until>g.state.time?a:null;};
/** The stores are being filled for a workshop a new craft needs: lesser things wait for it. */
export function heldForCraft(g:Game,team:number,type:string,cost:{wood?:number;stone?:number}):boolean{
 const a=craftAim(g,team),t=g.tribe(team);if(!a||!t||a.type===type||FIRST.has(type)||team===0&&g.state.autoWorkEnabled!==true)return false;
 return !!cost.stone&&(t.stone||0)-cost.stone<a.stone||!!cost.wood&&(t.wood||0)-cost.wood<a.wood;
}
function plannedMaterials(g:Game,team:number){
 const needs={wood:0,stone:0},waits={wood:false,stone:false},t=g.tribe(team),aim=sharedAuto(g,team)?savingFor(g,team):null;
 if(aim&&t){needs.wood=aim.wood;needs.stone=aim.stone;waits.wood=aim.wood>(t.wood||0);waits.stone=aim.stone>(t.stone||0);}
 if(t)for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||b.planPaused||!b.plannedCost)continue;
  const wood=b.plannedCost.wood||0,stone=b.plannedCost.stone||0;
  const logs=wood>(t.wood||0),rock=stone>(t.stone||0);
  if(!logs&&!rock)continue;
  needs.wood+=wood;needs.stone+=stone;
  waits.wood||=logs;waits.stone||=rock;
 }
 const c=craftStuff.get(g)?.get(team);if(c&&t){if(c.wood>(t.wood||0)-needs.wood){needs.wood+=c.wood;waits.wood=true;}if(c.stone>(t.stone||0)-needs.stone){needs.stone+=c.stone;waits.stone=true;}}
 const w=wishOf(g,team);if(w&&t){if(w.wood>(t.wood||0)-needs.wood){needs.wood+=w.wood;waits.wood=true;}if(w.stone>(t.stone||0)-needs.stone){needs.stone+=w.stone;waits.stone=true;}}
 return {needs,waits};
}
export function siteNeeds(g:Game,team=0){return plannedMaterials(g,team).needs;}
/** What the ruler of another people is laying in (the next age, a trade, a plan) is a working need of its village like any other: its floors never fall below it. */
function stockFloors(g:Game,pop:number,needs:ReturnType<typeof siteNeeds>,wanted?:Pick<RivalMaterialTargets,'wood'|'stone'>){
 const logs=R.woodPerPerson+(calendar(g).phase>=2?R.coldSeasonPerPerson:0);
 return {
  wood:Math.max(R.woodBase+logs*pop,needs.wood?needs.wood+SITE_LABOUR_RULES.slack:0,wanted?.wood??0),
  stone:Math.max(R.stoneBase+R.stonePerPerson*pop,needs.stone?needs.stone+SITE_LABOUR_RULES.slack:0,wanted?.stone??0),
 };
}
export const labourFloors=(g:Game,pop=g.popNow(0),team=0)=>stockFloors(g,pop,siteNeeds(g,team),team===0?undefined:rivalMaterialReserves(g,team));
/** One decision only. Re-read live plans, stocks and crews for the next
 * person, even when both assignments occur at exactly the same game time. */
export function labourPriorities(g:Game,u:Unit,readReserve?:()=>number,needStoneStatus=true,wanted?:RivalMaterialTargets){
 const team=u.team;if(!sharedAuto(g,team))return null;
 const t=g.tribe(team);if(!t)return null;
 const reserve=u.jobLock?0:readReserve?readReserve():reserveSeconds(g,team);
 // An urgent worker ignores the stone target. Below both crew thresholds
 // only a raw-food backlog can still activate a crew or practice builder.
 if(!needStoneStatus&&reserve<Math.min(SITE_LABOUR_RULES.minReserve,R.minReserve)&&
    !enoughStockForFuelCrew(g,t.food||0,team)&&!spares(g,team,1,60))return null;
 const {needs,waits}=plannedMaterials(g,team);
 const floors=stockFloors(g,crewRoll(g,team)?.pop??g.popNow(team),needs,team===0?undefined:wanted??onceAStep(g,'reserves',team,()=>rivalMaterialReserves(g,team)));
 const short=(t.stone||0)<floors.stone;
 const boost=u.jobLock?null:crewBoosts(g,u,reserve,waits,floors.wood,short);
 // a ruler's own aims (`wanted`) never fall below what the village itself needs in store
 if(wanted){wanted.wood=Math.max(wanted.wood,Math.ceil(floors.wood));wanted.stone=Math.max(wanted.stone,Math.ceil(floors.stone));}
 return {short,boost};
}
export function labourBoosts(g:Game,u:Unit):LabourBoost|null{
 return u.jobLock?null:labourPriorities(g,u)?.boost??null;
}
// Both the combined builder scan and the material-only fallback use
// the same crew definition, including when the current worker is changing jobs.
export function countMaterialWorker(crew:CrewCount,p:Unit){
 crew.adults++;
 if(p===crew.worker||p.order!=='gather')return;
 if(p.job==='wood')crew.wood++;else if(p.job==='stone')crew.stone++;
}
function crewBoosts(g:Game,u:Unit,reserve:number,waits:{wood:boolean;stone:boolean},woodFloor:number,short:boolean):LabourBoost|null{
 const team=u.team,t=g.tribe(team),woodStock=t.wood||0;
 const starved=fuelShortfall(g,woodStock,t.food||0,woodFloor,reserve,team);
 const can=reserve>=R.minReserve||spares(g,team,1,60);
 if(!can&&reserve<(waits.wood||waits.stone?SITE_LABOUR_RULES.minReserve:R.minReserve)&&!starved)return null;
 const wantWood=woodStock<woodFloor&&(can||waits.wood||starved);
 const wantStone=short&&(can||waits.stone);
 const crew=wantWood||wantStone?{worker:u,adults:0,wood:0,stone:0,counted:false}:undefined;
 const build=practiceBuilder(g,crew&&!crewFromRoll(g,crew,team)?crew:undefined,team)===u?PRACTICE_BUILDER_RULES.boost:0;
 if(!crew)return build?{wood:0,stone:0,build}:null;
 // Once the lookout is learned there is no practice selection scan.
 if(!crew.counted)for(const p of g.state.units){
  if(p.team!==team||p.hp<=0||p.type!=='worker'||p.militia||isDependent(g,p))continue;
  countMaterialWorker(crew,p);
 }
 const {adults,wood,stone}=crew;
 // hands the years ahead have no better use for go to timber and rock when a work of the plan lacks them
 const spare=savingFor(g,team)?Math.min(.7,handsToSpare(g,team)*.8):0;
 // Under ten adults and less than a season's bread: three on timber out of six is why a camp stood still at eight people for a year. One in four, then.
 const few=adults<FIRST_YEARS.hands&&reserve<480&&g.popCap(team)>g.popNow(team);if(few)return {wood:wantWood&&wood<Math.ceil(adults/4)?R.boost:0,stone:wantStone&&stone<1&&!(wantWood&&wood<Math.ceil(adults/4))?R.boost:0,build};
 const S=SITE_LABOUR_RULES,woodCap=Math.max(waits.wood?S.minCrew:1,Math.ceil(adults*Math.max(waits.wood?spare:0,waits.wood?S.woodShare:R.woodShare))),stoneCap=Math.max(waits.stone?S.minCrew:1,Math.ceil(adults*Math.max(waits.stone?spare*.7:0,waits.stone?S.stoneShare:R.stoneShare)));
 return {wood:wantWood&&wood<woodCap?R.boost:0,stone:wantStone&&stone<stoneCap?R.boost:0,build};
}
/** Auto work on a shared-routes world with the stone stock under its floor: the trigger for an anchor miner and a quarry plan when no outcrop is worked. */
export const stoneShort=(g:Game,team=0)=>sharedAuto(g,team)&&(g.tribe(team)?.stone||0)<labourFloors(g,g.popNow(team),team).stone;

/** Logs before anything that can wait. A village with a season's food in the house and next to no timber sends nobody on long trips for more food or for ore: every free hand is needed at the trees,
 *  or no storehouse and no home is ever raised. It holds from a quarter of the wanted stock until half of it is there. Small villages only: a large one can do both. */
export const TIMBER_FIRST={from:.25,until:.5,smallerThan:30,food:450} as const;
const timberCall=new WeakMap<object,Map<number,{at:number;on:boolean}>>();
export function timberFirst(g:Game,team:number):boolean{
 if(!sharedAuto(g,team)||team===0&&!g.state.fullAutonomy)return false;
 let m=timberCall.get(g.state);if(!m)timberCall.set(g.state,m=new Map());const was=m.get(team),now=g.state.time;if(was&&now>=was.at&&now-was.at<5)return was.on;
 const t=g.tribe(team),pop=g.popNow(team),floor=t?labourFloors(g,pop,team).wood:0;
 const on=!!t&&pop<TIMBER_FIRST.smallerThan&&(t.wood||0)<floor*(was?.on?TIMBER_FIRST.until:TIMBER_FIRST.from)&&(reserveSeconds(g,team)>=TIMBER_FIRST.food||cookingOnly(g,team));
 m.set(team,{at:now,on});return on;
}

/** A larger town as well can sit on a third of a year of bread without a log to build, burn or smelt with (a hundred people, 4600 meals, 60 logs of the 800 they wanted, for a whole year). Then the hands the larder holds back are let go. */
export const LOGS_GONE={below:.15,until:.4,food:420} as const;
const logsCall=new WeakMap<object,Map<number,{at:number;on:boolean}>>();
export function logsGone(g:Game,team:number):boolean{
 if(timberFirst(g,team))return true;if(!sharedAuto(g,team)||team===0&&!g.state.fullAutonomy)return false;
 let m=logsCall.get(g.state);if(!m)logsCall.set(g.state,m=new Map());const was=m.get(team),now=g.state.time;if(was&&now>=was.at&&now-was.at<5)return was.on;
 const t=g.tribe(team),on=!!t&&(t.wood||0)<labourFloors(g,g.popNow(team),team).wood*(was?.on?LOGS_GONE.until:LOGS_GONE.below)&&reserveSeconds(g,team)>=LOGS_GONE.food;m.set(team,{at:now,on});return on;
}
