/**
 * Package S3 runtime: one tick hook, 'settlements:incentives', inert when state.settlements is absent.
 *  - every second: the route-gap check of outbound trade carriers (routeGap.ts)
 *  - every INCENTIVE_RULES.reviewSeconds: frontier claims (frontierClaim.ts), then volunteer parties (volunteers.ts)
 * Also the combined report-option answer for S2 hall decisions and S3 parties.
 */
import type {Game} from '../sim';
import {registerTickHook} from '../extensions';
import {tickRouteGaps,GAP_RULES} from './routeGap';
import {reviewClaims,ensureClaimModifier,CLAIM_RULES} from './frontierClaim';
import {reviewVolunteers,answerPartyOption,type PartyResult} from './volunteers';
import {answerReportOption,type DecisionResult} from './decisions';

/** Read lazily: these modules sit in an import cycle with sim.ts, so their constants are not ready when this file is first evaluated. */
export const INCENTIVE_RULES={get reviewSeconds(){return CLAIM_RULES.reviewSeconds;},get gapSeconds(){return GAP_RULES.checkSeconds;}};
const clocks=new WeakMap<Game,{gap:number;review:number}>();
const due=(now:number,last:number|undefined,every:number)=>last===undefined||now<last||now-last>=every;
import {reviewTowns} from './localWork';
export function tickIncentives(g:Game){
 if(!g.state.settlements)return;
 ensureClaimModifier();
 const now=g.state.time,c=clocks.get(g)??{gap:-Infinity,review:-Infinity};
 if(due(now,Number.isFinite(c.gap)?c.gap:undefined,INCENTIVE_RULES.gapSeconds)){c.gap=now;tickRouteGaps(g);}
 if(due(now,Number.isFinite(c.review)?c.review:undefined,INCENTIVE_RULES.reviewSeconds)){c.review=now;reviewClaims(g);reviewVolunteers(g);reviewTowns(g);}
 clocks.set(g,c);
}
/** One entry point for every settlements report option (S2 hall decisions, S3 volunteer parties). */
export function answerSettlementOption(g:Game,id:string):DecisionResult|PartyResult|undefined{return answerPartyOption(g,id)??answerReportOption(g,id);}
registerTickHook('settlements:incentives',g=>tickIncentives(g));
