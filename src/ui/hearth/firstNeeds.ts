/**
 * First five minutes: the four needs a new village meets first (water, fire, shelter, food) as one soft-priority list.
 * Read-only: nothing here mutates the sim or sends a command. Each need names why it is short and where to look; a need that is met drops out.
 */
import {isStoneCamp} from '@/game/stoneStages';
import type {Game} from '@/game/sim';
import {freshWaterNearby} from '@/game/waterNearby';
import {foodDays,waterDays} from './glanceReads';
import {foodOutlook,foodPlanHint} from '@/game/foodPlan';
import {suggestSite,siteTip} from '@/game/siteSuggest';
import {yearSecondsOf} from '@/game/calendarPacing';

export type FirstNeedKind='air'|'water'|'fire'|'shelter'|'food';
export type FirstNeed={kind:FirstNeedKind;label:string;hint:string;at:{x:number;y:number;z:number}|null;met:boolean};
/** Days of stock below which a supply counts as not yet secured. */
export const FIRST_NEED_RULES={waterDays:2,foodDays:3,waterLitersWhenUnrated:20,foodOutlookYears:2};
/** Needs that come back after being met (a season can empty the stores); the others retire for the session. */
export const RECURRING_NEEDS:readonly FirstNeedKind[]=['food','air'];

const done=(b:{build:number;hp:number;team:number})=>b.team===0&&b.hp>0&&b.build>=1;
/** All four needs in fixed order, met ones included (callers filter). Old saves with no survival fields read water by litres. */
/** Without air other things come first. */
function awayNeeds(g:Game):FirstNeed[]{
 const t=g.state.away!.town,people=Math.max(1,g.state.units.filter(u=>u.team===0&&u.hp>0).length),mine=g.state.buildings.filter(b=>b.team===0&&b.hp>0),at=(type:string)=>{const b=mine.find(b=>b.type===type)??mine.find(b=>b.type==='townhall'),h=b??g.campOf(0);return{x:h.x,y:g.height(h.x,h.z),z:h.z};},water=g.tribe(0).survival?.waterLiters??0,fd=foodDays(g);
 return[
  {kind:'air',label:'Air',met:t.air>=people*2,at:at('airWorks'),hint:'Air runs low. The air works needs current and somebody to work it.'},
  {kind:'water',label:'Water',met:water>=people*3,at:at('iceWorks'),hint:'Water runs low. Melt ice at the ice works.'},
  {kind:'food',label:'Food',met:fd===null?g.tribe(0).food>0:fd>=FIRST_NEED_RULES.foodDays,at:at('growHouse'),hint:'Food runs low. Grow greens under glass, or have some sent from home.'},
 ];
}
export function firstNeeds(g:Game):FirstNeed[]{
 if(g.fieldOnly)return [];
 if(g.state.away)return awayNeeds(g);
 const camp=isStoneCamp(g.state);
 const mine=g.state.buildings.filter(b=>b.team===0&&b.hp>0);
 const home=g.campOf(0),homeAt={x:home.x,y:g.height(home.x,home.z),z:home.z};
 const placeAt=(b:{x:number;y?:number;z:number})=>({x:b.x,y:b.y??g.height(b.x,b.z),z:b.z});
 const wd=waterDays(g),litres=g.tribe(0).survival?.waterLiters??0;
 const hasWell=mine.some(b=>(b.type==='well'||b.type==='cistern')&&done(b));
 const waterOk=wd!==null?wd>=FIRST_NEED_RULES.waterDays:(hasWell||litres>=FIRST_NEED_RULES.waterLitersWhenUnrated);
 const unfinishedWell=mine.find(b=>(b.type==='well'||b.type==='cistern')&&!done(b));
 const fireBuilt=mine.find(b=>b.type==='hearth'&&done(b)),fireSite=mine.find(b=>b.type==='hearth');
 const roofs=mine.filter(b=>(b.type==='hut'||b.type==='house'||b.type==='townhall')&&done(b));
 const shelterSite=mine.find(b=>(b.type==='hut'||b.type==='house')&&!done(b));
 // BF2: food is met only when the stores last until spring or a field is sown (first two years), not merely 3 days of stock;
 // otherwise a passive start retired the Food chip at t0 and starved in its first winter.
 const fd=foodDays(g),outlook=foodOutlook(g,0),early=g.state.time<FIRST_NEED_RULES.foodOutlookYears*yearSecondsOf(g.state);
 const foodOk=(fd===null?g.tribe(0).food>0:fd>=FIRST_NEED_RULES.foodDays)&&(!early||outlook.secured);
 const farmSite=mine.find(b=>b.type==='farm');
 const pop=g.state.units.filter(u=>u.team===0&&u.hp>0).length,overBeds=roofs.length>0&&!shelterSite&&pop>Math.max(1,roofs.length*4+4);
 // HOUSE2 (BT13-2): with every bed taken the chip points at open ground for the next home (shared-routes worlds), not at an old roof.
 const hs=overBeds?suggestSite(g,'hut'):null,shelterAt=shelterSite?placeAt(shelterSite):hs?{x:hs.x,y:g.height(hs.x,hs.z),z:hs.z}:placeAt(roofs[0]??home);
 return [
  {kind:'water',label:'Water',met:waterOk,at:unfinishedWell?placeAt(unfinishedWell):homeAt,
   hint:waterOk?'Water is secured.':unfinishedWell?'The well is still being dug; water is collected until it is done.':camp?'Explore for fresh water. Keep a carrier free to collect it.':freshWaterNearby(g,home)?'Collected water is running short. Send people to carry more.':'Collected water is running short. Dig a well or send people to carry water.'},
  {kind:'fire',label:'Fire',met:!!fireBuilt,at:placeAt(fireBuilt??fireSite??home),
   hint:fireBuilt?'A hearth burns.':fireSite?'The hearth is not finished yet; fire keeps people warm and cooks food.':'No hearth yet. A fire keeps people warm and cooks food.'},
  {kind:'shelter',label:'Shelter',met:roofs.length>0&&g.state.units.filter(u=>u.team===0&&u.hp>0).length<=Math.max(1,roofs.length*4+4),at:shelterAt,
   hint:camp?'Build a hut beside the camp to give people shelter.':roofs.length===0?'Nobody has a roof yet. Build a hut or house.':shelterSite?'A house is going up; people sleep rough until it is done.':'There are more people than beds. Build another house.'+siteTip(g,'hut','a hut')},
  {kind:'food',label:'Food',met:foodOk,at:farmSite?placeAt(farmSite):homeAt,
   hint:foodOk?'Food is secured.':camp?'Gather wild food, hunt or set a snare. Dry spare meat on a rack.':fd!==null?foodPlanHint(g,outlook):'The pantry is empty. Gather, hunt or fish.'},
 ];
}
/**
 * Which needs the strip still shows. Needs that have been met once stay retired for the session (`retired` is the caller's latch),
 * except Food, which comes back whenever the winter outlook is short; the whole strip hides when none are left. Pure: returns the new retired set rather than mutating it.
 */
export function firstNeedsVisible(needs:readonly FirstNeed[],retired:ReadonlySet<FirstNeedKind>):{show:FirstNeed[];retired:Set<FirstNeedKind>}{
 const next=new Set(retired);for(const n of needs)if(n.met&&!RECURRING_NEEDS.includes(n.kind))next.add(n.kind);
 return {show:needs.filter(n=>!n.met&&!next.has(n.kind)),retired:next};
}
