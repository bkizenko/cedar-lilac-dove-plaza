/**
 * F0: the one movement multiplier (design section 4.1). Defined and tested here; NOT wired into travelSpeed (F4 does that).
 * carryPace = loadTerm * gradeTerm * surfaceTerm. 0 means the carrier refuses the step (wheels above their grade limit).
 */
import {burdenPace} from '../carriedLoad';
import {climbPace,CLIMB_RULES} from '../slopeTiers';
import {FORCES,type Carrier,type Surface} from './rules';
import {wheelGradeLimit} from './slope';

const clamp=(v:number,a:number,b:number)=>Number.isFinite(v)?Math.max(a,Math.min(b,v)):a;
export function loadTerm(carrier:Carrier,loadFraction:number){
 if(carrier==='person')return burdenPace(clamp(loadFraction,0,Infinity));
 return 1-(1-FORCES.load[carrier].loadedSpeed)*clamp(loadFraction,0,1);
}
export function gradeTerm(carrier:Carrier,g:number){
 const gr=Number.isFinite(g)?g:0;if(Math.abs(gr)>wheelGradeLimit(carrier))return 0;
 const p=climbPace(gr);return p>1&&carrier!=='person'?1+(p-1)*CLIMB_RULES.heldBack:p**FORCES.load[carrier].gradeExponent;
}
export function surfaceTerm(carrier:Carrier,surface:Surface,wetness:number){
 const row=FORCES.load[carrier],base=row.surface[surface]??row.surface.offTrail;
 return surface==='surfaced'?base:base*(1-row.mud*clamp(wetness,0,1));
}
export function carryPace(loadFraction:number,grade:number,surface:Surface,wetness:number,carrier:Carrier):number{
 const gt=gradeTerm(carrier,grade);if(gt===0)return 0;
 return Math.max(FORCES.minimumPace,loadTerm(carrier,loadFraction)*gt*surfaceTerm(carrier,surface,wetness));
}
