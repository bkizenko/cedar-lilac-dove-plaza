/**
 * Methods package entry (discovery by practice). DESIGN-discovery-and-empire-abstraction.md section 2.
 * P0: types, empty state and save sanitizer. P1 (method core): defs, insight, trials, incentives, lapse, legacy gates,
 * knowledge topics. All hooks register here through ../extensions.ts and are no-ops when state.methods is absent.
 */
import type {Game} from '../sim';
import type {GameState} from '../types';
import {registerStateSanitizer,registerTickHook,registerKnowledgeTopics,registerKnowledgeAction,registerProductionPracticeHook,registerGateResolver,registerSocietyEventHook} from '../extensions';
import {sanitizeMethodsState,emptyMethodsState} from './schema';
import {METHOD_BY_ID,isRootMethod} from './defs';
import {ensureTeam,METHOD_CORE_RULES} from './state';
import {onProductionPractice,dailySkillInsight,watchForeignHolders,timberPractice} from './insight';
import {resolveMethodTrials} from './trial';
import {reviewMethodHolders} from './lapse';
import {resolveMethodGate} from './legacy';
import {methodKnowledgeTopics,runMethodKnowledgeAction} from './topics';
import {rivalMethodsTick} from './rivals';
import {askWaiting,tendErrands,raiseForAge,tinkerDay,tinkerWork} from './tinker';
import {agesDay} from './ages';
import {mendLateStart} from './handDown';
import {registerStockWork} from './stockWork';
import {knowsStockWork,noteStockWork,stuffWanted} from './stockWorkRules';
import {onMethodSocietyEvent} from './arrivals';
import {simulationDaySeconds} from '../calendarPacing';
export * from './schema';
export {ensureRivalMethods,rivalMethodsTick,rivalTeams} from './rivals';
export {TINKER,stepToward,topicsOf,tinkerDay,tinkerWork} from './tinker';
export {MINDS,spareHands,circleFactor,contactsOf,teachersOf,craftMastery,bestHand} from './minds';
export {pullOf,pullContext} from './pull';
export {AGE_MARKS,AGE_BY_DOING,ageProgress,agePracticeIssue,ageLeaning,agesDay} from './ages';
export {methodBenefit} from './benefits';
export {proveMethod} from './prove';
export * from './defs';
export {METHOD_CHANNELS,METHOD_CORE_RULES,registerMethodTransferModifier,unregisterMethodTransferModifier,methodTransferFactor,type MethodTransferContext,type MethodTransferModifier,grantMethodInsight,addMethodHolder,methodStage,methodWorking,methodRecord,methodAdjacent,methodGround,GROUND,teamTracked,personMastery,bestPractitioner,type MethodChannel} from './state';
export {readCounter,evidenceMissing,evidenceNeed,evidenceOf,methodsFedBy,methodForRecipe,methodRecipes,onProductionPractice,dailySkillInsight,watchForeignHolders,timberPractice} from './insight';
export {INCENTIVE_WEIGHTS,INCENTIVE_CAP,incentiveValues,incentiveMultiplier} from './incentives';
export {leadsReport,leadOf,causeOf,type Lead,type LeadsReport} from './leads';
export {TRY,snagsOf,snagsLeft,faultsOf,tryPlace,tryWorkAI,sendToTry,dropTry,trierOf} from './tries';
export {trialCost,methodTrialIssue,trialMaker,beginMethodTrial,resolveMethodTrials,resumeMethodTrials,type MethodTrialResult} from './trial';
export {reviewMethodHolders,lapseGraceSeconds,hasMethodRecordInStore} from './lapse';
export {METHOD_GATES,effectGates,methodForGate,resolveMethodGate,methodTune,eraMethodsProgress,legacyGateMet,migrateLegacyMethods} from './legacy';
export {methodKnowledgeTopics,runMethodKnowledgeAction,METHOD_TOPIC_LIMIT,workOnMethod} from './topics';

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
const WORK_SECONDS=simulationDaySeconds/3;
/** Tick: trials resolve as they finish; contact watching every few seconds; daily skill insight, holders and lapse. */
export function methodsTick(g:Game,dt:number){
 const s=g.state.methods;if(!s)return;
 mendLateStart(g);ensureTeam(g,0); // the player society is always tracked in a methods game
 resolveMethodTrials(g);
 if(crossed(g.state.time,dt,METHOD_CORE_RULES.watchSeconds))watchForeignHolders(g);
 if(crossed(g.state.time,dt,simulationDaySeconds))for(const key of Object.keys(s.teams).sort((a,b)=>Number(a)-Number(b))){const team=Number(key);if(!g.state.tribes[team]?.alive)continue;dailySkillInsight(g,team);timberPractice(g,team);tinkerDay(g,team);reviewMethodHolders(g,team);agesDay(g,team);}
 if(crossed(g.state.time,dt,4)){tendErrands(g);for(const t of g.state.tribes)if(t.alive&&t.id!==3)raiseForAge(g,t.id);}
 if(crossed(g.state.time,dt,1)&&!g.state.ended)askWaiting(g);
 if(crossed(g.state.time,dt,WORK_SECONDS))for(const key of Object.keys(s.teams).sort((a,b)=>Number(a)-Number(b)))if(g.state.tribes[Number(key)]?.alive&&!g.state.ended)tinkerWork(g,Number(key));
}

registerTickHook('methods:rivals',rivalMethodsTick);
registerStateSanitizer('methods:schema',sanitizeMethodsState);
registerStateSanitizer('methods:defs',dropUnknownMethods);
registerTickHook('methods:core',methodsTick);
registerStockWork(knowsStockWork,noteStockWork,stuffWanted);
registerSocietyEventHook('methods:arrivals',onMethodSocietyEvent);
registerProductionPracticeHook('methods:core',onProductionPractice);
registerKnowledgeTopics('methods:core',methodKnowledgeTopics);
registerKnowledgeAction('methods:core',runMethodKnowledgeAction);
registerGateResolver('methods:core',resolveMethodGate);
