/**
 * F0 forces core entry (claude/DESIGN-forces-layer.md). Pure rules plus one optional save field (state.forces).
 * New-game world option forcesVersion 1 creates state.forces; absent (old saves, default games) = layer off.
 * F0 behaviour: nothing reads the layer except millPower.ts, which uses the shared wind only when the layer is on.
 * No tick hook is registered: the layer costs nothing per step.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeForcesState,emptyForcesState} from './schema';
export * from './rules';
export * from './schema';
export {weatherFactors,type WeatherFactors} from './weather';
export {windHere,exposure,windLoad,millWindFactor,windAt,windNow,WIND_RULES,windSummary,windForce,type WindHere,type Wind} from './wind';
export {bearing,classifyBearing,siteGroundAt,wetness} from './ground';
export {grade,wheelGradeLimit,climbPace,climbFatigueRate,walkSlopeClass,WALK_SLOPE_COST} from './slope';
export {carryPace,loadTerm,gradeTerm,surfaceTerm} from './load';
export {margin,stateOf,STRUCTURE_STATES} from './structure';

/** True when this game runs the forces layer. */
export const forcesEnabled=(s:Pick<GameState,'forces'>)=>s.forces!==undefined;
/** Switch the layer on for a game (idempotent). */
export function ensureForcesState(s:GameState){s.forces??=emptyForcesState();return s.forces;}

registerStateSanitizer('forces:schema',sanitizeForcesState);
