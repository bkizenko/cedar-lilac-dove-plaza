/** The one question the rest of the game asks about steam (docs/DESIGN-ERAS-AND-PEOPLES.md, 7b). Finding it, early or late, belongs to the methods. */
import type {Game} from '../sim';
import {methodsOn,methodWorking,teamTracked} from '../methods/state';
/** Early steam at a flooded pit. The row may not exist: then it never works. */
export const PIT_PUMP='power.pitPump';
export const pitPumpKnown=(g:Game,team:number)=>methodsOn(g)&&teamTracked(g,team)&&methodWorking(g,team,PIT_PUMP);
export function steamKnown(g:Game,team:number):boolean{
 if(methodsOn(g)&&teamTracked(g,team))return methodWorking(g,team,PIT_PUMP)||methodWorking(g,team,'power.steamEngine');
 return g.state.ladderE===1&&(g.tribe(team)?.age??0)>=6;
}
