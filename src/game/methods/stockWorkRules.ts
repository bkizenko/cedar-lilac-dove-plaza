/**
 * The deposit goods other peoples work up in the ladder ticks (salt, dyes, coke, engines...) are the same crafts the player
 * learns. In a methods game they need the same knowledge, and doing them counts as practice for what comes next.
 * Without a method record the old age rule stands and nothing is noted.
 */
import type {Game} from '../sim';
import type {ProductionRecipe} from '../production';
import {methodsOn,teamTracked,methodWorking,methodAdjacent} from './state';
import {LEARNED_METHODS} from './defs';
import {methodForRecipe,onProductionPractice} from './insight';
import {bestHand} from './minds';

export function knowsStockWork(g:Game,team:number,recipe:string,oldRule:boolean):boolean{
 if(!methodsOn(g)||!teamTracked(g,team))return oldRule;const d=methodForRecipe(recipe);return d?methodWorking(g,team,d.id):oldRule;
}
export function noteStockWork(g:Game,team:number,recipe:string){
 if(!methodsOn(g)||!teamTracked(g,team))return;const d=methodForRecipe(recipe),hand=d&&bestHand(g,team,d);if(!hand)return;
 const t=g.tribe(team),now=g.state.time,all=(t.productionPractice??={}) as Record<string,NonNullable<typeof t.productionPractice>[ProductionRecipe]>;
 const h=all[recipe]??={batches:0,failedBatches:0,usefulOutputs:0,firstAt:now,lastAt:now,makers:[]};h.batches++;h.usefulOutputs++;h.lastAt=now;h.lastSuccessfulAt=now;if(!h.makers.includes(hand.u.id)&&h.makers.length<16)h.makers.push(hand.u.id);
 onProductionPractice(g,{team,recipe:recipe as ProductionRecipe,makerId:hand.u.id,outputs:{},useful:1,success:true,project:{} as never});
}
/** True when this people already works, or could next learn, a method that uses the raw stuff. */
export function stuffWanted(g:Game,team:number,item:string):boolean{
 if(!methodsOn(g)||!teamTracked(g,team))return false;
 return LEARNED_METHODS.some(d=>((d.needs.items as string[]|undefined)?.includes(item)||d.evidence.some(e=>e.counter==='stock:'+item))&&(methodWorking(g,team,d.id)||methodAdjacent(g,team,d.id)));
}
