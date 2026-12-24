/** Oil, uranium and chips lie in few hands, and whoever holds them holds a tap. Shutting it hurts the buyer slowly: its stock runs down, then its engines stop. Long before that it
 *  asks who else has oil, and how well they guard it. Leaf for tradeNeeds.ts (type imports and state only).
 * Sources: US Office of the Historian, FRUS 1941 vol. IV, docs 612 and 671 (docs/eras/electric.md). Amounts are game units. */
import type {Game} from '../../sim';
import {FUTURE_CAPS,futureState,peoples,put,stock} from '../future';
export const TAP_GOODS:readonly string[]=['crudeOil','motorFuel','uraniumOre','fuelRod','microchip'];
/** Does this seller refuse this buyer this good? */
export const shutOff=(g:Game,seller:number,buyer:number,good:string)=>!!g.state.future?.shut.length&&TAP_GOODS.includes(good)&&isShut(g,seller,buyer);
export const isShut=(g:Game,seller:number,buyer:number)=>!!g.state.future?.shut.some(s=>s.from===seller&&s.to===buyer);
export function setTap(g:Game,seller:number,buyer:number,shut:boolean):boolean{
 const f=futureState(g.state),had=f.shut.some(s=>s.from===seller&&s.to===buyer);if(had===shut)return false;
 if(shut)put(f.shut,{from:seller,to:buyer,since:g.state.time},FUTURE_CAPS.shut);else f.shut=f.shut.filter(s=>s.from!==seller||s.to!==buyer);return true;
}
/** Has this people anything worth shutting off: some in store, a seep, or a works that makes it? */
export const holdsTap=(g:Game,team:number)=>TAP_GOODS.some(k=>stock(g,team,k)>=4)||g.state.buildings.some(b=>b.team===team&&b.hp>0&&['oilWell','refinery','uraniumMine','enrichmentWorks','chipWorks'].includes(b.type));
/** Peoples that could still sell to this one: holding a tap, not at war with it, not shut. */
export const otherTaps=(g:Game,team:number)=>peoples(g).filter(t=>t.id!==team&&holdsTap(g,t.id)&&!isShut(g,t.id,team)&&!g.isFoe(t.id,team)).length;
