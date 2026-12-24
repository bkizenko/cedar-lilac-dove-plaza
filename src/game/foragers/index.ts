/** Living from the wild (docs/DESIGN-FORAGERS.md): a yearly account of what each people eats, season camps, meetings, tended stands. On in every new game; older saves carry no record and never run it. */
import type {Game} from '../sim';
import {registerTickHook,registerStateSanitizer} from '../extensions';
import {emptyForagersState,foragersOn,peopleWay,sanitizeForagers} from './state';
import {planCamp,tickCamps} from './camps';
import {tickMeetings} from './meetings';
export function ensureForagersState(s:Game['state']){return s.foragers??=emptyForagersState();}
export function tickForagers(g:Game,dt:number){
 if(!foragersOn(g)||!(dt>0))return;for(const t of g.state.tribes)if(t.id!==3&&t.alive){peopleWay(g,t.id);planCamp(g,t.id);}
 tickCamps(g,dt);tickMeetings(g);
}
registerTickHook('foragers:tick',tickForagers);registerStateSanitizer('foragers:state',sanitizeForagers);
