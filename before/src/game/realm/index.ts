/**
 * Realm package entry (stewards, standing orders, reports, regions; later ledger villages).
 * P0: types, empty state and save sanitizer. P6 (attention stage): regions, policy/stewards, standing orders,
 * steward loop, reports, panel read model; one tick hook registered here through ../extensions.ts.
 * Everything is inert when state.realm is absent (old saves and games without realmVersion 1).
 * P8 adds ledgers.
 * Later "settlement drift / secession": no loyalty field yet (DESIGN section 6 cuts loyalty and rebellion by
 * delegation for now). Open points it can build on without a schema change: VillageLedger.team (a seceded
 * ledger village changes team), the per-scope StewardPolicy and its steward (setup), Report severity 'alarm'
 * for warnings, and a further registerTickHook beside 'realm:tick'.
 */
import type {GameState} from '../types';
import type {Game} from '../sim';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {sanitizeRealmState,emptyRealmState} from './schema';
import {deliverNews} from './reports';
import {tickOrders} from './orders';
import {tickStewards} from './steward';
import {tickAutopilot} from './autopilot';
export * from './schema';
export {fileReport,rankedReports,dismissReport,severityRank,scopeKey,REPORT_RULES,type ReportInput} from './reports';
export {defaultPolicy,ensurePolicy,policyFor,setPolicyStance,setPolicyPaused,appointSteward,stewardFor,stewardPlaces,normaliseWeights,reviewSeconds,missShare,STANCE_WEIGHTS,STANCE_LABEL,POLICY_RULES,type Stance,type Steward,type RealmResult} from './policy';
export {hallsOf,buildingsIn,scopeCentre,scopeLabel,defineRegion,SCOPE_RADIUS} from './regions';
export {evaluateCondition,performAction,tickOrders,addStandingOrder,setOrderEnabled,removeStandingOrder,describeOrder,describeCondition,describeAction,threatLevel,foodSeasons,stockOf,idleAdults,ORDER_PRESETS,ORDER_RULES} from './orders';
export {planIntents,reviewPolicy,tickStewards,STEWARD_RULES,type ReviewOutcome} from './steward';
export {executeIntent,stewardMayUse,isDamaged,capLeft,INTENT_RULES} from './intents';
export {realmView,type RealmView} from './view';
export {tickAutopilot,provisionHall,AUTOPILOT_RULES} from './autopilot';

/** True when this game keeps realm records (new-game world option realmVersion 1). */
export const realmEnabled=(s:Pick<GameState,'realm'>)=>s.realm!==undefined;
/** Switch the feature on for a game (idempotent). */
export function ensureRealmState(s:GameState){s.realm??=emptyRealmState();return s.realm;}

/** Per-step realm work: standing orders (every ORDER_RULES.checkSeconds), then at most one steward review. Returns at once when off. */
export function tickRealm(g:Game){
 if(!g.state.realm)return;
 deliverNews(g);
 tickAutopilot(g);
 tickOrders(g);
 tickStewards(g);
}

registerStateSanitizer('realm:schema',sanitizeRealmState);
registerTickHook('realm:tick',g=>tickRealm(g));
