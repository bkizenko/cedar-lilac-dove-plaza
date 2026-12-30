import {followBuildings} from './movedBuilding';
import {lean,shapeBuilding,shapeUnit} from './shapes';
import {sanitizeTrains} from './trains';
import {validFormationKind} from './formations';
import {mendPenWater} from './penWater';
import {validCalledUp} from './calledUp';
import {ARRIVAL_RULES} from './civs/arrivals';
import {releaseShortLoad,validQuotedJourney,validTreatyJourney} from './deals/validation';
import {validSoldierLife} from './soldierLife';
import {validShield} from './arms/shields';
import {validPack,validSpoils} from './arms/spoils';
import {validQuiver,validQuivers} from './arms/quiver';
import {validFirearm} from './arms/firearms';
import {isTownGoal} from './townGoal';
import {validNightRaid} from './nightRaidState';
import {validPlayerTactical} from './playerTactical';
import {validBattleState} from './battleState';
import {restoreReportedDeaths} from './deathCause';
import {validSettlementDemographics} from './settlementDemographics';
import {validCampaign} from './campaignHistory';
import {validLosses} from './losses';
import {isLodeKind} from './ladder/ladderA';
import {lastWorldAge} from './ladder/industry';
import {restoreFrontier,restoreLabCrop} from './frontier';
import {FAUNA_IDS} from './fauna';
import {validAnimalBeh} from './animalBehaviour';
import {validLadderCWorks,validLadderDWorks} from './ladder/adorn';
import {validCarriedFood,validFoodLots,mendCarriedFood} from './tradeFood';
import {validSiteRecord,slopeClassOf} from './slopeTiers';
import {validDomesticationState} from './domestication';
import {validCropTrialAnchor} from './cultivation';
import {validExpeditionProvisions} from './expeditionProvisions';
import {validPackJourneySupplies} from './packJourneyCare';
import {validMethodRecordPickups} from './methodRecordPickup';
import {validMethodRecordTrades} from './methodRecordTrade';
import {validMethodRecords,reconcileMethodRecords} from './methodRecords';
import {validDraftCarts} from './draftCart';
import {validEquipmentCraftState} from './equipmentCraft';
import {bindWildCraftLoad,bindCopperSmeltLoad,bindIronSmeltLoad} from './carriedLoad';
import {validCraftingPractice} from "./crafting";
import{validPenBeddingState,reconcilePenBedding,initializePenBeddingTracking}from'./penBedding';
import {validCopperStudies} from './materialStudy';
import {validTradedTeaching} from './tradedTeaching';
import {validArmorRepairs,tickArmorRepairs} from './armorRepair';
import {validGarmentRepairs} from './garmentRepair';
import {validFoodExperience} from './foodExperience';
import {validPackPastureOrders} from './packPasture';
import {herdRules,isDraftSpecies,herdGestation,herdMaturity} from './animalSpecies';
import {validPackAnimal,validPackHarness} from './packAnimalState';
import {validWeaponCargoState,reconcileWeaponCargo} from './weaponCargo';
import {reconcileLoadedCargo,restoreCargoRecoveryCommitments} from './stolenCargo';
import {validFarmToolCargo,reconcileFarmToolCargo} from './farmToolCargo';
import {validTownEquipmentRuns,reconcileTownEquipment} from './townEquipment';
import {validHullLossRecovery} from './hullLossRecovery';
import {validSailingState,reconcileSailRigProjects} from './boatSailing';
import {fleeceIssue,newFleece} from './sheep';
import {validSiegeRamState,reconcileSiegeRams} from './siegeRam';
import {validSitePreparationState,reconcileSitePreparationWorkers} from './sitePreparation';
import {releaseConstructionWorker} from './constructionOwnership';
import {validSocietyIdentities} from './societyIdentity';
import {validGoatSearchOrder} from './animalOrders';
import {validArmorState,reconcileArmorHolders} from './armor';
import {validTradeLoadingUnit} from './tradeLoading';
import{validHousingState}from'./housingValidation';
import{relinkHousingViews}from'./housing';
import{validBuildingMaintenance}from'./buildingMaintenance';
import{validFiniteCamps}from'./finiteCamp';
import {validRaidDefense} from './warPrestige';
import{validRaidIntents}from'./raidIntent';
import{validCommunityHandovers,validHandoverAssets,handedOver}from'./communityHandoverValidation';
import{validCerealState}from'./cerealRules';
import {freeStrayMakers,activateAnimalProcessing} from './production';
import{validBoatClassState}from'./boatClasses';
import{validBoatPractice}from'./boatPractice';
import {validStructureKnowledge} from './structureKnowledge';
import {validDiplomaticKnowledge} from './diplomaticKnowledge';
import{validObservedClaims}from'./frontiers';
import{dropStaleJourneys,mendReports,validObservedSettlements}from'./settlementKnowledge';
import{validPracticalHelpers}from'./practicalHelpers';
import{validTradeIntelState}from'./tradeIntel';
import{FIBRE_RULES,validFibreState}from'./fibre';
import{hasTaskCommitment}from'./workCommitments';
import {validScoutProvisions} from './scoutProvisions';
import {validProductionPractice} from './productionPractice';
import {validOrders} from './batchOrders';
import {validSkillModel} from './skillRuntime';
import {sanitizeGovernance} from './governance';
import {runStateSanitizers} from './extensions';
import {mendState,mendLine,watched,type Mend} from './saveMend';
import {sanitizeGrowth} from './biggerTaller';
import './methods/index';import './realm/index';import './ships/index';import './languages/index';import './civs/index';import './settlements/index';import './quests/index';import './victory';import './farmDepth';import './eras/index';import './mind/index';import './achievements';import './neighbours/index';import './wealth/index';import './injuries';import './megafauna';import './siege/index';import './population';import './foragers/index'; // register their save sanitizers (also imported by sim.ts)
import {validSnareState} from './snares';
import {validHenState} from './hens';
import {validVineState} from './vineyards';
import {validWillingState} from './willingMigrants';
import {validObservedMethods} from './observedKnowledge';
import {validCapturedKnowledgeState} from './capturedKnowledge';
import {isPenPolicy} from './penPolicy';
import {penHousingCapacity,penFeedCapacity} from './penGeometry';
import{trimOrigins,validClayState}from'./pottery';
import {EXCAVATION_RULES,validExcavations,migratePaidTrenches} from './excavation';
import {validWaterEngineering} from './waterEngineering';
import {validIrrigation} from './irrigation';
import {validCoastalTradeState,migrateCoastalSettlementEndpoints} from './coastalTrade';
import {mendTradeLoads,retireFractionalFoodOffers} from './tradeNeeds';
import {scrubTradeState} from './tradeStateScrub';
import {validSocietyRelations} from './societyRelations';
import {validCombatDoctrine} from './combatDoctrine';
import {validGuardDuties} from './guardDuty';
import {restoreLostArmingCalls,validArmingCall} from './armingCall';
import {validSquads} from './squads';
import {validTownTrade} from './townExchange';
import {validHomeDwelling} from './settlements/householdHomes';
import {validTownResourceDelivery,validTownResourceFlow} from './townResourceDelivery';

import {validFocusMode} from './focusModes';
import {validLighting} from './lighting';
import {validRaidReports} from './raidReports';
import {validTransit} from './transit';
import {validRouteWear} from './routeWear';
import {validWaystations} from './waystations';
import {validWonders} from './wonderFounding';
import {validAgeBenefits} from './ageBenefits';
import {validRuins} from './ruinsWorld';
import {validTerrainInfluence} from './terrainInfluenceRuntime';
import {validCommanders} from './commanders';
import {validNaval} from './navalPorts';
import {validRulersState,repairRulersState} from './rulersState';
import {ensureSkins} from './skinState';
import {validRivalActivityState} from './rivalActivity';
import {validRivalCompetence} from './rivalCompetence';
import {validRivalInvasion} from './rivalInvasion';
import {validWildPlantState,repairWildPlantSnapshot} from "./ecology";
import {validTowerPlatformState} from './towerPlatforms';
import {validProductionState,mendMaterialCargo,PRODUCTION_RECIPES,type ProductionProject} from './production';
import {validBuildingStores} from './buildingStores';
import {validWildCraftState,dropLostWildWork} from './wildCraft';
import {discountQuarryPlans} from "./mining";
import {validCampMoveState} from './nomadicCamp';
import {validContactState} from './encounters';
import {validSeaRaiderReturns} from './seaRaiderReturn';
import {AISLE_RULES,aislePosts,aisleRowsNeeded,clearSpan,CLEAR_SPAN_TYPES,ROOF_SPAN_METRES,validSizeTier} from './buildingTraits';
import {FORCES} from './forces/rules';
import {validConflictIntentState} from './conflictIntent';
import {validPrisonerState} from './captivity';
import {validConflictJournal} from './conflictMetrics';
import{validPenWaterState}from'./penWater';
import {validSurvivalState} from './survivalNeeds';
import {validCisternState} from './cisterns';
import {validSeasonReports} from './seasonReports';
import {validTradePartyState} from './tradeParties';
import {validPlayerSeaVoyages} from './playerSeaVoyages';
import {validExplorationPartyState} from './explorationParties';
import {validSimulationEvents} from './simulationEvents';
import {syncHaulageProjects,validHaulageProjects} from './haulage';
import {generateWorld,sampleHeight} from './worldgen';
import {WORLD_LAYOUTS,WORLD_SIZES} from './worldOptions';
import {fowCells} from './gridScale';
import {MAP_PRESETS} from './mapgen/presets';
import {leaveStrangeBoats,syncRiverboats} from './boats';
import {DIFFICULTIES} from './difficulty';
import {normalizeYearLength,yearSecondsOf,yearScaleOf,LIFE_YEAR_SECONDS} from './calendarPacing';
import {expandablePlot,validPlot,expansionCost} from './plots';
import {validFieldShape} from './fieldShape';
import {discountTownhallPlans} from "./construction";
import {weatherWaterLevel} from "./hydrology";
import {reconcileTradeReservations} from "./tradeReservations";
import {carcassStateIssue,HUNTING_FLIGHT_RULES,HUNTING_WEAPONS,HUNTING_TRACKING_RULES,HUNTING_HAZARD_RULES} from "./hunting";
import {validFarmToolUnit} from "./farmTools";
import {migrateLegacyAxeWear,validWorkToolsUnit} from "./workTools";
import {validHaulageUnit,validHaulageTribe} from "./haulage";
import { DISCOVERIES, TRADITIONS, TRADITION_COST } from "./discovery";
import { Game } from "./sim";
import { prehistoricName } from "./people";
import { FOOD_KINDS } from "./pantry";
import {CROPS,CROP_TRIAL_RULES,initializeCultivation,validCultivationEvidence} from "./cultivation";
import { SAVE_VERSION, BUILDINGS, UNITS } from "./constants";
import { MAX_BRIDGE_SPAN } from "./transport";
import { BRIDGE_TECHNIQUES } from "./bridgeSpans";
import {validTutorial} from "./tutorial";
import {repairSnapshotState,repairLedgerSnapshot,recordSaveRepair,describeSaveRepair} from "./saveRepair";
import type {SaveRepairEntry} from "./saveRepair";
import type { GameState, Unit, Building, ResourceNode, Critter } from "./types";

type Entity = Unit | Building | ResourceNode | Critter;
const key = (e: Entity | null) => (e ? `${"kind" in e ? e.kind : "critter"}:${e.id}` : null);
export function encodeGame(g: Game) {
  reconcileForSave(g);
  const snap=gameSnapshot(g);scrubTradeState(snap.state);
  return snap;
}
/** PLAY2 / BT11b-8: a unit that changed hands (captured, enslaved, defected, migrated) or whose renovation ended while it held a build order kept `buildOrder`, and the
 * validator below (rightly) refuses a non-player unit with a build order that no renovation of its own explains: the autosave was rejected with a console warning and
 * the whole snapshot lost. A build order that no longer means anything is released here, before the snapshot, exactly as the builder's own tick would on finding its site gone. */
export function buildOrderMeansSomething(buildings:readonly Building[],u:{id:number;team:number;buildOrder?:number;housingWorkId?:number}){
  const id=u.buildOrder;if(id===undefined)return true;
  return Number.isSafeInteger(id)&&id>=1&&(u.team===0||buildings.some(b=>b.id===id&&b.team===u.team&&b.renovation?.actorId===u.id&&u.housingWorkId===b.id));
}
/** SAVE1: the same rule applied to a unit RECORD (a snapshot copy or a loaded save), never to the live unit: a build order nothing explains is dropped from the record so
 * no transient unit field can block a whole save, whichever path (autosave, manual save, secession/handover drafts, an old file) produced it. */
function scrubStaleBuildOrder<T extends {id:number;team:number;buildOrder?:number;housingWorkId?:number;order?:string;node?:unknown}>(buildings:readonly Building[],u:T):T{
  if(buildOrderMeansSomething(buildings,u))return u;
  const c={...u};c.buildOrder=undefined;if(c.order==="build"){c.order="idle";c.node=null;}return c;
}
/** The same for food: a snapshot never carries a list of food nobody holds. */
const scrubEmptyHands=(u:Unit):Unit=>{if(u.carryFoodLots===undefined||validCarriedFood(u))return u;const c={...u};mendCarriedFood(c);return c;};
export function reconcileStaleBuildOrders(g:Game){
  for(const u of g.state.units){
    const id=u.buildOrder;if(id===undefined)continue;
    if(buildOrderMeansSomething(g.state.buildings,u))continue;
    releaseConstructionWorker(g,u);u.buildOrder=undefined;
    if(u.order==="build"){u.order=u.carry>0?"return":"idle";u.node=null;}
  }
}
function reconcileForSave(g: Game) {mendMaterialCargo(g.state);followBuildings(g.state);
  leaveStrangeBoats(g);mendPenWater(g);
  // Called away to a fire on the way to load for a trade: nothing was paid yet, so the errand is simply dropped.
  for(const u of g.state.units)if(u.tradeLoading&&!validTradeLoadingUnit(u)){delete u.tradeLoading;u.trade=null;u.tradeTeam=0;u.caravanRoute=undefined;u.procurement=undefined;u.customOffer=undefined;}
  trimOrigins(g.state.tribes);dropStaleJourneys(g.state.units,g.state);
  for(const u of g.state.units)if(u.visit?.quote)releaseShortLoad(u);
  if(g.state.rulers!==undefined)repairRulersState(g.state.rulers);
  freeStrayMakers(g);reconcileStaleBuildOrders(g);
  reconcilePenBedding(g);
  reconcileSitePreparationWorkers(g);
  reconcileSailRigProjects(g);
  tickArmorRepairs(g);
  reconcileArmorHolders(g);
  reconcileFarmToolCargo(g);
  reconcileTownEquipment(g);
  reconcileMethodRecords(g);
  reconcileWeaponCargo(g);
  reconcileSiegeRams(g);
  syncRiverboats(g);
  syncHaulageProjects(g);
  reconcileTradeReservations(g);
}
/** Autosave transport variant of encodeGame: identical except vision/visAge stay typed
 * arrays (live views; snapshotPacking copies them), so the main thread skips two 70k-element
 * Array.from calls. The worker turns them back into arrays before validation (unpackSnapshot). */
export function encodeGameForWorker(g:Game):Omit<ReturnType<typeof gameSnapshot>,'vision'|'visAge'>&{vision:Uint8Array;visAge:Float32Array}{
  reconcileForSave(g);
  const snap=gameSnapshot(g,true);scrubTradeState(snap.state);
  return snap as unknown as Omit<ReturnType<typeof gameSnapshot>,'vision'|'visAge'>&{vision:Uint8Array;visAge:Float32Array};
}
/** Read-only serialization for command preflight; never reconciles live ownership. */
export function gameSnapshot(g:Game,typedFog=false){
  const s = g.state;
  return {
    version: SAVE_VERSION,
    demographicVersion: 1,
    cargoVersion: 1,
    state: {
      ...s,
      selBld: null,
      placing: null,
      pendingAge: false,
      particles: [],
      floaters: [],
      units: s.units.map((u0) => { const u = scrubEmptyHands(scrubStaleBuildOrder(s.buildings, u0)); return {
        ...lean(u),
        selected: false,
        node: key(u.node),
        target: key(u.target),
      }; }),
      buildings: s.buildings.map((b) => ({ ...lean(b), selected: false })),
      projectiles: s.projectiles.map((p) => ({ ...p, target: key(p.target) })),
    },
    // typedFog (autosave transport only) passes the live typed views; the declared type stays number[] for every other caller.
    vision: (typedFog ? g.observedVision() : Array.from(g.observedVision())) as number[],
    visAge: (typedFog ? g.observedVisionAge() : Array.from(g.observedVisionAge())) as number[],
    looted: [...g.looted],
    chopMarks: [...g.chopMarks],
    seaT: g.seaT,
    calamityT: g.calamityT,
    tradeTeam: g.tradeTeam,
  };
}
/** Plain-language reason for a rulers/wards rejection (AUD-UI-SAVE-LOAD-NOTICE); same not-changed guarantee as fail(). */
function failRulers(): never {
  if(typeof console!=="undefined")console.warn("[hearthwild save] rejected: rulers/houses/wards record");
  throw new Error("This save's rulers, houses or wards record is damaged or from a newer version. The current village was not changed.");
}
/** Why a save was rejected (no personal data: only a check label). */
export class SaveRejection extends Error{reason:string;constructor(reason:string){super(`Save is damaged or incompatible (${reason}). The current village was not changed.`);this.name='SaveRejection';this.reason=reason;}}
function fail(reason="unspecified check"): never {
  if(typeof console!=="undefined")console.warn("[hearthwild save] rejected:",reason);
  throw new SaveRejection(reason);
}
function obj(x: unknown): x is Record<string, any> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}
function num(x: unknown): x is number {
  return typeof x === "number" && Number.isFinite(x);
}
const UNIT_ORDERS=["idle","move","gather","return","attack","attackmove","hold","trade","explore","build"];
function numbers(x: Record<string, any>, fields: string[]) {
  for (const f of fields) if (!num(x[f])) fail("non-finite number field "+f);
}
/** Any world version the generator can build (generateWorld is open-ended from 21) is loadable; newer-than-code saves are caught by SAVE_VERSION. */
const wgAtLeast=(v:unknown,min:number)=>typeof v==="number"&&Number.isInteger(v)&&v>=min;
const MAX_STATE_ARRAY=250000;
const STRICT_NUMBER_FIELDS=["seed","time","nextId"];
/** Frozen list of blank() keys present in every v17 save. Add NEW state fields to blank() only; they load with their default. */
/** growthPolicy and laborPolicy are absent from the first (late September) saves; decode defaults them. */
export const REQUIRED_STATE_FIELDS=["seed", "time", "age", "tribes", "units", "buildings", "trees", "stones", "forage", "fish", "copper", "iron", "projectiles", "floaters", "particles", "selBld", "paused", "speed", "ended", "endReason", "banner", "bannerT", "placing", "placeIssue", "nextId", "walkDirty", "agePicks", "pendingAge", "event", "eventT", "weather", "weatherT", "birthT", "marketT", "deals", "raidT", "wildlife", "routes", "routeOffer", "routeOfferT", "routePopups", "yearOffset", "raidWave", "regions", "richRes", "harvestDay", "yieldT"];
/** SAVE3: every named whole-subsystem validator, callable on a state object so the write-side repair can probe which part of the state one of them rejects. */
const halfOf=(s:any)=>(s.worldOptions?.size??1040)/2;
/** SAVE5: pen pasture ledger (initialFeed+delivered-consumed=feed) and ranges, as a named validator so the write-side repair can probe and fix it. */
export function validPastureState(s:any):boolean{
  for(const b of s.buildings)if((b.penPolicy!==undefined&&(b.type!=='pen'||!isPenPolicy(b.penPolicy)))||
    (b.keeperPaused!==undefined&&(b.type!=='pen'||b.keeperPaused!==true)))return false;
  // Outdoor grazing is optional for pre-existing pens. Bound the saved route
  // and member list before the renderer or keeper uses either.
  for(const b of s.buildings)if(b.grazing!==undefined){
    const r=b.grazing;
    if(b.type!=='pen'||!obj(r)||!['home','outbound','grazing','returning'].includes(r.phase)||
       !num(r.x)||!num(r.z)||Math.max(Math.abs(r.x),Math.abs(r.z))>1e6||
       !num(r.condition)||r.condition<0||r.condition>1||!num(r.capacity)||r.capacity<=0||r.capacity>1e4||
       ![r.departed,r.restUntil,r.checked].every(t=>num(t)&&t>=0)||
       (r.keeper!==undefined&&!Number.isSafeInteger(r.keeper))||
       !Array.isArray(r.animals)||r.animals.length>96||!r.animals.every(Number.isSafeInteger))return false;
  }
  for(const b of s.buildings)if(b.pasture!==undefined){const p=b.pasture;
    if(p&&['initialFeed','feedDelivered','feedConsumed'].every(k=>p[k]!==undefined)&&Math.abs(p.initialFeed+p.feedDelivered-p.feedConsumed-p.feed)>1e-7*Math.max(1,p.initialFeed+p.feedDelivered))return false;
    for(const k of ['initialFeed','feedDelivered','feedConsumed','grazedFood'])if(p?.[k]!==undefined&&(!num(p[k])||p[k]<0||p[k]>1e12))return false;
    if(b.type!=='pen'||!obj(p)||!num(p.condition)||p.condition<0||p.condition>1||!num(p.feed)||p.feed<0||p.feed>penFeedCapacity(b)+1e-6||!num(p.care)||p.care<0||p.care>1)return false;}
  return true;
}
const STATE_VALIDATORS=new Map<string,(s:any)=>boolean>([
  ["validPastureState",s=>validPastureState(s)],
  ["validWildPlantState",s=>validWildPlantState(s)],
  ["validPackPastureOrders",s=>validPackPastureOrders(s)],
  ["validPackJourneySupplies",s=>validPackJourneySupplies(s)],
  ["validDraftCarts",s=>validDraftCarts(s)],
  ["validEquipmentCraftState",s=>validEquipmentCraftState(s)],
  ["validSettlementDemographics",s=>validSettlementDemographics(s)],
  ["validCopperStudies",s=>validCopperStudies(s)],
  ["validTradedTeaching",s=>validTradedTeaching(s)],
  ["validArmorRepairs",s=>validArmorRepairs(s)],
  ["validGarmentRepairs",s=>validGarmentRepairs(s)],
  ["validHousingState",s=>validHousingState(s)],
  ["validSitePreparationState",s=>validSitePreparationState(s)],
  ["validBuildingMaintenance",s=>validBuildingMaintenance(s)],
  ["validTowerPlatformState",s=>validTowerPlatformState(s)],
  ["validCoastalTradeState",s=>validCoastalTradeState(s)],
  ["validCommunityHandovers",s=>validCommunityHandovers(s)],
  ["validHandoverAssets",s=>validHandoverAssets(s)],
  ["validCerealState",s=>validCerealState(s)],
  ["validPracticalHelpers",s=>validPracticalHelpers(s)],
  ["validTradeIntelState",s=>validTradeIntelState(s)],
  ["validFibreState",s=>validFibreState(s)],
  ["validProductionState",s=>validProductionState(s)],
  ["validBuildingStores",s=>validBuildingStores(s)],
  ["validWildCraftState",s=>validWildCraftState(s)],
  ["validClayState",s=>validClayState(s)],
  ["validProductionPractice",s=>validProductionPractice(s)],
  ["validCampMoveState",s=>validCampMoveState(s)],
  ["validCultivationEvidence",s=>validCultivationEvidence(s)],
  ["validSkillModel",s=>validSkillModel(s)],
  ["validObservedMethods",s=>validObservedMethods(s)],
  ["validStructureKnowledge",s=>validStructureKnowledge(s)],
  ["validObservedClaims",s=>validObservedClaims(s)],
  ["validObservedSettlements",s=>validObservedSettlements(s)],
  ["validDiplomaticKnowledge",s=>validDiplomaticKnowledge(s)],
  ["validFiniteCamps",s=>validFiniteCamps(s)],
  ["validRaidIntents",s=>validRaidIntents(s)],
  ["validRaidDefense",s=>validRaidDefense(s)],
  ["validContactState",s=>validContactState(s)],
  ["validSeaRaiderReturns",s=>validSeaRaiderReturns(s)],
  ["validPenWaterState",s=>validPenWaterState(s)],
  ["validPenBeddingState",s=>validPenBeddingState(s)],
  ["validDomesticationState",s=>validDomesticationState(s)],
  ["validArmorState",s=>validArmorState(s)],
  ["validSiegeRamState",s=>validSiegeRamState(s)],
  ["validFarmToolCargo",s=>validFarmToolCargo(s)],
  ["validTownEquipmentRuns",s=>validTownEquipmentRuns(s)],
  ["validMethodRecords",s=>validMethodRecords(s)],
  ["validMethodRecordPickups",s=>validMethodRecordPickups(s)],
  ["validMethodRecordTrades",s=>validMethodRecordTrades(s)],
  ["validWeaponCargoState",s=>validWeaponCargoState(s)],
  ["validHullLossRecovery",s=>validHullLossRecovery(s)],
  ["validSocietyIdentities",s=>validSocietyIdentities(s)],
  ["validCombatDoctrine",s=>validCombatDoctrine(s)],
  ["validGuardDuties",s=>validGuardDuties(s)],
  ["validArmingCall",s=>validArmingCall(s)],
  ["validSquads",s=>validSquads(s)],
  ["validFocusMode",s=>validFocusMode(s)],
  ["validLighting",s=>validLighting(s)],
  ["validRaidReports",s=>validRaidReports(s)],
  ["validTransit",s=>validTransit(s)],
  ["validRouteWear",s=>validRouteWear(s)],
  ["validWaystations",s=>validWaystations(s)],
  ["validWonders",s=>validWonders(s)],
  ["validRuins",s=>validRuins(s)],
  ["validTerrainInfluence",s=>validTerrainInfluence(s)],
  ["validCommanders",s=>validCommanders(s)],
  ["validNaval",s=>validNaval(s)],
  ["validBoatPractice",s=>validBoatPractice(s)],
  ["validSailingState",s=>validSailingState(s)],
  ["validConflictIntentState",s=>validConflictIntentState(s)],
  ["validPrisonerState",s=>validPrisonerState(s)],
  ["validHaulageProjects",s=>validHaulageProjects(s)],
  ["validTradePartyState",s=>validTradePartyState(s)],
  ["validExplorationPartyState",s=>validExplorationPartyState(s)],
  ["validSurvivalState",s=>validSurvivalState(s)],
  ["validWaterEngineering",s=>validWaterEngineering(s,halfOf(s)*2)],
  ["validIrrigation",s=>validIrrigation(s,halfOf(s)*2)],
  ["validCapturedKnowledgeState",s=>validCapturedKnowledgeState(s,key=>Object.hasOwn(PRODUCTION_RECIPES,key))],
  ["validSocietyRelations",s=>validSocietyRelations(s.societyRelations,s.tribes.length)],
  ["validRivalActivityState",s=>validRivalActivityState(s,s.tribes.length)],
  ["validRivalCompetence",s=>validRivalCompetence(s,s.tribes.length)],
  ["validRivalInvasion",s=>validRivalInvasion(s,s.tribes.length)],
  ["validAgeBenefits",s=>validAgeBenefits(s.ageBenefits)],
  ["validConflictJournal",s=>validConflictJournal(s.conflictJournal)],
  ["validSimulationEvents",s=>validSimulationEvents(s.simulationEvents)],
  ["validSeasonReports",s=>validSeasonReports(s.seasonReports,s.time,yearSecondsOf(s))]
]);
// An extension keeps its original quote. Roof discoveries and retrofits can
// change both the available span and the existing rows before the next save.
function validExpansionPosts(b:Building,e:NonNullable<Building['expansion']>){
  const logs=e.posts;
  if(logs===undefined||logs===0)return true;
  if(!Number.isSafeInteger(logs)||logs<0||!CLEAR_SPAN_TYPES.has(b.type))return false;
  const spans=Object.values(ROOF_SPAN_METRES).map(m=>m*FORCES.structure.sound);
  const oldRows=new Set([0,...spans.map(m=>aisleRowsNeeded(clearSpan(b),m))]);
  return spans.some(m=>{
    const needed=aislePosts(e.w,e.d,aisleRowsNeeded(clearSpan(e),m));
    for(const rows of oldRows){
      if((needed-aislePosts(b.w,b.d,rows))*AISLE_RULES.woodPerPost===logs)return true;
    }
    return false;
  });
}

/** Older saves sometimes stored only one side of the worker / paid-batch link. */
function restoreProductionLinks(s:GameState){
  const issued=(id:unknown)=>typeof id==='number'&&Number.isSafeInteger(id)&&id>0&&id<s.nextId;
  if(s.production===undefined){
    for(const worker of s.units){
      if(issued(worker.productionProjectId))delete worker.productionProjectId;
      if(issued(worker.productionApprentice?.projectId))delete worker.productionApprentice;
    }
    return;
  }
  if(!Array.isArray(s.production?.projects))return;
  const assignments=new Map<number,ProductionProject|null>();
  for(const project of s.production.projects){
    if(!project||project.actorId===null||!issued(project.actorId)||project.phase==='complete'||project.phase==='lost')continue;
    assignments.set(project.actorId,assignments.has(project.actorId)?null:project);
  }
  for(const worker of s.units){
    const project=assignments.get(worker.id);
    if(worker.productionProjectId===undefined&&project?.team===worker.team&&issued(project.id))
      worker.productionProjectId=project.id;
  }
}

/** Recover the worker's physical load when an older snapshot omitted the optional fibre ledger. */
function restoreOrphanFibreWork(s:GameState){
  if(s.fibre!==undefined)return;
  for(const worker of s.units){
    const work=worker.fibreWork;
    if(!work||!Number.isSafeInteger(work.patchId)||work.patchId<=0||work.patchId>=s.nextId||
       !['outbound','harvesting','returning'].includes(work.phase)||!num(work.progress)||
       work.progress<0||work.progress>FIBRE_RULES.harvestSeconds||
       (work.target!==FIBRE_RULES.fibreTripBase&&work.target!==FIBRE_RULES.fibreTripWithBasket)||
       ![0,FIBRE_RULES.batch,FIBRE_RULES.fibreTripWithBasket].includes(work.loaded)||
       work.loaded>work.target||work.loaded!==(worker.itemCargo?.plantFibre??0)||
       work.phase==='returning'&&work.loaded===0||work.paused!==undefined&&typeof work.paused!=='boolean')continue;
    delete worker.fibreWork;
    // Fibre uses Hold internally while carrying. Preserve explicit and higher-priority duties.
    if(!work.paused&&worker.hp>0&&worker.type==='worker'&&worker.order==='hold'&&
       !worker.stationOnArrival&&!worker.standingGuard&&!worker.emergency&&!worker.demobilizing&&
       !worker.recalled&&!worker.escortId&&!worker.buildOrder&&!hasTaskCommitment(worker)){
      worker.order=work.loaded>0?'return':'idle';
      worker.workReason=work.loaded>0?'Bringing carried fibre to storage':'Fibre source record unavailable';
    }
  }
}

function validateGamePayload(raw: unknown, strict=false, trail?:(string|number)[][]) {
  if (!obj(raw) || raw.version !== SAVE_VERSION || !obj(raw.state)) fail("!obj(raw) || raw.version !== SAVE_VERSION || !obj(raw.state)");
  if(raw.cargoVersion!==undefined&&raw.cargoVersion!==1)fail("raw.cargoVersion!==undefined&&raw.cargoVersion!==1");
  const d = JSON.parse(JSON.stringify(raw)),
    s = trail?watched(d.state,trail):d.state;
  // Fields that every v17 save has always carried: absent = genuinely damaged. Any blank() field NOT listed in
  // REQUIRED_STATE_FIELDS (added later) is a new field: an older save gets the blank default instead of being rejected.
  // Optional tutorial state: a malformed record is dropped (tutorial off), never a reason to refuse the save.
  if(s.campaignHistory!==undefined&&!validCampaign(s.campaignHistory))delete s.campaignHistory;
  if(s.tutorial!==undefined&&!validTutorial(s.tutorial))delete s.tutorial;
  for (const [name, v] of Object.entries(Game.prototype.blank(0))) {
    if (!(name in s)||s[name]===undefined) {
      if (REQUIRED_STATE_FIELDS.includes(name)) fail("missing state field "+name);
      s[name]=structuredClone(v);continue;
    }
    // A numeric timer that became NaN/Infinity (serialised as null) is repaired to its default; clock/seed/ids stay strict.
    if (typeof v === "number" && !num(s[name])) {
      if (strict||STRICT_NUMBER_FIELDS.includes(name)) fail("non-finite state."+name);
      console.warn("[hearthwild save] repaired non-finite state."+name);s[name]=v;
    }
    if (typeof v === "string" && typeof s[name] !== "string") fail("state."+name+" is not text");
    if (typeof v === "boolean" && typeof s[name] !== "boolean") fail("state."+name+" is not true/false");
    if (Array.isArray(v) && (!Array.isArray(s[name]) || s[name].length > MAX_STATE_ARRAY)) fail("state."+name+(Array.isArray(s[name])?" has "+s[name].length+" entries (limit "+MAX_STATE_ARRAY+")":" is not a list"));
  }
  if(s.worldOptions!==undefined&&(!obj(s.worldOptions)||!wgAtLeast(s.worldgenVersion,7)||!WORLD_SIZES.includes(s.expandedFrom??s.worldOptions.size)||!WORLD_LAYOUTS.includes(s.worldOptions.layout)))fail("s.worldOptions!==undefined&&(!obj(s.worldOptions)||!wgAtLeast(s.worldgenVersion,…");
  if(s.labCropFrom!==undefined&&(!WORLD_SIZES.includes(s.labCropFrom)||!s.worldOptions||s.worldOptions.size>=s.labCropFrom||s.expandedFrom!==undefined||s.worldOptions.chunkTerrainVersion))fail("Invalid Test Lab map crop");
  if(s.frontierVarietyFrom!==undefined&&(!s.frontierSizes?.includes(s.frontierVarietyFrom)))fail("Invalid frontier variety marker");
  if(s.expandedFrom!==undefined){
    const base=s.expandedFrom,rings=s.frontierSizes??[2*base];
    if(!WORLD_SIZES.includes(base)||!Array.isArray(rings)||!rings.length||rings.length>12||rings.some((v,i)=>v!==(i===0?2*base:rings[i-1]+base/2)||v>6240)||s.worldOptions?.size!==rings[rings.length-1]||s.worldOptions.chunkTerrainVersion||(s.frontierGeneratedSize!==undefined&&s.frontierGeneratedSize!==base&&!rings.includes(s.frontierGeneratedSize)))fail("Invalid expanded map");
  }
  // Saves written by the October builds carry worldgenVersion>=7 but no worldOptions (the default request). decodeGame regenerates the default world and refuses it only if the saved trees/stones no longer sit on its terrain.
  if(s.worldOptions?.randomLayout!==undefined&&(!wgAtLeast(s.worldgenVersion,14)||s.worldOptions.randomLayout!==true))fail("s.worldOptions?.randomLayout!==undefined&&(!wgAtLeast(s.worldgenVersion,14)||s.w…");
  if(s.worldOptions?.openingSiteVersion!==undefined&&(!wgAtLeast(s.worldgenVersion,14)||s.worldOptions.openingSiteVersion!==2))fail("s.worldOptions?.openingSiteVersion!==undefined&&(!wgAtLeast(s.worldgenVersion,14…");
  if(s.worldOptions?.preset==="desert"&&!wgAtLeast(s.worldgenVersion,21))fail("Desert worlds need generation 21");
  if(s.worldOptions?.region!==undefined&&(!wgAtLeast(s.worldgenVersion,21)||!(MAP_PRESETS as readonly string[]).includes(s.worldOptions.region)))fail("Invalid region");
  if(s.worldOptions?.preset!==undefined&&(!wgAtLeast(s.worldgenVersion,20)||!(MAP_PRESETS as readonly string[]).includes(s.worldOptions.preset)))fail("s.worldOptions?.preset!==undefined&&(!wgAtLeast(s.worldgenVersion,20)||!(MAP_PRE…");
  if(s.worldOptions?.mapgenVersion!==undefined&&(!wgAtLeast(s.worldgenVersion,20)||s.worldOptions.mapgenVersion!==1))fail("s.worldOptions?.mapgenVersion!==undefined&&(!wgAtLeast(s.worldgenVersion,20)||s.…");
  if(s.worldOptions?.chunkTerrainVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.chunkTerrainVersion!==1||(s.worldOptions.chunkTerrainScale!==undefined&&!(typeof s.worldOptions.chunkTerrainScale==='number'&&s.worldOptions.chunkTerrainScale>=1&&s.worldOptions.chunkTerrainScale<=64))))fail("s.worldOptions?.chunkTerrainVersion!==undefined&&(s.worldgenVersion<21||s.worldO…");
  if(s.worldOptions?.geologyVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.geologyVersion!==1))fail("s.worldOptions?.geologyVersion!==undefined&&(s.worldgenVersion<21||s.worldOption…");
  if(s.worldOptions?.mountainVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.mountainVersion!==1))fail("mountainVersion");
  if(s.worldOptions?.ownShoresVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.ownShoresVersion!==1))fail("ownShoresVersion");
  if(s.worldOptions?.climateVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.climateVersion!==1))fail("climateVersion");
  if(s.worldOptions?.outerIslesVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.outerIslesVersion!==1))fail("outerIslesVersion");
  if(s.worldOptions?.airless!==undefined&&(s.worldgenVersion<21||s.worldOptions.airless!==1&&s.worldOptions.airless!==2))fail("airless");
  if(s.worldOptions?.pits!==undefined&&(s.worldOptions.airless!==1||!(typeof s.worldOptions.pits==='number'&&s.worldOptions.pits>0&&s.worldOptions.pits<=1)))fail("pits");
  if(s.worldOptions?.startSiteVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.startSiteVersion!==1))fail("startSiteVersion");
  if(s.worldOptions?.riverProfileVersion!==undefined&&s.worldOptions.riverProfileVersion!==2)fail("s.worldOptions?.riverProfileVersion!==undefined&&s.worldOptions.riverProfileVers…");
  if(s.worldOptions?.rulersVersion!==undefined&&s.worldOptions.rulersVersion!==1&&s.worldOptions.rulersVersion!==2)failRulers();
  if(s.rulers!==undefined&&!validRulersState(s.rulers))failRulers();
  if(s.worldOptions?.tideVersion!==undefined&&s.worldOptions.tideVersion!==1&&s.worldOptions.tideVersion!==2)fail("s.worldOptions?.tideVersion!==undefined&&s.worldOptions.tideVersion!==1&&s.world…");
  if(s.worldOptions?.landformLabelVersion!==undefined&&s.worldOptions.landformLabelVersion!==2)fail("s.worldOptions?.landformLabelVersion!==undefined&&s.worldOptions.landformLabelVe…");
  if(s.worldOptions?.flowFieldVersion!==undefined&&s.worldOptions.flowFieldVersion!==1)fail("s.worldOptions?.flowFieldVersion!==undefined&&s.worldOptions.flowFieldVersion!==…");
  if(s.worldOptions?.forestEcologyVersion!==undefined&&(s.worldgenVersion<21||s.worldOptions.forestEcologyVersion!==1))fail("s.worldOptions?.forestEcologyVersion!==undefined&&(s.worldgenVersion<21||s.world…");
  const HALF=(s.worldOptions?.size??1040)/2;
  if(!validWaterEngineering(s,HALF*2))fail("validWaterEngineering");
  if(!validIrrigation(s,HALF*2))fail("validIrrigation");
  const excavationSegs=s.worldgenVersion>=7?Math.round(HALF*2/1040*256):256;
  if(!validExcavations(s.excavations,HALF*2,excavationSegs)||s.excavationDepth!==undefined&&!EXCAVATION_RULES.depths.includes(s.excavationDepth))fail("!validExcavations(s.excavations,HALF*2,excavationSegs)||s.excavationDepth!==unde…");
  if(!validWaterEngineering(s,HALF*2))fail("validWaterEngineering");
  for(const cut of s.excavations||[])if(cut.id>=s.nextId||!s.tribes[cut.team]||s.units.some((u:any)=>u.id===cut.id)||s.buildings.some((b:any)=>b.id===cut.buildingId&&(b.type!=='trench'||b.x!==cut.x||b.z!==cut.z||b.w!==cut.w||b.d!==cut.d)))fail("cut.id>=s.nextId||!s.tribes[cut.team]||s.units.some((u:any)=>u.id===cut.id)||s.b…");
  if(s.sheepVersion!==undefined&&s.sheepVersion!==1)fail("s.sheepVersion!==undefined&&s.sheepVersion!==1");
  if(s.animalBehaviourVersion!==undefined&&s.animalBehaviourVersion!==1)fail("s.animalBehaviourVersion!==undefined&&s.animalBehaviourVersion!==1");
  if(s.horseVersion!==undefined&&s.horseVersion!==1)fail("s.horseVersion!==undefined&&s.horseVersion!==1");
  if(s.faunaVersion!==undefined&&s.faunaVersion!==1)fail("s.faunaVersion!==undefined&&s.faunaVersion!==1");
  if(s.clothingVersion!==undefined&&s.clothingVersion!==1)fail("s.clothingVersion!==undefined&&s.clothingVersion!==1");
  if(!validPackPastureOrders(s))fail("validPackPastureOrders");
  if(!validPackJourneySupplies(s))fail("validPackJourneySupplies");
  if(!validDraftCarts(s))fail("validDraftCarts");
  if(!validEquipmentCraftState(s))fail("validEquipmentCraftState");
  if(!validSettlementDemographics(s)){if(strict)fail("validSettlementDemographics");console.warn("[hearthwild save] discarded invalid settlement-demographics telemetry only; observation will restart");delete s.settlementDemographics;}
  if(s.cattleVersion!==undefined&&s.cattleVersion!==1)fail("s.cattleVersion!==undefined&&s.cattleVersion!==1");
  if(!Array.isArray(s.buildings)||s.buildings.some((b:any)=>b?.townTrade!==undefined&&(b.type!=='townhall'||b.townTrade?.to===b.id||!validTownTrade(b.townTrade))))fail('Invalid town shipment');
  if(s.wardrobeByDefault!==undefined&&s.wardrobeByDefault!==1)fail("Invalid clothing default");
  if(s.keepWardrobe!==undefined&&s.keepWardrobe!==true)fail("Invalid standing clothing order");
  if(s.outfitVillage!==undefined&&s.outfitVillage!==true)fail("Invalid clothing order");
  if(s.advisors!==undefined&&(!obj(s.advisors)||Object.entries(s.advisors).some(([k,v])=>!["food","military","economy","diplomacy"].includes(k)||!["off","advise","auto"].includes(v as string))))fail("Invalid advisors");
  if(s.armyRestUntil!==undefined&&!num(s.armyRestUntil))fail("invalid army rest");
  if(s.fullAutonomy!==undefined&&(s.fullAutonomy!==true||s.autoWorkEnabled!==true))fail("Invalid autonomous government");
  if(s.stoneCampVersion!==undefined&&(s.stoneCampVersion!==1||!wgAtLeast(s.worldgenVersion,21)))fail("Invalid camp progression");
  if(s.autoWorkEnabled!==undefined&&typeof s.autoWorkEnabled!=='boolean')fail("s.autoWorkEnabled!==undefined&&typeof s.autoWorkEnabled!=='boolean'");
  if(!validCopperStudies(s))fail("validCopperStudies");
  if(!validTradedTeaching(s))fail("validTradedTeaching");
  if(!validArmorRepairs(s))fail("validArmorRepairs");
  if(!validGarmentRepairs(s))fail("validGarmentRepairs");
  if(!validHousingState(s))fail("validHousingState");
  if(!validSitePreparationState(s))fail("validSitePreparationState");
  if(!validBuildingMaintenance(s))fail("validBuildingMaintenance");
  if(!validTowerPlatformState(s))fail("validTowerPlatformState");
  if(!strict){
    if(!reconcileLoadedCargo(s))fail("validDroppedCargoState");
    retireFractionalFoodOffers(s);
    scrubTradeState(s);mendTradeLoads(s);
  }
  if(!validCoastalTradeState(s))fail("validCoastalTradeState");
  if(!validCommunityHandovers(s))fail("validCommunityHandovers");
  if(!validHandoverAssets(s))fail("validHandoverAssets");
  if(!validCerealState(s))fail("validCerealState");
  if(!validPracticalHelpers(s))fail("validPracticalHelpers");
  if(!validTradeIntelState(s))fail("validTradeIntelState");
  if(Array.isArray(s.tribes))trimOrigins(s.tribes);
  if(Array.isArray(s.units)){dropStaleJourneys(s.units,s);dropLostWildWork(s);if(!strict){mendReports(s);followBuildings(s);for(const u of s.units)if(u&&!(u.carry>0)&&!(u.carry<0))mendCarriedFood(u);/* a forged list in full hands is still refused */}}
  if(!strict)restoreOrphanFibreWork(s);
  if(!validFibreState(s))fail("validFibreState");
  if(!strict){restoreProductionLinks(s);mendMaterialCargo(s);}
  if(!validProductionState(s))fail("validProductionState");
  if(!validBuildingStores(s))fail("validBuildingStores");
  if(!validWildCraftState(s))fail("validWildCraftState");
  if(!validClayState(s))fail("validClayState");
  if(!validProductionPractice(s))fail("validProductionPractice");
  if(!validCapturedKnowledgeState(s,key=>Object.hasOwn(PRODUCTION_RECIPES,key)))fail("validCapturedKnowledgeState");
  if(!validCampMoveState(s))fail("validCampMoveState");
  if(!validCultivationEvidence(s))fail("validCultivationEvidence");
  if(!validSpoils(s,s.world?.size?s.world.size/2:4096))fail("validSpoils");
  if(!validQuivers(s,s.world?.size?s.world.size/2:4096)||s.armsGoods!==undefined&&s.armsGoods!==1||s.winterTraining!==undefined&&typeof s.winterTraining!=='boolean')fail("validQuivers");
  if(!validOrders(s.batchOrders,s.equipmentOrders)||!validSkillModel(s))fail("validSkillModel");
  if(!validObservedMethods(s))fail("validObservedMethods");
  if(!validStructureKnowledge(s))fail("validStructureKnowledge");
  if(!validObservedClaims(s))fail("validObservedClaims");
  if(!validObservedSettlements(s))fail("validObservedSettlements");
  if(!validDiplomaticKnowledge(s))fail("validDiplomaticKnowledge");
  if(!validFiniteCamps(s))fail("validFiniteCamps");
  if(!validRaidIntents(s))fail("validRaidIntents");
  if(!validRaidDefense(s))fail("validRaidDefense");
  if(!validContactState(s))fail("validContactState");
  if(!validSeaRaiderReturns(s))fail("validSeaRaiderReturns");
  if(!validSocietyRelations(s.societyRelations,s.tribes.length))fail("validSocietyRelations");
  if(!validRivalActivityState(s,s.tribes.length))fail("validRivalActivityState");
  if(!validRivalCompetence(s,s.tribes.length))fail("validRivalCompetence");
  if(!validRivalInvasion(s,s.tribes.length))fail("validRivalInvasion");
  if(s.rivalMissions?.some((m:any)=>m.id>=s.nextId||m.actors.some((a:any)=>a.id>=s.nextId)))fail("s.rivalMissions?.some((m:any)=>m.id>=s.nextId||m.actors.some((a:any)=>a.id>=s.ne…");
  if(!validPenWaterState(s))fail("validPenWaterState");
  if(!validPenBeddingState(s))fail("validPenBeddingState");
  if(!validDomesticationState(s))fail("validDomesticationState");
  if(!validArmorState(s))fail("validArmorState");
  if(!validSiegeRamState(s))fail("validSiegeRamState");
  if(!validFarmToolCargo(s))fail("validFarmToolCargo");
  if(!validTownEquipmentRuns(s))fail("validTownEquipmentRuns");
  if(!validMethodRecords(s))fail("validMethodRecords");
  if(!validMethodRecordPickups(s))fail("validMethodRecordPickups");
  if(!validMethodRecordTrades(s))fail("validMethodRecordTrades");
  if(!validWeaponCargoState(s))fail("validWeaponCargoState");
  if(!validHullLossRecovery(s))fail("validHullLossRecovery");
  if(!validSocietyIdentities(s))fail("validSocietyIdentities");
  if(!validCombatDoctrine(s))fail("validCombatDoctrine");
  if(!validGuardDuties(s))fail("validGuardDuties");
  if(!validArmingCall(s))fail("validArmingCall");
  if(!validSquads(s))fail("validSquads");
  if(!validFocusMode(s))fail("validFocusMode");
  if(!validLighting(s))fail("validLighting");
  if(!validRaidReports(s))fail("validRaidReports");
  if(!validTransit(s))fail("validTransit");
  if(!validRouteWear(s))fail("validRouteWear");
  if(!validWaystations(s))fail("validWaystations");
  if(!validWonders(s))fail("validWonders");
  if(!validAgeBenefits(s.ageBenefits))fail("validAgeBenefits");
  if(!validRuins(s))fail("validRuins");
  if(!validTerrainInfluence(s))fail("validTerrainInfluence");
  if(!validCommanders(s))fail("validCommanders");
  if(!validNaval(s))fail("validNaval");
  if(!validBoatPractice(s))fail("validBoatPractice");
  if(!validSailingState(s))fail("validSailingState");
  if(!validConflictIntentState(s))fail("validConflictIntentState");
  if(!validPrisonerState(s))fail("validPrisonerState");
  if(!validConflictJournal(s.conflictJournal))fail("validConflictJournal");
  if(!validHaulageProjects(s))fail("validHaulageProjects");
  if(!validSimulationEvents(s.simulationEvents))fail("validSimulationEvents");
  if(!validSeasonReports(s.seasonReports,s.time,yearSecondsOf(s)))fail("validSeasonReports");
  if(!validTradePartyState(s))fail("validTradePartyState");
  if(!validPlayerSeaVoyages(s))fail("validPlayerSeaVoyages");
  if(!validExplorationPartyState(s))fail("validExplorationPartyState");
  if(!validSurvivalState(s))fail("validSurvivalState");
  const validTeam=(team:number)=>Number.isInteger(team)&&team>=0&&!!s.tribes[team];
  const rivalTeam=(team:number)=>validTeam(team)&&team>0&&team!==3;
  if(s.contacts!==undefined&&(!Array.isArray(s.contacts)||s.contacts.length>s.tribes.length-1||new Set(s.contacts).size!==s.contacts.length||s.contacts.some((t:number)=>(!validTeam(t)||t===0))))fail("s.contacts!==undefined&&(!Array.isArray(s.contacts)||s.contacts.length>s.tribes.…");
  if(s.encounter!==undefined){const e=s.encounter;if(!obj(e)||(!validTeam(e.team)||e.team===0)||!Number.isSafeInteger(e.person)||e.person<1||!Number.isSafeInteger(e.stranger)||e.stranger<1||typeof e.resume!=="boolean")fail("!obj(e)||(!validTeam(e.team)||e.team===0)||!Number.isSafeInteger(e.person)||e.pe…");}
  if(s.communityTimer!==undefined&&(!num(s.communityTimer)||s.communityTimer<0||s.communityTimer>30))fail("s.communityTimer!==undefined&&(!num(s.communityTimer)||s.communityTimer<0||s.com…");
  if(s.lifeHistory!==undefined){
    if(!Array.isArray(s.lifeHistory)||s.lifeHistory.length>256)fail("!Array.isArray(s.lifeHistory)||s.lifeHistory.length>256");
    for(const e of s.lifeHistory)if(!obj(e)||!validTeam(e.team)||typeof e.text!=="string"||e.text.length>300||!num(e.time)||e.time<0||e.time>s.time)fail("!obj(e)||!validTeam(e.team)||typeof e.text!==string||e.text.length>300||!num(e…");
  }
  if(s.communities!==undefined){
    if(!Array.isArray(s.communities)||s.communities.length>20000)fail("!Array.isArray(s.communities)||s.communities.length>20000");const halls=new Set();
    for(const c of s.communities){if(!obj(c)||!Number.isSafeInteger(c.hall)||c.hall<1||halls.has(c.hall)||(!validTeam(c.team)||c.team===3&&!s.communityHandovers?.some((h:any)=>h.toTeam===3&&h.scope==='community'&&h.hallIds?.includes(c.hall)))||typeof c.name!=="string"||c.name.length>200||c.why!==undefined&&(typeof c.why!=="string"||c.why.length>80)||!num(c.founded)||c.founded<0||c.founded>s.time||
      (c.emptySince!==null&&(!num(c.emptySince)||c.emptySince<0||c.emptySince>s.time))||!["growing","thriving","struggling","abandoned"].includes(c.status))fail("!obj(c)||!Number.isSafeInteger(c.hall)||c.hall<1||halls.has(c.hall)||(!validTeam…");halls.add(c.hall);}
  }
  if(s.conquestAt!==undefined&&(!num(s.conquestAt)||s.conquestAt<0||s.conquestAt>s.time))fail("s.conquestAt!==undefined&&(!num(s.conquestAt)||s.conquestAt<0||s.conquestAt>s.ti…");
  if(s.difficulty!==undefined&&(!Object.hasOwn(DIFFICULTIES,s.difficulty)))fail("s.difficulty!==undefined&&(!Object.hasOwn(DIFFICULTIES,s.difficulty))");
  if(s.nightWork!==undefined&&typeof s.nightWork!=="boolean")fail("s.nightWork!==undefined&&typeof s.nightWork!==boolean");
  if(s.raidCampaign!==undefined){const r=s.raidCampaign;if(!obj(r)||typeof r.active!=='boolean'||!Number.isSafeInteger(r.adults)||r.adults<0||r.adults>20000||!Number.isSafeInteger(r.buildings)||r.buildings<0||r.buildings>20000||!num(r.loss)||r.loss<0||r.loss>1)fail("!obj(r)||typeof r.active!=='boolean'||!Number.isSafeInteger(r.adults)||r.adults<…");}
  if(s.raidCampaign)for(const key of ['people','sites']){const ids=s.raidCampaign[key];if(ids!==undefined&&(!Array.isArray(ids)||ids.length>20000||new Set(ids).size!==ids.length||ids.some((id:unknown)=>!Number.isSafeInteger(id)||Number(id)<1)))fail("ids!==undefined&&(!Array.isArray(ids)||ids.length>20000||new Set(ids).size!==ids…");}
  if(s.scoutTimer!==undefined&&(!num(s.scoutTimer)||s.scoutTimer<0||s.scoutTimer>1000))fail("s.scoutTimer!==undefined&&(!num(s.scoutTimer)||s.scoutTimer<0||s.scoutTimer>1000…");
  if(s.trails!==undefined) {
    if(!Array.isArray(s.trails)||s.trails.length>8192)fail("!Array.isArray(s.trails)||s.trails.length>8192");const cells=new Set();
    for(const t of s.trails){if(!obj(t)||!Number.isSafeInteger(t.cell)||t.cell<0||t.cell>=65536||cells.has(t.cell)||
      !num(t.wear)||t.wear<0||t.wear>1||!num(t.last)||t.last<0||t.last>s.time||!num(t.angle)||Math.abs(t.angle)>Math.PI)fail("!obj(t)||!Number.isSafeInteger(t.cell)||t.cell<0||t.cell>=65536||cells.has(t.cel…");
      for(const key of ["x","z"])if(t[key]!==undefined&&(!num(t[key])||Math.abs(t[key])>HALF))fail("t[key]!==undefined&&(!num(t[key])||Math.abs(t[key])>HALF)");
      cells.add(t.cell);}
  }
  if(s.rivalKnowledge!==undefined){
    if(!Array.isArray(s.rivalKnowledge)||s.rivalKnowledge.length>s.tribes.length-2)fail("!Array.isArray(s.rivalKnowledge)||s.rivalKnowledge.length>s.tribes.length-2");const teams=new Set();
    for(const m of s.rivalKnowledge){if(!obj(m)||!rivalTeam(m.team)||teams.has(m.team)||!Array.isArray(m.cells)||m.cells.length>1024||
      new Set(m.cells).size!==m.cells.length||m.cells.some((c:unknown)=>!Number.isSafeInteger(c)||Number(c)<0||Number(c)>=1024))fail("!obj(m)||!rivalTeam(m.team)||teams.has(m.team)||!Array.isArray(m.cells)||m.cells…");teams.add(m.team);}
  }
  if(s.boats!==undefined){
    // This list retains lost hulls. The production limit applies only to living hulls per people.
    if(!Array.isArray(s.boats)||s.boats.length>MAX_STATE_ARRAY)fail("Invalid boat record list");const ids=new Set();
    for(const b of s.boats){if(!obj(b)||!Number.isSafeInteger(b.id)||b.id<1||b.id>=s.nextId||ids.has(b.id)||!Number.isSafeInteger(b.team)||b.team<0||b.team>=s.tribes.length||!Number.isSafeInteger(b.dock)||b.dock<1||!num(b.x)||!num(b.z)||Math.abs(b.x)>HALF||Math.abs(b.z)>HALF||!num(b.y)||!num(b.facing)||!num(b.hp)||b.hp<0||!validBoatClassState(b)||b.captain!==undefined&&(!Number.isSafeInteger(b.captain)||b.captain<1))fail("!obj(b)||!Number.isSafeInteger(b.id)||b.id<1||b.id>=s.nextId||ids.has(b.id)||!Nu…");if(b.exploration!==undefined){const e=b.exploration;if(!obj(e)||!num(e.originX)||!num(e.originZ)||Math.abs(e.originX)>HALF||Math.abs(e.originZ)>HALF||!num(e.nextReviewAt)||e.nextReviewAt<0||typeof e.returning!=='boolean'||e.reason!==undefined&&!['surveyed','blocked','hungry','danger','recall'].includes(e.reason)||e.landOnReturn!==undefined&&e.landOnReturn!==true)fail("!obj(e)||!num(e.originX)||!num(e.originZ)||Math.abs(e.originX)>HALF||Math.abs(e.…");}ids.add(b.id);}
  }
  if(s.visitorTimer!==undefined&&(!num(s.visitorTimer)||s.visitorTimer<0||s.visitorTimer>1000))fail("s.visitorTimer!==undefined&&(!num(s.visitorTimer)||s.visitorTimer<0||s.visitorTi…");
  if(s.worldgenVersion!==undefined&&!wgAtLeast(s.worldgenVersion,1))fail("s.worldgenVersion!==undefined&&!wgAtLeast(s.worldgenVersion,1)");
  if(s.cultivationVersion!==undefined&&s.cultivationVersion!==1)fail("s.cultivationVersion!==undefined&&s.cultivationVersion!==1");
  const cropAmounts=(value:unknown,max:number)=>{
    if(!obj(value))fail("!obj(value)");
    for(const [kind,amount] of Object.entries(value))
      if(!CROPS.includes(kind as any)||!num(amount)||amount<0||amount>max)fail("!CROPS.includes(kind as any)||!num(amount)||amount<0||amount>max");
  };
  const maxAge = lastWorldAge(s); // ladder E worlds reach the Industrial Age (6)
  if (s.discoveries !== undefined) {
    if (!Array.isArray(s.discoveries) || s.discoveries.length > DISCOVERIES.length) fail("!Array.isArray(s.discoveries) || s.discoveries.length > DISCOVERIES.length");
    const seen = new Set();
    for (const h of s.discoveries) {
      if (!obj(h) || !DISCOVERIES.some(d => d.id === h.id) || seen.has(h.id) ||
          !Number.isInteger(h.age) || h.age < 0 || h.age > maxAge ||
          !num(h.time) || h.time < 0 || h.time > s.time) fail("!obj(h) || !DISCOVERIES.some(d => d.id === h.id) || seen.has(h.id) || !Number.is…");
      seen.add(h.id);
    }
  }
  if (s.traditions !== undefined) {
    if (!Array.isArray(s.traditions) || s.traditions.length > TRADITIONS.length) fail("!Array.isArray(s.traditions) || s.traditions.length > TRADITIONS.length");
    const kinds = new Set(), ages = new Set();
    for (const t of s.traditions) {
      if (!obj(t) || !Number.isInteger(t.age) || t.age < 0 || t.age > maxAge ||
          !TRADITIONS.some(d => d.id === t.kind) || kinds.has(t.kind) || ages.has(t.age)) fail("!obj(t) || !Number.isInteger(t.age) || t.age < 0 || t.age > 5 || !TRADITIONS.som…");
      kinds.add(t.kind); ages.add(t.age);
    }
    const points = (s.discoveries || []).reduce((n: number, h: {id:string}) => n + (DISCOVERIES.find(d => d.id === h.id)?.points || 0), 0);
    if (s.traditions.length * TRADITION_COST > points) fail("s.traditions.length * TRADITION_COST > points");
  }
  if (!Number.isInteger(s.seed) || !Number.isInteger(s.nextId) || s.nextId < 1 || s.time < 0)
    fail("!Number.isInteger(s.seed) || !Number.isInteger(s.nextId) || s.nextId < 1 || s.ti…");
  if (
    !["clear", "mist", "rain", "storm", "frost", "golden", "flood", "drought"].includes(
      s.weather,
    ) ||
    !validLosses(s.villageLosses)||![null, "win", "lose"].includes(s.ended)
  )
    fail("![clear, mist, rain, storm, frost, golden, flood, drought].inclu…");
  if (
    !["none", "herd"].includes(s.event) ||
    !["food", "wood", "stone", "copper", "iron"].includes(s.richRes)
  )
    fail("![none, herd].includes(s.event) || ![food, wood, stone, copper, iro…");
  if (
    s.agePicks.some((p: unknown) => p !== "econ" && p !== "army") ||
    s.tribes.length < 4 ||
    s.tribes.length > ARRIVAL_RULES.handCap
  )
    fail("s.agePicks.some((p: unknown) => p !== econ && p !== army) || s.tribes.length…");
  for (const [i, t] of s.tribes.entries()) {
    if (!obj(t) || t.id !== i || typeof t.name !== "string") fail("!obj(t) || t.id !== i || typeof t.name !== string");
    const terms=['whitePeace','tribute','forcedLabor','puppet','annexation'];
    if(t.peaceTerm!==undefined&&!terms.includes(t.peaceTerm))fail("t.peaceTerm!==undefined&&!terms.includes(t.peaceTerm)");
    if(t.nextPeaceOffer!==undefined&&(!num(t.nextPeaceOffer)||t.nextPeaceOffer<0))fail("t.nextPeaceOffer!==undefined&&(!num(t.nextPeaceOffer)||t.nextPeaceOffer<0)");
    if(t.peaceOffer!==undefined){const p=t.peaceOffer;if(!obj(p)||p.from!==t.id||!terms.includes(p.term)||!num(p.expires)||p.expires<0)fail("!obj(p)||p.from!==t.id||!terms.includes(p.term)||!num(p.expires)||p.expires<0");}
    if(t.tribute!==undefined){const c=t.tribute;if(!obj(c)||c.to===undefined&&!['tribute','puppet'].includes(t.peaceTerm)||c.to!==undefined&&(!Number.isInteger(c.to)||!s.tribes[c.to]||c.to===t.id)||c.every!==undefined&&(!num(c.every)||c.every<=0)||!num(c.amount)||c.amount<=0||c.amount>20||!Number.isInteger(c.remaining)||c.remaining< -1||c.remaining>6||!num(c.next)||c.next<0||!num(c.owed)||c.owed<0||!num(c.paid)||c.paid<0)fail("!obj(c)||!['tribute','puppet'].includes(t.peaceTerm)||!num(c.amount)||c.amount<=…");}
    numbers(t, [
      "food",
      "wood",
      "stone",
      "copper",
      "iron",
      "age",
      "aggro",
      "expand",
      "tech",
      "lastRaid",
      "thinkT",
      "tradeCd",
      "tension",
      "tensionBand",
      "spears",
      "bows",
      "blades",
      "fallenT",
    ]);
    if(t.stoneStage!==undefined&&![0,1,2,3].includes(t.stoneStage))fail("Invalid Stone Age stage");
    if (!Number.isInteger(t.age) || t.age < 0 || t.age > maxAge) fail("!Number.isInteger(t.age) || t.age < 0 || t.age > 5");
    if(!validFoodExperience(t.foodExperience,s.time))fail("!validFoodExperience(t.foodExperience,s.time)");
    if(t.foodLots!==undefined){
      if(!obj(t.foodLots))fail("!obj(t.foodLots)");
      for(const [kind,amount] of Object.entries(t.foodLots))
        if(!FOOD_KINDS.includes(kind as any)||!num(amount)||amount<0||amount>1e12)fail("!FOOD_KINDS.includes(kind as any)||!num(amount)||amount<0||amount>1e12");
    }
    if(t.seeds!==undefined&&(!num(t.seeds)||t.seeds<0||t.seeds>1e12))fail("t.seeds!==undefined&&(!num(t.seeds)||t.seeds<0||t.seeds>1e12)");
    if(t.cropSamples!==undefined)cropAmounts(t.cropSamples,1e12);
    if(t.ironMetallurgyVersion!==undefined&&t.ironMetallurgyVersion!==1)fail("t.ironMetallurgyVersion!==undefined&&t.ironMetallurgyVersion!==1");
    if(t.copperExperiment!==undefined&&typeof t.copperExperiment!=="boolean")fail("t.copperExperiment!==undefined&&typeof t.copperExperiment!==boolean");
    if(t.cultivated!==undefined&&(!Array.isArray(t.cultivated)||t.cultivated.length>3||new Set(t.cultivated).size!==t.cultivated.length||t.cultivated.some((k:unknown)=>!CROPS.includes(k as any))))fail("t.cultivated!==undefined&&(!Array.isArray(t.cultivated)||t.cultivated.length>3||…");
    const inheritedActors=new Set((t.inheritedCropTrials||[]).flatMap((q:any)=>q.actorIds||[]));
    if(s.units.filter((u:any)=>u.team===i&&u.hp>0&&u.studyCrop&&!inheritedActors.has(u.id)).length>CROP_TRIAL_RULES.maximumPeople)fail("s.units.filter((u:any)=>u.team===i&&u.hp>0&&u.studyCrop&&!inheritedActors.has(u.…");
    if(t.cropTrial!==undefined){const p=t.cropTrial;if(!obj(p)||!CROPS.includes(p.kind)||!num(p.progress)||!num(p.duration)||p.duration<10||p.duration>360||p.progress<0||p.progress>p.duration||p.anchor!==undefined&&!validCropTrialAnchor(s,p.anchor))fail("!obj(p)||!CROPS.includes(p.kind)||!num(p.progress)||!num(p.duration)||p.duration…");}
    if(rivalTeam(i)&&["Dunmere","Saltborn","Greyhaven","Mossfall","Redcliff","Ashfen","Harrow","Kest"].includes(t.name)) {
      t.name=prehistoricName(s.seed,i*977);t.short=t.name;
    }
  }
  const validateOffers=(offers:unknown)=>{
    if(!Array.isArray(offers)||offers.length>20)fail("!Array.isArray(offers)||offers.length>20");
    for(const d of offers)if(!obj(d)||!["food","wood","stone","copper","iron"].includes(d.give)||
      !["food","wood","stone","copper","iron"].includes(d.get)||d.give===d.get||
      !Number.isSafeInteger(d.giveAmt)||d.giveAmt<1||d.giveAmt>100||!Number.isSafeInteger(d.getAmt)||d.getAmt<1||d.getAmt>200)fail("!obj(d)||![food,wood,stone,copper,iron].includes(d.give)|| ![food,w…");
  };
  if(s.rivalTradeRefusals!==undefined){
    if(!Array.isArray(s.rivalTradeRefusals)||s.rivalTradeRefusals.length>128)fail("!Array.isArray(s.rivalTradeRefusals)||s.rivalTradeRefusals.length>128");
    for(const r of s.rivalTradeRefusals)if(!obj(r)||!rivalTeam(r.team)||!rivalTeam(r.partner)||r.team===r.partner||
      !['food','wood','stone','copper','iron'].includes(r.wanted)||!['food','wood','stone','copper','iron'].includes(r.offered)||r.wanted===r.offered||
      !num(r.time)||r.time<0||r.time>s.time)fail("!obj(r)||!rivalTeam(r.team)||!rivalTeam(r.partner)||r.team===r.partner|| !['food…");
  }
  if(s.tradeReports!==undefined){
    if(!Array.isArray(s.tradeReports)||s.tradeReports.length>s.tribes.length-2)fail("!Array.isArray(s.tradeReports)||s.tradeReports.length>s.tribes.length-2");
    const teams=new Set();for(const r of s.tradeReports){
      if(!obj(r)||!rivalTeam(r.team)||teams.has(r.team)||!num(r.time)||r.time<0||r.time>s.time)fail("!obj(r)||!rivalTeam(r.team)||teams.has(r.team)||!num(r.time)||r.time<0||r.time>s…");
      teams.add(r.team);validateOffers(r.offers);
      if(r.observation!==undefined){
        const o=r.observation;
        if(!obj(o)||!Number.isSafeInteger(o.populationLow)||o.populationLow<0||!Number.isSafeInteger(o.populationHigh)||o.populationHigh<o.populationLow||o.populationHigh>100000||!Number.isSafeInteger(o.buildings)||o.buildings<0||o.buildings>100000||!obj(o.stocks))fail("!obj(o)||!Number.isSafeInteger(o.populationLow)||o.populationLow<0||!Number.isSa…");
        for(const [kind,level] of Object.entries(o.stocks))if(!["food","wood","stone","copper","iron"].includes(kind)||!["scarce","adequate","plentiful"].includes(level as string))fail("![food,wood,stone,copper,iron].includes(kind)||![scarce,adequate,…");
      }
    }
  }
  if (s.slopeModel !== undefined && s.slopeModel !== "graded") fail("s.slopeModel !== undefined && s.slopeModel !== graded");
  if (s.terrainModel !== undefined && ((s.terrainModel !== "v2" && s.terrainModel !== "v3") || s.slopeModel !== "graded")) fail("s.terrainModel !== undefined && ((s.terrainModel !== v2 && s.terrainModel !== …");
  if (s.growthPolicy !== undefined && !["stable", "welcome", "eager", "open"].includes(s.growthPolicy)) fail("s.growthPolicy !== undefined && ![stable, welcome, eager].includes(s.growt…");
  for(const k of ['civilUnrestSince','lastCivilClashAt'] as const)if(s[k]!==undefined&&(!num(s[k])||s[k]<0||s[k]>s.time))fail("Invalid civil unrest date");
  if(s.lastDomesticDepartureReview!==undefined&&(!Number.isSafeInteger(s.lastDomesticDepartureReview)||s.lastDomesticDepartureReview<0||s.lastDomesticDepartureReview>Math.floor(s.time/240)))fail('Invalid departure review');
  if(s.starvationAlarm!==undefined&&typeof s.starvationAlarm!=='boolean')fail("Invalid starvation alarm setting");
  if (s.laborPolicy !== undefined && !["balanced", "food", "build", "wood", "stone", "hunt", "explore", "trade"].includes(s.laborPolicy)) fail("s.laborPolicy !== undefined && ![balanced, food, build, wood, stone, …");
  if (s.conflict !== undefined && !["quiet", "balanced", "dangerous"].includes(s.conflict)) fail("s.conflict !== undefined && ![quiet, balanced, dangerous].includes(s.confl…");
  for(const list of [s.trees,s.forage,s.fish,s.stones,s.copper,s.iron])for(const n of list)if(n.pressure!==undefined&&(!num(n.pressure)||n.pressure<0||n.pressure>1))fail("n.pressure!==undefined&&(!num(n.pressure)||n.pressure<0||n.pressure>1)");
  for (const t of s.tribes) {
    if(!validHaulageTribe(t))fail("!validHaulageTribe(t)");
    if(t.lastSettlement!==undefined&&(!num(t.lastSettlement)||t.lastSettlement<0||t.lastSettlement>s.time))fail("t.lastSettlement!==undefined&&(!num(t.lastSettlement)||t.lastSettlement<0||t.las…");
    if (t.trust !== undefined && (!num(t.trust) || t.trust < 0 || t.trust > 1)) fail("t.trust !== undefined && (!num(t.trust) || t.trust < 0 || t.trust > 1)");
    if (t.recoveryUntil !== undefined && !num(t.recoveryUntil)) fail("t.recoveryUntil !== undefined && !num(t.recoveryUntil)");
    if (t.compactUntil !== undefined && !num(t.compactUntil)) fail("t.compactUntil !== undefined && !num(t.compactUntil)");
  }
  const refs = new Map<string, Entity>();
  const add = (e: any, kind?: string) => {
    if (!obj(e)) fail("!obj(e)");
    numbers(e, ["id", "x", "y", "z"]);
    if (
      !Number.isInteger(e.id) ||
      Math.abs(e.x) > Math.max(1000,HALF+40) ||
      Math.abs(e.z) > Math.max(1000,HALF+40) ||
      (kind && e.kind !== kind)
    )
      fail("!Number.isInteger(e.id) || Math.abs(e.x) > Math.max(1000,HALF+40) || Math.abs(e.…");
    const k = key(e as Entity)!;
    if (refs.has(k)) fail("refs.has(k)");
    refs.set(k, e as Entity);
  };
  for (const u of s.units) {
    add(u, "unit");
    if(u.name!==undefined&&(typeof u.name!=="string"||u.name.length>80))fail("u.name!==undefined&&(typeof u.name!==string||u.name.length>80)");
    if (u.maturesAt !== undefined && (!num(u.maturesAt) || u.maturesAt < 0)) fail("u.maturesAt !== undefined && (!num(u.maturesAt) || u.maturesAt < 0)");
    if (u.emergency !== undefined) {
      if (
        !obj(u.emergency) ||
        !num(u.emergency.until) ||
        typeof u.emergency.autoArmed !== "boolean" ||
        (u.emergency.defending !== undefined && typeof u.emergency.defending !== "boolean") ||
        (u.emergency.rush !== undefined && typeof u.emergency.rush !== "boolean") ||
        (u.emergency.rallyHall!==undefined&&(!Number.isSafeInteger(u.emergency.rallyHall)||u.emergency.rallyHall<1)) ||
        (u.emergency.horn!==undefined&&(!obj(u.emergency.horn)||!num(u.emergency.horn.x)||!num(u.emergency.horn.z)||Math.abs(u.emergency.horn.x)>HALF||Math.abs(u.emergency.horn.z)>HALF||u.emergency.horn.fetch!==undefined&&u.emergency.horn.fetch!==true)) ||
        typeof u.emergency.jobLock !== "boolean" ||
        ![null, "food", "wood", "stone", "copper", "iron"].includes(u.emergency.job)
      )
        fail("!obj(u.emergency) || !num(u.emergency.until) || typeof u.emergency.autoArmed !==…");
    }
    if (u.lame !== undefined && u.lame !== 'leg' && u.lame !== 'hand') delete u.lame;
    if (u.sickUntil !== undefined && !num(u.sickUntil)) fail("u.sickUntil !== undefined && !num(u.sickUntil)");
    if (u.pregnantUntil !== undefined && !num(u.pregnantUntil)) fail("u.pregnantUntil !== undefined && !num(u.pregnantUntil)");
    if(u.escortId!==undefined&&(!Number.isSafeInteger(u.escortId)||u.escortId<1||u.escortId===u.id))fail("u.escortId!==undefined&&(!Number.isSafeInteger(u.escortId)||u.escortId<1||u.esco…");
    if(u.caravanArmed===true&&!["worker","spearman","archer","swordsman"].includes(u.type))delete u.caravanArmed; // a guard who was given a gun since: the loan is over, the man stays
    if(u.caravanArmed!==undefined&&(typeof u.caravanArmed!=="boolean"||(u.caravanArmed&&(!u.militia||!["spearman","archer","swordsman"].includes(u.type)))))fail("u.caravanArmed!==undefined&&(typeof u.caravanArmed!==boolean||(u.caravanArmed&…");
    if(u.buildOrder!==undefined&&(!Number.isSafeInteger(u.buildOrder)||u.buildOrder<1))fail("u.buildOrder!==undefined&&(!Number.isSafeInteger(u.buildOrder)||u.buildOrder<1)");
    if(u.constructionQueue!==undefined&&u.team!==0)delete u.constructionQueue; // someone who changed sides leaves the player's building list behind; it refused whole villages
    if(u.constructionQueue!==undefined){const q=u.constructionQueue;if(!obj(q)||u.team!==0||!Array.isArray(q.sites)||q.sites.length<1||q.sites.length>64||new Set(q.sites).size!==q.sites.length||q.sites.some((id:unknown)=>!Number.isSafeInteger(id)||Number(id)<1)||q.paused!==undefined&&q.paused!==true||Object.keys(q).some(k=>!['sites','paused'].includes(k)))fail("!obj(q)||u.team!==0||!Array.isArray(q.sites)||q.sites.length<1||q.sites.length>6…");}
    if(u.standingGuard!==undefined&&u.standingGuard!==true)delete u.standingGuard;
    if(u.wildlifeStandDown!==true||!u.autoDefenseHunt||!u.militia)delete u.wildlifeStandDown;
    if(u.profession!==undefined&&!['farming','herding','hunting','fishing','foraging','woodcutting','mining','building','hauling','pottery','weaving','smithing','tanning','toolmaking','cooking','healing','sailing','trading','leading','fighting','shipwright','riding'].includes(u.profession))fail('Unknown profession');
    if (u.workCheckAt !== undefined && !num(u.workCheckAt)) fail("u.workCheckAt !== undefined && !num(u.workCheckAt)");
    if (u.retryWorkAt !== undefined && !num(u.retryWorkAt)) fail("u.retryWorkAt !== undefined && !num(u.retryWorkAt)");
    if (u.blockedTask !== undefined && !num(u.blockedTask)) fail("u.blockedTask !== undefined && !num(u.blockedTask)");
    if (!(u.type in UNITS) || !Number.isInteger(u.team) || !s.tribes[u.team]) fail("!(u.type in UNITS) || !Number.isInteger(u.team) || !s.tribes[u.team]");
    numbers(u, [
      "hp",
      "maxHp",
      "speed",
      "range",
      "dmg",
      "rof",
      "cd",
      "r",
      "vx",
      "vz",
      "facing",
      "tx",
      "tz",
      "gatherT",
      "carry",
      "wanderT",
      "aggroT",
      "stride",
      "tradeTeam",
      "ageT",
      "stuckT",
      "pillage",
      "stature",
      "tint",
    ]);
    if (!UNIT_ORDERS.includes(u.order))
      fail("![ idle, move, gather, return, attack, attackmove, hold, trade, …");
    if(u.manualDressWeather!==undefined&&!["cold","mild","hot"].includes(u.manualDressWeather))fail("Invalid clothing preference");
    for (const f of ["node", "target"]) if (u[f] !== null && typeof u[f] !== "string") fail("u[f] !== null && typeof u[f] !== string");
    if(!validTownResourceDelivery(u.townResourceDelivery,s.time))fail("Invalid town material delivery");
    if(u.armorRequested!==undefined&&u.armorRequested!==true||u.armorCollectId!==undefined&&(!u.armorRequested||!Number.isSafeInteger(u.armorCollectId)||u.armorCollectId<1||u.armorCollectId>=s.nextId))fail("Invalid armor request");
    if(u.demographyDeathRecorded!==undefined&&u.demographyDeathRecorded!==true){if(strict)fail("Invalid demographic death witness");delete u.demographyDeathRecorded;}
    if(u.recruitingAt!==undefined&&(!Number.isSafeInteger(u.recruitingAt)||u.recruitingAt<1||u.recruitingAt>=s.nextId))fail("Invalid recruitment site");
    if(u.homeHall!==undefined&&(!Number.isSafeInteger(u.homeHall)||u.homeHall<1))fail("u.homeHall!==undefined&&(!Number.isSafeInteger(u.homeHall)||u.homeHall<1)");
    if(u.parents!==undefined&&(!Array.isArray(u.parents)||u.parents.length>2||new Set(u.parents).size!==u.parents.length||u.parents.some((id:unknown)=>!Number.isSafeInteger(id)||Number(id)<1||id===u.id)))fail("u.parents!==undefined&&(!Array.isArray(u.parents)||u.parents.length>2||new Set(u…");
    if(u.foundingJourney!==undefined){const m=u.foundingJourney;if(!obj(m)||!num(m.x)||!num(m.z)||Math.abs(m.x)>HALF||Math.abs(m.z)>HALF||typeof m.leader!=="boolean"||(m.timber!==undefined&&(!Number.isSafeInteger(m.timber)||m.timber<20||m.timber>100000))||(m.rations!==undefined&&(!num(m.rations)||m.rations<0||m.rations>48)))fail("!obj(m)||!num(m.x)||!num(m.z)||Math.abs(m.x)>HALF||Math.abs(m.z)>HALF||typeof m.…");}
    if(u.bloodPrice!==undefined){const m=u.bloodPrice;if(!obj(m)||!Number.isSafeInteger(m.to)||m.to<0||(m.to===0?!(u.team!==0&&Number.isSafeInteger(m.from)&&(m.from as number)>=1):u.team!==0||m.from!==undefined)||!['going','home'].includes(m.phase)||!obj(m.lots)||Object.entries(m.lots).some(([k,v])=>typeof k!=='string'||!num(v as number)||(v as number)<0||(v as number)>500))fail("!obj(m)||!Number.isSafeInteger(m.to)||m.to<0||(m.to===0?!(u.team!==0&&Number.isS…");}
    if(u.refugee!==undefined){const m=u.refugee;if(!obj(m)||!Number.isSafeInteger(m.home)||m.home<1||!['walking','waiting','home'].includes(m.phase)||!Number.isFinite(m.year))fail("!obj(m)||!Number.isSafeInteger(m.home)||m.home<1||!['walking','waiting','home'].…");}
    if(u.fatigue!==undefined&&(!num(u.fatigue)||u.fatigue<0||u.fatigue>1))fail("u.fatigue!==undefined&&(!num(u.fatigue)||u.fatigue<0||u.fatigue>1)");
    if(u.resting!==undefined&&typeof u.resting!=="boolean")fail("u.resting!==undefined&&typeof u.resting!==boolean");
    if(u.huntTrail!==undefined){const h=u.huntTrail;if(!obj(h)||!Number.isSafeInteger(h.animal)||h.animal<1||h.animal>=s.nextId||![h.x,h.z,h.seenAt,h.expiresAt].every(num)||Math.abs(h.x)>HALF+40||Math.abs(h.z)>HALF+40||h.seenAt<0||h.seenAt>s.time||h.expiresAt<h.seenAt||h.expiresAt>h.seenAt+HUNTING_TRACKING_RULES.memorySeconds+.001||(h.searchStartedAt!==undefined&&(!num(h.searchStartedAt)||h.searchStartedAt<h.seenAt||h.searchStartedAt>s.time)))fail("!obj(h)||!Number.isSafeInteger(h.animal)||h.animal<1||h.animal>=s.nextId||![h.x,…");}
    if(!validHomeDwelling(u.homeDwelling))fail("Invalid home dwelling");
    if(u.shelterId!==undefined&&(!Number.isSafeInteger(u.shelterId)||u.shelterId<1))fail("u.shelterId!==undefined&&(!Number.isSafeInteger(u.shelterId)||u.shelterId<1)");
    if(!validCarriedFood(u))fail("!validCarriedFood(u)");
    if(u.carryFood!==undefined&&!FOOD_KINDS.includes(u.carryFood))fail("u.carryFood!==undefined&&!FOOD_KINDS.includes(u.carryFood)");
    if(u.seedSamples!==undefined)cropAmounts(u.seedSamples,100);
    if(u.combatXP!==undefined&&(!num(u.combatXP)||u.combatXP<0||u.combatXP>150))fail("u.combatXP!==undefined&&(!num(u.combatXP)||u.combatXP<0||u.combatXP>150)");
    if(u.tributeJourney!==undefined){const m=u.tributeJourney;if(!obj(m)||!rivalTeam(u.team)&&s.tribes[u.team]?.tribute?.to===undefined&&m.phase!=='return'||!['pickup','deliver','return'].includes(m.phase)||!num(m.amount)||m.amount<0||m.amount>20||(m.phase==='deliver'&&(u.carryType!=='wood'||u.carry<m.amount)))fail("!obj(m)||!rivalTeam(u.team)||!['pickup','deliver','return'].includes(m.phase)||!…");}
    if(u.husbandryWork!==undefined){const w=u.husbandryWork;if(!obj(w)||(w.harvest!==undefined&&(w.action!=='care'||!['shear','slaughter'].includes(w.harvest)||w.animal===undefined||!['pen','deliver'].includes(w.phase)))||(w.stable!==undefined&&(!Number.isSafeInteger(w.stable)||w.stable<1||w.stable>=s.nextId||w.action!=='pack'||s.buildings.some((b:any)=>b.id===w.stable&&b.type!=='stables')))||!Number.isSafeInteger(w.pen)||w.pen<1||!num(w.progress)||w.progress<0||w.progress>1e8||!["care","slaughter","pack","shear"].includes(w.action)||!["pen","fetch","feed","deliver","waterFetch","waterDeliver","waterReturn","beddingFetch","beddingDeliver","beddingLay","beddingReturn"].includes(w.phase)||(w.animal!==undefined&&(!Number.isSafeInteger(w.animal)||w.animal<1))||(w.paused!==undefined&&typeof w.paused!=="boolean"))fail("!obj(w)||(w.stable!==undefined&&(!Number.isSafeInteger(w.stable)||w.stable<1||w.…");}
    if(u.tamingWork!==undefined){const w=u.tamingWork;if(w?.penGateReached!==undefined&&(w.pen===undefined||typeof w.penGateReached!=='boolean'))fail("w?.penGateReached!==undefined&&(w.pen===undefined||typeof w.penGateReached!=='bo…");if(!obj(w)||(w.pen!==undefined&&(!Number.isSafeInteger(w.pen)||w.pen<1))||!Number.isSafeInteger(w.animal)||w.animal<1||!num(w.progress)||w.progress<0||w.progress>(w.pen!==undefined?herdRules(w.trial?.species??s.wildlife.find((a:any)=>a.id===w.animal)?.species??s.livestock?.find((a:any)=>a.id===w.animal)?.species??'ox').tamingSeconds:60)||(w.paused!==undefined&&typeof w.paused!=='boolean')||u.haulage!==undefined&&!(w.pen!==undefined&&['sled','cart','pack'].includes(u.haulage)))fail("!obj(w)||(w.pen!==undefined&&(!Number.isSafeInteger(w.pen)||w.pen<1))||!Number.i…");}
    if(u.caravanRoute!==undefined&&(!Number.isSafeInteger(u.caravanRoute)||!s.routes.some((r:any)=>r.id===u.caravanRoute&&r.caravan)))fail("u.caravanRoute!==undefined&&(!Number.isSafeInteger(u.caravanRoute)||!s.routes.so…");
    if(u.boat!==undefined){
      const ride=u.boat,b=s.boats?.find((b:any)=>b.id===ride.id);
      if(!obj(ride)||!b||b.team!==u.team||u.haulage!=='canoe'||!['boarding','aboard','landing'].includes(ride.phase)||ride.phase==='landing'&&(!num(ride.x)||!num(ride.z)||Math.abs(ride.x)>HALF||Math.abs(ride.z)>HALF))fail("!obj(ride)||!b||b.team!==u.team||u.haulage!=='canoe'||!['boarding','aboard','lan…");
    }
    if(!validHaulageUnit(u)||!validFarmToolUnit(u))fail("!validHaulageUnit(u)||!validFarmToolUnit(u)");
    if(!strict)migrateLegacyAxeWear(u);
    if(!validWorkToolsUnit(u))fail("!validWorkToolsUnit(u)");
    if(u.fullWeaponKit!==undefined&&(u.fullWeaponKit!==true||!u.militia||!['spearman','swordsman','archer'].includes(u.type)))fail('Invalid personal weapons');
    if(u.bladeMaterial!==undefined&&!['bronzeBlade','ironBlade','steelBlade'].includes(u.bladeMaterial))fail('Invalid equipped blade material');
    if(u.nextManualJob!==undefined&&!["food","wood","stone","copper","iron","hold","hunt","drill","rest","auto"].includes(u.nextManualJob))fail("Invalid queued manual order");
    if(u.frontierArrival!==undefined){const a=u.frontierArrival;if(!obj(a)||u.team!==3||typeof a.sea!=='boolean'||!['approach','raid','depart','gone'].includes(a.phase)||!obj(a.origin)||!obj(a.landing)||![a.origin.x,a.origin.z,a.landing.x,a.landing.z].every(v=>num(v)&&Math.abs(v)<=HALF))fail("invalid frontier arrival");}
    if(u.seaRaid!==undefined){const r=u.seaRaid;if(!obj(r)||u.team!==3||!["raid","retreat"].includes(r.phase))fail("!obj(r)||u.team!==3||![raid,retreat].includes(r.phase)");numbers(r,["x","z","goalX","goalZ","thinkAt","departAt"]);if([r.x,r.z,r.goalX,r.goalZ].some(v=>Math.abs(v)>HALF)||r.thinkAt<0||r.departAt<0)fail("[r.x,r.z,r.goalX,r.goalZ].some(v=>Math.abs(v)>HALF)||r.thinkAt<0||r.departAt<0");}
    if(u.craftingXP!==undefined&&(!num(u.craftingXP)||u.craftingXP<0||u.craftingXP>36000))fail("u.craftingXP!==undefined&&(!num(u.craftingXP)||u.craftingXP<0||u.craftingXP>3600…");
    if(!validCraftingPractice(u.craftingPractice))fail("!validCraftingPractice(u.craftingPractice)");
    if(u.draftPracticeSeconds!==undefined&&(!num(u.draftPracticeSeconds)||u.draftPracticeSeconds<0||u.draftPracticeSeconds>1e12))fail("u.draftPracticeSeconds!==undefined&&(!num(u.draftPracticeSeconds)||u.draftPracti…");
    if(u.packAnimal!==undefined){const a=u.packAnimal;if(u.haulage!=="pack"||!validPackAnimal(a,s.time,s)||a.id>=s.nextId||a.id===u.id||s.wildlife.some((c:any)=>c.id===a.id)||s.livestock?.some((c:any)=>c.id===a.id)||s.units.some((p:any)=>p!==u&&(p.id===a.id||p.packAnimal?.id===a.id))||s.buildings.some((b:any)=>b.id===a.id))fail("u.haulage!==pack||!validPackAnimal(a,s.time,s)||a.id>=s.nextId||a.id===u.id||s.w…");}
    if(u.copperStudy!==undefined){const p=u.copperStudy;if(!obj(p)||!Number.isSafeInteger(p.workplace)||p.workplace<1||!num(p.progress)||p.progress<0||p.progress>90||(p.paused!==undefined&&typeof p.paused!=="boolean"))fail("!obj(p)||!Number.isSafeInteger(p.workplace)||p.workplace<1||!num(p.progress)||p.…");}
    if(u.plantingWork!==undefined){const p=u.plantingWork;if(!obj(p)||!Number.isSafeInteger(p.treeId)||p.treeId<1||!num(p.progress)||p.progress<0||p.progress>12)fail("!obj(p)||!Number.isSafeInteger(p.treeId)||p.treeId<1||!num(p.progress)||p.progre…");}
    if(u.weaponWork!==undefined){const w=u.weaponWork;if(!obj(w)||!["spear","bow","blade","arrows","shield"].includes(w.kind)||w.material!==undefined&&!["hideShield","woodShield","bronzeShield"].includes(w.material)||!num(w.progress)||!num(w.duration)||w.duration<1||w.duration>180||w.progress<0||w.progress>w.duration||!Number.isSafeInteger(w.workplace)||w.workplace<1||(w.paused!==undefined&&typeof w.paused!=="boolean"))fail("!obj(w)||![spear,bow,blade].includes(w.kind)||!num(w.progress)||!num(w.dur…");}
    if(u.studyCrop!==undefined&&!CROPS.includes(u.studyCrop))fail("u.studyCrop!==undefined&&!CROPS.includes(u.studyCrop)");
    if(u.expedition!==undefined&&!validExpeditionProvisions(u.expedition,{time:s.time,worldHalf:HALF,teamCount:s.tribes.length,nextId:s.nextId}))fail("u.expedition!==undefined&&!validExpeditionProvisions(u.expedition,{time:s.time,w…");
    if(u.scout!==undefined&&(!obj(u.scout)||u.team===3&&!handedOver(s,u,'residentIds')||!Number.isSafeInteger(u.scout.legs)||u.scout.legs<0||u.scout.legs>1000||typeof u.scout.returning!=="boolean"||u.scout.preparing!==undefined&&u.scout.preparing!==true))fail("u.scout!==undefined&&(!obj(u.scout)||!rivalTeam(u.team)&&!handedOver(s,u,'reside…");
    if(u.scoutProvisions!==undefined&&(u.team===3&&!u.campTrip&&!handedOver(s,u,'residentIds')||!validScoutProvisions(u.scoutProvisions,s.time)))fail("u.scoutProvisions!==undefined&&(!rivalTeam(u.team)&&!handedOver(s,u,'residentIds…");
    if(u.visit?.quote!==undefined&&!validQuotedJourney(u))fail("Invalid carried deal");
    if(u.visit!==undefined&&(!obj(u.visit)||!(rivalTeam(u.team)||u.team===0&&u.visit.quote!==undefined)||!["outbound","waiting","return"].includes(u.visit.phase)||!num(u.visit.wait)||u.visit.wait<0||u.visit.wait>121))fail("u.visit!==undefined&&(!obj(u.visit)||!rivalTeam(u.team)||![outbound,waiting,…");
    if(u.visit?.team!==undefined&&(!rivalTeam(u.visit.team)||u.visit.team===u.team||!u.visit.quote&&!(u.visit.gift===true&&u.visit.wanted===undefined)&&!["food","wood","stone","copper","iron"].includes(u.visit.wanted)||u.visit.phase==="waiting"))fail("u.visit?.team!==undefined&&(!rivalTeam(u.visit.team)||u.visit.team===u.team||![…");
    if(u.visit?.gift!==undefined&&(u.visit.gift!==true||u.visit.team===undefined))fail("u.visit.gift");
    if(u.visit?.wanted!==undefined&&u.visit.team===undefined)fail("u.visit?.wanted!==undefined&&u.visit.team===undefined");
    if(u.visit?.loading!==undefined){const l=u.visit.loading;if(!obj(l)||Object.keys(l).some(k=>!['offered','amount','until'].includes(k))||u.visit.phase!=='outbound'||!['food','wood','stone','copper','iron'].includes(l.offered)||l.offered===u.visit.wanted||!Number.isInteger(l.amount)||l.amount<4||l.amount>512||!num(l.until)||l.until<0||l.until>s.time+180||u.carry!==0||u.carryType!==null||u.carryFoodLots!==undefined||u.settlementJourney?.owner!==(u.visit.team??0))fail("invalid unpaid rival visit loading intent");}

    if(!validTradeLoadingUnit(u))fail("!validTradeLoadingUnit(u)");
    if(u.foodRole!==undefined&&u.foodRole!==true)fail("u.foodRole!==undefined&&u.foodRole!==true");
    if(u.customOffer!==undefined&&typeof u.customOffer!=="boolean")fail("u.customOffer!==undefined&&typeof u.customOffer!==boolean");
    if(u.procurement!==undefined&&u.team!==0)delete u.procurement;
    if(u.procurement!==undefined&&(!obj(u.procurement)||!Number.isSafeInteger(u.procurement.minimum)||u.procurement.minimum<1||u.procurement.minimum>200||u.team!==0))fail("u.procurement!==undefined&&(!obj(u.procurement)||!Number.isSafeInteger(u.procure…");
    if(u.tradeReservation!==undefined){
      const r=u.tradeReservation;if(r?.foodLots!==undefined&&(r.kind!=="food"||!validFoodLots(r.foodLots,r.amount)))fail("r?.foodLots!==undefined&&(r.kind!==food||!validFoodLots(r.foodLots,r.amount))");
      if(!obj(r)||u.team!==0||!rivalTeam(r.team)||r.team!==u.tradeTeam||
        !["food","wood","stone","copper","iron"].includes(r.kind)||!Number.isSafeInteger(r.amount)||r.amount<1||r.amount>200||
        !u.trade||r.kind!==u.trade.get||r.amount!==u.trade.getAmt||u.customOffer||u.procurement)fail("!obj(r)||u.team!==0||!rivalTeam(r.team)||r.team!==u.tradeTeam|| ![food,wood,…");
    }
    if(u.hunger!==undefined&&(!num(u.hunger)||u.hunger<0||u.hunger>1200))fail("u.hunger!==undefined&&(!num(u.hunger)||u.hunger<0||u.hunger>1200)");
    if(u.exploreAfterDelivery!==undefined&&u.exploreAfterDelivery!==true)fail("u.exploreAfterDelivery!==undefined&&u.exploreAfterDelivery!==true");
    if(u.recalled!==undefined&&typeof u.recalled!=="boolean")fail("u.recalled!==undefined&&typeof u.recalled!==boolean");
    if(u.demobilizing!==undefined&&typeof u.demobilizing!=="boolean")fail("u.demobilizing!==undefined&&typeof u.demobilizing!==boolean");
    if(u.returnAfterCombat!==undefined&&typeof u.returnAfterCombat!=="boolean")fail("u.returnAfterCombat!==undefined&&typeof u.returnAfterCombat!==boolean");
    if(u.massRaidTarget!==undefined&&(!Number.isSafeInteger(u.massRaidTarget)||u.massRaidTarget<1))fail("u.massRaidTarget!==undefined&&(!Number.isSafeInteger(u.massRaidTarget)||u.massRa…");
    if(u.enslavedFrom!==undefined&&(!(rivalTeam(u.enslavedFrom)||u.enslavedFrom===0)||u.team===u.enslavedFrom||u.team===3))fail("u.enslavedFrom!==undefined&&(!rivalTeam(u.enslavedFrom)||u.team!==0)");
    if(u.originTribe!==undefined&&(!obj(u.originTribe)||typeof u.originTribe.name!=="string"||u.originTribe.name.length<1||u.originTribe.name.length>48||(u.originTribe.gen!==0&&u.originTribe.gen!==1)||u.originTribe.rebel!==undefined&&typeof u.originTribe.rebel!=="boolean"))fail("u.originTribe!==undefined&&(!obj(u.originTribe)||typeof u.originTribe.name!==st…");
    if(u.repatriating!==undefined&&(u.repatriating!==true||!rivalTeam(u.team)&&!handedOver(s,u,'residentIds')&&!(u.prisoner?.phase==='released'&&u.prisoner.rejoinedTeam===u.team&&u.prisoner.rejoinedHandoverId!==undefined)||u.enslavedFrom!==undefined))fail("u.repatriating!==undefined&&(u.repatriating!==true||!rivalTeam(u.team)&&!handedO…");
    if(u.captivityUnrest!==undefined&&(!num(u.captivityUnrest)||u.captivityUnrest<0||u.captivityUnrest>100||u.enslavedFrom===undefined))fail("u.captivityUnrest!==undefined&&(!num(u.captivityUnrest)||u.captivityUnrest<0||u.…");
    if(u.goatSearchPen!==undefined&&(!Number.isSafeInteger(u.goatSearchPen)||u.goatSearchPen<=0||u.goatSearchPen>=s.nextId))fail("u.goatSearchPen!==undefined&&(!Number.isSafeInteger(u.goatSearchPen)||u.goatSear…");
    if(u.searchJob!==undefined&&!["wood","food","hunt","stone"].includes(u.searchJob))fail("u.searchJob!==undefined&&![wood,food,hunt].includes(u.searchJob)");
    if(u.envoy!==undefined){
      const m=u.envoy;
      if(!obj(m))fail("Invalid envoy");
      if(m.treaty!==undefined||m.reply!==undefined||m.reason!==undefined){
        if(!validTreatyJourney(u)||!s.tribes[m.team])fail("Invalid treaty envoy");
      }else{
        if(m.term!==undefined&&!['whitePeace','tribute','forcedLabor','puppet','annexation'].includes(m.term))fail("m.term!==undefined&&!['whitePeace','tribute','forcedLabor','puppet','annexation'…");
        if(u.team!==0||!rivalTeam(m.team)||!["peace","trade","gift","compact"].includes(m.kind)||
          !["outbound","return"].includes(m.phase)||!num(m.talk)||m.talk<0)fail("!obj(m)||u.team!==0||!rivalTeam(m.team)||![peace,trade,gift,compact].inc…");
        if(m.report!==undefined){if(!obj(m.report)||!num(m.report.time)||m.report.time<0||m.report.time>s.time)fail("!obj(m.report)||!num(m.report.time)||m.report.time<0||m.report.time>s.time");validateOffers(m.report.offers);}
      }
    }
    if (u.homeCamp !== undefined && (!Number.isSafeInteger(u.homeCamp) || u.homeCamp < 1 || u.team !== 3)) fail("u.homeCamp !== undefined && (!Number.isSafeInteger(u.homeCamp) || u.homeCamp < 1…");
    if (u.stationOnArrival !== undefined && typeof u.stationOnArrival !== "boolean") fail("u.stationOnArrival !== undefined && typeof u.stationOnArrival !== boolean");
    if(u.emergency?.fieldId!==undefined&&(!Number.isSafeInteger(u.emergency.fieldId)||u.emergency.fieldId<1||u.emergency.fieldId>=s.nextId))fail("invalid interrupted defense field");
    if (u.emergency?.resume !== undefined) {
      const r = u.emergency.resume;
      if (!obj(r) || !["move", "hold", "explore", "trade"].includes(r.order) ||
          !num(r.tx) || !num(r.tz) || typeof r.station !== "boolean") fail("!obj(r) || ![move, hold, explore, trade].includes(r.order) || !num(r.tx)…");
    }
    if(u.playerTactical!==undefined&&!validPlayerTactical(u.playerTactical,HALF,s.nextId))fail("invalid player tactical order");
    if(!validBattleState(u,HALF))fail("invalid battle nerve or retreat");
    if(u.pursuit!==undefined){
      const c=u.pursuit;
      if(!obj(c)||!Number.isSafeInteger(c.foe)||c.foe<1||c.foe>=s.nextId||c.foe===u.id||
         !num(c.since)||c.since<0||c.since>s.time||!num(c.best)||c.best<0)fail("invalid pursuit");
      const w=c.was;
      if(w!==undefined&&(!obj(w)||!UNIT_ORDERS.includes(w.order)||!num(w.tx)||!num(w.tz)||
         w.stationOnArrival!==undefined&&typeof w.stationOnArrival!=='boolean'))fail("invalid pursuit return order");
    }
    if(!validCalledUp(u))fail("invalid call to arms");
    if(!validShield(u.shield)||!validQuiver(u)||!validPack(u)||!validFirearm(u.firearm))fail("invalid shield or quiver");
    if(!validSoldierLife(u,HALF))fail("invalid kept arms or drill");
    if(!validNightRaid(u))fail("invalid night raid");
    if(u.townGoal!==undefined&&!isTownGoal(u.townGoal))fail("invalid war goal");
    if (u.attackDestination != null) {
      if (!obj(u.attackDestination)) fail("!obj(u.attackDestination)");
      numbers(u.attackDestination, ["x", "z"]);
    }
  }
  for (const b of s.buildings) {
    add(b, "building");
    if(b.continuousMining!==undefined&&(b.type!=='quarry'||!Array.isArray(b.continuousMining)||b.continuousMining.length>16||b.continuousMining.some((k:string)=>!['stone','copper','iron'].includes(k)&&!isLodeKind(k))))fail("Invalid standing mine order");
    if(b.dismantled!==undefined&&(b.dismantled!==true||b.hp>0))fail("Invalid dismantled building");
    if(b.tier!==undefined&&!validSizeTier(b.type,b.tier))fail("b.tier invalid for building type");
    if(b.turn!==undefined&&![0,1,2,3].includes(b.turn))fail("b.turn invalid");
    if(b.site!==undefined&&(s.slopeModel!=='graded'||slopeClassOf(b.type)==='exempt'||!validSiteRecord(b.site)))fail("b.site!==undefined&&(s.slopeModel!=='graded'||slopeClassOf(b.type)==='exempt'||!…");
    if(b.excavationDepth!==undefined&&(b.type!=='trench'||!EXCAVATION_RULES.depths.includes(b.excavationDepth)))fail("b.excavationDepth!==undefined&&(b.type!=='trench'||!EXCAVATION_RULES.depths.incl…");
    if(b.excavationVolume!==undefined&&(b.type!=='trench'||!num(b.excavationVolume)||b.excavationVolume<0||b.excavationVolume>1e6))fail("b.excavationVolume!==undefined&&(b.type!=='trench'||!num(b.excavationVolume)||b.…");
    if(b.excavationWorkSeconds!==undefined&&(b.type!=='trench'||!num(b.excavationWorkSeconds)||b.excavationWorkSeconds<18||b.excavationWorkSeconds>1e8))fail("b.excavationWorkSeconds!==undefined&&(b.type!=='trench'||!num(b.excavationWorkSe…");
    if(b.gateOpen!==undefined&&typeof b.gateOpen!=="boolean")fail("b.gateOpen!==undefined&&typeof b.gateOpen!==boolean");
    if(b.gateMode!==undefined&&!["auto","open","closed"].includes(b.gateMode))fail("b.gateMode!==undefined&&![auto,open,closed].includes(b.gateMode)");
    if(b.gateFacing!==undefined&&!["north","east","south","west"].includes(b.gateFacing))fail("b.gateFacing!==undefined&&![north,east,south,west].includes(b.gateFacing…");
    if (b.storeCare !== undefined && (!num(b.storeCare) || b.storeCare < 0 || b.storeCare > 1)) fail("b.storeCare !== undefined && (!num(b.storeCare) || b.storeCare < 0 || b.storeCar…");
    if (b.fertility !== undefined && (!num(b.fertility) || b.fertility < 0.5 || b.fertility > 1))
      fail("b.fertility !== undefined && (!num(b.fertility) || b.fertility < 0.5 || b.fertil…");
    for(const field of ['citySince','lastFeastAt'] as const)if(b[field]!==undefined&&(b.type!=='townhall'||!Number.isFinite(b[field])||b[field]!<0))delete b[field];
    if(b.settlerOrigin!==undefined&&(b.type!=='townhall'||!Number.isSafeInteger(b.settlerOrigin)||b.settlerOrigin<0||b.settlerOrigin===b.id))delete b.settlerOrigin;
    if(b.shape!==undefined&&(b.type!=="farm"||b.expansion!==undefined||!validFieldShape(b.shape,b)))fail("b.shape invalid");
    if (b.soilLoss !== undefined && (!s.terrainModel || b.type !== "farm" || !num(b.soilLoss) || b.soilLoss < 0 || b.soilLoss > 0.6)) fail("b.soilLoss !== undefined && (!s.terrainModel || b.type !== farm || !num(b.soil…");
    if (b.site?.terrace !== undefined && (!s.terrainModel || b.type !== "farm")) fail("b.site?.terrace !== undefined && (!s.terrainModel || b.type !== farm)");
    if (b.site?.tags !== undefined && !s.terrainModel) fail("b.site?.tags !== undefined && !s.terrainModel");
    if(b.raidLoot!==undefined){if(!obj(b.raidLoot))fail("!obj(b.raidLoot)");for(const [kind,amount] of Object.entries(b.raidLoot))if(!["food","wood","stone","copper","iron"].includes(kind)||!num(amount)||amount<0)fail("![food,wood,stone,copper,iron].includes(kind)||!num(amount)||amount<0|…");}
    if(b.raisedBy!==undefined&&(!Number.isInteger(b.raisedBy)||!s.tribes[b.raisedBy]))fail("b.raisedBy");
    if(b.lootTeam!==undefined&&(!Number.isInteger(b.lootTeam)||!s.tribes[b.lootTeam]))fail("b.lootTeam!==undefined&&(!Number.isInteger(b.lootTeam)||!s.tribes[b.lootTeam])");
    if(b.lootClaimed!==undefined&&typeof b.lootClaimed!=="boolean")fail("b.lootClaimed!==undefined&&typeof b.lootClaimed!==boolean");
    if(b.campCall!==undefined&&!(b.campCall&&Number.isInteger(b.campCall.count)&&b.campCall.count>0&&num(b.campCall.until)))delete b.campCall;
    if(b.campSeen!==undefined&&!(b.campSeen&&Number.isInteger(b.campSeen.count)&&b.campSeen.count>=0&&num(b.campSeen.at)))delete b.campSeen;
    if (b.raiderCamp !== undefined && (typeof b.raiderCamp !== "boolean" || b.team !== 3 || b.type !== "hut")) fail("b.raiderCamp !== undefined && (typeof b.raiderCamp !== boolean || b.team !== 3…");
    if (b.fallowYear !== undefined && (!Number.isInteger(b.fallowYear) || b.fallowYear < 0)) fail("b.fallowYear !== undefined && (!Number.isInteger(b.fallowYear) || b.fallowYear <…");
    if(b.cropType!==undefined&&!CROPS.includes(b.cropType))fail("b.cropType!==undefined&&!CROPS.includes(b.cropType)");
    if (b.crop !== undefined) {
      if (!obj(b.crop)) fail("!obj(b.crop)");
      numbers(b.crop, ["year", "planted", "tended", "remaining"]);
      if(b.crop.water!==undefined&&(!num(b.crop.water)||b.crop.water<0.35||b.crop.water>1))fail("b.crop.water!==undefined&&(!num(b.crop.water)||b.crop.water<0.35||b.crop.water>1…");
      if(b.crop.kind!==undefined&&!CROPS.includes(b.crop.kind))fail("b.crop.kind!==undefined&&!CROPS.includes(b.crop.kind)");
      if (
        b.crop.planted < 0 ||
        b.crop.planted > 1 ||
        b.crop.tended < 0 ||
        b.crop.tended > 1 ||
        b.crop.remaining < 0 ||
        typeof b.crop.ripened !== "boolean"
      )
        fail("b.crop.planted < 0 || b.crop.planted > 1 || b.crop.tended < 0 || b.crop.tended >…");
    }
    if(!validTownResourceFlow(b.townResourceFlow)||b.townResourceFlow!==undefined&&b.type!=='townhall')fail("Invalid town material receipt");
    if(b.type==="bridge"&&b.bridge===undefined)fail("b.type===bridge&&b.bridge===undefined");
    if(b.bridge!==undefined){
      const span=b.bridge;if(b.type!=="bridge"||!obj(span))fail("b.type!==bridge||!obj(span)");numbers(span,["ax","az","bx","bz"]);
      const length=Math.hypot(span.bx-span.ax,span.bz-span.az);
      // Span ladder (bridgeSpans.ts): kind/piers are optional; absent = beam (old saves).
      if(span.kind!==undefined&&!['beam','trestle','arch','truss','suspension'].includes(span.kind))fail("bridge span kind");
      if(span.piers!==undefined&&(!Array.isArray(span.piers)||span.piers.length>40||span.piers.some((p:unknown)=>typeof p!=='number'||!Number.isFinite(p)||p<0||p>length)))fail("bridge span piers");
      const maxLength=span.kind&&span.kind!=='beam'?BRIDGE_TECHNIQUES[span.kind as 'arch'].maxSpan:MAX_BRIDGE_SPAN;
      if(length<5||length>maxLength||Math.abs((span.ax+span.bx)/2-b.x)>.01||Math.abs((span.az+span.bz)/2-b.z)>.01||[span.ax,span.az,span.bx,span.bz].some(v=>Math.abs(v)>HALF-4))fail("length<5||length>maxLength||Math.abs((span.ax+span.bx)/2-b.x)>.01||Math.abs((span.az+sp…");
    }
    if(b.excavation!==undefined){const e=b.excavation;if(!obj(e)||!num(e.remaining)||!num(e.dug)||!num(e.quality)||e.remaining<0||e.remaining>1200||e.dug<0||e.dug>1200||e.quality<.65||e.quality>1.65||(e.prospected!==undefined&&(!Number.isInteger(e.prospected)||e.prospected<0||e.prospected>63)))fail("!obj(e)||!num(e.remaining)||!num(e.dug)||!num(e.quality)||e.remaining<0||e.remai…");}
    if (!(b.type in BUILDINGS) || !s.tribes[b.team] || !Array.isArray(b.queue)) fail("!(b.type in BUILDINGS) || !s.tribes[b.team] || !Array.isArray(b.queue)");
    numbers(b, ["hp", "maxHp", "w", "d", "cd", "build"]);
    if(expandablePlot(b.type)&&!validPlot(b.type,b))fail("expandablePlot(b.type)&&!validPlot(b.type,b)");
    if (b.build < 0 || b.build > 1) fail("b.build < 0 || b.build > 1");
    if(b.expansion!==undefined){const e=b.expansion;if(!obj(e)||!validPlot(b.type,{w:e.w,d:e.d})||b.build!==1||b.plannedCost||e.w<b.w||e.d<b.d||(e.w===b.w&&e.d===b.d)||!num(e.progress)||e.progress<0||e.progress>1||typeof e.paid!=="boolean"||(!e.paid&&e.progress!==0))fail("!obj(e)||!validPlot(b.type,{w:e.w,d:e.d})||b.build!==1||b.plannedCost||e.w<b.w||…");}
    if(b.expansion&&(b.expansion.x!==undefined||b.expansion.z!==undefined)){const e=b.expansion;if(!num(e.x)||!num(e.z)||Math.abs(e.x!-b.x)>(e.w-b.w)/2+1e-6||Math.abs(e.z!-b.z)>(e.d-b.d)/2+1e-6)fail('Extension lies away from its building');}
    if(b.expansion&&(!validExpansionPosts(b,b.expansion)||(b.expansion.posts&&s.forces?.aisled!==1)))fail('Invalid extension posts');
    if(b.expansion?.reserved!==undefined){
      const e=b.expansion,r=e.reserved,quote=expansionCost(b,{w:e.w,d:e.d,posts:e.posts});
      if(e.paid||b.type==='farm'||!obj(r)||Object.keys(r).some(k=>k!=='wood'&&k!=='stone'))fail('Invalid extension reserve');
      for(const key of ['wood','stone'] as const)if(!Number.isSafeInteger(r[key])||r[key]<0||r[key]>(quote[key]??0))fail('Extension reserve exceeds price');
    }
    if(b.constructionPriority!==undefined&&b.team!==0)delete b.constructionPriority; // a building that changed hands
    if(b.constructionPriority!==undefined&&(b.team!==0||![0,1,2].includes(b.constructionPriority)))fail("b.constructionPriority!==undefined&&(b.team!==0||![0,1,2].includes(b.constructio…");
    if(b.hallPaidCost!==undefined&&(b.type!=='townhall'||!obj(b.hallPaidCost)||Object.entries(b.hallPaidCost).some(([k,n])=>!['wood','stone','food','copper','iron','seeds'].includes(k)||!num(n)||Number(n)<0||Number(n)>100000)))delete b.hallPaidCost;
    if(b.plannedCost!==undefined){
      if(!obj(b.plannedCost)||b.build!==0||b.queue.length)fail("!obj(b.plannedCost)||b.build!==0||b.queue.length");
      const allowed=["food","wood","stone","copper","iron","seeds"];
      if(Object.keys(b.plannedCost).some(k=>!allowed.includes(k)))fail("Object.keys(b.plannedCost).some(k=>!allowed.includes(k))");
      for(const k of allowed){const n=b.plannedCost[k]??(k==='seeds'?0:undefined);if(!num(n)||n<0||n>100000)fail("!num(n)||n<0||n>100000");}
    }
    if(b.planPaused===false&&!b.plannedCost)b.planPaused=undefined; // Older direct build orders wrote a redundant false flag.
    if(b.planPaused!==undefined&&(typeof b.planPaused!=="boolean"||!b.plannedCost&&!b.renovation))fail("b.planPaused!==undefined&&(typeof b.planPaused!==boolean||!b.plannedCost&&!b.r…");
    for (const q of b.queue) {
      if (!obj(q) || !(q.unit in UNITS)) fail("!obj(q) || !(q.unit in UNITS)");
      numbers(q, ["t", "max"]);
      if(q.recruit!==undefined&&(!obj(q.recruit)||q.unit==="worker"||q.unit==="leader"||q.t<0||q.max<=0||q.max>3600||q.t>q.max||q.recruit.adultId!==null&&(!Number.isSafeInteger(q.recruit.adultId)||q.recruit.adultId<1||q.recruit.adultId>=s.nextId)||q.recruit.horseId!==undefined&&(q.unit!=="cavalry"||q.recruit.adultId===null||!Number.isSafeInteger(q.recruit.horseId)||q.recruit.horseId<1||q.recruit.horseId>=s.nextId)))fail("Invalid unpaid recruitment order");
    }
    if (b.rally !== null) {
      if (!obj(b.rally)) fail("!obj(b.rally)");
      numbers(b.rally, ["x", "z"]);
    }
  }
  // These optional counters are independent. Old villages review once on their next tick.
  for(const key of ['tinReviewPeriod','pressReviewPeriod','goodsReviewPeriod','flintReviewPeriod','steelReviewPeriod'] as const){
    const period=s[key];
    if(period!==undefined&&(!Number.isSafeInteger(period)||period<0||period>Math.floor(s.time/300)))delete s[key];
  }
  // Ladder A lodes are optional: an older save has none; a malformed list is a damaged save like any other node list.
  if(s.flint!==undefined&&s.flint!==1)delete s.flint;
  if(s.lodes!==undefined&&(!Array.isArray(s.lodes)||s.lodes.length>512||s.lodes.some((n:any)=>!obj(n)||!["tin","brine","silverLead","resinPine","hemp","sulphur","woad","murex","marble","alum","sand","gall","coal","gold","oil","uranium","flint"].includes(n.kind))))fail("lodes invalid");
  if(s.ladderB!==undefined&&s.ladderB!==1)fail("ladderB invalid");
  if(s.raidWar!==undefined&&s.raidWar!==1)delete s.raidWar; // optional raid-war flag: sanitized, never rejects a save
  if(s.colours!==undefined&&s.colours!==1)delete s.colours; // optional colours-prestige flag: sanitized, never rejects a save
  if(s.ladderC!==undefined&&s.ladderC!==1)fail("ladderC invalid");
  if(s.ladderD!==undefined&&s.ladderD!==1)fail("ladderD invalid");
  if(s.ladderE!==undefined&&s.ladderE!==1)fail("ladderE invalid");
  if(s.ladderF!==undefined&&(s.ladderF!==1||s.ladderE!==1))fail("ladderF invalid");
  if(s.ladderG!==undefined&&(s.ladderG!==1||s.ladderF!==1))fail("ladderG invalid");
  if(!validLadderCWorks(s))fail("ladderCWorks invalid");
  if(!validLadderDWorks(s))fail("ladderDWorks invalid");
  for (const list of ["trees", "stones", "forage", "fish", "copper", "iron", ...(s.lodes?["lodes"]:[])])
    for (const n of s[list]) {
      add(n);
      numbers(n, ["amount", "maxAmt", "regenT", "scale", "rich"]);
      if (!["tree", "stone", "forage", "farm", "fish", "copper", "iron", "tin", "brine", "silverLead", "resinPine", "hemp", "sulphur", "woad", "murex", "marble", "alum", "sand", "gall", "coal", "gold", "oil", "uranium", "flint"].includes(n.kind)) fail("![tree, stone, forage, farm, fish, copper, iron, lodes].includes(n.kind)");
      if(n.planted!==undefined&&(typeof n.planted!=="boolean"||n.kind!=="tree"))fail("n.planted!==undefined&&(typeof n.planted!==boolean||n.kind!==tree)");
      if(n.cropCandidate!==undefined&&(n.kind!=="forage"||!CROPS.includes(n.cropCandidate)))fail("n.cropCandidate!==undefined&&(n.kind!==forage||!CROPS.includes(n.cropCandidate…");
    }
  if(!validWildPlantState(s as GameState))fail("validWildPlantState");
  for(const list of ["trees","stones","fish","copper","iron"])if(s[list].some((n:any)=>n.wildPlant!==undefined))fail("s[list].some((n:any)=>n.wildPlant!==undefined)");
  if(s.livestock!==undefined){
    if(!Array.isArray(s.livestock)||s.livestock.length>96&&s.tribes.some((t:any)=>s.livestock.filter((a:any)=>a?.team===t.id).length>96)||s.livestock.length>96*s.tribes.length)fail("!Array.isArray(s.livestock)||more than 96 animals of one people");
    const perPen=new Map<number,number>();
    for(const a of s.livestock){
      add(a);numbers(a,["team","pen","hp","maxHp","facing","vx","vz","wanderT","fly","scale","born","tamedAt","hunger","milk","pregnancy"]);
      const pen=s.buildings.find((b:any)=>b.id===a.pen&&b.type==='pen'&&b.team===a.team);
      if(a.adultScale!==undefined&&(!num(a.adultScale)||a.adultScale<.3||a.adultScale>3))fail("a.adultScale!==undefined&&(!num(a.adultScale)||a.adultScale<.3||a.adultScale>3)");
      if(!validPackHarness(a.packHarness,s.time)||['foodConsumed','waterConsumedLiters'].some(k=>a[k]!==undefined&&(!num(a[k])||a[k]<0||a[k]>1e12)))fail("!validPackHarness(a.packHarness,s.time)||['foodConsumed','waterConsumedLiters'].…");
      const led=a.ledBy!==undefined;
      if(led&&(!Number.isSafeInteger(a.ledBy)||a.hp<=0||!s.units.some((u:any)=>u.id===a.ledBy&&u.hp>0&&!u.prisoner)||s.units.some((u:any)=>u.hp>0&&(u.tamingWork?.animal===a.id||u.husbandryWork?.animal===a.id))))fail("led&&(!Number.isSafeInteger(a.ledBy)||a.hp<=0||!s.units.some((u:any)=>u.id===a.l…");
      if(!s.tribes.some((t:any)=>t.id===a.team)||!Number.isSafeInteger(a.pen)||a.pen<=0||!pen&&!led||!['goat','sheep','horse','cattle','donkey','camel','ox','pig'].includes(a.species)||!['female','male'].includes(a.sex)||a.born< -Math.max(herdRules(a.species).maturity,herdMaturity(a.species,s))||a.born>s.time||a.tamedAt<0||a.tamedAt>s.time||a.hp<0||a.hp>a.maxHp||a.maxHp<=0||a.maxHp>1000||a.scale<.3||a.scale>3||a.hunger<0||a.hunger>100||a.milk<0||a.milk>herdRules(a.species).milkCapacity||a.pregnancy<0||a.pregnancy>herdGestation(a.species,s))fail(`livestock ${a.id} ${String(a.species).slice(0,20)}: team, pen, species, sex, age, hp, scale, hunger, milk or pregnancy out of range`);
      // Older wild births lacked fleece, and taming copied that animal's
      // fields into livestock. Only recover this known legacy capture shape
      // (domestic births have born===tamedAt and always initialized fleece).
      // Never invent wool, repair an existing invalid ledger, or pass a
      // missing ledger through strict write validation.
      if(!strict&&a.species==='sheep'&&a.fleece===undefined&&s.sheepVersion===1&&s.fauna?.version===1&&a.born<=a.tamedAt)a.fleece=newFleece();
      {const issue=fleeceIssue(a,s.time)??(a.species==='sheep'&&s.sheepVersion!==1?'sheep without sheepVersion 1':null)??carcassStateIssue(a.carcass,a.species,a.hp,s.time);if(issue)fail(`livestock ${a.id} ${a.species}: ${issue}`);}
      if(!validAnimalBeh(a.beh,s.time,Math.max(1000,HALF+40))||a.beh!==undefined&&s.animalBehaviourVersion!==1)fail("!validAnimalBeh(a.beh,s.time,Math.max(1000,HALF+40))||a.beh!==undefined&&s.anima…");
      if(a.lactatingUntil!==undefined&&(!num(a.lactatingUntil)||a.lactatingUntil<0||a.lactatingUntil>s.time+Math.max(901,900*yearScaleOf(s)+1)))fail("a.lactatingUntil!==undefined&&(!num(a.lactatingUntil)||a.lactatingUntil<0||a.lac…");
      if(a.hp>0&&pen){perPen.set(a.pen,(perPen.get(a.pen)||0)+herdRules(a.species).places);if((perPen.get(a.pen)||0)>penHousingCapacity(pen))fail("(perPen.get(a.pen)||0)>penHousingCapacity(pen)");}
    }
  }
  for (const c of s.wildlife) {
    add(c);
    if(c.grazing!==undefined&&(!obj(c.grazing)||!num(c.grazing.x)||!num(c.grazing.z)||Math.abs(c.grazing.x)>Math.max(1000,HALF+40)||Math.abs(c.grazing.z)>Math.max(1000,HALF+40)))fail("c.grazing!==undefined&&(!obj(c.grazing)||!num(c.grazing.x)||!num(c.grazing.z)||M…");
    numbers(c, ["hp", "maxHp", "facing", "vx", "vz", "wanderT", "fly", "scale"]);
    if(!validAnimalBeh(c.beh,s.time,Math.max(1000,HALF+40))||c.beh!==undefined&&s.animalBehaviourVersion!==1)fail("!validAnimalBeh(c.beh,s.time,Math.max(1000,HALF+40))||c.beh!==undefined&&s.anima…");
    if(c.huntDefense!==undefined){const h=c.huntDefense;if(c.species!=='boar'||c.hp<=0||!obj(h)||!Number.isSafeInteger(h.hunterId)||h.hunterId<1||h.hunterId>=s.nextId||![h.expiresAt,h.nextAttackAt,h.lastX,h.lastZ].every(num)||h.expiresAt<0||h.expiresAt>s.time+HUNTING_HAZARD_RULES.alertSeconds+.001||h.nextAttackAt<0||h.nextAttackAt>s.time+HUNTING_HAZARD_RULES.attackCooldownSeconds+.001||Math.abs(h.lastX)>HALF+40||Math.abs(h.lastZ)>HALF+40)fail("c.species!=='boar'||c.hp<=0||!obj(h)||!Number.isSafeInteger(h.hunterId)||h.hunte…");}
    if (!["deer", "boar", "goat", "sheep", "horse", "cattle", "donkey", "camel", "ox", "pig", "bird", "wolf", ...FAUNA_IDS].includes(c.species)) fail(`wildlife ${c.id}: unknown species ${String(c.species).slice(0,20)}`);
    // Older population births created wild lambs without a fleece ledger.
    // Restore zero wool only for this missing field. Invalid existing ledgers still fail.
    if(!strict&&c.species==='sheep'&&(s.fauna||c.hp===0&&c.carcass)&&c.fleece===undefined&&s.sheepVersion===1)c.fleece=newFleece();
    {const issue=fleeceIssue(c,s.time)??(c.species==='sheep'&&s.sheepVersion!==1?'sheep without sheepVersion 1':null)??carcassStateIssue(c.carcass,c.species,c.hp,s.time);if(issue)fail(`wildlife ${c.id} ${c.species}: ${issue}`);}
  }
  if(!validCisternState(s))fail("validCisternState");
  if(!validWillingState(s.willingMigrants,s.time))fail("!validWillingState(s.willingMigrants,s.time)");
  for(const b of s.buildings)if(!validHenState(b.hen,b.type))fail("!validHenState(b.hen,b.type)");
  for(const b of s.buildings)if(!validSnareState(b.snare,s.time,b.type))fail("!validSnareState(b.snare,s.time,b.type)");
  for(const b of s.buildings)if(!validVineState(b.vine,b.type))fail("!validVineState(b.vine,b.type,year)");
  for(const b of s.buildings)if(b.goatSearch!==undefined&&b.team!==0)delete b.goatSearch;
  for(const b of s.buildings)if(b.goatSearch!==undefined&&(b.type!=='pen'||b.team!==0||!validGoatSearchOrder(b.goatSearch,s.time,s.nextId)))fail("b.goatSearch!==undefined&&(b.type!=='pen'||b.team!==0||!validGoatSearchOrder(b.g…");
  if(!validPastureState(s))fail("validPastureState");
  for(const u of s.units){
    if(u.husbandryWork?.animal!==undefined){const w=u.husbandryWork,a=s.livestock?.find((a:any)=>a.id===w.animal);if(a&&(w.action==='pack'&&(!['goat','horse','cattle','donkey','camel','ox'].includes(a.species)||isDraftSpecies(a.species)&&!a.packHarness&&w.stable===undefined||(!isDraftSpecies(a.species)||!!a.packHarness&&!s.buildings.some((b:any)=>b.id===w.stable&&(b.id===u.recruitingAt||w.paused===true)&&b.queue[0]?.unit==='cavalry'&&b.queue[0]?.recruit?.adultId===u.id&&b.queue[0]?.recruit?.horseId===a.id))&&w.stable!==undefined)||w.action==='shear'&&a.species!=='sheep'))fail("a&&(w.action==='pack'&&(!['goat','horse','cattle','donkey','camel','ox'].includes(a.spec…");}
    for(const w of [u.husbandryWork,u.tamingWork?.pen!==undefined?u.tamingWork:undefined])if(w&&!s.buildings.some((b:any)=>b.id===w.pen&&b.type==='pen'&&b.team===u.team)&&!(w===u.husbandryWork&&w.phase==='waterReturn'&&(w.waterLiters??0)>0&&w.releaseAfterWater===true)&&!(w===u.husbandryWork&&w.phase==='beddingReturn'&&(w.beddingUnits??0)>0&&w.releaseAfterBedding===true))fail("w&&!s.buildings.some((b:any)=>b.id===w.pen&&b.type==='pen'&&b.team===u.team)&&!(…");
  }
  for (const r of s.routes) {
    if (!obj(r)) fail("!obj(r)");
    numbers(r, ["id", "team", "giveAmt", "getAmt", "interval", "t"]);
    if(r.caravan!==undefined){const c=r.caravan;
      if(!obj(c)||![1,2,3].includes(c.size)||![0,1,2].includes(c.guards)||!['any','pack','cart'].includes(c.transport)||!Array.isArray(c.workerIds)||c.workerIds.length>3||new Set(c.workerIds).size!==c.workerIds.length||c.workerIds.some((id:any)=>!Number.isSafeInteger(id)||id<1)||!Number.isSafeInteger(c.trips)||c.trips<0||!Number.isSafeInteger(c.losses)||c.losses<0||!num(c.refunded)||c.refunded<0||!obj(c.received)||Object.entries(c.received).some(([k,v])=>!['food','wood','stone','copper','iron'].includes(k)||!num(v)||v<0)||c.lastResult!==undefined&&(typeof c.lastResult!=='string'||c.lastResult.length>1000))fail("!obj(c)||![1,2,3].includes(c.size)||![0,1,2].includes(c.guards)||!['any','pack',…");
    }
    if (r.paused !== undefined && typeof r.paused !== "boolean") fail("r.paused !== undefined && typeof r.paused !== boolean");
    if (r.workerId !== undefined && !Number.isInteger(r.workerId)) fail("r.workerId !== undefined && !Number.isInteger(r.workerId)");
    if (r.status !== undefined && typeof r.status !== "string") fail("r.status !== undefined && typeof r.status !== string");
    if (
      !["food", "wood", "stone", "copper", "iron"].includes(r.give) ||
      !["food", "wood", "stone", "copper", "iron"].includes(r.get)
    )
      fail("![food, wood, stone, copper, iron].includes(r.give) || ![food, wood…");
  }
  for (const r of s.regions) {
    if (!obj(r)) fail("!obj(r)");
    numbers(r, ["id", "x", "z", "r", "owner", "cluster"]);
  }
  for (const deal of [
    ...s.deals,
    ...(s.routeOffer ? [s.routeOffer] : []),
    ...s.units.flatMap((u: any) => (u.trade ? [u.trade] : [])),
  ]) {
    if (!obj(deal)) fail("!obj(deal)");
    numbers(deal, ["giveAmt", "getAmt"]);
    if (
      !["food", "wood", "stone", "copper", "iron"].includes(deal.give) ||
      !["food", "wood", "stone", "copper", "iron"].includes(deal.get)
    )
      fail("![food, wood, stone, copper, iron].includes(deal.give) || ![food, w…");
  }
  if (
    !Array.isArray(d.vision) ||
    d.vision.length !== fowCells(HALF*2) ** 2 ||
    d.vision.some((n: unknown) => n !== 0 && n !== 1 && n !== 2)
  )
    fail("!Array.isArray(d.vision) || d.vision.length !== fowCells(HALF*2) ** 2 || d.vision.some((n: u…");
  if (
    !Array.isArray(d.visAge) ||
    d.visAge.length !== fowCells(HALF*2) ** 2 ||
    d.visAge.some((n: unknown) => !num(n))
  )
    fail("!Array.isArray(d.visAge) || d.visAge.length !== fowCells(HALF*2) ** 2 || d.visAge.some((n: u…");
  if (!Array.isArray(d.looted) || d.looted.some((n: unknown) => !num(n))) fail("!Array.isArray(d.looted) || d.looted.some((n: unknown) => !num(n))");
  numbers(d, ["seaT", "calamityT", "tradeTeam"]);
  if (!s.tribes[d.tradeTeam]) fail("!s.tribes[d.tradeTeam]");
  const resolve = (id: unknown) => (typeof id === "string" ? refs.get(id) || null : null);
  for (const u of s.units) {
    // Earlier v17 caravans reserved goods without representing their cargo.
    // Demographic-era saves already contained physical cargo, including a fully
    // stolen load. Never reconstruct their empty hands as a new shipment.
    if (d.cargoVersion===undefined && d.demographicVersion===undefined && u.order === "trade" && u.trade && u.carry === 0) {
      u.carry = u.trade.giveAmt;
      u.carryType = u.trade.give;
    }
    u.node = resolve(u.node);
    u.target = resolve(u.target);
    u.selected = false;
    if (u.target && (!("kind" in u.target) || !["unit", "building"].includes(u.target.kind)))
      fail("u.target && (!(kind in u.target) || ![unit, building].includes(u.target.ki…");
    if(u.pursuit&&(u.order!=='attack'||u.target?.kind!=='unit'||u.target.id!==u.pursuit.foe||u.target.team===u.team||u.target.hp<=0||u.target.prisoner))
      delete u.pursuit;
  }
  // Bows and guns made before they were given their real reach.
  for (const u of s.units) if(u.range>=8&&(UNITS as Record<string,{range:number}>)[u.type]?.range>u.range)u.range=(UNITS as Record<string,{range:number}>)[u.type].range;
  for (const p of s.projectiles) {
    if (!obj(p)) fail("!obj(p)");
    numbers(p, ["x", "y", "z", "tx", "ty", "tz", "speed", "life", "dmg", "team"]);
    if(p.attackerId!==undefined&&(!Number.isSafeInteger(p.attackerId)||p.attackerId<1||p.attackerId>=s.nextId))fail("p.attackerId!==undefined&&(!Number.isSafeInteger(p.attackerId)||p.attackerId<1||…");
    if(p.conflictIntent!==undefined&&!['loot','capture','occupy','dominate'].includes(p.conflictIntent))fail("p.conflictIntent!==undefined&&!['loot','capture','occupy','dominate'].includes(p…");
    for(const k of ['vx','vy','vz','meant'] as const)if(p[k]!==undefined&&!(typeof p[k]==='number'&&Number.isFinite(p[k])&&Math.abs(p[k]!)<1e3))fail('arrow flight');
    if(p.bowLaunch!==undefined){
      const bow=p.bowLaunch;
      if(!obj(bow)||!['archer','skirmisher'].includes(bow.role)||
        ![bow.x,bow.y,bow.z,bow.range,bow.speed,bow.cohesion,bow.morale,bow.commanderAttack,bow.weaponWorth].every(num)||
        bow.range<8||bow.speed<0||bow.cohesion<0||bow.cohesion>1||bow.morale<0||bow.morale>1||
        bow.commanderAttack<0||bow.weaponWorth<=0||typeof bow.advancing!=='boolean'||typeof bow.onWall!=='boolean'||
        bow.formation!==undefined&&!validFormationKind(bow.formation)||
        bow.covered!==undefined&&typeof bow.covered!=='boolean'||
        bow.trainingForce!==undefined&&(!num(bow.trainingForce)||bow.trainingForce<1))fail('bow launch');
    }
    if(p.arrowWay!==undefined){
      const way=p.arrowWay;
      if(!obj(way)||!Array.isArray(way.blockerIds)||
        way.blockerIds.some(id=>!Number.isSafeInteger(id)||id<1||id>=s.nextId)||
        new Set(way.blockerIds).size!==way.blockerIds.length)fail('arrow blockers');
      const friendly=way.friendly;
      if(friendly!==undefined&&(!obj(friendly)||!num(friendly.x)||!num(friendly.z)||
        friendly.after!==undefined&&(!num(friendly.after)||friendly.after<0)))fail('arrow friendly fire');
    }
    if(p.stray!==undefined&&p.stray!==true)fail("p.stray!==undefined&&p.stray!==true");
    if(p.wildlifeTargetId!==undefined&&(!Number.isSafeInteger(p.wildlifeTargetId)||p.wildlifeTargetId<1||p.wildlifeTargetId>=s.nextId||!['stone','bow'].includes(p.huntingWeapon)||p.target!==null||p.conflictIntent!==undefined||p.attackerId===undefined||p.speed!==HUNTING_WEAPONS[p.huntingWeapon as 'bow'|'stone'].speed||p.dmg!==HUNTING_WEAPONS[p.huntingWeapon as 'bow'|'stone'].damage))fail("p.wildlifeTargetId!==undefined&&(!Number.isSafeInteger(p.wildlifeTargetId)||p.wi…");
    if(p.wildlifeTargetId!==undefined){const v=p.huntingVelocity;if(!obj(v)||![v.x,v.y,v.z].every(num)||Math.abs(Math.hypot(v.x,v.y,v.z)-p.speed)>.001||p.life<0||p.life>HUNTING_FLIGHT_RULES.maxFlightSeconds)fail("!obj(v)||![v.x,v.y,v.z].every(num)||Math.abs(Math.hypot(v.x,v.y,v.z)-p.speed)>.0…");}
    if((p.huntingWeapon!==undefined||p.huntingVelocity!==undefined)&&p.wildlifeTargetId===undefined)fail("(p.huntingWeapon!==undefined||p.huntingVelocity!==undefined)&&p.wildlifeTargetId…");
    p.target = resolve(p.target);
  }
  if (d.demographicVersion === undefined) {
    for (const u of s.units) {
      if (u.maturesAt !== undefined && u.maturesAt > s.time) {
        u.ageT = 8 * LIFE_YEAR_SECONDS;
        u.maturesAt = s.time + 8 * LIFE_YEAR_SECONDS;
      } else u.ageT = (18 + (u.id % 25)) * LIFE_YEAR_SECONDS;
    }
  } else if (d.demographicVersion !== 1) fail("d.demographicVersion !== 1");
  for(const b of s.boats||[]){
    const crew=s.units.filter((u:any)=>u.hp>0&&u.boat?.id===b.id);
    if(crew.length>b.capacity||b.captain!==undefined&&!crew.some((u:any)=>u.id===b.captain&&u.boat.phase==='aboard'))fail("crew.length>b.capacity||b.captain!==undefined&&!crew.some((u:any)=>u.id===b.capt…");
  }
  if (d.chopMarks !== undefined && (!Array.isArray(d.chopMarks) || d.chopMarks.length > 20000 ||
    d.chopMarks.some((id: unknown) => !Number.isSafeInteger(id)))) fail("d.chopMarks !== undefined && (!Array.isArray(d.chopMarks) || d.chopMarks.length …");
  // Optional extension records (state.methods, state.realm, boat planId, ...): repaired or dropped, never a reason to refuse the save.
  runStateSanitizers(s);sanitizeGrowth(s);
  return {d,s};
}
/** Full serialized-schema/reference validation without regenerating terrain or
 * navigation. Autosave checks previous snapshots; it must not rebuild a world. */
export function validateGameSave(raw:unknown):void {validateGamePayload(raw);}
/** Write-side check: a current snapshot about to be committed must already be clean. Loading may repair a
 * non-finite timer to its default, but writing one would persist a corrupt village, so nothing is repaired here. */
export function validateGameSnapshotForWrite(raw:unknown):void {validateGamePayload(raw,true);}
/** SAVE3: write-side validation with a bounded last-resort repair. A rejection that names a subsystem validator is answered by dropping only the optional records that validator
 * refuses (from the SNAPSHOT: copy-on-write, never the live game), logging each repair and recording it in the diagnostic list; core corruption (unnamed checks, protected state)
 * still throws. Returns the repairs made this call. */
export function validateGameSnapshotForWriteRepairing(raw:unknown):SaveRepairEntry[]{
  const made:SaveRepairEntry[]=[];
  for(let attempt=0;;attempt++){
    try{validateGamePayload(raw,true);return made;}
    catch(e){
      const fn=e instanceof SaveRejection?STATE_VALIDATORS.get(e.reason):undefined,st=(raw as any)?.state;
      if(attempt>=12||!st)throw e;
      let entry:SaveRepairEntry|null=null;
      // SAVE5: an accounting-identity rejection is first answered by rebooking the difference (no record lost); the drop repair below is the fallback.
      if(fn)try{entry=repairLedgerSnapshot(st,(e as SaveRejection).reason,{wildPlant:repairWildPlantSnapshot});}catch{entry=null;}
      if(!entry&&fn){try{entry=repairSnapshotState(st,(e as SaveRejection).reason,fn,Game.prototype.blank(0) as any);}catch{entry=null;}}
      if(!entry){ // generic write recovery protects live records and checkpoint metadata
        const r=raw as {state:any},t0=Date.now(),m=mendState(r.state,Game.prototype.blank(0),(state,trail)=>{validateGamePayload({...r,state},true,trail);},true);
        if(m){r.state=m.state;entry={validator:(e as SaveRejection).reason??String(e),time:Number(m.state.time)||0,targets:m.mends.map(x=>({kind:'root' as const,field:x.what,dropped:1,sample:x.reason})),calls:m.mends.length,ms:Date.now()-t0,ok:true};}
      }
      if(!entry)throw e;
      made.push(entry);recordSaveRepair(entry);
      try{console.warn(describeSaveRepair(entry));}catch{/* diagnostics only */}
    }
  }
}
/** What opening a save had to leave out, newest first. */
export const lastMends:{list:Mend[]}={list:[]};
/** The full check; when it refuses, only the offending record is left out (saveMend.ts). The stored save stays as it is. */
function readPayload(raw:unknown){
  lastMends.list=[];
  try{return validateGamePayload(raw);}catch(e){
    const r=raw as {version?:unknown;state?:any};
    if(!obj(r)||r.version!==SAVE_VERSION||!obj(r.state)||!Array.isArray(r.state.units)||!Array.isArray(r.state.buildings))throw e;
    // First the quick way: when a named part of the check refuses, only the records that part refuses are left out, together.
    const named:Mend[]=[],blank=Game.prototype.blank(0) as any,state=structuredClone(r.state);
    let again:unknown=e;
    for(let i=0;i<12&&again;i++){const reason=again instanceof SaveRejection?again.reason:'',fn=STATE_VALIDATORS.get(reason);
      let entry:SaveRepairEntry|null=null;if(fn)try{entry=repairSnapshotState(state,reason,fn,blank);}catch{entry=null;}
      if(!entry)break;for(const t of entry.targets)for(let n=0;n<t.dropped;n++)named.push({what:t.field.replace(/([A-Z])/g,' $1').toLowerCase(),reason});
      try{validateGamePayload({...r,state});again=null;}catch(next){again=next;}
    }
    const m=again?mendState(state,blank,(state,trail)=>{validateGamePayload({...r,state},false,trail);}):{state,mends:[] as Mend[]};
    if(!m)throw e;m.mends=[...named,...m.mends];
    lastMends.list=m.mends;for(const x of m.mends)console.warn('[hearthwild save] left out',x.what,'because',x.reason);
    return validateGamePayload({...r,state:m.state});
  }
}
/** Throws only when the player's village cannot be opened at all. */
export function checkOpenable(raw:unknown):void{readPayload(raw);}
/** Strict: refuses anything the check refuses. */
export function decodeGame(raw:unknown):Game{return restore(validateGamePayload(raw));}
/** For the player's own villages: an odd record is left out, the village opens. */
export function openGame(raw:unknown):Game{const g=restore(readPayload(raw)),line=mendLine(lastMends.list);if(line)g.banner(line,12);return g;}
function restore({d,s}:ReturnType<typeof validateGamePayload>):Game {
  const g=new Game();
  // SAVE1: an old or hand-edited file whose non-player unit carries a build order no renovation explains still loads; the order is simply dropped.
  sanitizeTrains(s);
  const unitCopies = new Map<Unit, Unit>();
  const buildingCopies = new Map<Building, Building>();
  const units: Unit[] = s.units.map((record: Unit) => {
    const unit = shapeUnit(scrubStaleBuildOrder(s.buildings, record));
    unitCopies.set(record, unit);
    return unit;
  });
  const buildings: Building[] = s.buildings.map((record: Building) => {
    const building = shapeBuilding(record);
    buildingCopies.set(record, building);
    return building;
  });
  // Validation resolved links to the saved records. Gameplay needs the same
  // objects in those links and the world arrays, including for farm work and damage.
  const restoredTarget = (target: Unit["target"]): Unit["target"] => {
    if (target?.kind === "unit") return unitCopies.get(target) ?? target;
    if (target?.kind === "building") return buildingCopies.get(target) ?? target;
    return target;
  };
  for (const unit of units) {
    if (unit.node && "kind" in unit.node && unit.node.kind === "building") {
      unit.node = buildingCopies.get(unit.node) ?? unit.node;
    }
    unit.target = restoredTarget(unit.target);
  }
  for (const projectile of s.projectiles as GameState["projectiles"]) {
    projectile.target = restoredTarget(projectile.target);
  }
  s.units = units;
  s.buildings = buildings;
  migrateCoastalSettlementEndpoints(s);
  // Missing opening hints belong to the original V14 campsite algorithm.
  // Keep the internal legacy request out of saved options.
  const restoreOptions=s.labCropFrom?{...s.worldOptions,size:s.labCropFrom}:s.expandedFrom?{...s.worldOptions,size:s.expandedFrom}:s.worldgenVersion===14&&s.worldOptions?.openingSiteVersion===undefined?{...s.worldOptions,openingSiteVersion:1 as const}:s.worldOptions;
  const v14Hintless=s.worldgenVersion===14&&s.worldOptions&&s.worldOptions.randomLayout===undefined;
  const v14Evidence=v14Hintless?[...s.trees,...s.stones,...s.forage].filter((n:any)=>Number.isFinite(n.y)):[];
  const v14Points=v14Evidence.filter((_:unknown,i:number)=>i%Math.max(1,Math.floor(v14Evidence.length/64))===0).slice(0,64);
  const v14Fit=(world:typeof g.world)=>v14Points.reduce((sum:number,n:any)=>sum+Math.min(30,Math.abs(sampleHeight(world.heights,n.x,n.z,world.size)-n.y)),0)/Math.max(1,v14Points.length);
  try{g.reset(s.seed,s.worldgenVersion??1,restoreOptions);}catch(original){
    if(!v14Hintless||v14Points.length<8)throw original;
    try{g.reset(s.seed,14,{...restoreOptions,randomLayout:true});}catch{throw original;}
    if(g.world.options?.layout!==s.worldOptions.layout||v14Fit(g.world)>=.25)throw original;
    s.worldOptions={...s.worldOptions,randomLayout:true};
  }
  if(wgAtLeast(s.worldgenVersion,7)&&s.worldOptions===undefined){
    const pts=[...s.trees,...s.stones,...s.forage].filter((n:any)=>Number.isFinite(n.y)),step=Math.max(1,Math.floor(pts.length/64)),sample=pts.filter((_:unknown,i:number)=>i%step===0).slice(0,64);
    const fit=sample.reduce((sum:number,n:any)=>sum+Math.min(30,Math.abs(sampleHeight(g.world.heights,n.x,n.z,g.world.size)-n.y)),0)/Math.max(1,sample.length);
    if(sample.length>=8&&fit>=.25)fail("old save without world options: regenerated default terrain does not match its saved trees (mean height error "+fit.toFixed(2)+" m)");
    if(g.world.options)s.worldOptions={...g.world.options};
  }
  // Early v7 random-layout saves omitted the original selection roll. Select
  // the reconstruction supported by saved natural-node heights, not a new map.
  if(s.worldgenVersion===7&&s.worldOptions){
    const evidence=[...s.trees,...s.stones,...s.forage].filter((n:any)=>Number.isFinite(n.y));
    const points=evidence.filter((_:unknown,i:number)=>i%Math.max(1,Math.floor(evidence.length/64))===0).slice(0,64);
    const error=(world:typeof g.world)=>points.reduce((sum:number,n:any)=>sum+Math.min(30,Math.abs(sampleHeight(world.heights,n.x,n.z,world.size)-n.y)),0)/Math.max(1,points.length);
    const initial=error(g.world);
    if(points.length>=8&&initial>.25){
      const candidate=generateWorld(s.seed,7,{size:s.worldOptions.size,layout:'random'});
      if(candidate.options?.layout===s.worldOptions.layout&&error(candidate)<initial*.5)g.world=candidate;
    }
  }
  // Explicit restores alone may recover a lost random-family roll from
  // saved natural-node heights; structural/autosave validation never generates.
  if(v14Hintless&&s.worldOptions.randomLayout===undefined&&v14Points.length>=8){
    const initial=v14Fit(g.world);
    if(initial>.25){
      let candidate:typeof g.world|undefined;
      try{candidate=generateWorld(s.seed,14,{...restoreOptions,randomLayout:true});}catch{/* Keep the already reconstructed world when no alternative passes. */}
      if(candidate){const fit=v14Fit(candidate);if(candidate.options?.layout===s.worldOptions.layout&&fit<.25&&fit<initial*.5&&initial-fit>.25){g.world=candidate;s.worldOptions={...s.worldOptions,randomLayout:true};}}
    }
  }
  g.state = {
    ...s,
    yearLength: normalizeYearLength(s.yearLength), // absent/Classic stays absent; a damaged or out-of-range value repairs to Classic 1800
    growthPolicy: s.growthPolicy ?? "welcome",
    governance: sanitizeGovernance(s.governance),
    selBld: null,
    placing: null,
    pendingAge: false,
    paused: true,
    walkDirty: true,
    particles: [],
    floaters: [],
  } as GameState;
  if(s.expandedFrom)restoreFrontier(g);
  if(s.labCropFrom)restoreLabCrop(g);
  if(g.state.yearLength===undefined)delete g.state.yearLength;
  ensureSkins(g.state); // old saves and damaged skin records are re-derived from the seed; a valid record is kept exactly
  if(s.worldOptions?.flowFieldVersion===1)g.world.options={...(g.world.options??s.worldOptions),flowFieldVersion:1};
  g.configureFlowFields();
  // Existing actual own stations are legacy adoption evidence, never a phantom building.
  for(const t of g.state.tribes)if(t.animalProcessingVersion===undefined)activateAnimalProcessing(g,t.id);
  restoreCargoRecoveryCommitments(g.state);
  syncHaulageProjects(g);relinkHousingViews(g);
  initializeCultivation(g,s.cultivationVersion===undefined);
  g.vision.set(d.vision);
  g.visAge.set(d.visAge);
  g.looted = new Set(d.looted);

  const liveTrees = new Set(g.state.trees.filter(t => t.amount > 0).map(t => t.id));
  g.chopMarks = new Set((d.chopMarks || []).filter((id: number) => liveTrees.has(id)));
  g.seaT = d.seaT;
  g.calamityT = d.calamityT;
  g.tradeTeam = d.tradeTeam;
  g.started = true;
  g.awaitingStart = false;
  g.world.waterY=weatherWaterLevel(g.world.baseWaterY,g.state.weather);
  migratePaidTrenches(g);
  g.rebuildWalk();
  discountTownhallPlans(g);
  discountQuarryPlans(g);
  g.configureFlowFields(); // opt-in flag persisted in worldOptions; absent = historic A*
  initializePenBeddingTracking(g);
  for(const p of g.state.wildCraft?.projects||[])if(p.actorId>0){const u=g.state.units.find(u=>u.id===p.actorId);if(u)bindWildCraftLoad(u,p);}
  for(const p of g.state.production?.projects||[])if(p.recipe==='smeltCopper'&&p.actorId!==null){const u=g.state.units.find(u=>u.id===p.actorId);if(u)bindCopperSmeltLoad(u,p);}
  for(const p of g.state.production?.projects||[])if((p.recipe==='smeltIron'||p.recipe==='consolidateIron')&&p.actorId!==null){const u=g.state.units.find(u=>u.id===p.actorId);if(u)bindIronSmeltLoad(u,p);}
  restoreReportedDeaths(g.state.units);
  restoreLostArmingCalls(g);
    return g;
}
