/**
 * F0 forces core entry (claude/DESIGN-forces-layer.md). Pure rules plus one optional save field (state.forces).
 * New-game world option forcesVersion 1 creates state.forces; absent (old saves, default games) = layer off.
 * F0 behaviour: nothing reads the layer except millPower.ts, which uses the shared wind only when the layer is on.
 * F3 adds forces:buildings (tick + sanitizer for Building.stress/storeys/braced/frameJob).
 * F4 adds carry pace (pace.ts, wired into sim.ts travelSpeed and walkSlope.stepPace), wheel-grade routing and surfaced roads (roads.ts).
 * F1 adds one tick hook (forces:bridges) that returns at once without state.forces; with it, it scans bridges only.
 */
import type {GameState} from '../types';
import type {Game} from '../sim';
import {registerStateSanitizer,registerTickHook} from '../extensions';
import {forcesBridgesTick} from './bridges';
import {forcesFoundationsTick} from './foundations';
import {forcesBuildingsTick,sanitizeBuildingForces} from './buildings';
import {stepWet} from './weather';
import {FORCES} from './rules';
import {sanitizeForcesState,emptyForcesState} from './schema';
import {forcesRoadsTick,sanitizeRoadSurfaces} from './roads';
import {tickFire,sanitizeFireState} from './fire';
import {forcesFireGridTick} from './fireGrid';
import {tickFireResponse} from './fireResponse';
export * from './rules';
export * from './schema';
export {weatherFactors,stepWet,isSaturated,galeRigWear,stormLoadFactor,type WeatherFactors} from './weather';
export {windHere,exposure,windLoad,millWindFactor,windAt,windNow,WIND_RULES,windSummary,windForce,type WindHere,type Wind} from './wind';
export {bearing,classifyBearing,siteGroundAt,wetness,classifyDrainage,drainageAt,groundSaturated,saturatedBearing,effectiveBearing,type Drainage} from './ground';
export {grade,wheelGradeLimit,climbPace,climbFatigueRate,walkSlopeClass,WALK_SLOPE_COST} from './slope';
export {carryPace,loadTerm,gradeTerm,surfaceTerm} from './load';
export {usesTransport,carrierOf,classifySurface,surfaceAt,unitCarryPace,tripSeconds} from './pace';
export {railQuote,railIssue,queueRail,railProgress,railLaid,RAIL_RULES,type RailQuote} from '../ladder/rail';
export {roadQuote,roadIssue,queueRoadSurfacing,roadProgress,forcesRoadsTick,sanitizeRoadSurfaces,type RoadQuote} from './roads';
export {orderRoad,orderDrawnRoad,cancelRoad,takeUpRoad,crewOf,roadFromFarEnd,roadCrewAI,roadHead,ROAD_CREW_RULES} from './roadCrews';
export {reviewRoads,roadWorth,bestRoad,roadWish,layBestRoad,wayByRoad,ROAD_PLAN_RULES} from './roadPlan';
export {margin,stateOf,STRUCTURE_STATES} from './structure';
export {BRIDGE_FLOOD_RULES,carrierClass,bridgeClosedReason,closedBridgesFor,bridgeStepRefused,carrierWalkGrid,carrierCutter,bridgeState,floodFreeboard,floodDamage,pierCurrentSpeeds,floodCheckBridge,reviewBridgeFloods,returnArchCentring,forcesBridgesTick,type FloodCheck} from './bridges';
export {withBearing,footprintBearing,deepFoundationReady,setFootingSkip,footingSkip,foundationStress,foundationWearMultiplier,forcesFoundationsTick,retrofitQuote,retrofitIssue,queueFootingRetrofit,settling,settleCause,type RetrofitQuote} from './foundations';
export {STRUCTURE_RULES,wallMaterial,storeysOf,maxStoreysFor,nextStructureState,windMargin,structureWind,roofMethods,spanCapacity,applySpan,aisledOn,aisleQuote,structureApplies,assessStructure,reviewStructure,reviewStructures,failingCountdown,collapseStructure,structureLossEvents,raiseQuote,raiseIssue,queueRaise,braceQuote,reinforceIssue,queueReinforce,forcesBuildingsTick,sanitizeBuildingForces,type WallMaterial,type StressCause,type BuildingStress,type StructureAssessment,type StructureReview} from './buildings';

/** True when this game runs the forces layer. */
export const forcesEnabled=(s:Pick<GameState,'forces'>)=>s.forces!==undefined;
/** Switch the layer on for a game (idempotent). */
export function ensureForcesState(s:GameState){s.forces??=emptyForcesState();return s.forces;}

registerStateSanitizer('forces:schema',sanitizeForcesState);
/** F1: bridge flood checks and arch centring. Returns at once when state.forces is absent. */
registerTickHook('forces:bridges',forcesBridgesTick);
/** F2: settling wear for buildings whose required footing was skipped, and retrofit completion. Returns at once without state.forces. */
registerTickHook('forces:foundations',forcesFoundationsTick);
/** F3: building margins (span, storeys, wind, settling), Failing countdown and collapse, raise/brace job completion. Returns at once without state.forces. */
registerTickHook('forces:buildings',forcesBuildingsTick);
registerStateSanitizer('forces:buildings',sanitizeBuildingForces);
/** F4: surfaced-road projects advance about once a sim second. Returns at once without state.forces. */
registerTickHook('forces:roads',forcesRoadsTick);
registerStateSanitizer('forces:roads',sanitizeRoadSurfaces);
/** F5: global wet level steps on the weather (about every FORCES.mud.stepSeconds). Returns at once without state.forces. */
const mudAcc=new WeakMap<object,number>();
export function forcesMudTick(g:Game,dt:number){
 const f=g.state.forces;if(!f||!(dt>0))return;
 const acc=(mudAcc.get(g.state)||0)+dt;if(acc<FORCES.mud.stepSeconds){mudAcc.set(g.state,acc);return;}
 mudAcc.set(g.state,0);f.wet=stepWet(f.wet,g.state.weather,acc);
}
registerTickHook('forces:mud',forcesMudTick);

export {FIRE_RULES,emptyFireState,ensureFireState,fireEnabled,isBurning,burningBuildings,flammability,suppression,blockedLine,igniteBuilding,spreadChance,tickFire,firebreakCost,firebreakIssue,queueFirebreak,sanitizeFireState,type FireState,type Burn,type FireBreak,type FireEnd,type FireCause} from './fire';
/** D1: village fire check, about every 6 sim seconds. Returns at once without state.fires. */
registerTickHook('forces:fire',tickFire);
registerStateSanitizer('forces:fire',sanitizeFireState);

export {GRID_FIRE_CAUSES,gridSize,cellOf,cellCentre,gridSpreadChance,gridSpreadStep,gridDryness,gridFireOn,activeGridFires,burningGridCells,isGridBurning,buildGridIndex,igniteGridAt,raidArson,raidTorch,advanceGridFires,gridFireCheck,forcesFireGridTick,sanitizeGridFireState,type GridFire,type GridFireState,type GridFireCause,type GridIndex,type SpreadCtx} from './fireGrid';
export {bucketCrew,callCrew,waterSource,bucketLine,fightFire,type BucketLine,type WaterSource} from '../fireFighting';
export {douseBurn} from './fire';
/** F6: grid wildfire over fuel classes, about every 6 sim seconds. Returns at once without state.forces and state.fires. */
registerTickHook('forces:fireGrid',forcesFireGridTick);
/** D2: fire response: drought and flood events, goods lost and injuries, steward; one pass per D1 check. Returns at once without state.fires. */
export {RESPONSE_RULES,setFireSteward,stewardTeams,stewardPass,tickFireResponse,sanitizeResponse} from './fireResponse';
export {DISASTER_RULES,disasterOpen,tickDisasters,type Disaster} from './fireDisasters';
export {fireHooks} from './fire';
registerTickHook('forces:fireResponse',tickFireResponse);
/** FIRE2: water chains and soak, one pass per D1 check; dormant unless state.fires.strategy is set (fireStrategyVersion 1). */
export {STRATEGY_RULES,orderWaterChain,clearForBreak,chainWater,chainView,fireStatusLine,roofWord,crewNeeded,chainSlot,strategyOn,tickFireStrategy,tickWaterCarriers,sanitizeStrategy,type Chain,type ChainSource} from './fireStrategy';
import {tickFireStrategy,tickWaterCarriers} from './fireStrategy';
registerTickHook('forces:fireStrategy',tickFireStrategy);
registerTickHook('forces:waterCarriers',tickWaterCarriers);
