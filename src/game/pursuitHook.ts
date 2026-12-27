import type {Game} from './sim';import type {Unit} from './types';
/** Whom somebody runs after, by id. Set by pursuit.ts; a leaf, so that the fight and the alarm can ask without knowing how it is decided. */
export const chaseHook:{of:(g:Game,u:Unit)=>number|undefined}={of:()=>undefined};
