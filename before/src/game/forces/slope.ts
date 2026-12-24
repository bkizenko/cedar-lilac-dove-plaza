/** F0: slope reads. Walking rules stay in slopeTiers.ts (re-exported); this adds wheels. */
import type {Game} from '../sim';
import {FORCES,type Carrier} from './rules';
export {climbPace,climbFatigueRate,walkSlopeClass,WALK_SLOPE_COST} from '../slopeTiers';

/** Signed rise/run from a to b (uphill positive). 0 for a zero-length step. */
export function grade(g:Pick<Game,'height'>,ax:number,az:number,bx:number,bz:number):number{
 const d=Math.hypot(bx-ax,bz-az);return d>1e-6?(g.height(bx,bz)-g.height(ax,az))/d:0;
}
/** Steepest |grade| a carrier takes; Infinity for walkers, sleds and pack animals. */
export function wheelGradeLimit(kind:Carrier):number{return FORCES.slope.wheelGradeLimit[kind]??Infinity;}
