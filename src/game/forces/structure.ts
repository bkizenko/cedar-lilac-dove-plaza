/** F0: one margin per structure and its four-word state. Event-driven callers (F1/F3) compute; nothing here runs per tick. */
import {FORCES,type StructureState} from './rules';
export const STRUCTURE_STATES:readonly StructureState[]=Object.freeze(['sound','strained','failing','collapsed']);
/** capacity / demand; Infinity when there is no demand, 0 for no capacity. */
export function margin(capacity:number,demand:number):number{if(!(demand>0))return Infinity;return Math.max(0,Number.isFinite(capacity)?capacity:0)/demand;}
export function stateOf(m:number):StructureState{const S=FORCES.structure;if(Number.isNaN(m))return'collapsed';return m>=S.sound?'sound':m>=S.strained?'strained':m>=S.failing?'failing':'collapsed';}
