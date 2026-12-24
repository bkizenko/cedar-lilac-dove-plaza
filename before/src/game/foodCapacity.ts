import type {Game} from './sim';
import type {Building,BldType} from './types';
import {foodInventory,FOOD_NOURISHMENT} from './pantry';
import {grainBatchIssue,PRODUCTION_RECIPES,productionSlots,type ProductionRecipe} from './production';
import {CEREAL_RULES} from './cerealRules';
import {millWorkRate} from './millPower';
import {foodDemand} from './settlement';
import {seasonSecondsOf} from './calendarPacing';

// Work time is not elapsed time: ingredients and finished food must still
// travel, and residents need rest. This conservative estimate is for planning
// only, never a source of food or materials.
const utilization=.45;
const millRecipes=['grindGrainWindmill','grindGrainWatermill','grindGrainBulk','grindGrainDouble','grindGrainStation'] as const;
const ovenRecipes=['bakeBreadBulk','bakeBreadDouble','bakeBreadOven'] as const;
const millTypes=['grindingStone','watermill','windmill'];

export function breadCapacity(g:Game,team:number,sites:readonly Building[]){
 let milling=0,baking=0;
 const rate=(b:Building,recipes:readonly ProductionRecipe[])=>{
  const id=recipes.find(id=>PRODUCTION_RECIPES[id].workplace===b.type&&!grainBatchIssue(g,team,id,b));
  if(!id)return 0;
  const r=PRODUCTION_RECIPES[id];
  return (r.grain||r.inputs.flour||0)*productionSlots(b)*utilization*millWorkRate(g,b)/r.workSeconds;
 };
 for(const b of sites)if(b.team===team&&b.hp>0&&g.finished(b)){
  if(millTypes.includes(b.type))milling+=rate(b,millRecipes);
  if(b.type==='oven')baking+=rate(b,ovenRecipes);
 }
 return {milling,baking};
}

/** The stock remains communal. Infer empire-wide demand here; local towns
 * pass only their own buildings to breadCapacity and forecast from their own
 * crop yields instead of each claiming the entire communal grain reserve. */
export function breadExpansionNeed(g:Game,team=0,sites:readonly Building[]=g.state.buildings):'oven'|'grindingStone'|null{
 const t=g.tribe(team);if(!t)return null;
 const own=sites.filter(b=>b.team===team&&b.hp>0),lots=foodInventory(t),stock=t.items??{};
 const raw=lots.grain+((stock.grainSheaves??0)*CEREAL_RULES.roughBatch/CEREAL_RULES.rawBatch+(stock.roughGrain??0))*CEREAL_RULES.cleanGrainPerBatch/CEREAL_RULES.roughBatch*(1-CEREAL_RULES.seedFraction);
 const flour=stock.flour??0;
 const {milling,baking}=breadCapacity(g,team,own),pop=g.popNow(team),demand=foodDemand(g,team)/(FOOD_NOURISHMENT.bread??1);
 const period=Math.max(180,seasonSecondsOf(g.state));
 const desired=Math.min(demand, (raw+flour)/period);
 const building=(type:BldType)=>own.some(b=>b.type===type&&!g.finished(b));
 const hasOven=own.some(b=>b.type==='oven'),hasMill=own.some(b=>millTypes.includes(b.type));
 const ovens=own.filter(b=>b.type==='oven').length,mills=own.filter(b=>millTypes.includes(b.type)).length;
 // First bring the current last step online; then add enough parallel lines
 // to process meaningful stock over a season. Existing expansions count as
 // in-flight capacity; never ask for another while one is being built.
 if(flour>=4&&!hasOven)return 'oven';
 if(raw>=12&&!hasMill)return 'grindingStone';
 if(raw>=12&&!hasOven&&milling>0)return 'oven';
 const ceiling=Math.max(1,Math.ceil(pop/4));
 if(raw+flour<Math.max(32,pop)||desired<=0)return null;
 const ovenWork=flour+raw;
 if(ovenWork>=32&&baking<desired&&ovens<ceiling&&!building('oven')&&!own.some(b=>b.type==='oven'&&b.expansion)&& (flour>=Math.max(16,pop*.4)||baking<=milling))return 'oven';
 if(raw>=Math.max(32,pop)&&milling<desired&&mills<ceiling&&!own.some(b=>millTypes.includes(b.type)&&(!g.finished(b)||b.expansion)))return 'grindingStone';
 return null;
}
