/**
 * Methods package entry (discovery by practice). DESIGN-discovery-and-empire-abstraction.md section 2.
 * P0: types, empty state and save sanitizer. P1 (method core): defs, insight, trials, incentives, lapse, legacy gates,
 * knowledge topics. All hooks register here through ../extensions.ts and are no-ops when state.methods is absent.
 */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {registerStateSanitizer,registerTickHook,registerKnowledgeTopics,registerKnowledgeAction,registerProductionPracticeHook,registerGateResolver} from '../extensions';
import {sanitizeMethodsState,emptyMethodsState} from './schema';
import {METHOD_BY_ID,isRootMethod} from './defs';
import {ensureTeam,METHOD_CORE_RULES} from './state';
import {onProductionPractice,dailySkillInsight,watchForeignHolders,timberPractice} from './insight';
import {resolveMethodTrials} from './trial';
import {reviewMethodHolders} from './lapse';
import {resolveMethodGate} from './legacy';
import {methodKnowledgeTopics,runMethodKnowledgeAction} from './topics';
import {rivalMethodsTick} from './rivals';
import {simulationDaySeconds} from '../calendarPacing';
export * from './schema';
export {RIVAL_METHOD_RULES,ensureRivalMethods,rivalMethodDay,rivalMethodsTick,rivalTeams} from './rivals';
export * from './defs';
export {METHOD_CHANNELS,METHOD_CORE_RULES,registerMethodTransferModifier,unregisterMethodTransferModifier,methodTransferFactor,type MethodTransferContext,type MethodTransferModifier,grantMethodInsight,addMethodHolder,methodStage,methodWorking,methodRecord,methodAdjacent,teamTracked,personMastery,bestPractitioner,type MethodChannel} from './state';
export {readCounter,evidenceMissing,methodsFedBy,methodForRecipe,methodRecipes,onProductionPractice,dailySkillInsight,watchForeignHolders,timberPractice} from './insight';
export {INCENTIVE_WEIGHTS,INCENTIVE_CAP,incentiveValues,incentiveMultiplier} from './incentives';
export {TRIAL_RULES,methodTrialRoll,trialCost,methodTrialIssue,methodTrialChance,beginMethodTrial,resolveMethodTrials,type MethodTrialResult} from './trial';
export {reviewMethodHolders,lapseGraceSeconds,hasMethodRecordInStore} from './lapse';
export {METHOD_GATES,effectGates,methodForGate,resolveMethodGate,methodTune,eraMethodsProgress,eraMethodsIssue,legacyGateMet,migrateLegacyMethods} from './legacy';
export {methodKnowledgeTopics,runMethodKnowledgeAction,METHOD_TOPIC_LIMIT} from './topics';

/** True when this game tracks methods (new-game world option methodsVersion 1). Absent = legacy age gates. */
export const methodsEnabled=(s:Pick<GameState,'methods'>)=>s.methods!==undefined;
/** Switch the feature on for a game (idempotent). Called from Game.reset when the world request asks for it. */
export function ensureMethodsState(s:GameState){s.methods??=emptyMethodsState();return s.methods;}

/** Drops method ids the table does not know (and root ids, which hold no record). Runs after the schema sanitizer. */
export function dropUnknownMethods(s:GameState){
 const teams=s.methods?.teams;if(!teams)return;
 for(const map of Object.values(teams))for(const id of Object.keys(map)){const d=METHOD_BY_ID.get(id);if(!d||isRootMethod(d))delete map[id];}
}
const crossed=(time:number,dt:number,period:number)=>Math.floor(time/period)>Math.floor((time-Math.max(0,dt))/period);
/** Tick: trials resolve as they finish; contact watching every few seconds; daily skill insight, holders and lapse. */
export function methodsTick(g:Game,dt:number){
 const s=g.state.methods;if(!s)return;
 ensureTeam(g,0); // the player society is always tracked in a methods game
 resolveMethodTrials(g);
 if(crossed(g.state.time,dt,METHOD_CORE_RULES.watchSeconds))watchForeignHolders(g);
 if(crossed(g.state.time,dt,simulationDaySeconds))for(const key of Object.keys(s.teams).sort((a,b)=>Number(a)-Number(b))){const team=Number(key);if(!g.state.tribes[team]?.alive)continue;dailySkillInsight(g,team);timberPractice(g,team);reviewMethodHolders(g,team);}
}

registerTickHook('methods:rivals',rivalMethodsTick);
registerStateSanitizer('methods:schema',sanitizeMethodsState);
registerStateSanitizer('methods:defs',dropUnknownMethods);
registerTickHook('methods:core',methodsTick);
registerProductionPracticeHook('methods:core',onProductionPractice);
registerKnowledgeTopics('methods:core',methodKnowledgeTopics);
registerKnowledgeAction('methods:core',runMethodKnowledgeAction);
registerGateResolver('methods:core',resolveMethodGate);
