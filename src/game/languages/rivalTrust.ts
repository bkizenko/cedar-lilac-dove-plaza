/** RP1: rival-to-rival dealings use the language distance as one multiplier on existing trust gain (design 3.4). Rivals track no familiarity.
 * 1 when state.languages is absent or either society has no language, so default games are unchanged; otherwise .6 (strangers) to 1.4 (one tongue). */
import type {Game} from '../sim';
import {mutualBase} from './understanding';
export const RIVAL_TRUST_RULES={floor:.6,span:.8} as const;
export function rivalTrustFactor(g:Game,a:number,b:number):number{
 if(!g.state.languages||a===0||b===0)return 1;
 const u=mutualBase(g,a,b);if(u===undefined)return 1;
 return RIVAL_TRUST_RULES.floor+RIVAL_TRUST_RULES.span*Math.max(0,Math.min(1,u));
}
