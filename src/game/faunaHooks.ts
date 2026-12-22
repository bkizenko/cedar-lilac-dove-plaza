import type {Game} from './sim';
import type {Critter,Unit} from './types';

/** FAUNA1 seams (src/game/megafauna.ts fills them in when it loads): provoke answers a hit, brave decides whether a person dares start a hunt. Empty = the earlier game. */
export const faunaHooks:{provoke?:(g:Game,c:Critter,attackerId?:number)=>void;brave?:(g:Game,u:Unit,c:Critter)=>boolean}={};
