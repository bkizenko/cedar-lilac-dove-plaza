/** What a people's own Auto may look at: the player's explored ground, or the ground another people has walked and scouted. */
import type {Game} from './sim';
import {rivalKnowsFn} from './rivalDevelopment';
export const knownTo=(g:Game,team:number):(x:number,z:number)=>boolean=>team===0?(x,z)=>g.exploredAt(x,z):rivalKnowsFn(g,team);
