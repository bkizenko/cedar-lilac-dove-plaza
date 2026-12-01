/**
 * F0 forces core entry (claude/DESIGN-forces-layer.md). Pure rules plus one optional save field (state.forces).
 * New-game world option forcesVersion 1 creates state.forces; absent (old saves, default games) = layer off.
 * F0 behaviour: nothing reads the layer except millPower.ts, which uses the shared wind only when the layer is on.
 * F1 adds one tick hook (forces:bridges) that returns at once without state.forces; with it, it scans bridges only.
 */
import type {GameState} from '../types';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {forcesBridgesTick} from './bridges';
import {forcesFoundationsTick} from './foundations';
import {sanitizeForcesState,emptyForcesState} from './schema';
export * from './rules';
export * from './schema';
export {weatherFactors,type WeatherFactors} from './weather';
export {windHere,exposure,windLoad,millWindFactor,windAt,windNow,WIND_RULES,windSummary,windForce,type WindHere,type Wind} from './wind';
export {bearing,classifyBearing,siteGroundAt,wetness} from './ground';
export {grade,wheelGradeLimit,climbPace,climbFatigueRate,walkSlopeClass,WALK_SLOPE_COST} from './slope';
export {carryPace,loadTerm,gradeTerm,surfaceTerm} from './load';
export {margin,stateOf,STRUCTURE_STATES} from './structure';
export {BRIDGE_FLOOD_RULES,carrierClass,bridgeClosedReason,closedBridgesFor,bridgeStepRefused,carrierWalkGrid,bridgeState,floodFreeboard,floodDamage,pierCurrentSpeeds,floodCheckBridge,reviewBridgeFloods,returnArchCentring,forcesBridgesTick,type FloodCheck} from './bridges';
export {withBearing,footprintBearing,deepFoundationReady,setFootingSkip,footingSkip,foundationStress,foundationWearMultiplier,forcesFoundationsTick,retrofitQuote,retrofitIssue,queueFootingRetrofit,settling,settleCause,type RetrofitQuote} from './foundations';

/** True when this game runs the forces layer. */
export const forcesEnabled=(s:Pick<GameState,'forces'>)=>s.forces!==undefined;
/** Switch the layer on for a game (idempotent). */
export function ensureForcesState(s:GameState){s.forces??=emptyForcesState();return s.forces;}

registerStateSanitizer('forces:schema',sanitizeForcesState);
/** F1: bridge flood checks and arch centring. Returns at once when state.forces is absent. */
registerTickHook('forces:bridges',forcesBridgesTick);
/** F2: settling wear for buildings whose required footing was skipped, and retrofit completion. Returns at once without state.forces. */
registerTickHook('forces:foundations',forcesFoundationsTick);
