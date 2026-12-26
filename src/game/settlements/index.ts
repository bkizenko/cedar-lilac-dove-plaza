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
export {tickSettlements,reviewHall,ledgerHallView,residentCounts,ensureCapital,adoptHalls,softTargetModifier,RUNTIME_RULES,type ReviewOutcome} from './runtime';
export {routeRevision,estimateRouteMetres,linkScore,hallRouteMetres,ROUTE_RULES} from './routes';
export {levyStep,stageEffects,settlementsBuildRefusal,refusesCallUp,EFFECT_RULES} from './effects';
export {answerHallDecision,answerReportOption,choiceLabels,readyFighters,HALL_CHOICES,DECISION_RULES,type HallChoice,type DecisionResult} from './decisions';
export {secedeHall,SECESSION_RULES,type SecessionResult} from './secession';
export {bondOf,keepBond,viewTown,realmOf,feelingOf,wrongTown,healTown,type TownBond} from './bonds';
export {setHallCharter,foundDaughterCity,daughterReady,newHallRecord,type CharterResult} from './daughter';
export {dispatchLevy,sendAid,tickJourneys,freeCarrier,LEVY_RULES,type LevyResult,type JourneyEnd} from './levy';
// Package S3: incentives (hearth capacity, volunteer parties, route gaps, specialities, frontier claims, founding card). The tick hook registers on load.
export {hearthLedger,hearthOf,birthHall,rehome,territoryHall,crowdedLabel,HEARTH_HOOK_RULES,type HallHearth} from './hearthCap';
export {offerLandParty,offerExileParty,answerParty,answerPartyOption,reviewVolunteers,suggestSite,partyOptionId,PARTY_CHOICES,VOLUNTEER_RULES,type PartyChoice,type PartyResult} from './volunteers';
export {longestGap,gapTooLong,sheltersFor,routeGap,usedRouteGaps,tickRouteGaps,gapViews,GAP_RULES,type RouteGap,type GapView} from './routeGap';
export {specialityMul,specialityFamily,familyOfSkill,setHallSpeciality,suggestSpeciality,specialitySpots,SKILL_FAMILIES,SPECIALITY_IDS,SPECIALITY_LABELS,SPECIALITY_RULES,type SpecialityId} from './speciality';
export {foundingCard,foundHearth,cardProjection,defaultParty,hypotheticalView,FOUNDING_RULES,type FoundingCard,type CardMotive,type FoundResult} from './foundingCard';
export {reviewClaims,claimInvasionModifier,ensureClaimModifier,claimStanding,claimStakes,tollAllowed,rivalTrafficPasses,CLAIM_RULES} from './frontierClaim';
export {claimBlocksSettlement,isCharter,CLAIM_BLOCK_METERS,INCENTIVE_LIMITS,type VolunteerParty,type FrontierClaim,type RouteGapMark,type IncentiveFields} from './incentivesState';
export {tickIncentives,answerSettlementOption,INCENTIVE_RULES} from './incentives';
