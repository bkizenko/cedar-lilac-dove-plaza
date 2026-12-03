import type {Game} from '../sim';
import type {Building} from '../types';
import type {Burn,FireEnd} from './fire';
/** Leaf module (no runtime imports): fire extension points. fireResponse.ts registers on load; keeping the registries here means those calls never depend on a module in an import cycle. */
export const fireHooks:{ended:((g:Game,burn:Burn,outcome:FireEnd['outcome'],b:Building|undefined,entry:FireEnd)=>void)[];ignited:((g:Game,burn:Burn)=>void)[]}={ended:[],ignited:[]};
type Sanitizer=(r:Record<string,unknown>)=>Record<string,unknown>;
const slot:{extras:Sanitizer|null}={extras:null};
export const setFireExtrasSanitizer=(fn:Sanitizer)=>{slot.extras=fn;};
export const fireExtrasSanitizer=()=>slot.extras;
