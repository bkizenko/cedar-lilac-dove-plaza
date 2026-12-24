import type {Game} from './sim';
import {PRODUCTION_RECIPES,productionIssue,beginProduction,productionSlots,occupiedProductionSlots,type ProductionRecipe} from './production';

/** Workplace trait: every free slot of a multi-slot workplace is filled automatically. After the first batch of a recipe is paid and started,
 *  further batches of the same recipe start in the remaining free slots while real inputs, free people and room allow (each is paid and
 *  carried exactly like a hand-started batch; nothing is conjured). Returns the number of EXTRA batches started. */
export function fillProductionSlots(g:Game,recipe:ProductionRecipe,workplaceId:number){
 if(!Object.hasOwn(PRODUCTION_RECIPES,recipe))return 0;
 const b=g.state.buildings.find(b=>b.id===workplaceId&&b.hp>0&&g.finished(b));if(!b)return 0;
 let started=0;const cap=Math.max(0,productionSlots(b));
 while(started<cap&&occupiedProductionSlots(g,b)<cap&&!productionIssue(g,recipe,b.id)){
  const before=g.state.banner;if(!beginProduction(g,recipe,b.id)){g.state.banner=before;break;}started++;
 }
 return started;
}
