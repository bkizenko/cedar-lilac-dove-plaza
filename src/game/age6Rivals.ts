// AGE6: rival societies knap flint as society stock (same food-paid labour pattern as the ladder goods), so flint is a real trade good with a seller.
// Shared-routes worlds only (age6On); one review per 300 s of game time.
import type {Game} from './sim';
import {planFoodWithdrawal,commitFoodWithdrawal} from './tradeFood';
import {AGE6_RULES,age6On} from './ladder/age6';
const reviewed=new WeakMap<object,number>();
export function tickAge6Goods(g:Game){
 if(!AGE6_RULES.rivals||!age6On(g))return;
 const at=Math.floor(g.state.time/300);if(reviewed.get(g)===at)return;reviewed.set(g,at);
 for(const t of g.state.tribes){
  if(!t.alive||t.id===0||g.popNow(t.id)<AGE6_RULES.rivalMinPop)continue;
  const items=t.items??={};
  if((items.flint||0)>=AGE6_RULES.rivalCap||(t.food||0)<AGE6_RULES.rivalFood*40)continue;
  const lots=planFoodWithdrawal(g,t.id,AGE6_RULES.rivalFood);if(!lots||!commitFoodWithdrawal(g,t.id,lots))continue;
  items.flint=(items.flint||0)+AGE6_RULES.rivalOut;
 }
}
