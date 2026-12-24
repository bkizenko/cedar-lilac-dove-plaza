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
 const rawText=`${raw} food units await processing`;
 const sheaves=(t.items?.grainSheaves??0)+(t.items?.roughGrain??0);
 if(sheaves>Math.max(grain+fish,12))return {kind:'backlog',raw,text:`${Math.round(sheaves)} units of harvested cereal are waiting to be threshed and winnowed. Assign grain processing so cooks have usable grain.`};
 if(canMakeBatch&&flour>=Math.max(grain,fish,sheaves)){
  if(!hearths&&!ovens)return {kind:'hearth',raw,text:'Flour is ready. Build a hearth or oven to bake bread.'};
  if(litres<bread.water)return {kind:'water',raw,text:'Carry water to bake bread. Each batch needs '+bread.water+' L.'};
  if(!productionFuelAvailable(g,team,'bakeBread',bread.wood))return {kind:'fuel',raw,text:'Gather firewood or use spare crop residues to bake bread.'};
  return {kind:'backlog',raw,text:Math.floor(flour)+' flour available. Bake bread at the '+(ovens?'oven':'hearth')+'.'};
 }
 if(grain>=Math.max(24,fish)&&!mills&&!hearths&&ovens)return {kind:'backlog',raw,text:'Grind grain for the oven or build a hearth for porridge.'};
 if(!hearths&&!ovens)return {kind:'hearth',raw,text:`${rawText} and nobody can eat it: build a hearth to cook fish and meat and boil grain.`};
 if(lots.grain>=porridge.grain&&litres<porridge.water&&lots.grain>=fish)return {kind:'water',raw,text:`Water is the limit, not food: ${raw} raw grain and fish is waiting but grain is boiled with water and only ${Math.floor(litres)} L is in store. Send people to carry water${freshWaterNearby(g,g.campOf(team),team)?'':' or dig a well'}; more foraging will not help.`};
 if(!productionFuelAvailable(g,team,'cookPorridge',1))return {kind:'fuel',raw,text:`Fuel is the limit: ${raw} raw food is waiting but there is no firewood to cook it. Put people on logs.`};
 if(raw/Math.max(1,hearths+ovens)>AUTO_HEARTH_RULES.backlogPerHearth)return {kind:'cooking',raw,text:`Raw food is piling up and cooking is the limit: ${raw} raw food is waiting and ${hearths===1?'one hearth cooks':`${hearths} hearths cook`} a batch at a time. Assign cooks at a hearth (select people and press Food, they cook while raw food waits) and build another hearth if every one already has a cook.`};
 return {kind:'backlog',raw,text:`${rawText}. Keep the hearth supplied with water and logs.`};
}
