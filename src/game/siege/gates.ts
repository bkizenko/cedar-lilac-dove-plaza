/** SIEGE1 unlocks: methods, practice and copying, never research. With the methods layer a gate is open when its method works for
 * the society (methods/legacy.ts resolveMethodGate); without it the old age rule applies (GATE_ERA). null = open, string = closed with the reason. */
import type {Game} from '../sim';
import {resolveMethodGate} from '../methods/legacy';
import {GATE_ERA,GATE_NAMES} from './rules';

export function siegeGate(g:Game,team:number,gate:string):string|null{
 const m=resolveMethodGate(g,team,gate);if(m!==undefined)return m;
 const era=GATE_ERA[gate];if(era===undefined)return null;
 return (g.tribe(team)?.age??0)>=era?null:`${GATE_NAMES[gate]??gate} is not known yet`;
}
