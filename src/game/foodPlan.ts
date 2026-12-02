// BF2 (BT3 survival): the year-1 food outlook for the player's village. A passive start (Auto work, hall and huts, no field)
// starved in its first winter: forage is gone, stores spoil, and nothing founded food production. This module is the single
// read of "will the stores last until spring", shared by the First Needs strip, the Auto-work board and the Auto field planner.
// Read-only except planPlayerFoodField, which only runs with Auto work on (Auto work stays default OFF).
import type {Game} from './sim';
import {calendar,reserveSeconds,cropGrowSeconds} from './settlement';
import {yearSecondsOf,seasonSecondsOf} from './calendarPacing';
import {cultivationIssue} from './cultivation';
import {findRivalFarmSpot} from './rivalFarming';

export const FOOD_PLAN_RULES={
 /** Stores must cover the seconds left until spring times this margin (spoilage, winter appetite). */
 winterMargin:1.3,
 /** Auto-work priority of food tasks while the winter outlook is short (above routine wood/stone, below construction). */
 outlookUrgency:150,
 reviewSeconds:20,
 /** One field per this many residents, up to maximumFields, while the outlook is short. */
 peoplePerField:5,maximumFields:4,
} as const;

export function secondsToSpring(g:Game){const Y=yearSecondsOf(g.state);return Y-(g.state.time%Y);}
export type FoodOutlook={reserve:number;untilSpring:number;needed:number;fields:number;sown:number;cultivated:boolean;seeds:number;phase:number;secured:boolean};
/** Will food last? A sown or ripening field counts until winter; in winter only the stores do. */
export function foodOutlook(g:Game,team=0):FoodOutlook{
 const t=g.tribe(team),c=calendar(g),reserve=reserveSeconds(g,team),untilSpring=secondsToSpring(g);
 const farms=g.state.buildings.filter(b=>b.team===team&&b.type==='farm'&&b.hp>0);
 const sown=farms.filter(b=>b.crop&&b.crop.year===c.year&&(b.crop.planted>0||b.crop.ripened)).length;
 const needed=untilSpring*FOOD_PLAN_RULES.winterMargin;
 const secured=reserve>=needed||(c.phase===0&&farms.length>0)||(c.phase<3&&sown>0);
 return {reserve,untilSpring,needed,fields:farms.length,sown,cultivated:!!t.cultivated?.length,seeds:t.seeds||0,phase:c.phase,secured};
}
/** Auto-work food urgency for the player while the winter outlook is short; null leaves the board's own tiers alone. */
export function outlookFoodUrgency(g:Game,team:number):number|null{
 if(team!==0||g.state.autoWorkEnabled===false)return null;
 const o=foodOutlook(g,0);
 // In spring wild food is plentiful and spoils if hoarded: the plan there is a field. From summer the stores must fill.
 return !o.secured&&o.phase>=1?FOOD_PLAN_RULES.outlookUrgency:null;
}
/** One short line on what to do about food, keyed to reserve seconds; shared by First Needs and the planner banner. */
export function foodPlanHint(g:Game,o=foodOutlook(g,0)):string{
 const s=Math.max(0,Math.round(o.reserve));
 const head=o.reserve<90?`Food runs out in about ${s} s.`:`Food lasts about ${s} s; spring is ${Math.round(o.untilSpring)} s away.`;
 if(o.reserve<90)return `${head} Send people to berries, game or fish now (right-click them).`;
 if(!o.cultivated)return `${head} Forage, hunt or fish, and gather marked wild plants for seed samples so you can plant fields (Knowledge: Test seeds).`;
 if(o.fields===0)return o.phase<3?`${head} Plant a field: Build, Food tab, Plant field. Fields must be sown in spring or early summer.`:`${head} Hunt, fish and keep stores dry; plant a field when spring comes.`;
 return `${head} Forage, hunt or fish to fill the stores; a storehouse lets people dry food so it keeps.`;
}

const reviews=new WeakMap<Game['state'],number>();
/** Auto work lays out a field near the hall once a crop is cultivated and seed is in store, while the outlook is short.
 * Real seed is paid (4 per field); sowing, tending and harvest stay ordinary field work. Auto work off: never. */
export function planPlayerFoodField(g:Game){
 if(g.state.autoWorkEnabled===false||g.state.ended||!g.tribe(0)?.alive)return false;
 if((reviews.get(g.state)??-Infinity)>g.state.time)return false;reviews.set(g.state,g.state.time+FOOD_PLAN_RULES.reviewSeconds);
 if(cultivationIssue(g,0))return false;
 const o=foodOutlook(g,0);if(o.seeds<4)return false;
 // Only while a field laid out now can still be sown and ripen this year (spring, or summer early enough); otherwise wait for
 // spring: a field planned in autumn only drew hands from the harvest and stores in the BF2 seeded runs.
 const c=calendar(g);if(!(c.phase===0||c.phase===1&&c.remaining+seasonSecondsOf(g.state)>=cropGrowSeconds(g)))return false;
 const people=g.state.units.filter(u=>u.team===0&&u.hp>0&&!u.prisoner).length;
 const want=Math.min(FOOD_PLAN_RULES.maximumFields,Math.max(1,Math.ceil(people/FOOD_PLAN_RULES.peoplePerField)));
 // Keep planning while the year's outlook is short; a village with enough fields needs no more from Auto work.
 if(o.fields>=want||(o.fields>0&&o.secured))return false;
 const hall=g.state.buildings.find(b=>b.team===0&&b.type==='townhall'&&g.finished(b));if(!hall)return false;
 const spot=findRivalFarmSpot(g,0,hall.x,hall.z);if(!spot)return false;
 const before=g.state.buildings.length;
 if(!g.placeBuilding('farm',spot.x,spot.z,0)||g.state.buildings.length===before)return false;
 g.banner('Auto work laid out a field: winter stores will not last on wild food alone',4);
 return true;
}
