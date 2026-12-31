import {temperOf} from './temper';
// BF2 (BT3 survival): the year-1 food outlook for the player's village. A passive start (Auto work, hall and huts, no field)
// starved in its first winter: forage is gone, stores spoil, and nothing founded food production. This module is the single
// read of "will the stores last until spring", shared by the First Needs strip, the Auto-work board and the Auto field planner.
// Read-only except planPlayerFoodField, which only runs with Auto work on (Auto work stays default OFF).
import type {Game} from './sim';
import {capitalWorksites,autoMayStartBuilding,autoOn,sharedAuto,STEADY_STATE_FOOD_FLOOR} from './autoScope';
import {strategyOf} from './strategy/state';
import {mayLeave} from './autoWorth';
import {calendar,reserveSeconds,isDependent,sowingStillPays,foodDemand,farmHarvestEstimate} from './settlement';
import {yearSecondsOf,seasonSecondsOf} from './calendarPacing';
import {cultivationIssue,cultivationStep,secondCropHint} from './cultivation';
import {findRivalFarmSpot} from './rivalFarming';
import {foodLimit} from './foodLimit';
import {FAM5_SAFEGUARDS,BACKFILL_SECONDS,BACKFILL_URGENCY,FAM6_RULES,GROWN_YIELD_SHARE,COOK_WOOD_FLOOR,COOK_RAW_WAITING} from './foodSafeguards';
import {foodInventory} from './pantry';
import {FIELD_SITE_RULES} from './sitePreparation';
import {mindOn,layFieldBlock} from './mind/runtime';
import {plotArea} from './plots';

export const FOOD_PLAN_RULES={
 /** Stores must cover the seconds left until spring times this margin (spoilage, winter appetite). */
 winterMargin:1.3,
 /** Auto-work priority of food tasks while the winter outlook is short (above routine wood/stone, below construction). */
 outlookUrgency:150,
 reviewSeconds:20,
 /** One field per this many residents, up to maximumFields, while the outlook is short. */
 peoplePerField:5,maximumFields:6,/** AUTO7 (BT11b-3): shared-routes Auto villages keep adding fields as they grow (six tuber fields fed 40 people for 150 s fewer than a year) */grownMaximumFields:14,/** POP1: and the cap rises with the village (one field per this many residents, never more than hardFieldCap): 16 fields (cap 14 plus unfinished ones) fed 51 people on 74% of a year's eating and the planner stopped asking */grownPeoplePerField:3,hardFieldCap:60,/** and while the finished fields' expected yield is under this share of a year's eating */yieldShare:1.15,
 /** BF4: a secured village still adds fields as it grows, one per this many residents, so 10-13 people do not live off a single field. */
 securedPeoplePerField:6,
} as const;

export function secondsToSpring(g:Game){const Y=yearSecondsOf(g.state);return Y-(g.state.time%Y);}
export type FoodOutlook={reserve:number;untilSpring:number;needed:number;fields:number;sown:number;cultivated:boolean;seeds:number;phase:number;secured:boolean};
/** Will food last? A sown or ripening field counts until winter; in winter only the stores do. */
export function foodOutlook(g:Game,team=0):FoodOutlook{
 const t=g.tribe(team),c=calendar(g),reserve=reserveSeconds(g,team),untilSpring=secondsToSpring(g);
 const farms=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0);
 const sown=farms.filter(b=>b.crop&&b.crop.year===c.year&&(b.crop.planted>0||b.crop.ripened)).length;
 const Y=yearSecondsOf(g.state),S=seasonSecondsOf(g.state);
 const nextHarvest=untilSpring+2*S,untilHarvest=c.phase<2?Math.max(0,untilSpring-2*S):nextHarvest;
 const plantedYield=farms.reduce((sum,b)=>{const crop=b.crop;if(!crop||crop.year!==c.year||!g.finished(b))return sum;
  return sum+(crop.ripened?Math.max(0,crop.remaining):c.phase<3&&crop.planted>0?farmHarvestEstimate(g,b,crop.planted,Math.max(.25,crop.tended),crop.water??1):0);},0);
 const demand=Math.max(.055,foodDemand(g,team));
 const needed=untilHarvest*FOOD_PLAN_RULES.winterMargin;
 const secured=reserve>=needed||(c.phase<2&&reserve>=untilHarvest&&reserve+plantedYield/demand>=Math.max(needed,Y));
 return {reserve,untilSpring,needed,fields:farms.length,sown,cultivated:!!t.cultivated?.length,seeds:t.seeds||0,phase:c.phase,secured};
}
/** Auto-work food urgency for the player while the winter outlook is short; null leaves the board's own tiers alone. */
export function outlookFoodUrgency(g:Game,team:number):number|null{
 if(team===0?g.state.autoWorkEnabled===false:!sharedAuto(g,team))return null;
 const o=foodOutlook(g,team);
 // In spring wild food is plentiful and spoils if hoarded: the plan there is a field. From summer the stores must fill.
 return !o.secured&&o.phase>=1?FOOD_PLAN_RULES.outlookUrgency:null;
}
/** FAM5 (b): stored food under BACKFILL_DAYS days of eating at the current population (shared-routes worlds, any society): hunting, fishing and foraging outrank routine work whatever the season. Null otherwise. */
export function backfillUrgency(g:Game,team:number):number|null{
 if(!FAM5_SAFEGUARDS.backfill||g.state.worldOptions?.flowFieldVersion!==1)return null;
 const demand=foodDemand(g,team);if(!(demand>0))return null;
 return g.tribe(team).food<demand*BACKFILL_SECONDS?BACKFILL_URGENCY:null;
}
/** FAM6: raw fish or grain is waiting for a cook but the stores are out of firewood (shared-routes Auto worlds, any society with a finished hearth). Pure read. */
export function cookingWoodShort(g:Game,team:number):boolean{
 if(!FAM6_RULES.cookWood||g.state.worldOptions?.flowFieldVersion!==1||!autoOn(g,team)&&!(team===0&&g.state.laborPolicy==='food'))return false;
 const t=g.tribe(team);if(!t||(t.wood||0)>=COOK_WOOD_FLOOR)return false;
 const lots=foodInventory(t);if(lots.fish+lots.grain+(t.items?.rawMeat??0)<COOK_RAW_WAITING)return false;
 return g.state.buildings.some(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b));
}
/** One short line on what to do about food, keyed to reserve seconds; shared by First Needs and the planner banner. */
export function foodPlanHint(g:Game,o=foodOutlook(g,0)):string{
 const s=Math.max(0,Math.round(o.reserve)),lim=foodLimit(g,0);
 // BF4: with Auto work off nobody forages, sows or harvests until told, so the first thing food needs is somebody put to work on it.
 if(g.state.autoWorkEnabled===false){
  const waiting=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)&&!u.jobLock&&(u.order==='hold'||u.order==='idle')).length;
  const farmers=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&u.foodRole===true).length;
  const lead=o.reserve<90?`Food runs out in about ${s} s.`:`Food lasts about ${s} s; spring is ${Math.round(o.untilSpring)} s away.`;
  if(waiting>0&&lim.kind!=='wild'&&lim.kind!=='backlog'&&o.reserve<450)return `${lead} ${lim.text}${waiting>0?` ${waiting} ${waiting===1?'person is':'people are'} waiting for orders (Auto work is off): select them and give that job (leave one or two for water: Village > Work > Collect water).`:''}`;
  if(waiting>0&&farmers<Math.max(1,Math.ceil(g.popNow(0)/2)))return `${lead} Auto work is off, so ${waiting} ${waiting===1?'person is':'people are'} waiting for orders: select them and press Food (and keep some on the field once it is sown, and one or two on water: Village > Work > Collect water), or turn Auto work on.`;
 }
 // UI2 (BT4-13): name the season we are in (spring is "now" in spring, not a year away) and only tell people to plant when planting can still work.
 const head=o.reserve<90?`Food runs out in about ${s} s.`:o.phase===0?`Food lasts about ${s} s; it is spring now.`:`Food lasts about ${s} s; spring is ${Math.round(o.untilSpring)} s away.`;
 // FOOD3 (BT6-7): name the need that actually limits ready food (water for grain, a hearth, fuel, cooking slots) before telling people to forage.
 if(o.reserve<90){
  if(lim.kind!=='wild')return `${head} ${lim.text}`;
  return g.state.autoWorkEnabled===true?`${head} Auto work is on; if people are not already on food, send them to berries, game or fish yourself (right-click them).`:`${head} ${lim.text}`;
 }
 const more=[secondCropHint(g,0),foodBufferHint(g,0)].filter(Boolean).join(' ');
 if(lim.kind!=='wild'&&o.reserve<450&&lim.raw>=24)return `${head} ${lim.text}${more?' '+more:''}`;
 if(!o.cultivated)return `${head} Forage, hunt or fish. ${cultivationStep(g)}`;
 if(o.fields===0)return o.phase<2?`${head} Plant a field now: Build, Food tab, Plant field. Fields must be sown in spring or early summer.`:`${head} Hunt, fish and keep stores dry; plant a field when spring comes.`;
 return `${head} Forage, hunt or fish to fill the stores; a storehouse lets people dry food so it keeps.${more?' '+more:''}`;
}

/** CROP1 (BT8-3): there is one harvest a year, so the stores must carry the village from one autumn to the next. Returns a short prompt when the fields
 * cannot (expected yield under 85% of a year's eating) or when no storehouse stands to keep it; '' otherwise. Pure read; the same numbers as the field report. */
export function foodBufferHint(g:Game,team=0):string{
 const farms=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0&&g.finished(b));if(!farms.length)return '';
 const Y=yearSecondsOf(g.state),year=Math.round(foodDemand(g,team,0)*Y),expect=Math.round(farms.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0));
 if(expect<year*.85)return `${farms.length===1?'Your field':`Your ${farms.length} fields`} should yield about ${expect} food this year but the village eats about ${year} a year: lay out ${Math.max(1,Math.ceil((year-expect)/Math.max(1,expect/farms.length)))} more.`;
 const has=(t:string)=>g.state.buildings.some(b=>b.team===team&&b.type===t&&b.hp>0&&g.finished(b));
 if(!has('warehouse'))return 'The harvest comes once a year: build a storehouse (Build, Food tab) so it is kept dry until next autumn.';
 if(!has('smokehouse')&&g.tribe(team).food>=250)return 'Build a smokehouse so surplus fish and meat is dried and smoked instead of rotting.';
 return '';
}
/** BT13-1: shared-routes Auto worlds count a laid-out field as food only while it is finished or still young: three fields stuck at build 0 for 2000 s kept the planner satisfied while the village starved. Elsewhere every field counts. */
export function liveFields(g:Game,team=0){
 const farms=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0);
 if(!sharedAuto(g,team))return farms;
 return farms.filter(b=>g.finished(b)||!b.sitePreparation||g.state.time-b.sitePreparation.createdAt<FIELD_SITE_RULES.liveSeconds);
}
/** People remember a hungry winter. The leanest day of each year is kept in mind; after a near famine the village sows more the next spring, and more again if that was not enough.
 *  Fat years let it ease off slowly, never below a fifth to spare for accidents, newcomers and a bad harvest. (Rulers of other peoples learn the same way, strategy/brain.ts, and their lesson is read here.) */
export const LESSON={least:.2,most:1,lean:.12,step:.25,ease:.05} as const;
export function sowingMargin(g:Game,team=0):number{if(team!==0)return Math.max(LESSON.least,Math.min(LESSON.most,(strategyOf(g.state,team)?.margin??0)+(sharedAuto(g,team)?.3*Math.max(0,temperOf(g,team).wary-.4):0)/* a careful people sows for a bad year before it has seen one */));const l=g.state.foodLesson;return l&&Number.isFinite(l.margin)?Math.max(LESSON.least,Math.min(LESSON.most,l.margin)):LESSON.least;}
export function learnFromTheYear(g:Game){
 const now=g.state.time,year=yearSecondsOf(g.state),reserve=reserveSeconds(g,0);let l=g.state.foodLesson;
 if(!l||![l.low,l.yearAt,l.margin].every(Number.isFinite)||l.yearAt>now)l=g.state.foodLesson={low:reserve,yearAt:now,margin:LESSON.least};
 l.low=Math.min(l.low,reserve);if(now-l.yearAt<year)return;
 const lean=l.low<year*LESSON.lean,before=sowingMargin(g);l.margin=lean?Math.min(LESSON.most,before+LESSON.step):Math.max(LESSON.least,before-(l.low>year*.5?LESSON.ease:0));
 if(lean&&l.margin>before)g.banner('Food nearly ran out this year. The village will sow more next spring, with extra for newcomers and bad luck.',7);
 l.low=reserve;l.yearAt=now;
}
/** AUTO7: do the fields' expected harvests (one year) cover `yieldShare` of the village's eating for a year? True when they fall short. Pure read. */
export function fieldYieldShort(g:Game,team=0):boolean{
 const farms=liveFields(g,team);if(!farms.length)return false; // laid-out fields count: ten were laid in one spring while the first stood unfinished
 const need=foodDemand(g,team,0)*yearSecondsOf(g.state)*(FAM6_RULES.yieldShare&&g.state.worldOptions?.flowFieldVersion===1?GROWN_YIELD_SHARE:FOOD_PLAN_RULES.yieldShare)*(team===0||sharedAuto(g,team)?1+sowingMargin(g,team):1);
 return farms.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0)<need;
}
/** Plots of field still missing for the year's eating at what the standing fields yield per plot (the fieldYieldShort measure, in plots). */
function fieldYieldDeficitPlots(g:Game,team=0):number{
 const farms=liveFields(g,team),area=farms.reduce((n,b)=>n+plotArea(b),0);if(!area)return 1;
 const need=foodDemand(g,team,0)*yearSecondsOf(g.state)*(FAM6_RULES.yieldShare&&g.state.worldOptions?.flowFieldVersion===1?GROWN_YIELD_SHARE:FOOD_PLAN_RULES.yieldShare)*(team===0||sharedAuto(g,team)?1+sowingMargin(g,team):1),have=farms.reduce((n,b)=>n+farmHarvestEstimate(g,b,1,1),0);
 return Math.max(1,Math.ceil((need-have)/Math.max(1,have/area)));
}
const reviews=new WeakMap<Game['state'],Map<number,number>>();
/** Auto work lays out a field near the hall once a crop is cultivated and seed is in store, while the outlook is short.
 * Real seed is paid (4 per field); sowing, tending and harvest stay ordinary field work. Auto work off: never. */
export function canStartReliefField(g:Game){
 const s=g.state;
 if(!s.autoWorkEnabled||!s.fullAutonomy||s.placing||s.founding||s.worldOptions?.flowFieldVersion!==1)return false;
 // Permit a single paid food site alongside unrelated projects. Do not
 // queue over unfinished fields or resume a field manually paused by the player.
 const waiting=capitalWorksites(s,0).filter(b=>b.type==='farm'&&(b.build<1||b.plannedCost||b.expansion||b.renovation));
 const grown=s.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!isDependent(g,u)).length,young=waiting.filter(b=>!b.sitePreparation||s.time-b.sitePreparation.createdAt<FIELD_SITE_RULES.liveSeconds).length; // one old uncleared field must not stop every new one
 // Fields are what a hungry people is short of. One waiting plot used to hold up every other, for as long as a third of a year or more: on the hardest setting villages of twenty lived off five fields
 // with four hundred seeds in store. Now as many are laid out together as there are hands to clear them, one for each five grown people.
 if(waiting.some(b=>b.planPaused||b.sitePreparation?.paused)||waiting.length>Math.max(2,Math.floor(grown/4))||young>=Math.max(1,Math.floor(grown/5)))return false;
 return !liveFields(g,0).length||fieldYieldShort(g);
}
export const planPlayerFoodField=(g:Game)=>planFoodField(g,0);
/** The same field planner for every people: it counts mouths, beds and last year's lean days, and lays what is missing while it can still ripen. */
export function planFoodField(g:Game,team:number){
 if(g.state.away)return false; // nothing grows in the open there
 if((team===0?g.state.autoWorkEnabled===false:!sharedAuto(g,team))||g.state.ended||!g.tribe(team)?.alive)return false;
 if(team===0)learnFromTheYear(g);
 let due=reviews.get(g.state);if(!due)reviews.set(g.state,due=new Map());
 if((due.get(team)??-Infinity)>g.state.time)return false;due.set(team,g.state.time+FOOD_PLAN_RULES.reviewSeconds);
 if(!autoMayStartBuilding(g,team)&&(g.state.fullAutonomy?!canStartReliefField(g):reserveSeconds(g,team)>=STEADY_STATE_FOOD_FLOOR))return false;
 if(cultivationIssue(g,team))return false;
 const o=foodOutlook(g,team);if(o.seeds<4)return false;
 // Only while a field laid out now can still be sown and ripen this year (spring, or summer early enough); otherwise wait for
 // spring: a field planned in autumn only drew hands from the harvest and stores in the BF2 seeded runs.
 // FOOD1: spring, or summer while a late harvest is still possible. In winter the ground is cleared for spring, when the seed for the standing fields is safe: a season of 150 s is too short to clear and sow in.
 const ahead=calendar(g).phase===3&&sharedAuto(g,team)&&fieldYieldShort(g,team)&&o.seeds>=4+4*liveFields(g,team).reduce((n,b)=>n+plotArea(b),0)&&mayLeave(g,team,300,2,60);
 if(!sowingStillPays(g)&&!ahead)return false;
 // sow for the people the village means to have: every free bed will be filled by somebody hungry
 const people=Math.ceil(Math.max(g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.prisoner).length*(1+sowingMargin(g,team)),Math.min(g.popCap(team),g.popNow(team)*1.5),team===0?0:Math.min(strategyOf(g.state,team)?.prepare??0,g.popNow(team)*1.5)));
 const grown=g.state.worldOptions?.flowFieldVersion===1,cap=grown?Math.min(FOOD_PLAN_RULES.hardFieldCap,Math.max(FOOD_PLAN_RULES.grownMaximumFields,Math.ceil(people/FOOD_PLAN_RULES.grownPeoplePerField))):FOOD_PLAN_RULES.maximumFields;
 const want=Math.min(cap,Math.max(1,Math.ceil(people/FOOD_PLAN_RULES.peoplePerField)));
 const existing=liveFields(g,team);if(existing.length>=want&&existing.filter(b=>(b.crop?.planted??0)<.5).length>Math.max(2,existing.length/3))return false;
 // AUTO7: a grown village also lays another field while what its fields should yield falls short of a year's eating, however many it already has (up to the cap).
 // Society mind (state.mind): fields are counted in plots of area, not in number, and laid as contiguous blocks (mind/runtime.ts layFieldBlock); the when (season, seed, need) is unchanged.
 const mind=mindOn(g),live=mind?Math.round(existing.reduce((n,b)=>n+plotArea(b),0)):existing.length,short=grown&&live<(mind?Math.max(FOOD_PLAN_RULES.hardFieldCap,people):FOOD_PLAN_RULES.hardFieldCap)&&fieldYieldShort(g,team); // FAM3: the yield test, not the headcount cap, decides: pop 36 needed ~18 fields (2/3 of a year's eating from 8) while the 1-per-3 cap allowed 12
 // Keep planning while the year's outlook is short; a village with enough fields needs no more from Auto work.
 if(!short&&(live>=want||(live>0&&o.secured&&live>=Math.ceil(people/FOOD_PLAN_RULES.securedPeoplePerField))))return false;
 const hall=g.state.buildings.find(b=>b.team===team&&b.type==='townhall'&&b.hp>0&&g.finished(b))??g.state.buildings.find(b=>b.team===team&&b.type==='hearth'&&b.hp>0&&g.finished(b))??g.campOf(team);if(!hall)return false;
 if(mind){
  const wanted=Math.max(1,want-live,live>0&&o.secured?Math.ceil(people/FOOD_PLAN_RULES.securedPeoplePerField)-live:0,short?fieldYieldDeficitPlots(g,team):0);
  const added=layFieldBlock(g,team,hall,Math.min(wanted,Math.floor(o.seeds/4)));if(!added)return false;
  if(team===0)g.banner(`Auto work laid ${added} plot${added===1?'':'s'} of field in one block: winter stores will not last on wild food alone`,4);return true;
 }
 const spot=findRivalFarmSpot(g,team,hall.x,hall.z);if(!spot)return false;
 const before=g.state.buildings.length;
 if(!g.placeBuilding('farm',spot.x,spot.z,team)||g.state.buildings.length===before)return false;
 if(team===0)g.banner('Auto work laid out a field: winter stores will not last on wild food alone',4);
 return true;
}
