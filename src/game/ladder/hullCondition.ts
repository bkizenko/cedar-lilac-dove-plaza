/** Hull rot and caulking (P5, ladder B worlds only: state.ladderB === 1). A commissioned hull's condition is derived, never ticked:
 * it falls with days afloat since it was built or last caulked, faster for days spent at sea. Pitch caulking restores it to 1.
 * Old saves (no ladderB) have no rot and no new fields. Pure; types only so navalPorts and navalFleet can both import it. */
import type {Game} from '../sim';
import type {Vessel} from '../navalPorts';
import {simulationDaySeconds} from '../calendarPacing';

export const HULL_RULES={version:1,
 /** condition lost per day afloat, and extra per day under way at sea */
 rotPerDay:.025,seaRotPerDay:.04,
 /** below this the hull leaks: slower and visibly flagged; below the second it is waterlogged */
 leakBelow:.4,waterloggedBelow:.15,leakSpeed:.8,waterloggedSpeed:.55,
 /** pitch to re-caulk a full hull; a partly rotted hull costs in proportion (at least 1) */
 caulkPitchPerLength:1/5,minimumPitch:1} as const;

export const hullRotActive=(g:Game)=>g.state.ladderB===1;
/** 0..1. 1 in worlds without ladder B. */
export function hullCondition(g:Game,v:Pick<Vessel,'commissionedAt'|'atSeaSeconds'|'caulkedAt'|'caulkedSea'>):number{
 if(!hullRotActive(g))return 1;
 const since=v.caulkedAt??v.commissionedAt,sea=Math.max(0,v.atSeaSeconds-(v.caulkedSea??0));
 const days=Math.max(0,g.state.time-since)/simulationDaySeconds,seaDays=sea/simulationDaySeconds;
 return Math.max(0,Math.min(1,1-HULL_RULES.rotPerDay*days-HULL_RULES.seaRotPerDay*seaDays));
}
export const hullConditionLabel=(c:number)=>c<HULL_RULES.waterloggedBelow?'waterlogged':c<HULL_RULES.leakBelow?'leaking':c<.7?'worn':'sound';
/** Speed factor from rot; 1 outside ladder B. */
export function hullRotSpeed(g:Game,v:Pick<Vessel,'commissionedAt'|'atSeaSeconds'|'caulkedAt'|'caulkedSea'>|undefined){
 if(!v||!hullRotActive(g))return 1;const c=hullCondition(g,v);
 return c<HULL_RULES.waterloggedBelow?HULL_RULES.waterloggedSpeed:c<HULL_RULES.leakBelow?HULL_RULES.leakSpeed:1;
}
/** Pitch a caulking would use now (null when nothing to do). */
export function caulkPitchCost(g:Game,v:Pick<Vessel,'commissionedAt'|'atSeaSeconds'|'caulkedAt'|'caulkedSea'>,length:number){
 const c=hullCondition(g,v);if(c>=.98)return null;
 return Math.max(HULL_RULES.minimumPitch,Math.ceil(length*HULL_RULES.caulkPitchPerLength*(1-c)));
}
