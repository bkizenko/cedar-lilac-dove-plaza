/**
 * F0 forces core (claude/DESIGN-forces-layer.md section 1.2): the one tuning file for the forces layer.
 * Every number the layer uses lives here. All values are design starting points, not measurements.
 * Wind-by-weather is NOT here: E2's WIND_RULES.weather (src/game/wind.ts) is the single weather-to-wind table.
 */
import type {Weather} from '../types';

export type Carrier='person'|'sled'|'pack'|'handcart'|'draftCart';
export type Surface='offTrail'|'trail'|'beaten'|'surfaced'|'snow';
export type Bearing='rock'|'firm'|'soft'|'wet';
export type StructureState='sound'|'strained'|'failing'|'collapsed';
export const CARRIERS:readonly Carrier[]=Object.freeze(['person','sled','pack','handcart','draftCart']);
export const SURFACES:readonly Surface[]=Object.freeze(['offTrail','trail','beaten','surfaced','snow']);
export const WEATHERS:readonly Weather[]=Object.freeze(['clear','mist','rain','storm','frost','golden','flood','drought']);

type WeatherRow={/** 0..1 how much this weather wets the ground per weather tick */wet:number;/** 0..1 how much it dries ground and fuel */dry:number};
type LoadRow={/** pace at a full load (fraction 1); people use carriedLoad.burdenPace instead */loadedSpeed:number;/** exponent on climbPace: >1 worse uphill than a walker, <1 better */gradeExponent:number;surface:Record<Surface,number>;/** pace lost at full wetness on unsurfaced ground */mud:number};

function deepFreeze<T>(o:T):T{if(o&&typeof o==='object'){for(const v of Object.values(o as object))deepFreeze(v);Object.freeze(o);}return o;}

export const FORCES=deepFreeze({
 version:1,
 wind:{
  /** Strength at which a windmill gives its legacy (pre-forces) clear-weather power: E2's clear-weather value. */millReferenceStrength:.72,
  /** windmillSite.powerIndex (metres of effective rise) that counts as fully exposed (exposure 1). */fullExposureMetres:8,
  /** Height at which windLoad's height factor is 1. */referenceHeightMetres:6,
 },
 weather:{
  clear:{wet:0,dry:.5},mist:{wet:.1,dry:.1},rain:{wet:.6,dry:0},storm:{wet:.9,dry:0},
  frost:{wet:0,dry:.2},golden:{wet:0,dry:.6},flood:{wet:1,dry:0},drought:{wet:0,dry:1},
 } satisfies Record<Weather,WeatherRow>,
 ground:{
  /** Plain ground with soil deeper than this bears as 'soft'. */deepSoilMetres:2.5,
  /** Footprint half-size (metres) used for the point flood test in bearing(). */floodProbeMetres:2,
 },
 slope:{
  /** Steepest rise/run a wheeled carrier will take; above it the carrier refuses (pace 0). Others: no limit. */
  wheelGradeLimit:{person:Infinity,sled:Infinity,pack:Infinity,handcart:.2,draftCart:.24} satisfies Record<Carrier,number>,
 },
 load:{
  // loadedSpeed mirrors HAULAGE.sled/pack/cart.loadedSpeed and DRAFT_CART_RULES.loadedSpeed (asserted in forces-rules test).
  person:{loadedSpeed:1,gradeExponent:1,surface:{offTrail:1,trail:1.05,beaten:1.08,surfaced:1.1,snow:.85},mud:.1},
  sled:{loadedSpeed:.88,gradeExponent:1.5,surface:{offTrail:.8,trail:.9,beaten:.95,surfaced:.9,snow:1.15},mud:.1},
  pack:{loadedSpeed:1,gradeExponent:.8,surface:{offTrail:1,trail:1.05,beaten:1.08,surfaced:1.1,snow:.85},mud:.1},
  handcart:{loadedSpeed:.94,gradeExponent:1.6,surface:{offTrail:.7,trail:.95,beaten:1.15,surfaced:1.3,snow:.6},mud:.45},
  draftCart:{loadedSpeed:.9,gradeExponent:1.4,surface:{offTrail:.72,trail:.97,beaten:1.18,surfaced:1.35,snow:.62},mud:.4},
 } satisfies Record<Carrier,LoadRow>,
 /** F4: how ground under a traveller reads as a Surface, and the paid surfaced-road stage. */
 surface:{
  /** routeWear corridor wear at or above: 'beaten' (ROUTE_RULES.beaten). */beatenWear:.75,
  /** routeWear corridor wear at or above: 'trail' (ROUTE_RULES.faint). */trailRouteWear:.1,
  /** legacy trail-cell wear above: 'trail' (trails.pathPace starts its bonus at .4). */trailCellWear:.4,
  /** seasonMix().snow above: unsurfaced ground is 'snow' (the HUD calls this snow cover). */snowFrom:.55,
  /** Sim seconds a per-cell surface reading stays cached (routeWear rebuilds its field every 3 s). */cacheSeconds:3,
 },
 road:{
  /** Goods per metre of corridor length to surface a beaten route (gravel bed and kerb). */stonePerMetre:.5,woodPerMetre:.1,
  /** Labour per metre; the project advances at one metre per this many sim seconds. */workSecondsPerMetre:1.5,
  /** At most this many surfacing projects (open or finished) per game. */maxRoads:48,
  /** A finished road never fades below this trip count (wear stays above 'beaten'). */keepTrips:10,
 },
 structure:{/** margin at or above: sound */sound:1,/** at or above: strained */strained:.75,/** at or above: failing; below: collapsed */failing:.5},
 /** F5: mud (design 5.2). Wet level is one saved number, 0..1, stepped on the weather tick. */
 mud:{
  /** Wet level gained per sim second at weather wet 1 / lost per sim second at weather dry 1. */risePerSecond:.004,fallPerSecond:.0025,
  /** Seconds between wet-level steps (the weather tick hook accumulates dt to this). */stepSeconds:5,
  /** Wet level at or above which the ground counts as saturated: bearing drops one class. */saturatedFrom:.8,
  /** Wetness multiplier by drainage class (clamped to 1 after scaling). */drainage:{drains:.55,normal:1,holds:1.3},
  /** Grade (rise/run over 4 m) at or above which a slope drains. */drainSlope:.15,
  /** Extra route trips counted per walked trip at wet level 1 on an unsurfaced corridor (ruts). */rutTrips:1,
  /** F3 margin for a settling building on soft or wet ground while saturated (Failing), instead of foundationMargin. */saturatedFoundationMargin:.65,
 },
 /** F5: sailing consequences (design 1.3 point 3). */
 sail:{
  /** Wind strength (E2 force, clear .72, storm about 1.3 to 1.45, gale circling a storm higher) at which a raised rig wears faster. */galeStrength:1,
  /** Extra rig wear multiplier per unit of strength above galeStrength. */galeRigWear:6,
  /** Storm damage multiplier is 1 + stormLoadExtra * vesselLoad fraction (clamped 0..1): an empty hull takes 1, a full one 2. */stormLoadExtra:1,
 },
 /** F6: grid wildfire over fuel classes (design 5.3), layered on D1's building fire (forces/fire.ts, state.fires). Records live in state.forces.fires; checked on a coarse interval, never per frame. */
 fireGrid:{
  /** Coarse grid cell size in metres. */cell:6,
  /** Sim seconds between fire checks (ignition and spread both run here). */checkSeconds:6,
  /** Hard caps: burning cells over all fires; fire records kept. */maxCells:64,maxRecords:32,
  /** Burnt-out cells remembered per fire so they do not burn twice. */maxDone:128,
  /** Ignition needs dryness (see fireDryness) and wind strength at or above these. */ignitionDryFrom:.78,ignitionWind:.3,
  /** Lightning needs a storm, ground not yet wet (1 - wet level at or above), and a gale-ish wind. */lightningDryFrom:.6,lightningWind:.8,
  /** Chance per check: a ripe field is burnt (stubble burn); a storm strikes a tree. Building ignition is D1's. */fieldChance:.01,lightningChance:.08,
  /** A raiding party torches a looted building with this chance (hashed on seed and building). */torchChance:.4,
  /** Fuel by class: thatch and wattle, timber frame, standing crop, dry forest (scaled by tree count), grass. Stone and tile are 0. */
  fuel:{thatch:1,timber:.7,crop:.8,forest:.6,grass:.2},
  /** Trees in a cell for forest fuel to reach its full value. */forestFullTrees:6,
  /** Spread chance per burning cell, neighbour and check: base * fuel * (dryBase + dryGain * dryness) * wind term. */spreadBase:.45,dryBase:.3,dryGain:.7,
  /** Wind term: downwind (alignment 1) = 1, crosswind about the middle, upwind = upwind. Multiplied by min(windCap, windBase + strength). */windCrossFloor:.35,upwind:.04,windBase:.4,windCap:2,
  /** A cell burns this many sim seconds, then is spent. */burnSeconds:60,
  /** Rain ends fires when the weather's wet factor is at least this AND the ground wet level has reached rainEndsGround. */rainEndsWet:.6,rainEndsGround:.3,
  /** Burnt trees regrow no sooner than this many seconds (stump, then replanting as in cultivation). */forestRegrowSeconds:240,
  /** A raid torch fails on ground this wet (state.forces.wet). */torchWetFrom:.5,
  /** Bucket line: people needed, how far they come from, how far water may be, labour seconds to put a building out, litres a cistern gives per check; idle workers within callReach are sent to the fire. */
  fight:{crewMin:3,crewMax:8,crewReach:30,callReach:90,standMetres:9,waterReach:40,bucketSeconds:24,cisternLitres:150},
 },
 /** Floor on any carryPace result that is not a refusal, so a unit never stalls on a legal step. */minimumPace:.2,
} as const);
