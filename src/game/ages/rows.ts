/** Leaf: needs and work that later age folders add to ages/runtime.ts without an import circle. Filled on load by src/game/eras/work.ts, read when a people plans. */
import type {Need,Batch} from './runtime';
import type {Game} from '../sim';
export const MORE_ROWS:{needs:Record<string,Need>;work:Record<string,Batch[]>;/** work for shops older than the age that wants it, and the age from which */older:Record<string,Batch[]>;home?:(g:Game,team:number,type:string,camp:{x:number;z:number})=>{x:number;z:number}|null}={needs:{},work:{},older:{}};
