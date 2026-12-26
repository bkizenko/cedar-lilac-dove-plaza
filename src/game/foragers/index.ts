/** Living from the wild (docs/DESIGN-FORAGERS.md): a yearly account of what each people eats, season camps, meetings, tended stands. On in every new game; older saves carry no record and never run it. */
import type {Game} from '../sim';
import {registerTickHook,registerStateSanitizer,registerCropYearHook,registerFarmYieldModifier,registerSocietyEventHook} from '../extensions';
import {emptyForagersState,foragersOn,peopleWay,sanitizeForagers} from './state';
import {planCamp,tickCamps} from './camps';
import {tickMeetings} from './meetings';
import {bettered,cleanLines,cleanPlots,onSeedEvent,plotsOn,seedYield,tickPlots} from './plots';
export function ensureForagersState(s:Game['state']){return s.foragers??=emptyForagersState();}
export function tickForagers(g:Game,dt:number){
 if(!foragersOn(g)||!(dt>0))return;for(const t of g.state.tribes)if(t.id!==3&&t.alive){peopleWay(g,t.id);planCamp(g,t.id);}
 tickCamps(g,dt);tickMeetings(g);tickPlots(g,dt);
}
registerTickHook('foragers:tick',tickForagers);/** The plots are cleaned beside the rest of the record, which knows nothing of them. */
function sanitizeAll(s:Game['state']){
 const raw=s.foragers as {plots?:unknown;crops?:unknown}|undefined,plots=raw?.plots,crops=raw?.crops;sanitizeForagers(s);if(!s.foragers)return;const team=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&!!s.tribes?.[v];
 const p=cleanPlots(plots,s.time,team,id=>s.units?.find(u=>u.id===id)),c=cleanLines(crops,s.time,team);if(p.length)s.foragers.plots=p;if(Object.keys(c).length)s.foragers.crops=c;
}
registerStateSanitizer('foragers:state',sanitizeAll);
registerSocietyEventHook('foragers:seed',onSeedEvent);
registerFarmYieldModifier('foragers:seed',(g,b,kind)=>plotsOn(g)?seedYield(g,b.team,kind):1);
registerCropYearHook('foragers:seed',(g,b,prev)=>{if(plotsOn(g)&&prev.ripened&&prev.planted>.2)bettered(g,b.team,(prev.kind??'grain') as never);});
