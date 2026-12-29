// FOOD3 (BT6-7): which need actually limits ready food. The Food tip used to say "Food runs out in ~81 s ... send people to berries, game or fish"
// with 227 raw grain in store and 0 litres of water: grain is cooked into porridge with water, so the fix was water, not foraging.
// Read-only diagnosis of a village holding raw fish/grain/meat it cannot yet eat: no hearth, no water for grain, no fuel, too few cooking
// slots for the backlog, or simply a backlog being worked. Optional state: none.
import {freshWaterNearby} from './waterNearby';
import type {Game} from './sim';
import {foodInventory} from './pantry';
import {PRODUCTION_RECIPES} from './production';
import {productionFuelAvailable} from './mealFuel';
import {uncookedFoodUnits,AUTO_HEARTH_RULES} from './cerealProcessing';

export type FoodLimitKind='water'|'fuel'|'hearth'|'cooking'|'backlog'|'wild';
export type FoodLimit={kind:FoodLimitKind;text:string;raw:number};
/** Raw units below which the shortfall is simply a lack of food, not a cooking problem. */
export const FOOD_LIMIT_RULES={minRaw:12} as const;

export function foodLimit(g:Game,team=0):FoodLimit{
 const t=g.tribe(team),lots=foodInventory(t),raw=Math.round(uncookedFoodUnits(g,team)); // STAB2 / BT8-5: a harvest of 393 raw tubers read as 'no raw food' and told people to forage
 const wild:FoodLimit={kind:'wild',raw,text:'Send people to berries, game or fish now (right-click them).'};
 const flour=t.items?.flour??0,bread=PRODUCTION_RECIPES.bakeBread;
 const canMakeBatch=flour>=(bread.inputs.flour??4);
 if(raw<FOOD_LIMIT_RULES.minRaw&&!canMakeBatch)return wild;
 const grain=lots.grain,fish=lots.fish+(t.items?.rawMeat||0);
 const litres=t.survival?.waterLiters??0,porridge=PRODUCTION_RECIPES.cookPorridge;
 const hearths=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='hearth'&&g.finished(b)).length;
 const mills=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&['grindingStone','windmill','watermill'].includes(b.type)&&g.finished(b)).length,ovens=g.state.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='oven'&&g.finished(b)).length;
 const rawText=`${raw} raw food waits to be cooked`;
 const sheaves=(t.items?.grainSheaves??0)+(t.items?.roughGrain??0);
 if(sheaves>Math.max(grain+fish,12))return {kind:'backlog',raw,text:`${Math.round(sheaves)} sheaves of grain wait to be threshed. Send people to thresh them, then it can be cooked.`};
 if(canMakeBatch&&flour>=Math.max(grain,fish,sheaves)){
  if(!hearths&&!ovens)return {kind:'hearth',raw,text:'Flour is ready. Build a hearth or oven to bake bread.'};
  if(litres<bread.water)return {kind:'water',raw,text:'Carry water to bake bread. Each batch needs '+bread.water+' L.'};
  if(!productionFuelAvailable(g,team,'bakeBread',bread.wood))return {kind:'fuel',raw,text:'Send people for logs to bake bread.'};
  return {kind:'backlog',raw,text:Math.floor(flour)+' flour available. Bake bread at the '+(ovens?'oven':'hearth')+'.'};
 }
 if(grain>=Math.max(24,fish)&&!mills&&!hearths&&ovens)return {kind:'backlog',raw,text:'Grind grain for the oven or build a hearth for porridge.'};
 if(!hearths&&!ovens)return {kind:'hearth',raw,text:`${rawText}. Build a hearth.`};
 if(lots.grain>=porridge.grain&&litres<porridge.water&&lots.grain>=fish)return {kind:'water',raw,text:`${raw} raw food waits, but there is too little water to cook it: ${Math.floor(litres)} L. Send people for water${freshWaterNearby(g,g.campOf(team),team)?'':' or dig a well'}. More gathering will not help.`};
 if(!productionFuelAvailable(g,team,'cookPorridge',1))return {kind:'fuel',raw,text:`${raw} raw food waits, but there is no firewood to cook it. Send people for logs.`};
 if(raw/Math.max(1,hearths+ovens)>AUTO_HEARTH_RULES.backlogPerHearth)return {kind:'cooking',raw,text:`${raw} raw food waits for a cook. Choose people and press Food. If every hearth has a cook, build another.`};
 return {kind:'backlog',raw,text:`${rawText}. The hearth needs water and logs.`};
}
