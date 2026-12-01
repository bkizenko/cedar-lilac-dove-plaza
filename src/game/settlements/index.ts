/**
 * Settlements package entry (claude/DESIGN-languages-civs-settlements.md). L0 seam: schema and save sanitizer only.
 * Later packages register their hooks here through ../extensions.ts. No gameplay change.
 */
import type {GameState} from '../types';
import {registerStateSanitizer} from '../extensions';
import {sanitizeSettlementsState,emptySettlementsState} from './schema';
export * from './schema';
export * from './charters';
export * from './capacity';
export * from './terms';
export * from './project';

/** True when this game keeps settlements records (new-game world option settlementsVersion 1). */
export const settlementsEnabled=(s:Pick<GameState,'settlements'>)=>s.settlements!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureSettlementsState(s:GameState){s.settlements??=emptySettlementsState();return s.settlements;}

registerStateSanitizer('settlements:schema',sanitizeSettlementsState);
// Package S2: the runtime registers its tick hook, society event hook and invasion modifier when loaded.
export {tickSettlements,reviewHall,buildHallView,ledgerHallView,realmContext,residentCounts,ensureCapital,adoptHalls,softTargetModifier,RUNTIME_RULES,type ReviewOutcome} from './runtime';
export {routeRevision,estimateRouteMetres,linkScore,hallRouteMetres,ROUTE_RULES} from './routes';
export {levyStep,stageEffects,settlementsBuildRefusal,refusesCallUp,EFFECT_RULES} from './effects';
export {answerHallDecision,answerReportOption,choiceLabels,readyFighters,HALL_CHOICES,DECISION_RULES,type HallChoice,type DecisionResult} from './decisions';
export {secedeHall,SECESSION_RULES,type SecessionResult} from './secession';
export {setHallCharter,foundDaughterCity,daughterReady,newHallRecord,type CharterResult} from './daughter';
export {dispatchLevy,sendAid,tickJourneys,freeCarrier,LEVY_RULES,type LevyResult,type JourneyEnd} from './levy';
