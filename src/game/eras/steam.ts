/** The one question the rest of the game asks about steam (docs/DESIGN-ERAS-AND-PEOPLES.md, 7b). Finding it, early or late, belongs to the methods. */
import type {Game} from '../sim';
import {methodsOn,methodWorking,teamTracked} from '../methods/state';
/** The pump house craft of the eras lane (eras/steam/index.ts), which can come ages early. */
export const PIT_PUMP='power.steamPump';
export const pitPumpKnown=(g:Game,team:number)=>methodsOn(g)&&teamTracked(g,team)&&methodWorking(g,team,PIT_PUMP);
export function steamKnown(g:Game,team:number):boolean{
 if(methodsOn(g)&&teamTracked(g,team))return methodWorking(g,team,PIT_PUMP)||methodWorking(g,team,'power.steamEngine');
 return g.state.ladderE===1&&(g.tribe(team)?.age??0)>=6;
}
