import {CHARIOT_BACK} from '@/game/longBodies';
import {burntShare} from '../game/forces/fire';
import {ridesCamel} from '../game/nomads';
import {landSkin} from './landSkin';
import {raisedBy} from '@/game/raisedBy';
import {strangeGround} from './strangeGround';
import {GunSmokeLayer} from './gunSmokeLayer';
import {BattleDust} from './battleDust';
import {arrowsInShield} from '../game/arms/shields';
import {HealthBars,inFight} from './healthBars';
import {chosenShips} from '../game/sea/orders';
import {windShare} from '@/game/eras/grid';
import {boatClass} from '../game/boatClasses';
import {AGE_TYPES} from "../game/ages/table";
import {isEquine,isBovine} from '@/game/animalSpecies';
import {SceneResidency} from './sceneResidency';
import {resourceOwner,resourceSourceIndex,syncResources} from './resourceInstances';
import {bridgeDeckPose} from './bridgeDeckPose';
import {newVisibleScan,scanVisibleUnits,publishInstances,uploadLiveSlots} from './frameLists';
import {MethodRecordLayer} from './methodRecordLayer';
import {GroundItemLayer} from './groundItemLayer';
import {hiddenIndoors,indexWorkplaces} from '@/game/workPose';
import {WorkCueLayer} from './workCueLayer';
import {TradeVisualLayer} from './tradeVisualLayer';
import {DraftCartLayer,DRAFT_CART_RENDER,draftCartMatrix} from './draftCartLayer';
import {HaulLayer,fillOf} from './haul/haulLayer';
import {packAnimalPosition} from '@/game/packAnimalState';
import {mountOf} from '@/game/siege/riding';
import type {Cargo} from './haul/models';
import {SiegeRamLayer} from './siegeRams';
import {SiegeEngineLayer} from './siegeEngines';
import {GunLayer,gunTeam} from './gunLayer';
import {wallFace} from './wallFace';
import {belowPlanks} from '@/game/ships/decks';
/** Rowers under a deck are not drawn from afar: only their oars are seen. */
const rowsUnseen=(g:Game,u:{boat?:{id:number};facing:number})=>{const b=g.state.boats?.find(b=>b.id===u.boat!.id);return!!b&&belowPlanks(b,u.facing-b.facing);};
import {VolcanoLayer} from './volcanoLayer';
import {eruptionsOf} from '../game/volcano';
import {AirLayer} from './airLayer';
import {SailRigs} from './sailRigs';
import {InstanceCameraCull} from './instanceCameraCull';
import {HousingPacketLayer} from './housingPackets';
import {BridgePierLayer} from './bridgePierLayer';
import {BridgeFallLayer} from './bridgeFallLayer';
import {ForcesScene,buildingLean} from './forces';
import {queueSceneSfx} from './characterAnim';
import{civicPartColor}from'./classicalBuildings';
import{BuildingGroundingLayer}from'./buildingGrounding';
import {countEntityFrustum,type CensusSource} from './entityFrustumCensus';
import {fishMarkerHeight} from './resourceSurface';
import {KnownBanks} from './knownBanks';
import {beginRendererFrame,rendererFrameMetrics,type RendererFrameMetrics} from './renderMetrics';
import{HullFleet}from'./hullFleet';
import{HarbourParts}from'./harbourParts';
import{SeaFight}from'./seaFight';
import{BoatOars,liveHullMatrix,visibleBoats}from'./boatOars';
import type {Riverboat} from '../game/boats';
import {snowing} from '../game/snow';
import {bindSnowCap,carvedSnowUniform} from './roofSnow';
import {hasBuildingCraftsmanship,buildingCraftsmanship,makeCraftsmanshipAttribute,bindCraftsmanship} from './buildingCraftsmanship';
import {disposeBuildingSurfaceTextures} from './buildingSurfaces';
import type {CameraGround} from './cameraClearance';
import {FixedOrbitCameraCollision, FIXED_ORBIT_RULES} from './fixedOrbitCollision';
import {panMetresPerSecond} from '@/game/cameraInput';
import {buildingCharacter} from './buildingCharacter';
import {villageFireSources,applyVillagePointLightBudget} from './villageFireRender';
import {wildlifeInstanceAnimals,growWildlifeMesh} from './wildlifeInstances';
import {AnimalAdapter,FishAdapter,readAnimalSet,type AnimalRow} from './animalAdapter';
import {seasonSecondsOf} from '@/game/calendarPacing';
import {FibreWorkLayer} from './fibreWorkLayer';
import {BasketLayer} from './basketLayer';
import {PenFenceLayer} from './penFenceLayer';
import {HenLayer} from './henLayer';
import {JarLayer} from './jarLayer';
import {WaterVesselLayer} from './waterVesselLayer';
import {WornGarmentLayer} from './wornGarments';
import {WornArmorLayer} from './wornArmor';
import {battleColours,PeopleAdapter} from './peopleAdapter';
import {WalkerHands,type WalkerPose} from './walkerHands';
import {unitFeedbackVisible,pointerNearPerson,MAX_SELECTION_RINGS} from '../game/unitFeedback';
import {activeRaider} from '../game/defense';
import {admitVisibleUnits} from './unitRenderAdmission';
import {ensureInstanceCapacity} from './instanceCapacity';
import {ExcavationLayer} from './excavationLayer';
import {FireLayer} from './fireLayer';
import {flameClock,flameMaterial,hearthFlameGeometry} from './flame';
import {excavationTerrain} from '../game/excavation';
import {WildPlantLayer} from './wildPlants';import {PlotLayer} from './plotLayer';import {MooringLayer} from './mooringLayer';
import {isStoneCamp} from '../game/stoneStages';
import {wildPlantsEnabled,habitatKindAt} from '../game/ecology';
import {LandContinuation} from './landContinuation';
import {HorizonRing} from './horizonRing';
import {TowerPlatformLayer} from './towerPlatformLayer';
import {setBuildingWeather} from './buildingTextures';
import {GhostIdentity} from './ghostIdentity';
import {CarvedBuildingLayer,BUILDING_DETAIL_BUDGET,carvedGeometry,createCarvedMaterial,type CarvedInstance} from './carvedBuildingLayer';
import {carvedDaylightGrade,CARVED_LIGHT_RIG} from './carvedPalette';
import {habitatForProvince,habitatForBaseKind} from './carvedHabitat';
import {provinceAt} from '../game/ecologicalProvinces';
import {carvedType} from './buildingStyleMap';
import {villageHeraldry} from './villageIdentity';
import {facesPlaza,nearestAnchor,plazaQuarterTurns} from './placementFacing';
import {lineIndex,joinMaskFor,LINE_CELL,LINE_OF_TYPE,waterSideFor} from './carvedLines';
import {JOIN} from './buildingHelpers';
import {wallPieces} from '../game/wallCurve';
import {fabricContext,homeStoreys} from '@/game/buildingFabric';
import {hearthHeating} from '@/game/survivalNeeds';
import {towerPlatformGeos,towerPlatformGeometryKey} from './towerPlatformKit';
import type {TowerPlatform} from '../game/towerPlatforms';
import {gateOrientation,type GateFacing} from '../game/gateGeometry';
import {GRAPHICS_RULES,graphicsPixelRatio} from '../game/graphics';
import {initialEffective,TREE_DETAIL,type TreeStep} from '../game/graphicsSettings';
import {buildingTierAt,getDetailLevel,setDetailLevel,loadDetailLevel,rememberDetailLevel,shadowHalfExtent,DETAIL_RULES,type DetailLevel} from '../game/detailLevel';
import {DrawDistanceGovernor,drawBands,type DrawBands,type DrawDistance} from '../game/drawDistance';
import {currentRenderStyle,type RenderStyle} from './renderStyle';
import {loadMapStyle,rememberMapStyle,type MapStyle} from './mapStyle';
const _v0Sun=new THREE.Vector3();
import {StrangeLand,strangeSky,DECK_RADIUS} from './strangeLand';
import {painterAtmosphere,makePainterSky,PAINTER_GRADE_SHADER} from './painterAtmosphere';
import {painterSway} from './painterVegetationMaterial';
import {setBuildingGrammar} from './buildingFamilies';
import {skinOfTeam} from '@/game/skinState';
import {societyPaletteCached} from '@/game/palette/society';
import {earnedHex,type PaletteAllowance} from '@/game/palette/rules';
import {earnSkin} from './eraPalette';
import {WonderLayer} from './wonderLayer';
import {EngineLayer,enginesAbout} from './engineLayer';
import {TrainLayer,railsAbout} from './trainLayer';
import {trainPace} from './trainPace';
import {KINDS} from '../game/eras/solar/system';
import {BEND_GLSL,bendUniform,bendAt,bent,setBend,teachBend} from './worldBend';
import {ballRadius} from '../game/eras/solar/craters';
import {LorryLayer} from './lorryLayer';
import {smoothTime} from './seaClock';
import {motorOf} from '../game/lorryRules';
import {LinerLayer,airportsAbout,seatFliers} from './linerLayer';
import {WreckFires} from './wreckFires';
import {CHIEF,StandardLayer} from './standardLayer';
import {FallenArmsLayer} from './fallenArmsLayer';
import {HallBorders} from './hallBorders';
import {RuinLayer} from './ruinLayer';
import {ruinViews} from '../game/ruinsWorld';
/** Banners hang at half-mast this many sim seconds after a succession (two dynastic years). */
const MOURNING_SECONDS=180;
import {millPowerKw,millIsWorking,MILL_RULES} from '@/game/millPower';
import {watermillSite} from '@/game/waterWorks';
import {setCarvedPalette} from './carvedPalette';
import {ContourFields} from './contourFields';
import {FieldSnapMarks} from './fieldSnapMarks';
import {FieldDrape,stripsOf,type DrapePiece} from './fieldDrape';
import {fieldWater} from '../game/irrigation';
import {IrrigationLayer} from './irrigationLayer';
import {RoadLayer} from './roadLayer';
import {StreetLayer} from './streetLayer';
import {homeStanding} from '../game/wealth/standing';
import {WaysLayer} from './build3d/late/waysLayer';
import {BiomeSceneLayer,biomeSurfaceAttributes,biomeSurfaceAttributesSteps} from './biomeSceneLayer';
import type {EcologicalProvinceGrid} from '../game/ecologicalProvinces';
import {TerrainSurface,duneSandWeight} from './terrainSurface';
import {TerrainLightmap} from './terrainLight';
import {ExploredGround,SpanWalk,joinSpans,seasonMoved,GROUND_PAINT_RULES,type SeasonLook} from './exploredGround';
import {PainterGround,blurGrid,smoothTileNormals,smoothGridNormals} from './painterGround';
import {geologyFor,geologyForSteps,dropGeology,type SurfaceGeology} from './painterGeology';
import {installPainterFog} from './painterFog';
import {WalkerContacts} from './walkerContacts';
import {ContactShadowMap} from './painterContact';
import {ExploredPool} from './exploredPool';
import {MistSheet} from './mistSheet';
import {installLampLight} from './lampLight';
import {ShaderWarmth} from './shaderWarmth';
import {RENDER_SCALE_RULES,RenderScaleGovernor} from '../game/renderScale';
const REVEAL_SECONDS=1.6;
/** The graphics tier's pixel ratio times the adaptive render scale (src/game/renderScale.ts). */
function scaledPixelRatio(scale:number,q:Parameters<typeof graphicsPixelRatio>[0],w:number,h:number,device=1){return scale>=1?graphicsPixelRatio(q,w,h,device):Math.max(.5,graphicsPixelRatio(q,w,h,device)*scale);}
import {RouteFieldMap,routeRibbons} from './routeField';
import {WaystationLayer} from './waystationLayer';
import {routesEnabled,routeCorridors} from '../game/routeWear';
import {trailStampTexture,painterNodeRock} from './painterTrees';
import {makeDepthWater,addLocalWaters,addLocalWatersSteps,type RenderWaterBody,type RenderWaterfall} from './depthWater';
import {seaSurfaceY} from '../game/localWater';
import {CampVisual} from './campVisual';
import {landscapeSample,LANDSCAPE_ART_RULES,ATMOSPHERE_RULES,atmosphericDensity} from './landscapeArt';
import {foundationProfile,terrainLaidWorkplace,setGroundPlanProvider,type DrawnGroundPlan} from './foundations';
import {groundPlanOf} from './groundPlan';
import {FieldSurface} from "./fieldSurface";
import {daylightArt} from './daylightArt';
import {shorelineAt} from './shoreline';
import {plotModules} from './plotModules';
import {expandedGrainWorkplace} from '../game/plots';
import {compactGrainWorkplace} from '../game/cerealRules';
import {architectureStyle,localArchitecture} from "./architecture";
import {TRAIL_GRID} from "@/game/trails";
import {trailRibbons} from "@/game/trailRibbons";
import {buildingQuarterTurns,turnedFootprint} from "@/game/footprints";
import {placementFootprint,SIZE_TIERS,type SizeTierId} from "@/game/buildingTraits";
import {siteRecord} from "@/game/slopeTiers";
import {foundationBoxes} from "@/game/siteFoundation";
import {hillFieldLines,HILL_RULES} from "@/game/hillFarming";
import {carvedVariantFor,variantSpec,carvedBuildingSpec} from './buildingStyleMap';
import {buildingNight} from './buildingTextures';
import {buildCarvedMesh} from './carvedMesh';
import {buildingGroundSupports} from './buildingGrounding';
import {TORCH} from '../game/nightRaid';
import {torchBearers,torchTips} from './human/humanLayer';
import * as THREE from "three";
import {BlowLayer,blowOn} from './blows';
import {LooseHorses,type Mounted} from './looseHorses';
import {arrowShape} from './arrowShape';
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { FinishPass, GlowPass } from "./finishPass";
import { BUILDINGS, FOW, LUMBER_R, MAP, QUARRY_R, TEAM_STYLE } from "@/game/constants";
import type { Game } from "@/game/sim";
import type { BldType, UnitType, ResKind } from "@/game/types";
import type { HaulageKind } from "@/game/haulage";
import { carryingCapacity } from "@/game/haulage";
import type { FarmToolUnit } from "@/game/farmTools";
import { draftTractionReady, farmToolRate } from "@/game/farmTools";
import { calendar } from "@/game/settlement";
import {carcassAvailable} from "@/game/hunting";
import { isFertile } from "@/game/worldgen";
import {drainSteps,scaleSteps,type Steps} from "@/game/steps";
import {runSliced,type SliceOptions} from "@/game/runSliced";
import {
  buildingGeos,
  bushGeo,
  firepitGeo,
  goatGeo,
  horseGeo,
  cattleGeo,
  sheepGeo,
  deerGeo,
  boarGeo,
  birdGeo,
  makeMaterials,
  pineGeo,
  rockGeo,
  skyGeo,
  unitGeo,
  haulageGeo,
  canoePaddleGeo,
  riverboatGeo,
  cargoGeo,
  farmToolHeadGeo,
  woodenArdGeo,
  fishGeo,
  dockPostGeo,
  type MatKit,
} from "./meshes";

const UNIT_TYPES: UnitType[] = [
  "worker",
  "spearman",
  "archer",
  "swordsman",
  "cavalry",
  "leader",
  "warden",
  "ranger",
  "hoplite",
  "pikeman",
  "arquebusier",
  "rifleman",
  "fieldGun",
  "tank",
  "gunner",
];
export const BLD_TYPES: BldType[] = [
  "trainingGround","threshingFloor","fibreWorkshop","potter","kiln","smokehouse","grindingStone","oven","hearth","butcher","dryrack","tanner","tailor","snare","stakePit","graves","henhouse","vineyard","press",
  "palisade", "gate", "stonewall", "trench", "moat",
  "townhall",
  "cornerstone",
  "hut", "house",
  "farm",
  "pen",  "lumber",
  "workshop",
  "quarry",
  "dock",
  "bridge",
  "warehouse",
  "barracks",
  "forge",
  "watchtower",
  "temple",
  "market",
  "keep",
  "stables",
  "university",
  "inkhouse",
  "ironworks",
  "brickworks",
  "colliery",
  "powerStation",
  "machineShop",
  "telegraphOffice",
  ...AGE_TYPES,
  "cairn",
  "grove",
  "well",
  "cistern",
  "greatCistern",
  "watermill",
  "windmill",
  "aqueduct",
  "canal",
];

/** Types whose shipped look is terrain-laid or modular; Option H never replaces them. */
/** Types still drawn by the current (non-carved) path: field/pen crop and fence layers, the lumber yard's stacks, terrain-carving earthworks and the pitched bridge. Everything else is carved. */
const EARLY_LAND=new Set<string>(['lumber','snare','henhouse']);
const CARVED_KEEP_CURRENT=new Set<string>(['farm','pen','trench','moat','bridge','lumber','snare','vineyard']);
const NO_HALLS:{id:number;x:number;z:number;team:number}[]=[];
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _bridgeEuler = new THREE.Euler(0,0,0,'YXZ');
const _c = new THREE.Color();
const _trailColor = new THREE.Color(), _trailColorB = new THREE.Color(), _trailColorC = new THREE.Color();
const _ray = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hit = new THREE.Vector3();
const _haulMatrix = new THREE.Matrix4();
const _haulEuler = new THREE.Euler(0, 0, 0, "YXZ");
const CARGO_COLORS = {food:"#c5ad71",wood:"#73502f",stone:"#a2a3a2",copper:"#bc7a4c",iron:"#666e78"};
const FARM_TOOL_COLORS = {stoneHoe:"#bcb6a6",copperTools:"#d38a55",ironTools:"#afbdc7"};

/** Soft radial warm pool (additive, no depth write) drawn flat on the ground under lit fires. */
function buildLawnGlow(): THREE.InstancedMesh {
  const N = 32, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const r = Math.hypot((x + .5) / N - .5, (y + .5) / N - .5) * 2, a = Math.max(0, 1 - r), v = Math.pow(a, 1.6) * .6;
    const i = (y * N + x) * 4; d[i] = 255 * v; d[i + 1] = 150 * v; d[i + 2] = 60 * v; d[i + 3] = 255 * v;
  }
  const tex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true; tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const m = new THREE.InstancedMesh(geo, mat, 48);
  m.frustumCulled = false; m.count = 0; m.renderOrder = 2;
  return m;
}

function instCap(mesh: THREE.InstancedMesh) {
  return ((mesh.instanceMatrix.array as Float32Array).length / 16) | 0;
}

function makeSunSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  g.addColorStop(0, "rgba(255,252,240,1)");
  g.addColorStop(0.14, "rgba(255,230,170,0.85)");
  g.addColorStop(0.36, "rgba(255,180,80,0.28)");
  g.addColorStop(0.62, "rgba(255,150,60,0.07)");
  g.addColorStop(1, "rgba(255,140,50,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Presentation residency only: off-screen agents and structures continue to simulate.
/** The horse under a rider carries a broad block body: a little larger than at pasture, the lancer's the largest. */
const HORSE_SIZE={elephant:1.02,bow:1.36,chariot:1.3,light:1.36,plain:1.42,lancer:1.52} as const;
export class WorldView {
  foundations:BuildingGroundingLayer|null=null;
  mapSize=MAP;
  renderer: THREE.WebGLRenderer;
  latestRenderMetrics:RendererFrameMetrics|undefined;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  mats: MatKit;
  terrain: THREE.Mesh;
  water: THREE.Mesh;
  hemi: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
  fill: THREE.AmbientLight;
  hearth: THREE.PointLight;
  /** warm light pool laid on the ground under lit fires (render only; follows real lit hearths/pits) */
  private lawnGlow?: THREE.InstancedMesh;
  torchLights: THREE.PointLight[] = [];
  look = new THREE.Vector3(0, 1.2, 0);
  private cameraGround:CameraGround|null=null;
  private cameraGroundRevision:(()=>number)|null=null;
  private cameraCollision=new FixedOrbitCameraCollision();
  /** Keep the camera inspection hook used by the native scene diagnostics. */
  private cameraClearance=this.cameraCollision;
  /** 0 looks north, so up on the screen is up on the map */
  yaw = 0;
  pitch = 0.38;
  dist = 58;
  private requestedZoomDistance:number|null=null;
  pan = { x: 0, z: 0 };
  treesTrunk!: THREE.InstancedMesh;
  treesLeaf!: THREE.InstancedMesh;
  rocks!: THREE.InstancedMesh;
  copper!: THREE.InstancedMesh;
  iron!: THREE.InstancedMesh;
  /** Ladder A lodes: tin (pale grey), brine crust (white), silver-lead (blue-grey), coloured per instance. */
  lodes?: THREE.InstancedMesh;
  bushes!: THREE.InstancedMesh;
  fish: THREE.InstancedMesh | null = null;
  grass: THREE.InstancedMesh | null = null;
  bldMeshes = new Map<
    BldType,
    { timber: THREE.InstancedMesh; roof: THREE.InstancedMesh; extra?: THREE.InstancedMesh }
  >();
  private towerPlatforms:TowerPlatformLayer|null=null;
  /** Option H adapter (C10 / WQ-11). 'current' is the shipped look and the default; 'carved' routes eligible
   * finished-or-growing buildings through CarvedBuildingLayer. Terrain-laid, fort, bridge and modular
   * buildings always keep the current renderer so footprints, collision and terrain stay exact. */
  private styleId:RenderStyle=currentRenderStyle();
  private renderStyle:'current'|'carved'=this.styleId==='current'?'current':'carved';
  /** Map look (2026-11 overhaul). 'painterly' is the default; 'classic' is the archived Codex-era map look. Changing it needs a rebuild(game). */
  mapStyle:MapStyle=loadMapStyle();
  private classicSky:THREE.Material|null=null;
  private painterSky:THREE.ShaderMaterial|null=null;private mistSky={value:1};
  private gradePass:FinishPass|null=null;
  setMapStyle(style:MapStyle,remember=true){if(style!==this.mapStyle){this.mapStyle=style;if(remember)rememberMapStyle(style);this.applyMapStyleScene();this.setupComposer();}}
  getMapStyle(){return this.mapStyle;}
  /** Force the next sync to repaint the season-dependent ground and plant colours (used by render tools and style switches). */
  seasonDirty(){this.seasonAcc=1;this.lastSnow=-1;}
  private carvedLayer:CarvedBuildingLayer|null=null;
  private carvedOwners=new Map<THREE.Object3D,import("@/game/types").Building[]>();
  /** Select the world look: 'village' (new default grammar + natural palette), 'optionH' (legacy carved honey) or 'current' (original blocks). */
  setStyle(style:RenderStyle){
    this.styleId=style;this.renderStyle=style==='current'?'current':'carved';
    setBuildingGrammar(style==='optionH'?'legacy':'village');setCarvedPalette(style==='optionH'?'honey':'village');
  }
  getStyle():RenderStyle{return this.styleId;}
  /** CivSkins (civSkin.ts): when on (default, village style only) every society's buildings are drawn through its own skin; off = the neutral Village grammar for all. Never deletes the old grammars. */
  private skinsOn=(()=>{try{if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('skins')==='0')return false;}catch{/* on */}try{if(typeof localStorage!=='undefined'&&localStorage.getItem('hearthwild.skins')==='0')return false;}catch{/* on */}return true;})();
  setSkinsEnabled(on:boolean){this.skinsOn=on;}
  /** ERA-TRUE LOOK (rule 5): what each society has earned (pigments, forms), re-read from the game at most every few sim seconds. Every society, every render style. */
  private earnedOf(game:Game,team:number):PaletteAllowance{return societyPaletteCached(game,team);}
  getSkinsEnabled(){return this.skinsOn;}
  /** Per team: the ruler last seen and the sim time until which the banners hang at half-mast (a succession just happened). Visual only, never saved. */
  private mourning=new Map<number,{ruler:string;until:number}>();
  private updateMourning(game:Game){
    const soc=game.state.rulers?.societies;if(!soc)return;
    for(const [id,sr] of Object.entries(soc)){
      const team=Number(id),ruler=sr.dynasty?.rulerId;if(!ruler)continue;
      const m=this.mourning.get(team);
      if(!m)this.mourning.set(team,{ruler,until:0});
      else if(m.ruler!==ruler){m.ruler=ruler;m.until=game.state.time+MOURNING_SECONDS;}
    }
  }

  setRenderStyle(style:'current'|'carved'){this.setStyle(style==='carved'?'optionH':'current');}
  getRenderStyle(){return this.renderStyle;}
  private contourFields: ContourFields | null = null;
  private wildPlantLayer:WildPlantLayer|null=null;private plotLayer:PlotLayer|null=null;private moorings:MooringLayer|null=null;
  private landContinuation:LandContinuation|null=null;
  /** land, sea and forest masses beyond the playable square (horizonRing.ts) */
  horizon:HorizonRing|null=null;
  private horizonTint=new THREE.Color();
  private bankLayer:KnownBanks|null=null;
  private excavationLayer:ExcavationLayer|null=null;
  private fireLayer:FireLayer|null=null;
  private fieldSurface: FieldSurface | null = null;
  buildingSyncIn=0;
  private synchronizedGame:Game|null=null;
  private readonly residency=new SceneResidency();
  /** Smoothed visual growth scale per building id so a completed upgrade eases in rather than popping. */
  buildingInstances = new Map<THREE.Object3D, import("@/game/types").Building[]>();
  cargoMeshes = new Map<ResKind, THREE.InstancedMesh>();
  haulageMeshes = new Map<HaulageKind, THREE.InstancedMesh>();
  private packHorses: THREE.InstancedMesh | null = null;
  private packCattle: THREE.InstancedMesh | null = null;
  private packCattleOwners: import("@/game/types").Unit[] = [];
  private domesticCattleOwners: import("@/game/types").Building[] = [];
  private woodenArds: THREE.InstancedMesh | null = null;
  private woodenArdOwners: import("@/game/types").Unit[] = [];
  private packHorseOwners: import("@/game/types").Unit[] = [];
  private domesticHorseOwners: import("@/game/types").Building[] = [];
  canoePaddles: THREE.InstancedMesh | null = null;
  riverboats: THREE.InstancedMesh | null = null;
  hullFleet:HullFleet|null=null;
  private harbourParts:HarbourParts|null=null;private seaFight:SeaFight|null=null;
  private sailRigs:SailRigs|null=null;
  private boatOars:BoatOars|null=null;
  farmToolMesh: THREE.InstancedMesh | null = null;
  unitMeshes = new Map<UnitType, THREE.InstancedMesh>();
  private unitInstanceOwners = new Map<UnitType, import("@/game/types").Unit[]>();
  private penFences:PenFenceLayer|null=null;private hens:HenLayer|null=null;private jars:JarLayer|null=null;
  private wornGarments:WornGarmentLayer|null=null;
  private wornArmor:WornArmorLayer|null=null;
  /** Shared character rig (ASTRA-13); the legacy merged unit meshes stay as the archived set and as invisible picking proxies. */
  people:PeopleAdapter|null=null;
  private walkerContacts:WalkerContacts|null=null;
  private siegeRamLayer:SiegeRamLayer|null=null;
  private siegeEngines:SiegeEngineLayer|null=null;private gunLayer:GunLayer|null=null;private airLayer:AirLayer|null=null;private volcanoLayer:VolcanoLayer|null=null;
  private waterVessels:WaterVesselLayer|null=null;
  private baskets:BasketLayer|null=null;
  private housingPackets:HousingPacketLayer|null=null;
  private bridgePiers:BridgePierLayer|null=null;private bridgeFall:BridgeFallLayer|null=null;
  /** F8 forces scene: created on first sync of a game with state.forces; absent otherwise. */
  private forcesScene:ForcesScene|null=null;
  private methodRecordMarkers:MethodRecordLayer|null=null;
  private groundItems:GroundItemLayer|null=null;
  private workCues:WorkCueLayer|null=null;
  private draftCarts:DraftCartLayer|null=null;
  private tradeVisuals:TradeVisualLayer|null=null;
  private fibreWork:FibreWorkLayer|null=null;
  trailMesh!: THREE.InstancedMesh;
  private trailHalo: THREE.InstancedMesh | null = null;
  private trailSyncAt=-1;
  hoveredUnitId:number|null=null;
  /** First person: the controlled villager is not drawn for its own eye (no clipping into the head); the sim still animates and moves it. */
  hiddenUnitId:number|null=null;
  /** The body the player is in: how high it leaps, and what its hands do before the eye. */
  /** The colours of another world, while its map is open. */
  private awayLook:{low:string;high:string;sky:string;clouds?:true}|null=null;private awaySky=new THREE.Color();private strangeLand:StrangeLand|null=null;private awayDome:THREE.ShaderMaterial|null=null;private awayThin=false;
  walker:WalkerPose|null=null;private walkerHands:WalkerHands|null=null;
  previewUnitIds:ReadonlySet<number>|null=null;
  rings!: THREE.InstancedMesh;
  healthBars!: HealthBars;
  resourceRing!: THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;
  private buildingSelection!:THREE.LineSegments<THREE.BufferGeometry,THREE.LineBasicMaterial>;
  workRings!: THREE.InstancedMesh;
  ghost: THREE.Group;
  /** Terrain-fitting plinth/footing preview (world space, never rotated with the ghost) and the cache of carved ghost geometry per variant. */
  private ghostFoot=new THREE.Group();private ghostGeo=new Map<string,THREE.BufferGeometry>();private ghostGame:Game|null=null;private ghostBox=new THREE.BoxGeometry(1,1,1);
  private linePreview: THREE.InstancedMesh | null = null;
  arrows: THREE.InstancedMesh;
  huntingStones: THREE.InstancedMesh;
  smoke: THREE.Points;
  smokeGeo: THREE.BufferGeometry;
  gunSmoke: GunSmokeLayer;
  battleDust: BattleDust;
  smokePos: Float32Array;
  smokeTexture: THREE.DataTexture;
  flames!: THREE.InstancedMesh;
  pits!: THREE.InstancedMesh;
  floaters: THREE.Group;
  quality: "low" | "med" | "high" = "med";
  shadowsEnabled = GRAPHICS_RULES.defaultShadows as boolean;
  unitRingsEnabled = GRAPHICS_RULES.defaultUnitRings as boolean;
  sky: THREE.Mesh;
  sunDisc: THREE.Mesh;
  sunGlow: THREE.Mesh;
  bounce: THREE.DirectionalLight;
  deer: THREE.InstancedMesh | null = null;
  boars: THREE.InstancedMesh | null = null;
  wildGoats: THREE.InstancedMesh | null = null;
  wildHorses: THREE.InstancedMesh | null = null;
  wildCattle: THREE.InstancedMesh | null = null;
  domesticCattle: THREE.InstancedMesh | null = null;
  domesticHorses: THREE.InstancedMesh | null = null;
  wildSheep: THREE.InstancedMesh | null = null;
  domesticSheep: THREE.InstancedMesh | null = null;
  domesticGoats: THREE.InstancedMesh | null = null;
  birds: THREE.InstancedMesh | null = null;
  /** ?animals=legacy keeps the old merged animal meshes; otherwise the jointed rig layer draws animals and the old meshes stay as invisible picking proxies. */
  private animalSet=readAnimalSet();private animals:AnimalAdapter|null=null;/** carts, packs, saddles as blocks; the older shapes then only serve to be clicked on */private haul:HaulLayer|null=null;private fishAdapter:FishAdapter|null=null;
  private tmpCam = new THREE.Vector3();
  private disposed = false;
  private dockPosts: THREE.InstancedMesh | null = null;
  private megaliths: THREE.InstancedMesh | null = null;
  composer: EffectComposer | null = null;
  /** builds the shaders of things never drawn before beside the game */
  readonly warmth: ShaderWarmth;
  bloom: UnrealBloomPass | null = null;
  timeU = { value: 0 };
  godrays: THREE.Mesh[] = [];
  fowTex: THREE.DataTexture | null = null;
  fowData = new Uint8Array(FOW * FOW * 4);
  terrTex: THREE.DataTexture | null = null;
  terrData = new Uint8Array(FOW * FOW * 4);
  private terrBlur: Uint8Array | null = null;
  fowMesh: THREE.Mesh | null = null;
  /** Unexplored ground is not drawn (exploredDraw.ts); picking keeps the full ground. */
  /** some ground along the map border is explored: the world's edge may be drawn (see syncFow) */
  private edgeSeen = false;
  private mist: MistSheet | null = null;
  private groundViewProj = new THREE.Matrix4(); private groundFrustum = new THREE.Frustum();
  private exploredTerrain: ExploredPool | null = null;private cutIndex:THREE.BufferAttribute|null=null;
  private fowAt = -1e9;private fowTerrAt = -1e9;private fowWorld: unknown = null;
  /** wall-clock second each fog cell was first explored in this session (render-only): newly found trees grow in over REVEAL_SECONDS instead of popping */
  private revealAt = new Float32Array(0);
  private revealScale = (x: number, z: number) => {
    const n = Math.round(Math.sqrt(this.revealAt.length)); if (!n) return 1;
    const gx = Math.floor((x / this.mapSize + .5) * n), gz = Math.floor((z / this.mapSize + .5) * n); if (gx < 0 || gz < 0 || gx >= n || gz >= n) return 1;
    const k = (performance.now() / 1000 - this.revealAt[gz * n + gx]) / REVEAL_SECONDS;
    return k >= 1 ? 1 : k <= 0 ? .04 : .04 + .96 * k * k * (3 - 2 * k);
  };
  rain: THREE.Points | null = null;
  rainGeo: THREE.BufferGeometry | null = null;
  rainPos = new Float32Array(0);
  lost = false;
  onContextLost: (() => void) | null = null;
  onContextRestored: (() => void) | null = null;
  private visibleScan=newVisibleScan<import("@/game/types").Unit>();
  private penIndex=new Map<number,import("@/game/types").Building>();
  private domesticSmallOwners=new Map<THREE.InstancedMesh,import("@/game/types").Building[]>();
  private styleHallsByTeam=new Map<number,{id:number;x:number;z:number;team:number}[]>();
  private styleHalls:{id:number;x:number;z:number;team:number}[]=[];
  private villageStyles = new Map<string,ReturnType<typeof architectureStyle>>();
  private eraDetails: THREE.InstancedMesh | null = null;
  private biomeScene: BiomeSceneLayer | null = null;
  private localWater: THREE.Group | null = null;
  private terrainSurface: TerrainSurface | null = null;
  private painterGround: PainterGround | null = null;
  private surfaceGeology: SurfaceGeology | null = null;
  private contactMap: ContactShadowMap | null = null;private contactAt = 0;
  private routeField: RouteFieldMap | null = null;
  private waystations: WaystationLayer | null = null;
  private waterMaterials: THREE.Material[] = [];
  private campVisual: CampVisual | null = null;
  private terrainLandscape = new Float32Array(0);
  private terrainBiome: Uint8Array | null = null;
  private terrainRegion: Uint8Array | null = null;
  private terrainBlend = new Float32Array(0);
  private grassRegion: Uint8Array | null = null;
  private seasonAcc = 0.4;
  private lastSnow = -1;
  private carvedSnow = 0;
  private litSun = 1.2;
  private litHemi = 0.55;
  private litFogD = 0.003;
  private litFog = new THREE.Color("#d2dcbe");
  private litSunCol = new THREE.Color("#fff4d2");
  /** Draw distance (src/game/drawDistance.ts): the level the player chose, the level in force (the governor may ease it when frames stay over budget) and its bands. */
  private drawGovernor = new DrawDistanceGovernor(initialEffective().draw);
  /** Tree detail step 1..5 in force (src/game/graphicsSettings.ts TREE_DETAIL); the settings controller sets it, the tree layers read it each sync. */
  private treeStep: TreeStep = initialEffective().trees;
  private drawBandsNow: DrawBands = drawBands(this.drawGovernor.level, MAP);
  private lastRenderAt = 0;
  /** Called (once per easing) when the governor lowers the draw distance automatically. */
  onDrawDistanceEased?: (level: DrawDistance, chosen: DrawDistance) => void;
  private viewCull = new THREE.PerspectiveCamera();
  private viewFrustum = new THREE.Frustum();
  private viewProj = new THREE.Matrix4();
  private viewSphere = new THREE.Sphere();

  constructor(canvas: HTMLCanvasElement) {
    this.quality = initialEffective().graphics;
    painterSway().uWind.value = this.quality === "low" ? 0 : this.quality === "med" ? 0.35 : 0.8;
    setDetailLevel(loadDetailLevel());
    this.setStyle(this.styleId);
    teachBend();
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality === "high",
      powerPreference: "default",
      alpha: false,
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.setPixelRatio(
      scaledPixelRatio(this.renderScale?.scale??1,this.quality,canvas.clientWidth||800,canvas.clientHeight||600,window.devicePixelRatio||1),
    );
    this.renderer.setSize(canvas.clientWidth || 800, canvas.clientHeight || 600, false);
    this.renderer.shadowMap.enabled = this.sunShadows();
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    canvas.addEventListener("webglcontextlost", this.onGlLost, false);
    canvas.addEventListener("webglcontextrestored", this.onGlRestored, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#d8c4a0");
    installPainterFog();
    installLampLight();
    this.warmth = new ShaderWarmth(this.renderer, this.scene);
    this.scene.fog = new THREE.FogExp2("#d8c4a0", 0.0034);

    this.camera = new THREE.PerspectiveCamera(38, 1, 0.5, this.drawBandsNow.cameraFar);
    try{if(typeof location!=='undefined'&&new URLSearchParams(location.search).get('renderStyle')==='carved')this.renderStyle='carved';}catch{/* default stays 'current' */}
    this.mats = makeMaterials();

    this.hemi = new THREE.HemisphereLight("#dcebf8", "#5a6651", 0.72);
    this.scene.add(this.hemi);
    this.fill = new THREE.AmbientLight("#f1f1e6", 0.22);
    this.scene.add(this.fill);
    this.sun = new THREE.DirectionalLight("#fff1c4", 2.05);
    this.sun.castShadow = this.sunShadows();
    this.sun.shadow.mapSize.set(
      this.quality === "high" ? 1024 : 512,
      this.quality === "high" ? 1024 : 512,
    );
    this.sun.shadow.camera.near = 4;
    this.sun.shadow.camera.far = 280;
    this.sun.shadow.camera.left = -110;
    this.sun.shadow.camera.right = 110;
    this.sun.shadow.camera.top = 110;
    this.sun.shadow.camera.bottom = -110;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    this.bounce = new THREE.DirectionalLight("#c8d8b8", 0.28);
    this.bounce.castShadow = false;
    this.scene.add(this.bounce);
    this.scene.add(this.bounce.target);

    this.hearth = new THREE.PointLight("#ff8a38", 2.1, 26, 1.5);
    this.hearth.castShadow = false;
    this.scene.add(this.hearth);
    this.torchLights = [];
    for (let i = 0; i < 6; i++) {
      const L = new THREE.PointLight("#ff9944", 0, 22, 1.6);
      L.castShadow = false;
      this.scene.add(L);
      this.torchLights.push(L);
    }

    this.sky = new THREE.Mesh(
      skyGeo(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        fog: false,
        depthWrite: false,
        side: THREE.BackSide,
      }),
    );
    this.sky.renderOrder = -20;
    this.sky.frustumCulled = false;
    this.sky.scale.setScalar(1.7);
    this.scene.add(this.sky);

    const sunTex = makeSunSprite();
    this.sunDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 10),
      new THREE.MeshBasicMaterial({
        map: sunTex,
        color: "#fff6d8",
        fog: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        toneMapped: true,
      }),
    );
    this.sunGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 26),
      new THREE.MeshBasicMaterial({
        map: sunTex,
        color: "#ffc070",
        fog: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.AdditiveBlending,
        opacity: 0.45,
        toneMapped: true,
      }),
    );
    this.sunDisc.renderOrder = -19;
    this.sunGlow.renderOrder = -19;
    this.scene.add(this.sunDisc, this.sunGlow);
    this.classicSky=this.sky.material as THREE.Material;
    this.applyMapStyleScene();

    this.terrain = new THREE.Mesh();
    this.water = new THREE.Mesh();
    this.ghost = new THREE.Group();
    this.scene.add(this.ghost,this.ghostFoot);

    const arrowGeo = arrowShape();
    this.arrows = new THREE.InstancedMesh(
      arrowGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }),
      640,
    );
    this.arrows.count = 0;
    this.arrows.frustumCulled = false;
    this.scene.add(this.arrows);
    this.huntingStones=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.13,0),new THREE.MeshStandardMaterial({color:"#777467",roughness:.95}),40);
    this.huntingStones.count=0;this.huntingStones.frustumCulled=false;this.scene.add(this.huntingStones);

    this.smokePos = new Float32Array(72 * 3);
    this.smokeGeo = new THREE.BufferGeometry();
    this.smokeGeo.setAttribute("position", new THREE.BufferAttribute(this.smokePos, 3));
    const puffSize=32, pixels=new Uint8Array(puffSize*puffSize*4);
    for(let y=0;y<puffSize;y++)for(let x=0;x<puffSize;x++){
      const i=(y*puffSize+x)*4;
      const radius=Math.hypot((x+.5)/puffSize*2-1,(y+.5)/puffSize*2-1);
      pixels[i]=pixels[i+1]=pixels[i+2]=255;
      pixels[i+3]=Math.round(255*Math.max(0,1-radius)**2);
    }
    this.smokeTexture=new THREE.DataTexture(pixels,puffSize,puffSize);
    this.smokeTexture.magFilter=THREE.LinearFilter;
    this.smokeTexture.minFilter=THREE.LinearFilter;
    this.smokeTexture.needsUpdate=true;
    this.smoke = new THREE.Points(
      this.smokeGeo,
      new THREE.PointsMaterial({
        color: "#e8e0d4",
        map: this.smokeTexture,
        size: 1.1,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      }),
    );
    this.smoke.frustumCulled=false;
    this.scene.add(this.smoke);
    this.gunSmoke=new GunSmokeLayer(this.scene);this.battleDust=new BattleDust(this.scene);

    this.rainPos = new Float32Array(520 * 3);
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.Points(
      this.rainGeo,
      new THREE.PointsMaterial({
        color: "#c5d4e4",
        size: 0.11,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        fog: false,
      }),
    );
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);

    this.floaters = new THREE.Group();
    this.scene.add(this.floaters);

    this.trailMesh=new THREE.InstancedMesh(new THREE.CircleGeometry(0.5,16),new THREE.MeshStandardMaterial({color:"#756d52",alphaMap:this.trailAlpha(),transparent:true,opacity:0.12,depthWrite:false,roughness:1,side:THREE.DoubleSide}),4096);
    this.trailMesh.count=0;this.trailMesh.frustumCulled=false;this.trailMesh.raycast=()=>{};this.scene.add(this.trailMesh);
    if(this.mapStyle==='painterly'){
     // Worn-earth ribbons read clearly: a packed-earth core over a flattened-grass halo, both soft at the rim. Colour follows wear.
     const stamp=trailStampTexture(),core=this.trailMesh.material as THREE.MeshStandardMaterial;core.alphaMap?.dispose();core.alphaMap=stamp;core.color.set('#ffffff');core.opacity=.78;core.polygonOffset=true;core.polygonOffsetFactor=-3;core.polygonOffsetUnits=-3;core.needsUpdate=true;
     this.trailMesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(4096*3).fill(1),3);
     const haloMaterial=new THREE.MeshStandardMaterial({color:'#ffffff',alphaMap:stamp,transparent:true,opacity:.42,depthWrite:false,roughness:1,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
     this.trailHalo=new THREE.InstancedMesh(new THREE.CircleGeometry(0.5,16),haloMaterial,4096);this.trailHalo.count=0;this.trailHalo.frustumCulled=false;this.trailHalo.raycast=()=>{};this.trailHalo.renderOrder=-1;this.trailHalo.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(4096*3).fill(1),3);this.scene.add(this.trailHalo);
    }
    this.rings = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.78, 0.88, 32),
      new THREE.MeshBasicMaterial({
        color: "#e8c878",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
      512,
    );
    this.healthBars=new HealthBars(this.scene);
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.count = 0;
    this.rings.frustumCulled = false;
    this.scene.add(this.rings);
    this.resourceRing=new THREE.Mesh(new THREE.RingGeometry(1.45,1.72,40),new THREE.MeshBasicMaterial({color:"#ffe076",side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
    this.resourceRing.geometry.rotateX(-Math.PI/2);
    this.resourceRing.visible=false;this.resourceRing.frustumCulled=false;this.resourceRing.raycast=()=>{};
    this.scene.add(this.resourceRing);
    this.buildingSelection=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#ffe076',depthWrite:false,transparent:true,opacity:.95}));
    this.buildingSelection.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(48),3).setUsage(THREE.DynamicDrawUsage));
    this.buildingSelection.visible=false;this.buildingSelection.frustumCulled=false;this.buildingSelection.raycast=()=>{};this.scene.add(this.buildingSelection);

    this.workRings = new THREE.InstancedMesh(
      new THREE.RingGeometry(LUMBER_R - 0.55, LUMBER_R + 0.2, 48),
      new THREE.MeshBasicMaterial({
        color: "#7a9a48",
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
      16,
    );
    this.workRings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.workRings.count = 0;
    this.workRings.frustumCulled = false;
    this.scene.add(this.workRings);

    this.setupFow();
    this.setupComposer();
  }

  /** Scene-level pieces that differ between the painterly and the archived classic map look (sky dome, sun sprites, shadow softness). */
  private applyMapStyleScene() {
    const painterly=this.mapStyle==='painterly';
    if(painterly){
      this.painterSky??=makePainterSky();
      this.sky.material=this.painterSky;
      this.sunDisc.visible=false;this.sunGlow.visible=false;
      this.hemi.groundColor.set('#8a7a55');
      this.sun.shadow.bias=-0.0003;this.sun.shadow.normalBias=0.05;
      if(this.sun.shadow.radius!==undefined)this.sun.shadow.radius=2.2;
    }else{
      if(this.classicSky)this.sky.material=this.classicSky;
      this.sunDisc.visible=true;this.sunGlow.visible=true;
      this.sun.shadow.bias=-0.0004;this.sun.shadow.normalBias=0.04;this.sun.shadow.radius=1;
    }
  }

  resize() {
    if (this.lost || this.disposed) return;
    const el = this.renderer.domElement;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (!w || !h) return;
    const ratio=scaledPixelRatio(this.renderScale?.scale??1,this.quality,w,h,window.devicePixelRatio||1);
    this.renderer.setPixelRatio(ratio);
    this.composer?.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
    if (this.bloom) this.bloom.resolution.set(w, h);
  }

  /** The draw distance the player chose, the one in force (lower when the governor eased it) and the bands in force. */
  getDrawDistance(): DrawDistance { return this.drawGovernor.chosen; }
  getEffectiveDrawDistance(): DrawDistance { return this.drawGovernor.level; }
  getDrawBands(): DrawBands { return this.drawBandsNow; }
  /** Detail (detailLevel.ts): model-tier switch distances plus the High/Ultra fidelity features (sun shadow map, AgX grade, bump, MSAA). Render-only. */
  getDetailLevel(): DetailLevel { return getDetailLevel(); }
  setDetailLevel(level: DetailLevel) {
    setDetailLevel(level);
    this.applyQuality(this.wantedQuality);
    this.carvedLayer?.setBump(DETAIL_RULES.bump[getDetailLevel()]);
    this.setupComposer();
    this.lastRenderAt = 0;
  }
  /** Effective sun-shadow switch: the user's Shadows checkbox, or any Detail level that carries a shadow map. */
  private sunShadows(q: "low" | "med" | "high" = this.quality) { return (this.shadowsEnabled || DETAIL_RULES.shadowMap[getDetailLevel()] > 0) && q !== "low"; }
  /** Choose a draw distance (the UI persists it). Resets the automatic easing. */
  setDrawDistance(level: DrawDistance) { this.drawGovernor.choose(level); this.lastRenderAt = 0; this.applyDrawBands(); }
  /** Put a level in force without changing the chosen one (Auto easing and safety fallbacks come through the settings controller, never from here on its own). */
  setEffectiveDrawDistance(level: DrawDistance) { this.drawGovernor.level = level; this.applyDrawBands(); }
  getTreeDetail(): TreeStep { return this.treeStep; }
  setTreeDetail(step: TreeStep) { if (this.treeStep === step) return; this.treeStep = step; }
  private applyDrawBands() {
    this.drawBandsNow = drawBands(this.drawGovernor.level, this.mapSize);
    this.camera.far = this.drawBandsNow.cameraFar;
    this.camera.updateProjectionMatrix();
    if(this.horizon&&this.horizonGame)this.horizon.build(this.horizonGame,this.drawGovernor.level,this.drawBandsNow);
  }
  private horizonGame:Game|null=null;
  /** Centre of the tree tiers and the ground dressing: the point the camera looks at (the eye itself when walking). They used to be centred on the eye, which sits well behind
   * the look point when zoomed out, so the edge of the dressing and the tree tier swaps crossed the middle of the screen. */
  private vegetationFocus(){return this.eyePose?this.camera.position:this.look;}
  private natureIn=0;
  private shadowSunAt=new THREE.Vector3(1e9,0,0);private shadowDrawnAt=0;
  /** Adaptive resolution (src/game/renderScale.ts): the pixel ratio the graphics tier allows, times the governor's scale. */
  private renderScale=new RenderScaleGovernor();private lastFrameAt=0;
  /** How long the page itself worked on the last picture (told by the engine). */
  frameWorkMs:number|undefined;
  /** The resolution cannot be lowered further. */
  get scaleSpent(){return this.renderScale.scale===RENDER_SCALE_RULES.steps[RENDER_SCALE_RULES.steps.length-1];}
  private applyRenderScale(){
    const el=this.renderer.domElement,ratio=scaledPixelRatio(this.renderScale?.scale??1,this.quality,el?.clientWidth||800,el?.clientHeight||600,window.devicePixelRatio||1);
    this.renderer.setPixelRatio(ratio);this.composer?.setPixelRatio(ratio);
  }
  /** Numbers for the Test lab frame meter. */
  renderReport(){
    const m=this.latestRenderMetrics,g=this.exploredTerrain?.stats;
    return {calls:m?.calls??0,triangles:m?.triangles??0,pixelRatio:this.renderer.getPixelRatio?.()??1,renderScale:this.renderScale.scale,groundDrawn:g?.drawn??0,groundTotal:g?.total??0};
  }
  /** What the tree layers need each sync: the bands, a conservative frustum test for far trees (camera frustum widened sideways so a quick turn does not show a hole
   * before the next refresh), and a key that changes when the camera moved or turned enough to need a fresh far list. */
  private treeView(prime: boolean) {
    const cam = this.camera, p = cam.position, c = this.viewCull;
    c.copy(cam); c.aspect = cam.aspect * 1.35; c.fov = Math.min(100, cam.fov * 1.12); c.near = 1; c.far = Math.max(cam.far, 100);
    c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    this.viewProj.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.viewFrustum.setFromProjectionMatrix(this.viewProj);
    const frustum = this.viewFrustum, sphere = this.viewSphere, y = this.look.y;
    const inView = (x: number, z: number, r: number) => { sphere.center.set(x, y, z); sphere.radius = r + 60; return frustum.intersectsSphere(sphere); };
    const key = `${Math.round(p.x / 6)}|${Math.round(p.z / 6)}|${Math.round(this.yaw * 14)}|${Math.round(this.pitch * 14)}|${Math.round(this.dist / 12)}`;
    return { bands: this.drawBandsNow, minFar: 800 + this.dist * 2, inView, key, prime, detail: TREE_DETAIL[this.treeStep], lift: this.eyePose ? 0 : Math.round(p.distanceTo(this.look) / 4) * 4, reveal: this.revealScale };
  }

  private nextQuality: "low" | "med" | "high" | null = null;
  /** The level in force, or the one on its way. */
  get wantedQuality() { return this.nextQuality ?? this.quality; }
  /** Change the graphics level of a running game without a stop: Low draws straight to the screen and the others through the finishing pass, and every shader differs between the two. The new ones are built first. */
  changeQuality(q: "low" | "med" | "high") {
    if (!this.warmth.running || this.lost || (q === "low") === !this.composer) { this.applyQuality(q); return; }
    this.nextQuality = q;
    this.warmth.prepare(this.scene, q === "low" ? null : new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
  }

  applyQuality(q: "low" | "med" | "high") {
    this.nextQuality = null;
    this.warmth?.again();
    this.quality = q;
    // Wind sway of grass and trees is the costly, busy part: still on Low, gentle on Medium, full only on High.
    painterSway().uWind.value = q === "low" ? 0 : q === "med" ? 0.35 : 0.8;
    this.renderer.setPixelRatio(
      scaledPixelRatio(this.renderScale?.scale??1,q,this.renderer.domElement?.clientWidth||800,this.renderer.domElement?.clientHeight||600,window.devicePixelRatio||1),
    );
    this.composer?.setPixelRatio(this.renderer.getPixelRatio?.()??scaledPixelRatio(this.renderScale?.scale??1,q,800,600,window.devicePixelRatio||1));
    this.renderer.shadowMap.enabled = this.sunShadows(q);
    this.sun.castShadow = this.sunShadows(q);
    const lv = getDetailLevel(), map = DETAIL_RULES.shadowMap[lv] || (q === "high" ? 1024 : 512);
    this.renderer.toneMapping = DETAIL_RULES.grade[lv] === "agx" ? THREE.AgXToneMapping : THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = DETAIL_RULES.grade[lv] === "agx" ? 1.12 : 1.02;
    this.sun.shadow.mapSize.set(map, map);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.shadowDrawnAt = 0;
    if (this.grass) this.grass.visible = q !== "low";
    if (q === "low") {
      this.composer?.dispose();
      this.bloom?.dispose();
      this.composer = null;
      this.bloom = null;
    } else if (!this.composer && !this.lost) {
      this.setupComposer();
    }
  }

  rebuild(game: Game) {drainSteps(this.rebuildSteps(game));}
  /** Slice the scene rebuild across frames: runs `rebuildSteps` for about `budgetMs` at a time, then lets the page breathe (and paint the loading bar). Same result as rebuild(). */
  rebuildSliced(game:Game,options:SliceOptions={}):Promise<void>{return runSliced(this.rebuildSteps(game),options);}
  /** rebuild(), interruptible: yields a 0..1 progress fraction between scene stages and inside the long loops. Run to the end it is exactly rebuild(). */
  *rebuildSteps(game: Game):Steps<void> {
    const fogSegments=Math.round(Math.sqrt(game.world.heights.length))-1;
    if(this.fowMesh&&this.mapSize!==game.world.size){
      const uniforms=(this.fowMesh.material as THREE.ShaderMaterial).uniforms;
      uniforms.uHalf.value=game.world.size/2;uniforms.uSize.value=game.world.size;
    }
    this.mapSize=game.world.size;
    this.applyDrawBands();
    this.trailSyncAt=-1;this.synchronizedGame=null;this.fowWorld=null;this.fowAt=this.fowTerrAt=-1e9;
    if(this.mist)yield* scaleSteps(this.mist.lay(game.world.size,fogSegments,(x,z)=>Math.max(game.world.waterY,game.height(x,z))+0.8),0.002,0.01);
    yield 0.01;
    this.disposeWorld();this.renderScale?.rest();
    yield 0.02;
    this.lastSnow = -1;
    this.seasonAcc = 1;
    yield* scaleSteps(this.buildTerrainSteps(game),0.02,0.6);
    yield 0.6;
    if(game.world.landContinuation&&this.terrainSurface)this.landContinuation=new LandContinuation(this.scene,game,this.terrainSurface,this.mats.ground as THREE.MeshStandardMaterial);
    yield 0.62;
    this.horizon??=new HorizonRing(this.scene);this.horizon.build(game,this.drawGovernor.level,this.drawBandsNow);this.horizon.group.visible=this.edgeSeen;this.horizonGame=game;
    yield 0.66;
    this.cameraGround={size:game.world.size,height:(x,z)=>Math.max(game.height(x,z),game.waterAt(x,z))};
    this.cameraGroundRevision=()=>game.navigationRevision();this.cameraClearance.invalidate();
    this.requestedZoomDistance=null;
    if(this.camera.zoom!==1){this.camera.zoom=1;this.camera.updateProjectionMatrix();}
    this.fieldSurface = new FieldSurface(game.world.heights,game.world.size,this.terrainSurface?.banks,this.terrainSurface?.bankCuts);
    yield 0.68;
    if(game.world.bankTerrain&&this.terrain){const view=this;
      this.bankLayer=yield* scaleSteps(KnownBanks.build(this.terrain,game,function*(geometry:THREE.BufferGeometry):Steps<void>{
        if(view.mapStyle==='painterly')smoothTileNormals(geometry,game.world.bankTerrain!.subdivisions,7);
        yield 0.3;
        if(game.world.ecology){const a=yield* biomeSurfaceAttributesSteps(game.world.ecology,geometry.getAttribute('position') as THREE.BufferAttribute,(game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert');geometry.setAttribute('biomeCover',new THREE.BufferAttribute(a.cover,4));geometry.setAttribute('biomeMaterial',new THREE.BufferAttribute(a.material,4));geometry.setAttribute('biomeTint',new THREE.BufferAttribute(a.tint,3));}
        yield 0.6;
        if(view.mapStyle==='painterly'&&view.surfaceGeology){const g=yield* view.surfaceGeology.attributesSteps(geometry.getAttribute('position') as THREE.BufferAttribute,undefined,(x,z)=>game.waterAt(x,z));geometry.setAttribute('geoRock',new THREE.BufferAttribute(g.rock,4));geometry.setAttribute('geoState',new THREE.BufferAttribute(g.state,4));}
      }),0.68,0.69);this.scene.add(this.bankLayer.mesh);
      // the banks of all land already known are ready before the first picture; the rest follow the explorers
      const start=game.campOf(0);this.learnGround(game,game.vision,Math.round(Math.sqrt(game.vision.length)));yield* scaleSteps(this.bankLayer.prime(start.x,start.z),0.69,0.74);}
    yield 0.74;
    if(game.terrainRevision())this.ensureExcavationLayer(game);
    if((game.world as typeof game.world&{ecology?:EcologicalProvinceGrid}).ecology)this.contourFields=new ContourFields(this.scene,this.fieldSurface,this.mapStyle==='painterly'?'painterly':'classic');
    yield 0.76;
    this.buildNature(game);
    yield 0.84;
    if(game.state&&wildPlantsEnabled(game)){this.wildPlantLayer=new WildPlantLayer(this.scene,game);if(this.bushes)this.bushes.count=0;}
    yield 0.88;
    this.buildBuildings();
    yield 0.91;
    this.buildUnits();
    yield 0.94;
    this.buildHearths(game);
    yield 0.96;
    this.campVisual=new CampVisual(this.scene,game.world.camps.length);
    this.campVisual.sync(game);
    yield 0.98;
    this.buildWildlife();
    const home = game.world.camps.find((c) => c.team === 0) ||
      game.world.camps[0] || { x: 0, z: 0 };
    this.look.set(home.x, this.sampleY(game, home.x, home.z) + 0.55, home.z);
    this.updateCamera(0);
  }

  sampleY(game: Game, x: number, z: number) {
    return game.height(x, z);
  }

  private *buildTerrainSteps(game: Game):Steps<void> {
    const geo = new THREE.PlaneGeometry(this.mapSize, this.mapSize, game.world.segs, game.world.segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors: number[] = [];
    const landscape = new Float32Array(pos.count*5);
    const surfaceRock = new Float32Array(pos.count);
    const surfaceSand=new Float32Array(pos.count),sandFeatures=(game.world.features??[]).filter(f=>f.kind==='dunes');
    const biome = new Uint8Array(pos.count);
    const region = new Uint8Array(pos.count);
    const home = game.world.camps.find((c) => c.team === 0) || { x: 0, z: 0 };
    const islandR = game.world.islandR || 88;
    const water = game.world.baseWaterY;
    for (let i = 0; i < pos.count; i++) {
      if((i&63)===63)yield 0.05+0.4*(i/pos.count);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const h = game.height(x, z);
      pos.setY(i, h);
      const heightDx=game.height(x+2.4,z)-game.height(x-2.4,z);
      const heightDz=game.height(x,z+2.4)-game.height(x,z-2.4);
      const art=landscapeSample(game.state.seed,x,z,h,heightDx/4.8,heightDz/4.8);
      const artOffset=i*5;
      surfaceRock[i]=art.exposure;surfaceSand[i]=duneSandWeight(sandFeatures,x,z);
      landscape[artOffset]=art.exposure;landscape[artOffset+1]=art.r;
      landscape[artOffset+2]=art.g;landscape[artOffset+3]=art.b;landscape[artOffset+4]=art.shade;
      const slope = Math.abs(heightDx)+Math.abs(heightDz);
      const dist = Math.hypot(x, z);
      const river = h < game.world.waterY + 0.32;
      const shore = shorelineAt((px,pz)=>game.height(px,pz),x,z,water);
      const pathN =
        Math.abs(x - home.x - Math.sin((z - home.z) * 0.08) * 1.6) < 1.7 &&
        Math.hypot(x - home.x, z - home.z) < 22;
      const fertile = !river && isFertile(game.world.heights, x, z, water,game.world.size);
      let b = 2;
      if (h < water + 0.08) b = 0;
      else if (river) b = 0;
      else if (shore) b = 1;
      else if (pathN) b = 6;
      else if (slope > 2.4 || h > 18) b = 5;
      else if (h > 11) b = 7;
      else if (h > 6.5 || slope > 1.45) b = 4;
      else if (fertile) b = 3;
      else b = 2;
      const biomes = game.world.biomes || [];
      if (biomes.length && b !== 0 && b !== 1 && b !== 5 && b !== 6) {
        let kind: "plains" | "forest" | "hills" = "plains";
        let bd = 1e12;
        for (const bio of biomes) {
          const d = (bio.x - x) ** 2 + (bio.z - z) ** 2;
          if (d < bd) {
            bd = d;
            kind = bio.kind;
          }
        }
        if (kind === "forest") b = 8;
        else if (kind === "hills" && b !== 7) b = 4;
        else if (kind === "plains" && b !== 7) b = 3;
      }
      biome[i] = b;
      const reg = game.regionAt(x, z);
      if (!reg) region[i] = 255;
      else if (reg.res === "copper") region[i] = 3;
      else region[i] = reg.cluster;
      colors.push(0.55, 0.62, 0.32);
    }
    yield 0.45;
    this.terrainLandscape = landscape;
    this.terrainBiome = biome;
    this.terrainRegion = region;
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    if(this.mapStyle==="painterly"){blurGrid(surfaceRock,3);blurGrid(surfaceSand,2);}
    geo.setAttribute("surfaceRock",new THREE.BufferAttribute(surfaceRock,1));
    geo.setAttribute("surfaceSand",new THREE.BufferAttribute(surfaceSand,1));
    if(game.world.bankTerrain)geo.setAttribute('surfaceBank',new THREE.BufferAttribute(new Float32Array(pos.count),1));
    this.awayLook=game.state.away?.look??null;this.strangeLand?.dispose();this.strangeLand=null;this.awayDome?.dispose();this.awayDome=null;
    if(game.state.away){this.strangeLand=new StrangeLand(this.scene,game);this.awayDome=strangeSky(game.state.away);this.awayThin=this.awayDome.uniforms.uThin.value===1;}this.sky.material=this.awayDome??(this.mapStyle==='painterly'&&this.painterSky?this.painterSky:this.classicSky??this.sky.material);
    this.terrainSurface=new TerrainSurface(game.world.heights,game.world.size,game.state.seed,game.world.bankTerrain,game.world.bankTerrain?geo.getAttribute('color').array as Float32Array:undefined);
    const ecology=(game.world as typeof game.world&{ecology?:EcologicalProvinceGrid}).ecology;
    const desert=(game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert';
    if(ecology){const attributes=yield* scaleSteps(biomeSurfaceAttributesSteps(ecology,pos as THREE.BufferAttribute,desert),0.45,0.5);
      geo.setAttribute('biomeCover',new THREE.BufferAttribute(attributes.cover,4));
      geo.setAttribute('biomeMaterial',new THREE.BufferAttribute(attributes.material,4));
      geo.setAttribute('biomeTint',new THREE.BufferAttribute(attributes.tint,3));
    }
    yield 0.5;
    const painterly=this.mapStyle==='painterly';
    this.painterGround=null;this.surfaceGeology=null;
    if(painterly){
      this.contactMap?.dispose();this.contactMap=new ContactShadowMap(game.world.size);this.terrainSurface.painter.pContactMap.value=this.contactMap.texture;this.contactAt=0;
      this.routeField?.dispose();this.routeField=new RouteFieldMap(game.world.size);this.terrainSurface.painter.pTrailMap.value=this.routeField.texture;this.terrainSurface.painter.pTrailCfg.value=this.routeField.cfg;
      dropGeology(game.world);
      yield 0.55;
      this.surfaceGeology=yield* scaleSteps(geologyForSteps(game.world as never,game.state.seed,{height:(x,z)=>game.height(x,z),waterAt:(x,z)=>game.waterAt(x,z)}),0.5,0.6);
      yield 0.6;
      const g=yield* scaleSteps(this.surfaceGeology.attributesSteps(pos as THREE.BufferAttribute,undefined,(x,z)=>game.waterAt(x,z)),0.6,0.65);
      geo.setAttribute('geoRock',new THREE.BufferAttribute(g.rock,4));geo.setAttribute('geoState',new THREE.BufferAttribute(g.state,4));
    }
    if(painterly||desert){
      const wind=game.world.mapgen?.wind,wl=Math.hypot(wind?.x??0,wind?.z??0);
      if(wind&&wl>1e-4)this.terrainSurface.painter.pWind.value.set(wind.x/wl,wind.z/wl);
    }
    yield 0.65;
    if(painterly){
      this.terrainSurface.lightmap=yield* scaleSteps(TerrainLightmap.build({size:game.world.size,height:(x,z)=>game.height(x,z),waterAt:(x,z)=>game.waterAt(x,z)}),0.65,0.72);
      yield 0.72;
      this.painterGround=new PainterGround(game as never,pos as THREE.BufferAttribute,landscape,biome,region);
    }
    yield 0.78;
    {const l=game.state.away?.look;this.terrainSurface.away=l?{low:l.low,high:l.high,craters:l.craters,dug:!!game.world.options?.pits,cracks:l.cracks,crack:l.crack,glow:l.glow,plates:l.plates,ripples:l.ripples,clouds:l.clouds}:null;}
    this.terrainSurface.bind(this.mats.ground,!!ecology,painterly,desert);
    geo.computeVertexNormals();
    if(painterly)smoothGridNormals(geo,game.world.segs,2);
    yield 0.84;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    this.terrain = new THREE.Mesh(geo, this.mats.ground);
    this.terrain.receiveShadow = true;
    this.terrain.name = "terrain";
    this.scene.add(this.terrain);

    yield 0.88;
    const wgeo = new THREE.PlaneGeometry(this.mapSize, this.mapSize, 48, 48);
    wgeo.rotateX(-Math.PI / 2);
    const style=painterly?'painterly':'classic';
    const waterMaterial=this.makeWaterMat();
    const fallMaterial=makeDepthWater(this.terrainSurface!,this.timeU,true,style);
    const riverMaterial=makeDepthWater(this.terrainSurface!,this.timeU,false,style,'river');
    // Reuse the sea shader for lakes, but suppress inland surfaces under the tide.
    // Share the live mesh height so weather and visual swell cannot open a seam.
    const lakeMaterial=this.makeWaterMat();
    const seaLine={value:seaSurfaceY(game.world)};
    this.waterMaterials=[waterMaterial,fallMaterial,riverMaterial,lakeMaterial];
    for(const material of [riverMaterial,lakeMaterial,fallMaterial])material.uniforms.uSeaLine=seaLine;
    waterMaterial.uniforms.uSeaLevel=seaLine;
    this.water = new THREE.Mesh(wgeo, waterMaterial);
    this.water.position.y = seaSurfaceY(game.world);
    this.water.renderOrder = 1;
    this.scene.add(this.water);
    const localWater=new THREE.Group();localWater.name='local-water-bodies';this.localWater=localWater;
    localWater.position.y=game.world.waterY-game.world.baseWaterY;
    const hydrology=game.world as typeof game.world&{waterBodies?:RenderWaterBody[];waterfalls?:RenderWaterfall[]};
    yield 0.92;
    yield* scaleSteps(addLocalWatersSteps(localWater,hydrology.waterBodies??[],hydrology.waterfalls??[],lakeMaterial,fallMaterial,riverMaterial),0.92,0.97);this.scene.add(localWater);
    yield 0.97;
    // Shore foam is evaluated at the wet edge in the water pass. A separate bank strip crossed open mouths.
    this.seasonAcc = 1;
  }

  private buildNature(game: Game) {
    const ecology=(game.world as typeof game.world&{ecology?:EcologicalProvinceGrid}).ecology;
    if(ecology){this.biomeScene=new BiomeSceneLayer(this.scene,game,ecology,this.mapStyle==='painterly'?'painterly':'classic');this.biomeScene.sync(game,this.camera.position,this.quality,1,this.treeView(true));}
    else {
    const pine = pineGeo();
    const nTree = Math.min(32,game.state.trees.length);
    this.treesTrunk = new THREE.InstancedMesh(pine.trunk, this.mats.bark, Math.max(nTree, 1));
    this.treesLeaf = new THREE.InstancedMesh(
      pine.canopy,
      this.mats.leaf.clone(),
      Math.max(nTree, 1),
    );
    (this.treesLeaf.material as THREE.MeshStandardMaterial).color.set("#ffffff");
    (this.treesLeaf.material as THREE.MeshStandardMaterial).vertexColors=true;
    (this.treesLeaf.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    this.treesLeaf.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(Math.max(nTree, 1) * 3),
      3,
    );
    this.treesTrunk.castShadow = this.quality !== "low";
    this.treesLeaf.castShadow = this.quality !== "low";
    this.treesTrunk.receiveShadow = true;
    this.treesLeaf.receiveShadow = true;
    this.treesTrunk.count = this.treesLeaf.count = 0;
    this.scene.add(this.treesTrunk, this.treesLeaf);
    }

    const nRock = Math.min(32,game.state.stones.length);
    const painterRocks=this.mapStyle==='painterly',painterRockMat=painterRocks?new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.96,metalness:0}):null;
    this.rocks = new THREE.InstancedMesh(painterRocks?painterNodeRock('stone'):rockGeo(), painterRockMat??this.mats.rock, Math.max(nRock, 1));
    this.rocks.castShadow = true;
    this.rocks.receiveShadow = true;
    this.rocks.count = 0;
    this.scene.add(this.rocks);

    const nCu = Math.min(32,game.state.copper.length);
    const cuMat = this.mats.rock.clone();
    cuMat.color.set("#b87333");
    cuMat.emissive.set("#6a3a10");
    cuMat.emissiveIntensity = 0.22;
    if(painterRocks){cuMat.color.set('#ffffff');cuMat.vertexColors=true;cuMat.emissiveIntensity=.1;}
    this.copper = new THREE.InstancedMesh(painterRocks?painterNodeRock('copper',3):rockGeo(), cuMat, Math.max(nCu, 1));
    this.copper.castShadow = true;
    this.copper.count = 0;
    this.scene.add(this.copper);

    const nFe = Math.min(32,game.state.iron.length);
    const feMat = this.mats.rock.clone();
    feMat.color.set("#4a4a52");
    feMat.metalness = 0.55;
    feMat.roughness = 0.4;
    if(painterRocks){feMat.color.set('#ffffff');feMat.vertexColors=true;feMat.metalness=.25;feMat.roughness=.62;}
    this.iron = new THREE.InstancedMesh(painterRocks?painterNodeRock('iron',5):rockGeo(), feMat, Math.max(nFe, 1));
    this.iron.castShadow = true;
    this.iron.count = 0;
    this.scene.add(this.iron);
    {const lodeMat=this.mats.rock.clone();lodeMat.color.set('#ffffff');lodeMat.emissive.set('#303038');lodeMat.emissiveIntensity=.18;lodeMat.metalness=.35;lodeMat.roughness=.5;
      this.lodes=new THREE.InstancedMesh(rockGeo(),lodeMat,16);this.lodes.castShadow=true;this.lodes.frustumCulled=false;this.lodes.count=0;this.scene.add(this.lodes);}

    const nBush = Math.min(32,game.state.forage.length);
    this.bushes = new THREE.InstancedMesh(bushGeo(), this.mats.berry, Math.max(nBush, 1));
    this.bushes.castShadow = true;
    this.bushes.count = 0;
    this.scene.add(this.bushes);

    const nFish = Math.min(32,game.state.fish.length);
    const fishMat = this.mats.metal.clone();
    fishMat.color.set("#8ec8c4");
    fishMat.roughness = 0.35;
    fishMat.metalness = 0.45;
    this.fish = new THREE.InstancedMesh(fishGeo(), fishMat, Math.max(nFish, 1));
    this.fish.castShadow = false;
    this.fish.count = 0;
    this.scene.add(this.fish);
    this.fishAdapter?.dispose();this.fishAdapter=null;
    if(this.animalSet!=='legacy'){try{this.fishAdapter=new FishAdapter(this.scene);this.fish.visible=false;}catch(e){console.error('fish rig disabled:',e);this.fishAdapter=null;}}

    const sites = game.world.dockSites || [];
    if (sites.length) {
      const postMat = this.mats.timber.clone();
      postMat.color.set("#efe6c8");
      postMat.emissive.set("#c8b070");
      postMat.emissiveIntensity = 0.35;
      const posts = new THREE.InstancedMesh(dockPostGeo(), postMat, sites.length);
      posts.castShadow = true;
      this.dockPosts=posts;
      posts.count=0;
      posts.frustumCulled=false;
      this.scene.add(posts);
    }

    const megs = game.world.megaliths;
    if (megs.length) {
      const stones = new THREE.InstancedMesh(rockGeo(), this.mats.rock, megs.length);
      stones.castShadow = true;
      stones.receiveShadow = true;
      this.megaliths=stones;
      stones.count=0;
      stones.frustumCulled=false;
      this.scene.add(stones);
    }

    // Decorative grass is disabled: no instance allocation, wind shader or seasonal upload.
  }

  private buildBuildings() {
    this.foundations=new BuildingGroundingLayer(this.scene,this.mats.stone);
    setGroundPlanProvider((g,b)=>this.carvedPlanFor(g,b));
    this.eraDetails=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94}),1600);
    this.eraDetails.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.eraDetails.count=0;this.eraDetails.castShadow=true;this.eraDetails.receiveShadow=true;this.eraDetails.frustumCulled=false;
    this.scene.add(this.eraDetails);
    const geos = buildingGeos();
    for (const type of BLD_TYPES) {
      const g = geos[type];
      const capacity=["farm","warehouse"].includes(type)?2304:["palisade","gate","stonewall","trench","moat"].includes(type)?1024:compactGrainWorkplace(type)?720:80;
      const timberMaterial=this.mats[g.timberMat||'timber'].clone();
      if(type==='farm'){timberMaterial.map=null;timberMaterial.bumpMap=null;timberMaterial.roughnessMap=null;}
      timberMaterial.color.set("#ffffff"); // Instance palette supplies the actual era material color.
      if(type === "farm") timberMaterial.vertexColors = true;
      if(type === "farm" || type === "pen" || terrainLaidWorkplace(type)) this.fieldSurface?.bind(timberMaterial,{furrows:type==='farm'&&!!this.contourFields,painterly:type==='farm'&&this.mapStyle==='painterly'});
      if(type==='farm'&&this.contourFields){
        g.timber.setAttribute('fieldRows',new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4));
        const positions=g.timber.attributes.position,colors=g.timber.attributes.color,soilColor=new THREE.Color('#795632');
        for(let i=0;i<positions.count;i++)if(Math.abs(positions.getY(i)-.075)<.002)colors.setXYZ(i,soilColor.r,soilColor.g,soilColor.b);
        if(this.mapStyle==='painterly')for(const name of ['fieldEdges','fieldLook','fieldSoil','fieldMask'])g.timber.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4));
      }
      const timber = new THREE.InstancedMesh(g.timber, timberMaterial, capacity);
      if((type === "farm" || type === "pen" || terrainLaidWorkplace(type)) && this.fieldSurface) timber.customDepthMaterial = this.fieldSurface.depth;
      const roofMat = g.roofMat?this.mats[g.roofMat]:
        type === "cornerstone" ? this.mats.hide :
        type === "keep" || type === "temple" || type === "university"
          ? this.mats.tile
          : this.mats.thatch;
      const roof = new THREE.InstancedMesh(g.roof, roofMat.clone(), capacity);
      if((type==='pen'||terrainLaidWorkplace(type))&&this.fieldSurface){this.fieldSurface.bind(roof.material as THREE.Material);roof.customDepthMaterial=this.fieldSurface.depth;}
      if(hasBuildingCraftsmanship(type)){for(const [mesh,isRoof]of[[timber,false],[roof,true]]as const){makeCraftsmanshipAttribute(mesh.geometry,capacity);bindCraftsmanship(mesh.material as THREE.Material,isRoof);mesh.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});bindCraftsmanship(mesh.customDepthMaterial,isRoof);}}
      timber.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      timber.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
      roof.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      roof.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
      if(type!=='cornerstone'&&type!=='pen'&&!terrainLaidWorkplace(type))bindSnowCap(roof.material as THREE.Material);
      (roof.material as THREE.MeshStandardMaterial).vertexColors = false;
      (roof.material as THREE.MeshStandardMaterial).color.set("#ffffff");
      timber.castShadow = true;
      roof.castShadow = true;
      timber.receiveShadow = true;
      timber.count = 0;
      roof.count = 0;
      timber.frustumCulled = false;
      roof.frustumCulled = false;
      this.scene.add(timber, roof);
      let extra: THREE.InstancedMesh | undefined;
      if (g.extra) {
        const sourceExtra=this.mats[g.extraMat||"stone"];
        const extraMaterial = type === "farm" ? this.mats.crop.clone() : hasBuildingCraftsmanship(type)||terrainLaidWorkplace(type)?sourceExtra.clone():sourceExtra;
        if(type === "farm"||terrainLaidWorkplace(type)) this.fieldSurface?.bind(extraMaterial);
        extra = new THREE.InstancedMesh(g.extra, extraMaterial, capacity);
        if((type === "farm"||terrainLaidWorkplace(type)) && this.fieldSurface) extra.customDepthMaterial = this.fieldSurface.depth;
        if(hasBuildingCraftsmanship(type)){makeCraftsmanshipAttribute(extra.geometry,capacity);bindCraftsmanship(extraMaterial,false);extra.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});bindCraftsmanship(extra.customDepthMaterial,false);}
        extra.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        if(type==="farm"){extra.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3);}
        extra.castShadow = true;
        extra.count = 0;
        extra.frustumCulled = false;
        this.scene.add(extra);
      }
      this.bldMeshes.set(type, { timber, roof, extra });
    }
  }

  private buildUnits() {
    this.hens=new HenLayer(this.scene);this.jars=new JarLayer(this.scene);
    this.penFences=new PenFenceLayer(this.scene,this.mats.timber.clone());
    this.wornGarments=new WornGarmentLayer(this.scene);
    this.wornArmor=new WornArmorLayer(this.scene);
    this.people=new PeopleAdapter(this.scene);
    this.walkerContacts=new WalkerContacts(this.scene);
    this.siegeRamLayer=new SiegeRamLayer(this.scene);this.siegeEngines=new SiegeEngineLayer(this.scene);this.gunLayer=new GunLayer(this.scene);this.airLayer=new AirLayer(this.scene);
    this.waterVessels=new WaterVesselLayer(this.scene);
    this.baskets=new BasketLayer(this.scene);
    this.housingPackets=new HousingPacketLayer(this.scene);
    this.bridgePiers=new BridgePierLayer(this.scene);this.bridgeFall=new BridgeFallLayer(this.scene);
    this.fibreWork=new FibreWorkLayer(this.scene);
    for (const t of UNIT_TYPES) {
      const geo = unitGeo(t);
      const mat = this.mats.hide.clone();
      mat.vertexColors = false;
      const mesh = new THREE.InstancedMesh(geo, mat, 140);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(140 * 3), 3);
      mesh.castShadow = this.quality !== "low";
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.unitMeshes.set(t, mesh);
    }
    for(const kind of Object.keys(CARGO_COLORS) as ResKind[]){
      const mesh=new THREE.InstancedMesh(cargoGeo(kind),this.mats.timber.clone(),420);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;mesh.frustumCulled=false;
      this.scene.add(mesh);this.cargoMeshes.set(kind,mesh);
    }
    this.haul?.dispose();this.haul=null;if(this.animalSet==='beast'&&(this.people?.set==='rig'||this.people?.set==='human')){this.haul=new HaulLayer();this.scene.add(this.haul.root);}
    const unseen=this.haul?new THREE.MeshBasicMaterial({visible:false}):null;
    this.draftCarts=new DraftCartLayer(this.scene,unseen??this.mats.timber);
    try{this.tradeVisuals=new TradeVisualLayer(this.scene);}catch(e){console.error('trade visuals disabled:',e);this.tradeVisuals=null;}
    this.methodRecordMarkers=new MethodRecordLayer(this.scene,this.mats.stone);
    try{this.groundItems=new GroundItemLayer(this.scene);}catch(e){console.error('ground item models disabled:',e);this.groundItems=null;}
    for (const kind of ['sled', 'cart', 'canoe', 'pack'] as const) {
      const mesh = new THREE.InstancedMesh(haulageGeo(kind), unseen&&kind!=='canoe'?unseen:kind==='pack'?this.mats.hide:this.mats.timber, 140);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0; mesh.frustumCulled = false;
      mesh.castShadow = this.quality !== 'low'; mesh.receiveShadow = true;
      this.haulageMeshes.set(kind, mesh); this.scene.add(mesh);
    }
    this.sailRigs=new SailRigs(this.scene,this.mats.timber);
    this.hullFleet=new HullFleet(this.scene,this.mats.timber);this.harbourParts=new HarbourParts(this.scene);this.seaFight=new SeaFight(this.scene);
    try{this.boatOars=new BoatOars(this.scene,this.mats.timber);}catch(e){console.error('boat oars disabled:',e);this.boatOars=null;}
    this.riverboats=new THREE.InstancedMesh(riverboatGeo(),this.mats.timber,96);
    this.riverboats.count=0;this.riverboats.frustumCulled=false;this.scene.add(this.riverboats);
    this.canoePaddles=new THREE.InstancedMesh(canoePaddleGeo(),this.mats.timber,140);
    this.canoePaddles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.canoePaddles.count=0;this.canoePaddles.frustumCulled=false;
    this.scene.add(this.canoePaddles);
    const toolMat = new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.7,metalness:.15});
    this.farmToolMesh = new THREE.InstancedMesh(farmToolHeadGeo(), toolMat, 140);
    this.farmToolMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.farmToolMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(140 * 3), 3);
    this.farmToolMesh.count = 0; this.farmToolMesh.frustumCulled = false;
    this.scene.add(this.farmToolMesh);
    this.woodenArds = new THREE.InstancedMesh(woodenArdGeo(), unseen??this.mats.timber, 32);
    this.woodenArds.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.woodenArds.count=0;this.woodenArds.frustumCulled=false;
    this.woodenArds.castShadow=this.quality!=='low';this.woodenArds.receiveShadow=true;
    this.scene.add(this.woodenArds);
  }

  private buildHearths(game: Game) {
    const halls = game.state.buildings.filter((b) => b.type === "townhall" && b.hp > 0);
    this.pits = new THREE.InstancedMesh(firepitGeo(), this.mats.rock, 64);
    this.pits.castShadow = true;
    this.pits.receiveShadow = true;
    this.flames = new THREE.InstancedMesh(
      hearthFlameGeometry(),
      flameMaterial(),
      64,
    );
    this.flames.frustumCulled = false;
    halls.slice(0,64).forEach((h, i) => {
      _p.set(h.x + 1.6, h.y, h.z + 4.2);
      _q.identity();
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      this.pits.setMatrixAt(i, _m);
    });
    this.pits.count = Math.min(halls.length,64);
    this.flames.count = 0;
    this.scene.add(this.pits, this.flames);
    this.lawnGlow = buildLawnGlow();
    this.scene.add(this.lawnGlow);
    const home = halls.find((h) => h.team === 0);
    if (home) this.hearth.position.set(home.x + 1.6, home.y + 0.8, home.z + 4.2);
  }

  private wildlifeOwners = new Map<THREE.InstancedMesh, import("@/game/types").Critter[]>();

  private buildWildlife() {
    const mkHerd = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
      const mesh = new THREE.InstancedMesh(geo, mat, Math.max(n, 1));
      mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      return mesh;
    };
    const hideMat = this.mats.hide.clone();
    hideMat.color.set("#8a6a48");
    const boarMat = this.mats.hideDark.clone();
    boarMat.color.set("#4a3a32");
    const birdMat = this.mats.hide.clone();
    birdMat.color.set("#c8c0b0");
    this.deer = mkHerd(deerGeo(), hideMat, 12);
    this.boars = mkHerd(boarGeo(), boarMat, 10);
    this.wildGoats = mkHerd(goatGeo(), this.mats.hideDark, 96);
    this.domesticGoats = mkHerd(goatGeo(), this.mats.hide, 96);
    const sheepMat=new THREE.MeshLambertMaterial({color:0xffffff,vertexColors:true});
    this.wildSheep=mkHerd(sheepGeo(),sheepMat,32);this.domesticSheep=mkHerd(sheepGeo(),sheepMat,96);
    const horseMat = new THREE.MeshLambertMaterial({color:0xffffff, vertexColors:true});
    this.wildHorses = mkHerd(horseGeo(), horseMat, 32);
    this.domesticHorses = mkHerd(horseGeo(), horseMat, 32);
    this.packHorses = mkHerd(horseGeo(true), horseMat, 32);
    const cattleMat = new THREE.MeshLambertMaterial({color:0xffffff, vertexColors:true});
    this.wildCattle = mkHerd(cattleGeo(), cattleMat, 24);
    this.domesticCattle = mkHerd(cattleGeo(), cattleMat, 24);
    this.packCattle = mkHerd(cattleGeo(true), cattleMat, 24);
    this.birds = mkHerd(birdGeo(), birdMat, 16);
    this.animals?.dispose();this.animals=null;
    if(this.animalSet!=='legacy'){try{this.animals=new AnimalAdapter(this.scene,this.animalSet);this.animals.haul=this.haul;if(this.haul)for(const m of [this.packHorses,this.packCattle])if(m)m.material=new THREE.MeshBasicMaterial({visible:false});this.hideLegacyAnimals();}catch(e){console.error('animal rig disabled, legacy animals restored:',e);this.animals=null;this.animalSet='legacy';}}
  }

  private hideLegacyAnimals(){
    const on=this.animalSet==='legacy'||!this.animals;
    for(const m of [this.deer,this.boars,this.wildGoats,this.domesticGoats,this.wildSheep,this.domesticSheep,this.wildHorses,this.domesticHorses,this.wildCattle,this.domesticCattle,this.birds])if(m)m.visible=on;
  }

  /** Draw every wild and domestic animal through the rig layer (positions and state read from the game, nothing written back). */
  private drawAnimalRig(game:Game,admitted:(c:{id:number;x:number;y:number;z:number;scale:number})=>boolean){
    const ad=this.animals;if(!ad)return;
    this.hideLegacyAnimals();
    const cal=calendar(game),within=Math.max(0,Math.min(1,1-cal.remaining/seasonSecondsOf(game.state))),rows:AnimalRow[]=[];
    const shore=(c:{x:number;z:number;facing:number})=>{const x=c.x+Math.sin(c.facing)*1.6,z=c.z+Math.cos(c.facing)*1.6;return game.waterAt(x,z)>game.height(x,z)-.02;};
    for(const list of this.wildlifeOwners.values())for(const c of list)rows.push({c,domestic:false,season:cal.phase,within,shore:c.hp>0&&c.species!=='bird'&&shore(c)});
    for(const a of game.state.livestock||[]){
      if(a.hp<=0||!admitted(a)||(a.team!==0&&!game.visibleAt(a.x,a.z)))continue;
      if(!isEquine(a.species)&&!isBovine(a.species)&&a.species!=='goat'&&a.species!=='sheep'&&a.species!=='pig'&&a.species!=='camel')continue;
      rows.push({c:a,domestic:true,season:cal.phase,within,shore:shore(a)});
    }
    // working animals: behind the one who leads them, or under the one who rides them
    const riders:Mounted[]=[];if(this.haul){this.haul.begin();const spring=cal.phase===0;for(const u of game.state.units){
      const a=u.packAnimal&&u.packAnimal.hp>0?u.packAnimal:null,mount=u.type==='cavalry'||!!mountOf(game.state.siege,u.id);if(u.hp<=0||u.shelterId||u.boat||!mount&&!(a&&(u.haulage==='pack'||u.draftCart))||u.team!==0&&!game.visibleAt(u.x,u.z))continue;
      const camel=mount&&u.type==='cavalry'&&ridesCamel(game,u.team),at=mount?{x:u.x,z:u.z}:packAnimalPosition(u),c={id:a?.id??-700000-u.id,species:mount?(camel?'camel':u.type==='cavalry'&&u.horse==='elephant'?'elephant':'horse'):a?.species??'goat',x:at.x,y:mount?u.y:game.travelHeight(at.x,at.z),z:at.z,facing:u.facing,scale:camel?1:mount?HORSE_SIZE[u.horse??'plain']:a?.scale??1.175,adultScale:camel?1:mount?HORSE_SIZE[u.horse??'plain']:a?.adultScale??a?.scale??1.175,hp:1,fly:0,vx:u.vx,vz:u.vz,...(a?.sex?{sex:a.sex}:{})};if(u.type==='cavalry')riders.push({id:u.id,x:c.x,y:c.y,z:c.z,facing:c.facing,scale:c.scale,species:c.species,cloth:battleColours.get(game)?.[u.team]??(TEAM_STYLE[u.team]||TEAM_STYLE[0]).unit,vx:0,vz:0});if(!admitted(c))continue;
      const plough=!mount&&spring&&u.farmTool==='woodenArd'&&farmToolRate(u,0)>1&&u.order==='gather'&&!!u.node&&'type' in u.node&&u.node.type==='farm'&&draftTractionReady(u),kind=u.carryType as Cargo|undefined,cloth=battleColours.get(game)?.[u.team]??(TEAM_STYLE[u.team]||TEAM_STYLE[0]).unit;
      if(mount&&u.horse==='chariot'){const s=Math.sin(u.facing),q=Math.cos(u.facing),bx=c.x,bz=c.z,pair={...c,id:c.id-50000000,x:bx+s*(1.95-CHARIOT_BACK)-q*.42,z:bz+q*(1.95-CHARIOT_BACK)+s*.42};c.x=bx+s*(1.95-CHARIOT_BACK)+q*.42;c.z=bz+q*(1.95-CHARIOT_BACK)-s*.42;pair.y=c.y;rows.push({c:pair,domestic:true,season:cal.phase,within,shore:false,gear:{ride:'bare',cloth}} as AnimalRow);}
      rows.push({c,domestic:true,season:cal.phase,within,shore:false,plough,...(mount&&u.horse!=='chariot'&&u.horse!=='elephant'?{rider:u.id}:{}),gear:mount?{ride:u.horse==='chariot'?'bare':u.horse==='elephant'?'tower':u.horse==='lancer'?'barded':u.type==='cavalry'||mountOf(game.state.siege,u.id)?.saddle?'saddle':'cloth',cloth}:plough?{plough:true}:u.draftCart?{yoke:true}:{pack:u.carry>0&&kind?{kind,fill:fillOf(u.carry/Math.max(1,carryingCapacity(u,kind)))}:null}});
    }}
    this.loose.step(riders,game.state.time,id=>{const b=blowOn(id);return b?.kind==='fall'?b.dir??true:null;},(x,z)=>game.waterAt(x,z)>game.height(x,z)+.35?null:game.travelHeight(x,z));
    for(const l of this.loose.list){const c={id:-1200000-l.id,species:l.species,x:l.x,y:l.y,z:l.z,facing:l.facing,scale:l.scale,adultScale:l.scale,hp:l.down?0:1,fly:0,vx:l.vx,vz:l.vz};if(admitted(c))rows.push({c,domestic:true,season:cal.phase,within,shore:false,...(l.down?{}:{gear:{ride:'saddle',cloth:l.cloth}})} as AnimalRow);}
    // the teams of the guns are horses like all others
    if(this.gunLayer)this.gunLayer.realHorses=true;for(const q of game.state.guns?.list??[]){if(q.team!==0&&!game.visibleAt(q.x,q.z))continue;for(const h of gunTeam(q)){const v=h.moving?3.4:0,c={id:-900000-q.id*8-h.i,species:'horse',x:h.x,y:game.travelHeight(h.x,h.z),z:h.z,facing:q.facing,scale:1.175,adultScale:1.175,hp:1,fly:0,vx:Math.sin(q.facing)*v,vz:Math.cos(q.facing)*v};if(admitted(c))rows.push({c,domestic:true,season:cal.phase,within,shore:false,gear:{yoke:true}});}}
    ad.frame(rows,this.camera.position,game.state.time,performance.now()/1000,this.walkerContacts);
  }

  /** First-person eye pose (src/game/firstPerson.ts). While set, updateCamera draws from the eye instead of the orbit; look/yaw/pitch/dist are left for the exit to restore. */
  private eyePose:{x:number;y:number;z:number;yaw:number;pitch:number;roll?:number;fov?:number}|null=null;
  get inFirstPerson(){return this.eyePose!==null;}
  /** Put the camera at the eye (or back on the orbit with null). Near plane drops for eye level; far and fog stay on the draw-distance bands. */
  private roomHands:WalkerHands|null=null;private roomHandsIn:object|null=null;
  /** Hands before the eye, drawn after everything else has its place. */
  private showWalkerHands(game:Game,dt:number){
    if(this.room&&this.walker){const dress=this.people?.dressOf(game,this.walker.unit.team);if(this.roomHandsIn!==this.room){this.roomHandsIn=this.room;this.roomHands=new WalkerHands(this.room.scene);}this.roomHands!.show(game,this.room.camera,this.walker,dt,dress?.look,dress?.uniform);return;}
    if(!this.room)this.roomHandsIn=this.roomHands=null;
    if(!this.walker||this.room){if(this.walkerHands)this.walkerHands.show(game,this.camera,null,dt);return;}
    const dress=this.people?.dressOf(game,this.walker.unit.team);(this.walkerHands??=new WalkerHands(this.scene)).show(game,this.camera,this.walker,dt,dress?.look,dress?.uniform);
  }
  /** The inside of a house, drawn alone while the player is in it. */
  room:{scene:THREE.Scene;camera:THREE.PerspectiveCamera;render(r:THREE.WebGLRenderer):void}|null=null;
  setEyePose(p:{x:number;y:number;z:number;yaw:number;pitch:number;roll?:number;fov?:number}|null){
    const wasFp=this.eyePose!==null;this.eyePose=p;
    if(!!p!==wasFp){
      this.requestedZoomDistance=null;
      this.camera.zoom=1;this.camera.near=p?.12:.5;this.camera.fov=p?62:38;this.camera.updateProjectionMatrix();
    }
  }
  /** Accumulate all input before the next draw, including a pinch that starts
   * and ends between frames. The accepted physical orbit remains separate. */
  zoomMap(factor:number){
    const r=FIXED_ORBIT_RULES;
    const current=this.requestedZoomDistance??this.dist/this.camera.zoom;
    this.requestedZoomDistance=THREE.MathUtils.clamp(current*factor,r.minimumDistance,r.maximumDistance);
  }
  updateCamera(dt: number) {
    if(this.eyePose){
      const e=this.eyePose;
      this.camera.position.set(e.x,e.y,e.z);
      this.camera.rotation.order='YXZ';this.camera.rotation.set(e.pitch,e.yaw,e.roll??0);
      if(e.fov&&Math.abs(e.fov-this.camera.fov)>.05){this.camera.fov=e.fov;this.camera.updateProjectionMatrix();}
      this.camera.updateMatrixWorld();
      return;
    }
    const target=this.requestedZoomDistance;
    this.requestedZoomDistance=null;
    const panSp = panMetresPerSecond(this.dist/this.camera.zoom);
    if (this.pan.x || this.pan.z) {
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      this.look.x += (fx * this.pan.z + rx * this.pan.x) * panSp * dt;
      this.look.z += (fz * this.pan.z + rz * this.pan.x) * panSp * dt;
      this.look.x = THREE.MathUtils.clamp(this.look.x, -(this.mapSize/2) + 10, (this.mapSize/2) - 10);
      this.look.z = THREE.MathUtils.clamp(this.look.z, -(this.mapSize/2) + 10, (this.mapSize/2) - 10);
    }
    this.pitch = THREE.MathUtils.clamp(this.pitch, 0.2, 1.36);
    const orbit = FIXED_ORBIT_RULES;
    this.dist = THREE.MathUtils.clamp(target??this.dist, orbit.minimumDistance, orbit.maximumDistance);
    if (this.cameraGround) {
      this.cameraCollision ??= new FixedOrbitCameraCollision();
      const {pose} = this.cameraCollision.resolve(this.cameraGround, {
        x:this.look.x, z:this.look.z, distance:this.dist, yaw:this.yaw, pitch:this.pitch,
      }, this.cameraGroundRevision?.() ?? 0, this.look.y);
      if (!pose) return;
      // Write the accepted orbit back so repeated input cannot accumulate through a cliff.
      this.look.set(pose.x,pose.focusY,pose.z);
      this.dist=pose.distance;
      this.yaw=pose.yaw;
      this.pitch=pose.pitch;
      this.tmpCam.set(pose.eye.x,pose.eye.y,pose.eye.z);
    } else {
      this.tmpCam.set(
        this.look.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist,
        this.look.y + orbit.targetOffset + Math.sin(this.pitch) * this.dist,
        this.look.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist,
      );
    }
    // At a ridge allow only a little lens travel. A 0.5 zoom turned a
    // 38 degree view into a 69 degree wide angle that persisted after panning.
    // Consume blocked wheel travel here so reversing direction responds now.
    if(target!=null){
      const zoom=THREE.MathUtils.clamp(this.dist/target,.92,1.08);
      if(zoom!==this.camera.zoom){this.camera.zoom=zoom;this.camera.updateProjectionMatrix();}
    }
    this.camera.position.copy(this.tmpCam);
    this.camera.lookAt(this.look.x, this.look.y + orbit.targetOffset, this.look.z);
  }

  hoverPerson(cx:number,cy:number,game:Game){
    if(!pointerNearPerson(cx,cy,game.state.units,(x,y,z)=>this.project(x,y,z),u=>u.team===0||game.visibleAt(u.x,u.z)))return null;
    const hit=this.pickEntity(cx,cy,game);return hit?.kind==='unit'?hit.id:null;
  }

  pickEntity(cx: number, cy: number, game: Game) {
    const el = this.renderer.domElement;
    _ndc.set((cx / (el.clientWidth || 1)) * 2 - 1, (-cy / (el.clientHeight || 1)) * 2 + 1);
    this.aimRay();
    const sources = new Map<
      THREE.Object3D,
      (import("@/game/types").Unit | import("@/game/types").Building)[]
    >();
    for (const [type, meshes] of this.bldMeshes) {
      for (const mesh of [meshes.timber, meshes.roof, meshes.extra])
        if (mesh && mesh.count>0 && !(type === "farm" && mesh !== meshes.roof)) {
          // CPU raycasts cannot see the terrain displacement in field shaders.
          mesh.computeBoundingSphere();
          sources.set(mesh, this.buildingInstances.get(mesh)??game.state.buildings.filter(b=>b.hp>0&&b.type===type));
        }
    }
    for(const [mesh,owners]of this.towerPlatforms?.sources()||[]){mesh.computeBoundingSphere();sources.set(mesh,owners);}
    for(const [mesh,owners]of this.carvedOwners){if(mesh instanceof THREE.InstancedMesh&&mesh.count>0){mesh.computeBoundingSphere();sources.set(mesh,owners);}}
    if(this.domesticGoats){
      this.domesticGoats.computeBoundingSphere();
      sources.set(this.domesticGoats,this.domesticSmallOwners?.get(this.domesticGoats)??[]);
    }
    if(this.domesticSheep){this.domesticSheep.computeBoundingSphere();sources.set(this.domesticSheep,this.domesticSmallOwners?.get(this.domesticSheep)??[]);}
    if(this.domesticHorses){this.domesticHorses.computeBoundingSphere();sources.set(this.domesticHorses,this.domesticHorseOwners);}
    if(this.packHorses){this.packHorses.computeBoundingSphere();sources.set(this.packHorses,this.packHorseOwners);}
    if(this.domesticCattle){this.domesticCattle.computeBoundingSphere();sources.set(this.domesticCattle,this.domesticCattleOwners);}
    if(this.packCattle){this.packCattle.computeBoundingSphere();sources.set(this.packCattle,this.packCattleOwners);}
    if(this.woodenArds){this.woodenArds.computeBoundingSphere();sources.set(this.woodenArds,this.woodenArdOwners);}
    for (const [type, mesh] of this.unitMeshes) {
      mesh.computeBoundingSphere();
      sources.set(
        mesh,
        this.unitInstanceOwners.get(type)??[],
      );
    }
    for(const [mesh,owners]of [...(this.penFences?.pickingSources(game)||[]),...(this.wornGarments?.sources()||[]),...(this.wornArmor?.sources()||[]),...(this.waterVessels?.sources()||[]),...(this.baskets?.sources()||[]),...(this.draftCarts?.sources()||[])]){mesh.computeBoundingSphere();sources.set(mesh,owners);}
    for (const hit of _ray.intersectObjects([...sources.keys()], false)) {
      if (hit.instanceId === undefined) continue;
      const entity = sources.get(hit.object)?.[hit.instanceId];
      if (entity && entity.hp>0 && (entity.team === 0 || game.visibleAt(entity.x, entity.z))) return entity;
    }
    const ground = this.groundAt(cx, cy);
    if (ground) {
      const farm = game.state.buildings.find(b => b.hp > 0 && (b.type === 'farm'||b.type==='trench') &&
        (b.team === 0 || game.visibleAt(b.x, b.z)) &&
        Math.abs(ground.x - b.x) <= b.w / 2 && Math.abs(ground.z - b.z) <= b.d / 2);
      if (farm) return farm;
    }
    return null;
  }

  pickMethodRecord(cx:number,cy:number,game:Game){
    const el=this.renderer.domElement;_ndc.set((cx/(el.clientWidth||1))*2-1,(-cy/(el.clientHeight||1))*2+1);this.aimRay();return this.methodRecordMarkers?.pick(_ray,game)??null;
  }
  pickDraftCart(cx:number,cy:number,game:Game){
    const el=this.renderer.domElement;_ndc.set((cx/(el.clientWidth||1))*2-1,(-cy/(el.clientHeight||1))*2+1);this.aimRay();return this.draftCarts?.pickLoose(_ray,game)??null;
  }

  pickWildlife(cx:number,cy:number,game:Game){
    const el=this.renderer.domElement;
    _ndc.set(cx/(el.clientWidth||1)*2-1,-cy/(el.clientHeight||1)*2+1);this.aimRay();
    const meshes=[...this.wildlifeOwners.keys()].filter(mesh=>mesh.count>0);
    for(const mesh of meshes)mesh.computeBoundingSphere();
    const hits=_ray.intersectObjects(meshes,false);
    if(!hits.length)return null;
    const terrainHit=this.terrain?_ray.intersectObjects(this.excavationLayer?[this.terrain,...(this.bankLayer?[this.bankLayer.mesh]:[]),this.excavationLayer.mesh]:[this.terrain,...(this.bankLayer?[this.bankLayer.mesh]:[])],false)[0]:undefined;
    for(const hit of hits){
      if(hit.instanceId===undefined||terrainHit&&terrainHit.distance+.02<hit.distance)continue;
      const c=this.wildlifeOwners.get(hit.object as THREE.InstancedMesh)?.[hit.instanceId];
      if(c&&game.state.wildlife.includes(c)&&(c.hp>0?game.visibleAt(c.x,c.z):carcassAvailable(game,c)&&game.exploredAt(c.x,c.z)))return c;
    }
    return null;
  }

  pickBoat(cx: number, cy: number, game: Game) {
    const mesh=this.riverboats;if(!mesh)return null;
    const el=this.renderer.domElement;
    _ndc.set(cx/(el.clientWidth||1)*2-1,-cy/(el.clientHeight||1)*2+1);
    this.aimRay();mesh.computeBoundingSphere();
    const boats=this.riverboatOwners;
    const groundHit=this.terrain?_ray.intersectObjects(this.excavationLayer?[this.terrain,...(this.bankLayer?[this.bankLayer.mesh]:[]),this.excavationLayer.mesh]:[this.terrain,...(this.bankLayer?[this.bankLayer.mesh]:[])],false)[0]:undefined;
    const extra=new Map<THREE.InstancedMesh,import("../game/boats").Riverboat[]>([...(this.hullFleet?.pickingSources()??[]),...(this.sailRigs?.pickingSources()??[])]);for(const m of extra.keys())m.computeBoundingSphere();
    for(const hit of _ray.intersectObjects([mesh,...extra.keys()],false)) {
      if(groundHit&&groundHit.distance+.02<hit.distance)continue;
      const owner=hit.instanceId===undefined?null:hit.object===mesh?boats[hit.instanceId]:extra.get(hit.object as THREE.InstancedMesh)?.[hit.instanceId];
      const boat=owner&&game.state.boats?.find(b=>b.id===owner.id);
      if(boat&&boat.hp>0&&(boat.team===0||game.visibleAt(boat.x,boat.z)))return boat;
    }
    return null;
  }

  waterAt(cx: number, cy: number, height: number) {
    const el=this.renderer.domElement;
    _ndc.set(cx/(el.clientWidth||1)*2-1,-cy/(el.clientHeight||1)*2+1);
    this.aimRay();
    // Elevated lakes and descending rivers are actual surfaces for boat orders.
    // Explicitly use Mesh raycasting because water is excluded from entity picks.
    if(this.localWater){
      const hits:THREE.Intersection[]=[];
      this.localWater.updateMatrixWorld(true);
      for(const mesh of this.localWater.children)if(mesh instanceof THREE.Mesh&&mesh.name.startsWith('water-'))THREE.Mesh.prototype.raycast.call(mesh,_ray,hits);
      hits.sort((a,b)=>a.distance-b.distance);
      if(hits.length)return hits[0].point.clone();
    }
    _ground.set(new THREE.Vector3(0,1,0),-height);
    return _ray.ray.intersectPlane(_ground,_hit)?_hit.clone():null;
  }

  private ripples:{at:number;mesh:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>;big:number}[]=[];
  /** A ring runs out over the ground where the player clicked: gold for a place, red for an enemy, pale for a choice. */
  ripple(x:number,z:number,tone:'go'|'foe'|'pick'){
    const y=Math.max(this.ghostGame?.height(x,z)??0,this.ghostGame?.waterAt(x,z)??-99),now=performance.now();
    for(const late of tone==='pick'?[0]:[0,140]){let r=this.ripples.find(r=>now-r.at>900);if(!r){if(this.ripples.length>9)return;const mesh=new THREE.Mesh(new THREE.RingGeometry(.86,1,44).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false}));mesh.name='click-ripple';mesh.renderOrder=21;mesh.frustumCulled=false;r={at:0,mesh,big:1};this.ripples.push(r);}
      if(r.mesh.parent!==this.scene)this.scene.add(r.mesh);r.at=now+late;r.big=tone==='pick'?1.1:2.5;r.mesh.position.set(x,y+.2,z);r.mesh.material.color.set(tone==='foe'?'#e8503a':tone==='go'?'#ffd873':'#f4efe0');r.mesh.visible=false;}
  }
  private runRipples(){const now=performance.now();for(const r of this.ripples){const k=(now-r.at)/650;r.mesh.visible=k>=0&&k<1;if(!r.mesh.visible)continue;const s=r.big*(.25+.75*(1-(1-k)*(1-k)))*Math.max(.8,Math.min(3,this.dist/38));r.mesh.scale.set(s,1,s);r.mesh.material.opacity=.95*(1-k);}}
  private sowSpot:THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>|null=null;
  /** The ring under the pointer while a place for seed is being chosen. */
  setSowSpot(p:{x:number;z:number;tone:'good'|'poor'|'no'}|null){
    if(!p){if(this.sowSpot)this.sowSpot.visible=false;return;}
    if(!this.sowSpot){this.sowSpot=new THREE.Mesh(new THREE.RingGeometry(1.55,1.85,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({transparent:true,opacity:.9,depthTest:false}));this.sowSpot.name='sow-spot';this.sowSpot.renderOrder=20;}
    if(this.sowSpot.parent!==this.scene)this.scene.add(this.sowSpot);const g=this.ghostGame,y=g?g.height(p.x,p.z):0;this.sowSpot.visible=true;this.sowSpot.position.set(p.x,y+.25,p.z);this.sowSpot.material.color.set(p.tone==='good'?'#a8d86a':p.tone==='poor'?'#f0c050':'#d8583a');
  }
  pickResource(cx:number,cy:number,game:Game,look=false) {
    const el=this.renderer.domElement;
    _ndc.set(cx/(el.clientWidth||1)*2-1,-cy/(el.clientHeight||1)*2+1);
    this.aimRay();
    const sources=new Map<THREE.Object3D,(index:number)=>import("@/game/types").ResourceNode|undefined>();
    for(const [mesh,nodes] of [[this.treesTrunk,game.state.trees],[this.treesLeaf,game.state.trees],
      [this.rocks,game.state.stones],[this.bushes,game.state.forage],
      [this.copper,game.state.copper],[this.iron,game.state.iron],...(this.lodes?[[this.lodes,game.state.lodes||[]] as const]:[])] as const) {
      if(mesh&&mesh.count&&(!this.wildPlantLayer||mesh!==this.bushes)&&(!this.biomeScene||mesh!==this.treesTrunk&&mesh!==this.treesLeaf)){mesh.computeBoundingSphere();sources.set(mesh,i=>resourceOwner(mesh,i,nodes));}
    }
    if(this.biomeScene){const treesById=new Map(game.state.trees.map(node=>[node.id,node]));
      for(const source of this.biomeScene.pickingSources()){source.mesh.computeBoundingSphere();sources.set(source.mesh,i=>treesById.get(source.resourceIds[i]));}
    }
    if(this.wildPlantLayer){const forageById=new Map(game.state.forage.map(node=>[node.id,node]));
      for(const source of this.wildPlantLayer.pickingSources()){source.mesh.computeBoundingSphere();sources.set(source.mesh,i=>forageById.get(source.resourceIds[i]));}
    }
    for(const hit of _ray.intersectObjects([...sources.keys()],false)) {
      if(hit.instanceId===undefined)continue;
      const node=sources.get(hit.object)?.(hit.instanceId);
      if(node&&(node.amount>0||look&&!!node.cropCandidate)&&game.exploredAt(node.x,node.z))return node;
    }
    return null;
  }

  groundAt(cx: number, cy: number): THREE.Vector3 | null {
    const el = this.renderer.domElement;
    const w = el.clientWidth || 1;
    const h = el.clientHeight || 1;
    _ndc.set((cx / w) * 2 - 1, -(cy / h) * 2 + 1);
    this.aimRay();
    const hits = _ray.intersectObjects(this.excavationLayer?[this.terrain,...(this.bankLayer?[this.bankLayer.mesh]:[]),this.excavationLayer.mesh]:[this.terrain,...(this.bankLayer?[this.bankLayer.mesh]:[])], false);
    if (hits[0]) return hits[0].point.clone();
    _ground.set(new THREE.Vector3(0, 1, 0), -this.look.y);
    if (_ray.ray.intersectPlane(_ground, _hit)) return _hit.clone();
    return null;
  }

  /** The ray under the pointer. On a small world what is seen there is drawn lower than it is: the ray is raised by as much, so that it meets the level ground at the same place. */
  private aimRay(){
    _ray.setFromCamera(_ndc,this.camera);if(!bent()||!this.synchronizedGame)return;const o=_ray.ray.origin,d=_ray.ray.direction,g=this.synchronizedGame;let t=0;
    for(let step=1.5;t<900;t+=step,step=Math.min(8,1.5+t*.03)){const x=o.x+d.x*t,z=o.z+d.z*t;if(o.y+d.y*t<=g.height(x,z)-bendAt(x,z))break;}
    if(t<900)o.y+=bendAt(o.x+d.x*t,o.z+d.z*t);
  }
  project(x: number, y: number, z: number) {
    _p.set(x, y-bendAt(x,z), z).project(this.camera);
    const el = this.renderer.domElement;
    return {
      x: (_p.x * 0.5 + 0.5) * el.clientWidth,
      y: (-_p.y * 0.5 + 0.5) * el.clientHeight,
      behind: _p.z > 1,
    };
  }

  private ensureExcavationLayer(game:Game){
    if(this.excavationLayer||!this.terrain?.geometry?.index||!this.fieldSurface)return;
        this.excavationLayer=new ExcavationLayer(this.terrain,this.fieldSurface,geometry=>{
      const positions=geometry.getAttribute('position') as THREE.BufferAttribute,ecology=game.world.ecology;
      if(ecology){const a=biomeSurfaceAttributes(ecology,positions,(game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert');geometry.setAttribute('biomeCover',new THREE.BufferAttribute(a.cover,4));geometry.setAttribute('biomeMaterial',new THREE.BufferAttribute(a.material,4));geometry.setAttribute('biomeTint',new THREE.BufferAttribute(a.tint,3));}
      if(this.mapStyle==='painterly'&&this.surfaceGeology){const g=this.surfaceGeology.attributes(positions,undefined,(x,z)=>game.waterAt(x,z));geometry.setAttribute('geoRock',new THREE.BufferAttribute(g.rock,4));geometry.setAttribute('geoState',new THREE.BufferAttribute(g.state,4));}
    });this.scene.add(this.excavationLayer.mesh);
  }

  sync(game: Game, dt: number) {
    if (this.lost || this.disposed) return;
    if(this.trainLayer)trainPace.seat(game,performance.now());if(this.linerLayer)seatFliers(game);
    this.showWalkerHands(game,dt);
    // A worker presentation packet replaces game.state, not the world. Only
    // prime vegetation on a new/rebuilt game, never on its periodic snapshots.
    if(this.synchronizedGame!==game){this.synchronizedGame=game;this.buildingSyncIn=0;this.natureIn=0;this.biomeScene?.sync(game,this.vegetationFocus(),this.quality,1,this.treeView(true));}
    this.residency?.begin(this.camera,this.vegetationFocus(),this.renderer.shadowMap.enabled);
    this.landContinuation?.sync(game);
    this.bankLayer?.sync(game);
    if(game.state.excavations?.length||game.state.levels?.length){this.ensureExcavationLayer(game);this.excavationLayer?.sync(game);
      // the pieces of ground now drawn by the digging leave the known ground at once, not when somebody next explores
      const ix=this.terrain.geometry.index;if(ix!==this.cutIndex){this.cutIndex=ix;this.exploredTerrain?.sync(this.groundShown(game,game.vision),Math.round(Math.sqrt(game.vision.length)));}}
    this.updateDay(game, dt);
    this.biomeScene?.sync(game,this.vegetationFocus(),this.quality,dt,this.treeView(false));this.biomeScene?.setTime(game.state.time);this.biomeScene?.setWind?.(game.state.weather==='storm'?.8:game.state.weather==='rain'||game.state.weather==='flood'?.25:.04);
    this.wildPlantLayer?.sync(game);if(!this.plotLayer&&game.state.foragers?.plots?.length)this.plotLayer=new PlotLayer(this.scene);this.plotLayer?.sync(game);
    if(this.fallenArms||(game.state as {fallenArms?:unknown[]}).fallenArms?.length)(this.fallenArms??=new FallenArmsLayer(this.scene)).sync(game,this.walker?this.camera.position:this.look,performance.now()/1000);
    if(this.standards||game.state.commanders?.roster.length)(this.standards??=new StandardLayer(this.scene)).sync(game,performance.now()/1000,this.camera,team=>battleColours.get(game)?.[team]??(TEAM_STYLE[team]||TEAM_STYLE[0]).unit,this.shadowsEnabled&&this.quality!=='low');
    if(game.state.fires){this.fireLayer??=new FireLayer(this.scene);this.fireLayer.sync(game,performance.now()/1000,this.camera,this.quality,(id,n)=>this.carvedLayer?.surfaceOf(id,n)??null);}else if(this.fireLayer){this.fireLayer.dispose();this.fireLayer=null;}
    this.syncNature(game);
    this.syncWildlife(game);
    this.buildingSyncIn-=dt;
    if(this.buildingSyncIn<=0||this.residency?.cameraChanged()){this.syncBuildings(game);this.campVisual?.sync(game);this.residency?.rememberCamera();this.buildingSyncIn=game.state.speed>=4?.2:.1;}
    this.carvedLayer?.animate(game.state.paused?0:dt);
    this.syncUnits(game);
    this.walkerContacts?.end();
    this.siegeRamLayer?.sync(game,this.camera,this.quality,this.shadowsEnabled);this.siegeEngines?.sync(game,this.camera,this.quality,this.shadowsEnabled);if(this.volcanoLayer||eruptionsOf(game).length)(this.volcanoLayer??=new VolcanoLayer(this.scene)).sync(game,performance.now()/1000,Math.min(1,.18+this.litSun*.82));this.gunLayer?.sync(game,this.camera,this.quality,this.shadowsEnabled);this.airLayer?.sync(game,this.quality,this.shadowsEnabled);
    this.syncTrails(game);
    this.syncCargo(game);
    this.syncRiverboatMeshes(game);
    this.syncGhost(game);
    this.syncArrows(game);
    (this.blowLayer??=new BlowLayer(this.scene)).frame(game.state.paused?0:Math.min(.1,dt*Math.min(2,game.state.speed||1)),this.look,this.dist,(x,z)=>game.height(x,z),(x,z)=>game.waterAt(x,z)>game.height(x,z)+.05);
    this.syncSmoke(game, dt);
    this.gunSmoke.sync(game,this.look);this.battleDust.sync(game,this.camera.position,dt,!!this.walker);
    this.timeU.value = game.state.time;
    this.syncFow(game);
    this.syncRain(game, dt);
    this.paintSeason(game, dt);
    if(this.localWater)this.localWater.position.y=game.world.waterY-game.world.baseWaterY;
    if (this.water) {
      this.water.position.y = seaSurfaceY(game.world) + Math.sin(game.state.time * 0.6) * 0.03;
      const level=(this.water.material as THREE.ShaderMaterial | undefined)?.uniforms?.uSeaLevel;
      if(level)level.value=this.water.position.y;
    }
  }

  private updateDay(game: Game, dt = 0.016) {
    const p = game.dayPhase();
    const hour = p * 24;
    const {sunrise:rise,sunset:set}=game.daylight();
    const t = (hour - rise) / (set - rise);
    const day = Math.max(0, Math.min(1, t));
    const elev = Math.sin(day * Math.PI);
    const dawn = Math.max(0, 1 - Math.abs(hour - (rise+.35)) * 0.55);
    const dusk = Math.max(0, 1 - Math.abs(hour - (set-.35)) * 0.5);
    const night = game.isNight();
    buildingNight.value+=((night?1:0)-buildingNight.value)*.04; // lamps are lit and put out one after the other
    const wx = game.state.weather;
    const sn = game.seasonMix();
    const art=daylightArt(wx,night,sn.winter,elev);
    const wet = wx === "rain" || wx === "storm" || wx === "flood";
    const ang = ((hour - rise) / (set - rise)) * Math.PI;
    const dist = 110;
    this.sun.position.set(
      this.look.x + Math.cos(ang) * dist,
      8 + Math.max(4, art.sunElevation * 58),
      this.look.z + Math.sin(ang) * dist * 0.62,
    );
    this.sun.target.position.copy(this.look);
    if (DETAIL_RULES.shadowMap[getDetailLevel()] > 0) {
      // tight shadow box that follows the zoom: sharper texels when close; the focus is snapped to the texel grid so shadows do not crawl while panning
      const half = shadowHalfExtent(this.dist), c = this.sun.shadow.camera;
      if (c.right !== half) { c.left = -half; c.right = half; c.top = half; c.bottom = -half; c.updateProjectionMatrix(); }
      const texel = (half * 2) / DETAIL_RULES.shadowMap[getDetailLevel()];
      this.sun.target.position.x = Math.round(this.look.x / texel) * texel; this.sun.target.position.z = Math.round(this.look.z / texel) * texel;
      this.sun.position.x += this.sun.target.position.x - this.look.x; this.sun.position.z += this.sun.target.position.z - this.look.z;
    }
    this.bounce.position.set(this.look.x - 24, 20, this.look.z + 14);
    this.bounce.target.position.copy(this.look);
    // Sun shadows have a strict redraw interval even when the sun moves every frame. Faster simulation may use still fewer shadow updates.
    if (this.renderer.shadowMap.enabled) {
      const now = performance.now(), moved = this.sun.position.distanceToSquared(this.shadowSunAt) > .01;
      this.renderer.shadowMap.autoUpdate = false;
      if (now - this.shadowDrawnAt > (game.state.speed>=4?200:100) || moved && now-this.shadowDrawnAt>66) { this.renderer.shadowMap.needsUpdate = true; this.shadowDrawnAt = now; this.shadowSunAt.copy(this.sun.position); }
    }

    let sunI = 1.15 + elev * 1.15 + dawn * 0.35;
    if (night) sunI = 0.62;
    if (wx === "storm") sunI *= 0.45;
    else if (wx === "rain") sunI *= 0.62;
    else if (wx === "flood") sunI *= 0.55;
    else if (wx === "mist") sunI *= 0.72;
    else if (wx === "frost") sunI *= 0.8;
    else if (wx === "golden") sunI *= 0.9;
    else if (wx === "drought") sunI *= 1.08;
    sunI *= 1 - sn.winter * 0.12 + sn.summer * 0.06;
    let hemiI = night
      ? 0.7
      : (0.52 + elev * 0.32) * (wx === "storm" ? 0.75 : 1) * (1 - sn.winter * 0.08);
    const sunCol = new THREE.Color(
      sn.snow > 0.55 || wx === "frost"
        ? "#e8eef8"
        : wx === "storm" || wx === "flood"
          ? "#9aa8bc"
          : wx === "drought" || sn.autumn > 0.5
            ? "#f0d8a8"
            : dawn > 0.2 || dusk > 0.25 || wx === "golden" || sn.autumn > 0.25
              ? "#ffd0a1"
              : night
                ? "#c8d4ee"
                : "#fff4d2",
    );
    sunCol.lerp(_c.set("#ffe0aa"),art.warmth*.75);
    // Option H only (opt-in renderStyle): golden-hour daylight grade (CHAT-G2). Winter, storms and night are exempt inside carvedDaylightGrade/this gate; default 'current' look is untouched.
    let hGrade:ReturnType<typeof carvedDaylightGrade>|null=null;
    if(this.renderStyle==='carved'&&!night){const gr=hGrade=carvedDaylightGrade(day,{winter:sn.snow>0.4||wx==='frost',storm:wx==='storm'?1:wet?.5:0});sunCol.lerp(_c.set(gr.sun),.55);}
    this.hemi.color.set(
      night
        ? "#c4d0e8"
        : sn.snow > 0.4 || wx === "frost"
          ? "#d8e4f0"
          : sn.autumn > 0.4
            ? "#f0d4b0"
            : "#dcebf8",
    );
    const fog = new THREE.Color().setStyle(
      night
        ? "#6a7890"
        : sn.snow > 0.5
          ? "#c8d4e0"
          : wx === "storm"
            ? "#6a7380"
            : wx === "flood"
              ? "#5e7a78"
              : wx === "drought"
                ? "#c4b090"
                : wx === "rain"
                  ? "#8aa0a8"
                  : wx === "mist"
                    ? "#c8c4b4"
                    : wx === "frost"
                      ? "#d4dce8"
                      : sn.autumn > 0.45
                        ? "#c4a878"
                        : dawn > 0.25
                          ? "#e4c8a0"
                          : dusk > 0.3 || wx === "golden"
                            ? "#e0b888"
                            : sn.spring > 0.4
                              ? "#d8e7e6"
                              : "#dce7ed",
    );
    fog.lerp(_c.set("#ead9bb"),art.warmth*.16);
    // Warm direct light against cool skylight separates valleys and distant ridges.
    const clearDay=!night&&!wet&&wx!=="mist"&&wx!=="drought";
    if(clearDay){
      fog.lerp(_c.set(ATMOSPHERE_RULES.coolDistance),ATMOSPHERE_RULES.distanceMix);
      this.hemi.color.lerp(_c.set(ATMOSPHERE_RULES.coolSky),ATMOSPHERE_RULES.skyMix);
    }
    // Option H only: warm the skylight and distance haze a little toward the golden grade (scaled by its own warmth, so winter/storm stay cool).
    if(hGrade&&clearDay){this.hemi.color.lerp(_c.set(hGrade.hemiSky),.3*hGrade.warmth);fog.lerp(_c.set(hGrade.sun),.12*hGrade.warmth);}
    // Option H only: soften the sun/skylight at the day's edges (long low light) and lift it near noon, a partial (35%) blend of the H grade shape onto the current intensity so weather dimming stays in charge.
    this.hemi.groundColor.set(ATMOSPHERE_RULES.coolGround);
    let dens=atmosphericDensity(wx,night,sn.snow);
    const painter=this.mapStyle==='painterly'?painterAtmosphere({elev,dawn,dusk,night,weather:wx,winter:sn.winter,autumn:sn.autumn,spring:sn.spring,snow:sn.snow,day}):null;
    if(painter){
      sunI=painter.sunIntensity;hemiI=painter.hemiIntensity/1.2;dens=painter.fogDensity;
      sunCol.set(painter.sun);fog.set(painter.fog);
      this.hemi.color.set(painter.hemiSky);this.hemi.groundColor.set(painter.hemiGround);
    }
    // Apply after the map palette chooses its base intensities.
    if(this.styleId==='optionH'&&hGrade&&clearDay){sunI*=1+.35*(hGrade.sunIntensity/CARVED_LIGHT_RIG.sunIntensity-1);hemiI*=1+.35*(hGrade.hemiIntensity/CARVED_LIGHT_RIG.hemiIntensity-1);}
    const k = dt > 0.4 ? 1 : 1 - Math.exp(-dt * 0.38);
    this.litSun += (sunI - this.litSun) * k;
    this.litHemi += (hemiI - this.litHemi) * k;
    this.litFogD += (dens - this.litFogD) * k;
    this.litFog.lerp(fog, k);
    this.litSunCol.lerp(sunCol, k);
    this.sun.intensity = this.litSun;
    this.sun.color.copy(this.litSunCol);
    this.hemi.intensity = this.litHemi * 1.2;
    this.fill.intensity = painter?painter.fillIntensity:night ? 0.45 : ATMOSPHERE_RULES.daylightFill + elev * ATMOSPHERE_RULES.elevatedFill;
    this.bounce.intensity = night ? 0.22 : 0.12 + elev * 0.12;
    (this.scene.fog as THREE.FogExp2).color.copy(this.litFog);
    if(this.awayLook?.clouds&&this.terrainSurface){const at=game.state.away?.at;let hall=at?undefined:game.state.buildings.find(b=>b.type==='townhall'&&b.team===0);if(at)this.terrainSurface.awayDeck.value.set(at.x,at.z,DECK_RADIUS,0);if(hall){let r=30;for(const b of game.state.buildings)r=Math.max(r,Math.hypot(b.x-hall.x,b.z-hall.z)+Math.max(b.w,b.d)*.7+5);this.terrainSurface.awayDeck.value.set(hall.x,hall.z,r,0);}}
    if(this.awayLook)this.litFog.copy(this.awaySky.set(this.awayLook.sky)).multiplyScalar(.35+.65*Math.min(1,this.litSun/1.5));(this.scene.fog as THREE.FogExp2).color.copy(this.litFog);
    const blow=this.strangeLand&&this.awayDome?this.strangeLand.sync(game,this.look,dt,Math.min(1,.18+this.litSun*.45),_v0Sun.copy(this.sun.position).sub(this.look).normalize()):0;
    this.scene.background = this.litFog;
    (this.scene.fog as THREE.FogExp2).density = (painter?-this.litFogD:this.litFogD)*this.drawBandsNow.fogScale*(this.awayDome?this.awayThin?.22:1+blow*3.5:1); // negative density opts into the painterly aerial haze (painterFog.ts)
    this.renderer.toneMappingExposure = painter?painter.exposure:
      (night ? 1.08 : 1.02 + elev * 0.20 + dawn * 0.08 + sn.winter * 0.06) *
      (wx === "storm" || wx === "flood" ? 0.88 : 1);

    const sunDir = this.sun.position.clone().sub(this.look).normalize();
    this.walkerContacts?.begin(game,this.camera.position,sunDir,night?0:Math.min(1,this.litSun/1.5)*(wet?.35:1),this.renderer.shadowMap.enabled,this.quality==='low');
    for(const material of this.waterMaterials){
      const uniforms=(material as THREE.ShaderMaterial).uniforms;
      if(uniforms?.uSunDirection){uniforms.uSunDirection.value.copy(sunDir);uniforms.uLight.value=night?.32:Math.min(1.1,.45+this.litSun*.3);}
    }
    this.sunDisc.position.copy(this.camera.position).add(sunDir.clone().multiplyScalar(180));
    this.sunDisc.lookAt(this.camera.position);
    this.sunGlow.position.copy(this.sunDisc.position);
    this.sunGlow.lookAt(this.camera.position);
    const vis = night ? 0.22 : wx === "storm" ? 0.12 : wet ? 0.45 : 0.92;
    (this.sunDisc.material as THREE.MeshBasicMaterial).opacity = vis;
    (this.sunGlow.material as THREE.MeshBasicMaterial).opacity =
      (wx === "golden" ? 0.55 : 0.38) * vis;
    this.sky.position.copy(this.camera.position);
    if(this.awayDome){const u=this.awayDome.uniforms;if(this.sky.material!==this.awayDome)this.sky.material=this.awayDome;u.uSunDir.value.copy(sunDir);u.uTime.value=game.state.time;u.uDay.value=night?0:Math.min(1,this.litSun/1.5);u.uStorm.value=blow;}
    this.mistSky.value=painter&&!this.awayDome?1:0;
    if(painter&&this.painterSky){
      const u=this.painterSky.uniforms;
      u.uZenith.value.set(painter.skyZenith);u.uMid.value.set(painter.skyMid);u.uHorizon.value.set(painter.skyHorizon);u.uGround.value.set(painter.skyGround);u.uSun.value.set(painter.sun);
      u.uSunDir.value.copy(sunDir);u.uTime.value=game.state.time;u.uCover.value=painter.cloudCover;u.uNight.value=night?1:0;
      for(const material of this.waterMaterials){const w=(material as THREE.ShaderMaterial).uniforms;if(w?.uSkyHorizon){(w.uSkyHorizon.value as THREE.Color).set(painter.skyHorizon);(w.uSkyZenith.value as THREE.Color).set(painter.skyZenith);(w.uSunColor.value as THREE.Color).set(painter.sun);}}
      if(this.horizon){const t=this.horizonTint.setRGB(1,1,1);if(sn.autumn>.15)t.lerp(_c.set('#ffd9a8'),sn.autumn*.45);if(sn.winter>.15||sn.snow>.3)t.lerp(_c.set('#e9eef5'),Math.max(sn.winter*.5,sn.snow*.75));this.horizon.sync({horizon:painter.skyHorizon,zenith:painter.skyZenith},sunDir,painter.sun,night?.3:Math.min(1,.4+painter.sunIntensity*.3),t);}
      if(this.terrainSurface)this.terrainSurface.setAtmosphere(sunDir,painter.cloudShadow,game.state.time,painter.sun,painter.haze);
      this.biomeScene?.setSun(sunDir,night?0:Math.min(1,painter.sunIntensity/2.2)*(1-.6*(painter.cloudCover>.8?1:0)),this.renderer.shadowMap.enabled);
      const g=this.gradePass?.uniforms;
      if(g){g.uSat.value=painter.saturation;g.uContrast.value=painter.contrast;g.uWarm.value=painter.warmth;g.uHaze.value=painter.haze;
        // season colour grade: golden autumn, fresh spring, warm summer, desaturated blue winter
        g.uSat.value+=sn.spring*.05+sn.summer*.06+sn.autumn*.1-sn.winter*.2;g.uWarm.value+=sn.summer*.15+sn.autumn*.3-sn.winter*.3;
        g.uShadowTint.value.set('#e8f0ff').lerp(_c.set('#cfe0ff'),sn.winter).lerp(_c.set('#f0e4ff'),sn.autumn*.5);
        g.uHighTint.value.set('#fff0dc').lerp(_c.set('#e9f1ff'),sn.winter).lerp(_c.set('#ffe2b8'),sn.autumn*.6);}
    }
  }

  private syncWildlife(game: Game) {
    this.wildlifeOwners.clear();
    const selected=game.selectedCritter,selectedIds=new Set((game.selectedCritters??[]).map(c=>c.id));
    const admitted=(c:{id:number;x:number;y:number;z:number;scale:number})=>!this.residency||selected?.id===c.id||selectedIds.has(c.id)||this.residency.animal(c);
    const wildlife=game.state.wildlife.filter(admitted);
    const stamp = (key: 'deer'|'boars'|'wildGoats'|'wildSheep'|'wildHorses'|'wildCattle'|'birds', species: string) => {
      const old=this[key];if(!old)return;
      const list=wildlifeInstanceAnimals(wildlife,species,(x,z)=>game.visibleAt(x,z),(x,z)=>game.exploredAt(x,z),c=>carcassAvailable(game,c));
      const mesh=growWildlifeMesh(this.scene,old,list.length);this[key]=mesh;if(this.animals)mesh.visible=false;
      for(let i=0;i<list.length;i++){
        const c=list[i],corpse=c.hp<=0;
        _p.set(c.x,c.y+(corpse?.3*c.scale:0),c.z);
        _haulEuler.set(corpse?Math.PI/2:0,c.facing,0);_q.setFromEuler(_haulEuler);_s.setScalar(c.scale);_m.compose(_p,_q,_s);mesh.setMatrixAt(i,_m);
      }
      mesh.count=list.length;mesh.instanceMatrix.needsUpdate=true;
      this.wildlifeOwners.set(mesh,list);
    };
    stamp('deer','deer');stamp('boars','boar');stamp('wildGoats','goat');stamp('wildSheep','sheep');stamp('wildHorses','horse');stamp('wildCattle','cattle');stamp('birds','bird');
    this.domesticHorseOwners = [];
    // one O(buildings) pass per frame replaces a buildings.find per animal
    const penIndex=this.penIndex??(this.penIndex=new Map());penIndex.clear();if((game.state.livestock?.length??0)>0)for(const b of game.state.buildings)if(!penIndex.has(b.id))penIndex.set(b.id,b);
    const penOf=(id:number)=>penIndex.get(id)!;
    if(this.domesticHorses){
      const animals=(game.state.livestock||[]).filter(a=>a.hp>0&&isEquine(a.species)&&admitted(a)&&(a.team===0||game.visibleAt(a.x,a.z)));
      const mesh=ensureInstanceCapacity(this.scene,this.domesticHorses,animals.length);this.domesticHorses=mesh;
      for(let i=0;i<animals.length;i++){
        const a=animals[i];
        _p.set(a.x,a.y,a.z);_e.set(0,a.facing,0);_q.setFromEuler(_e);_s.setScalar(a.scale);_m.compose(_p,_q,_s);mesh.setMatrixAt(i,_m);
        this.domesticHorseOwners.push(penOf(a.pen));
      }
      mesh.count=animals.length;mesh.instanceMatrix.needsUpdate=true;
    }
    this.domesticCattleOwners=[];
    if(this.domesticCattle){
      const animals=(game.state.livestock||[]).filter(a=>a.hp>0&&isBovine(a.species)&&admitted(a)&&(a.team===0||game.visibleAt(a.x,a.z)));
      const mesh=ensureInstanceCapacity(this.scene,this.domesticCattle,animals.length);this.domesticCattle=mesh;
      for(let i=0;i<animals.length;i++){
        const a=animals[i];_p.set(a.x,a.y,a.z);_e.set(0,a.facing,0);_q.setFromEuler(_e);_s.setScalar(a.scale);_m.compose(_p,_q,_s);mesh.setMatrixAt(i,_m);
        this.domesticCattleOwners.push(penOf(a.pen));
      }
      mesh.count=animals.length;mesh.instanceMatrix.needsUpdate=true;
    }
    const small=this.domesticSmallOwners??(this.domesticSmallOwners=new Map());small.clear();
    for(const [key,species]of [['domesticGoats','goat'],['domesticSheep','sheep']] as const){
    const old=this[key];if(old){
      const animals=(game.state.livestock||[]).filter(a=>a.hp>0&&a.species===species&&admitted(a)&&(a.team===0||game.visibleAt(a.x,a.z)));
      const mesh=ensureInstanceCapacity(this.scene,old,animals.length);this[key]=mesh;
      small.set(mesh,animals.map(a=>penOf(a.pen)));
      for(let i=0;i<animals.length;i++){
        const a=animals[i];
        _p.set(a.x,a.y,a.z);_e.set(0,a.facing,0);_q.setFromEuler(_e);_s.setScalar(a.scale);_m.compose(_p,_q,_s);mesh.setMatrixAt(i,_m);
      }
      mesh.count=animals.length;mesh.instanceMatrix.needsUpdate=true;
    }
    }
    this.drawAnimalRig(game,admitted);
  }

  private trailAlpha() {
    const canvas=document.createElement("canvas");canvas.width=canvas.height=32;
    const ctx=canvas.getContext("2d")!;
    const gradient=ctx.createRadialGradient(16,16,2,16,16,16);
    gradient.addColorStop(0,"white");gradient.addColorStop(.4,"#aaaaaa");gradient.addColorStop(1,"black");
    ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
    return new THREE.CanvasTexture(canvas);
  }

  /** Render tools: repaint the route field now. */
  routeFieldNow(){this.routeField?.invalidate();this.trailSyncAt=-1;}

  private syncTrails(game:Game) {
    // GW-12/QA-013: continuous ribbons from the saved trail cells (display only; pace and state untouched).
    const stamp=Math.floor(game.state.time/4);
    if(this.trailSyncAt===stamp)return;this.trailSyncAt=stamp;
    let i=0;const CAP=4096;
    // Painterly look draws ground wear in the terrain shader (routeField.ts); the legacy ribbon meshes only serve the archived classic look.
    const fieldDrawn=!!this.routeField&&routesEnabled(game)&&!(globalThis as {__LEGACY_TRAILS?:boolean}).__LEGACY_TRAILS;
    const source=fieldDrawn?[]:routesEnabled(game)?routeRibbons(game):trailRibbons(game);
    for(const ribbon of source){
      const pts=ribbon.points;
      for(let k=1;k<pts.length&&i<CAP;k++){
        const a=pts[k-1],b=pts[k],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);if(len<1e-3)continue;
        const x=(a.x+b.x)/2,z=(a.z+b.z)/2;if(!game.exploredAt(x,z))continue;
        const w=ribbon.widthMetres*(0.55+0.45*Math.min(1,(a.displayWear+b.displayWear)/2/0.45))*(this.trailHalo?2.7:1);
        _p.set(x,game.height(x,z)+0.12,z);_e.set(-Math.PI/2,0,-Math.atan2(dx,dz));_q.setFromEuler(_e);
        _s.set(w,len*1.3,1);_m.compose(_p,_q,_s);
        if(this.trailHalo){const wear=Math.min(1,(a.displayWear+b.displayWear)/2/.45),core=_trailColor.set('#7d5f3c').lerp(_trailColorB.set('#b79a6c'),Math.max(0,1-wear*1.1)*.7);this.trailMesh.setColorAt(i,core);
         _s.set(w*(.8+.6*wear)+.9,len*1.3+.5,1);_m.compose(_p,_q,_s);this.trailHalo.setMatrixAt(i,_m);this.trailHalo.setColorAt(i,_trailColorC.set('#9b9a52').lerp(_trailColorB.set('#a8955c'),wear*.6));
         _s.set(w*.92,len*1.3,1);_m.compose(_p,_q,_s);}
        this.trailMesh.setMatrixAt(i++,_m);
      }
    }
    this.trailMesh.count=i;this.trailMesh.instanceMatrix.needsUpdate=true;if(this.trailMesh.instanceColor)this.trailMesh.instanceColor.needsUpdate=true;
    if(this.trailHalo){this.trailHalo.count=i;this.trailHalo.instanceMatrix.needsUpdate=true;if(this.trailHalo.instanceColor)this.trailHalo.instanceColor.needsUpdate=true;}
  }

  /** Static resources are compacted before matrix composition or shadow submission.
   * No owner references survive a worker snapshot. */
  private syncStaticNature(game: Game) {
    const state=game.state,scene=this.scene,view=this.residency;
    if(!this.biomeScene&&this.treesTrunk){
      this.treesTrunk=syncResources(scene,this.treesTrunk,state.trees,'trunk',game,view);
      this.treesLeaf=syncResources(scene,this.treesLeaf,state.trees,'leaf',game,view);
    }
    if(this.rocks)this.rocks=syncResources(scene,this.rocks,state.stones,'rock',game,view);
    if(this.copper)this.copper=syncResources(scene,this.copper,state.copper,'ore',game,view);
    if(this.iron)this.iron=syncResources(scene,this.iron,state.iron,'ore',game,view);
    if(this.lodes)this.lodes=syncResources(scene,this.lodes,state.lodes??[],'lode',game,view);
    if(this.bushes)this.bushes=syncResources(scene,this.bushes,wildPlantsEnabled(game)?[]:state.forage,'bush',game,view);
    for(const mesh of [this.dockPosts,this.megaliths]){
      if(!mesh)continue;
      const sites=mesh===this.dockPosts?game.world.dockSites:game.world.megaliths;
      let count=0;
      for(let i=0;i<(sites?.length??0);i++){
        const site=sites![i];
        if(!game.exploredAt(site.x,site.z))continue;
        const y=game.height(site.x,site.z);
        if(view&&!view.resource(site.x,y,site.z,6))continue;
        if('ry' in site&&typeof site.ry==='number'){
          _p.set(site.x,y+.6,site.z);_e.set(.08,site.ry,.04);_s.set(1.15,2.6,.95);
        }else{
          _p.set(site.x,y,site.z);_e.set(0,i*1.1,0);_s.setScalar(1.15);
        }
        mesh.setMatrixAt(count++,_m.compose(_p,_q.setFromEuler(_e),_s));
      }
      mesh.count=count;
      if(count)mesh.instanceMatrix.needsUpdate=true;
    }
    // Repaint leaves with the original tree's season and chop mark after every slot change.
    if (!this.biomeScene&&this.treesLeaf?.instanceColor&&this.treesLeaf.count) {
      const sn=game.seasonMix(),c=_c;
      const nTree = this.treesLeaf.count;
      for (let i = 0; i < nTree; i++) {
        const hue = 0.33 * sn.spring + 0.3 * sn.summer + 0.075 * sn.autumn + 0.2 * sn.winter;
        const sat = 0.62 * sn.spring + 0.55 * sn.summer + 0.72 * sn.autumn + 0.16 * sn.winter;
        const lit =
          0.34 * sn.spring +
          0.32 * sn.summer +
          0.42 * sn.autumn +
          0.48 * sn.winter +
          (resourceSourceIndex(this.treesLeaf,i) % 6) * 0.02;
        c.setHSL(hue, sat, lit);
        if (sn.autumn > 0.4) {
          c.r = c.r + (0.62 - c.r) * sn.autumn * 0.55;
          c.g = c.g + (0.32 - c.g) * sn.autumn * 0.4;
        }
        if (sn.spring > 0.45) {
          c.g = Math.min(1, c.g + 0.08 * sn.spring);
          c.r = Math.min(1, c.r + 0.04 * sn.spring);
        }
        if (sn.snow > 0.35) {
          const k = Math.min(1, sn.snow * 0.85);
          c.r = c.r + (0.9 - c.r) * k;
          c.g = c.g + (0.93 - c.g) * k;
          c.b = c.b + (0.95 - c.b) * k;
        }
        const tree = game.state.trees[resourceSourceIndex(this.treesLeaf,i)];
        if (tree) {
          const tr = game.regionAt(tree.x, tree.z);
          if (tr) {
            if (tr.cluster === 0) {
              c.r = Math.min(1, c.r + 0.08);
              c.g = c.g * 0.88;
            } else if (tr.cluster === 1) {
              c.g = Math.min(1, c.g + 0.07);
            } else if (tr.res === "copper") {
              c.r = Math.min(1, c.r + 0.1);
              c.g = c.g * 0.9;
            } else {
              c.r = c.r * 0.9;
              c.g = c.g * 0.92;
              c.b = c.b * 0.85;
            }
          }
        }
        if (tree && game.chopMarks.has(tree.id)) c.set("#efb34b");
        this.treesLeaf.setColorAt(i, c);
      }
      this.treesLeaf.instanceColor.needsUpdate = true;
    }

  }

  private syncNature(game: Game) {
    const now=performance.now();
    if(now>=this.natureIn||this.residency?.cameraChanged()){
      this.natureIn=now+250;
      this.syncStaticNature(game);
    }
    if(!this.fish)return;
    const fish=game.state.fish,t=game.state.time;
    if(this.fishAdapter){
      this.fish.visible=false;
      this.fish.count=0;
      this.fishAdapter.frame(fish,{waterAt:(x,z)=>game.waterAt(x,z),groundAt:(x,z)=>game.height(x,z)},this.camera.position,t,
        (x,z)=>game.exploredAt(x,z),this.quality==='high'?Infinity:3);
      return;
    }
    let count=0;
    for(let i=0;i<fish.length;i++){
      const f=fish[i];
      if(f.amount<=0||!game.exploredAt(f.x,f.z))continue;
      const height=fishMarkerHeight(game,f);
      if(this.residency&&!this.residency.effect(f.x,height,f.z))continue;
      if(count>=instCap(this.fish))this.fish=ensureInstanceCapacity(this.scene,this.fish,count+1);
      _p.set(f.x,height+Math.sin(t*1.6+i)*.08,f.z);
      _e.set(0,t*.4+i,.12);
      this.fish.setMatrixAt(count++,_m.compose(_p,_q.setFromEuler(_e),_s.setScalar(f.scale)));
    }
    this.fish.frustumCulled=false;
    this.fish.count=count;
    if(count)this.fish.instanceMatrix.needsUpdate=true;
  }

  private villageStyle(game:Game,team:number,point:{x:number;z:number}) {
    const age=game.tribe(team)?.age||0;
    const local=localArchitecture(game.state.seed,team,age,point,this.styleHalls||[],game.world?.biomes||[],this.villageStyles);
    const cached=this.villageStyles.get(local.key);if(cached)return cached;
    this.villageStyles.set(local.key,local.style);return local.style;
  }

  /** Explicit inspection only: never called by the drawing loop. */
  entityFrustumCensus(game:Game){
    const bodies:CensusSource[]=[],unsheltered=new Set(game.state.units.filter(u=>!u.shelterId).map(u=>u.id));
    for(const [type,mesh]of this.unitMeshes)bodies.push({mesh,owners:this.unitInstanceOwners.get(type)||[],admitted:o=>unsheltered.has(o.id)});
    const structures:CensusSource[]=[];
    for(const [mesh,owners]of this.buildingInstances){
      // Contour fields and excavations have independent terrain geometry; do not
      // silently substitute their rectangular metadata for rendered bounds.
      if(!(mesh instanceof THREE.InstancedMesh))continue;
      const models=new Set(owners.filter(b=>b.type!=='farm'&&b.type!=='trench').map(b=>b.id));
      structures.push({mesh,owners,admitted:o=>models.has(o.id)});
    }
    for(const [mesh,owners]of this.towerPlatforms?.sources()||[])structures.push({mesh,owners});
    return{time:game.state.time,quality:this.quality,
      residents:countEntityFrustum(this.camera,bodies,game.state.units),
      structures:countEntityFrustum(this.camera,structures,game.state.buildings),
      unsupportedPlots:game.state.buildings.filter(b=>b.team===0&&b.hp>0&&(b.type==='farm'||b.type==='trench')).length,
      camera:{x:this.camera.position.x,y:this.camera.position.y,z:this.camera.position.z}};
  }

  private readonly buildingCameraCull=new InstanceCameraCull();

  private residentBuilding(b:import("@/game/types").Building){
    return !this.residency||b.selected||this.residency.structure(b);
  }

  private syncBuildings(game: Game) {
    this.buildingCameraCull.begin(this.camera);
    if(!this.towerPlatforms)this.towerPlatforms=new TowerPlatformLayer(this.scene,this.mats);
    this.towerPlatforms.sync(game);
    this.styleHalls=game.state.buildings.filter(b=>b.type==='townhall'&&game.finished(b));
    this.styleHallsByTeam.clear();for(const h of this.styleHalls){const l=this.styleHallsByTeam.get(h.team);if(l)l.push(h);else this.styleHallsByTeam.set(h.team,[h]);}
    this.updateMourning(game);
    const carvedList:(CarvedInstance&{b:import("@/game/types").Building})[]=[];
    const lineIdx=lineIndex(game.state.buildings),curves=new Map<number,ReturnType<typeof wallPieces>>();
    const curveOf=(team:number)=>{let c=curves.get(team);if(!c)curves.set(team,c=wallPieces(game.state.buildings.filter(o=>o.hp>0&&o.team===team&&LINE_OF_TYPE[o.type]==='wall')));return c;};
    const grouped = new Map<BldType, typeof game.state.buildings>();
    for (const type of BLD_TYPES) grouped.set(type, []);
    for (const b of game.state.buildings) if(b.hp>0)grouped.get(b.type)?.push(b);
    for (const type of BLD_TYPES) {
      const meshes=this.bldMeshes.get(type);if(!meshes)continue;
      const counts={timber:0,roof:0,extra:0};
      for(const mesh of [meshes.timber,meshes.roof,meshes.extra])if(mesh){
        let owners=this.buildingInstances.get(mesh);if(!owners){owners=[];this.buildingInstances.set(mesh,owners);}owners.length=0;
      }
      for(const b of grouped.get(type)!) {
        if(type==='watchtower'&&b.towerPlatform)continue;
        if(type==='trench'&&excavationTerrain(game).buildingIds.has(b.id))continue;
        if(!this.residentBuilding(b))continue;
        const seen=b.team===0||game.exploredAt(b.x,b.z);if(!seen)continue;
        const ys=b.plannedCost?.08:b.build>=1?1:.22+.78*Math.max(0,b.build);
        const fort=["palisade","gate","stonewall","trench","moat"].includes(type);
        const modular=type==="warehouse"||expandedGrainWorkplace(b);
        if(this.renderStyle==='carved'&&!b.bridge&&carvedType(type)&&!CARVED_KEEP_CURRENT.has(type)&&(!modular||type==='warehouse')&&!b.ownCamp&&(fort||type==='warehouse'||['dock','aqueduct','quarry','cornerstone','cairn','grove'].includes(type))){
          const lineSkin=this.skinsOn&&this.styleId==='village'?this.townSkin(game,b):null,lineEra=fabricContext(b)?.built.era??(game.tribe(raisedBy(b))?.age||0);
          if(type==='warehouse'){
            carvedList.push({...this.carvedInputFor(game,b,type,ys),yaw:0,b});
            continue;
          }
          const inLine=!!LINE_OF_TYPE[type],join=inLine?joinMaskFor(lineIdx,b):0,gYaw=type==='gate'&&!join?gateOrientation(b.gateFacing).yawRadians:0;
          const side=type==='dock'?waterSideFor(b.x,b.z,(x,z)=>game.height(x,z)<game.waterAt(x,z)+.1):undefined;
          const pieces=LINE_OF_TYPE[type]==='wall'?curveOf(b.team).get(b.id):undefined; // a wall follows its own line, not the grid it stands on
          for(const at of pieces?.length?pieces:[null]){const face=type==='palisade'||type==='stonewall'?wallFace(game,b,at?.yaw):0;carvedList.push({worldSeed:game.state.seed,type,id:b.id,era:lineEra,...(b.team===0?{orthodox:true}:{}),footprint:{w:b.w,d:b.d},settlementSeed:raisedBy(b),x:at?.x??b.x,y:foundationProfile(game,b).level,z:at?.z??b.z,
            ...(inLine?{join:(at?JOIN.px|JOIN.nx:join)|face}:{}),...(at&&type!=='gate'?{stretch:at.length/LINE_CELL}:{}),...(type==='gate'&&b.gateOpen?{gateOpen:true}:{}),...(side?{waterSide:side}:{}),earned:this.earnedOf(game,raisedBy(b)),...(lineSkin?{skin:lineSkin,heraldry:villageHeraldry(game.state.seed,b.team)}:{}),yaw:at?.yaw??gYaw,progress:ys,b});}
          continue;
        }
        if(this.renderStyle==='carved'&&!modular&&!b.bridge&&!fort&&(carvedType(type)&&!CARVED_KEEP_CURRENT.has(type)||this.earlyLand(game,b,type))){
          carvedList.push({...this.carvedInputFor(game,b,type,ys),...(b.stress&&game.state.forces!==undefined?{lean:buildingLean(b)}:{}),b});
          continue;
        }
        const st=TEAM_STYLE[raisedBy(b)]||TEAM_STYLE[0],identity=this.villageStyle(game,raisedBy(b),b),character=buildingCharacter(game.state.seed,b.id),artisan=hasBuildingCraftsmanship(type)?buildingCraftsmanship(game.state.seed,b.id,type):null;
        const scalable=type==="farm"||modular;
        const floors=homeStoreys(b);
        const write=(part:'timber'|'roof'|'extra',x:number,z:number,sx:number,sz:number,pg=1,lift=0)=>{
          const mesh=meshes[part];if(!mesh||!mesh.geometry.getAttribute('position')?.count||counts[part]>=instCap(mesh))return;
          const wx=b.x+x,wz=b.z+z;
          const ground=type==="farm"||type==='pen'?game.height(wx,wz):foundationProfile(game,b).level;
          _p.set(wx,ground+lift,wz);
          const terrainWork=type==="dock",limit=.2;
          const pitch=terrainWork?Math.max(-limit,Math.min(limit,Math.atan((game.height(wx,wz+2)-game.height(wx,wz-2))/4))):0;
          const roll=terrainWork?Math.max(-limit,Math.min(limit,-Math.atan((game.height(wx+2,wz)-game.height(wx-2,wz))/4))):0;
          _e.set(pitch,type==='gate'?gateOrientation(b.gateFacing).yawRadians:fort||scalable||type==='pen'?0:st.yaw+buildingQuarterTurns(b)*Math.PI/2,roll);
          if(b.stress&&!fort&&!scalable&&game.state.forces!==undefined){const ln=buildingLean(b);_e.x+=ln.pitch;_e.z+=ln.roll;} // F8: Strained and Failing buildings lean
          _s.set(scalable?sx:fort||type==='pen'?1:st.sx,ys*(scalable||fort||type==='pen'?1:st.sy),scalable?sz:fort||type==='pen'?1:st.sz);
          if(!scalable&&!fort&&type!=='pen'){const turn=buildingQuarterTurns(b)%2;_s.x*=(turn?b.d:b.w)/BUILDINGS[type].w;_s.z*=(turn?b.w:b.d)/BUILDINGS[type].d;if(b.tier)_s.y*=SIZE_TIERS[b.tier].footprint;}
          if(pg!==1){_s.x*=pg;_s.y*=pg;_s.z*=pg;}
          if(b.bridge){const pose=bridgeDeckPose(game,b.bridge);_p.y=pose.y;_bridgeEuler.set(pose.pitch,pose.yaw,0);if(b.bridge.kind==='arch')_s.set(1e-4,1e-4,1e-4);/* stone: bridgePierLayer.ts lays the whole of it */else _s.set(1,ys,pose.scaleZ);}
          if(part!=="timber"){
            if(b.build<.55||(type==="gate"&&b.gateOpen))_s.set(.001,.001,.001);
            else if(type!=="farm"&&type!=="pen"&&!["market","temple","university","house"].includes(type))_s.y*=identity.roofHeight*(fort?1:character.roofHeight);
          }
          if(type==="farm"&&part==="extra"){const c=b.crop;const growth=c?.ripened?(c.remaining>0?1:.04):.04+.75*(c?.planted||0)+.2*(c?.tended||0);_s.y*=growth;}
          _q.setFromEuler(b.bridge?_bridgeEuler:_e);_m.compose(_p,_q,_s);
          // Shader-grounded surfaces have different bounds; preserve those and
          // off-camera shadow casters. Rigid parts outside the view need no instance.
          const rigid=type!=='farm'&&type!=='pen'&&!terrainLaidWorkplace(type)&&type!=='trench'&&type!=='moat';
          if(rigid&&!this.renderer.shadowMap.enabled&&!this.buildingCameraCull.visible(mesh,_m,8+this.dist*.12))return;
          const i=counts[part]++;mesh.setMatrixAt(i,_m);this.buildingInstances.get(mesh)!.push(b);
          const art=mesh.geometry.getAttribute('buildingArt')as THREE.InstancedBufferAttribute|undefined;if(art&&artisan)art.setXYZW(i,artisan.x,artisan.z,artisan.brace,artisan.lift);
          if(type==='farm'&&part==='timber'&&this.contourFields){const rows=this.contourFields.rows(game,b);(mesh.geometry.getAttribute('fieldRows') as THREE.InstancedBufferAttribute).setXYZW(i,rows.nx,rows.nz,rows.offset,rows.spacing);
            const edges=mesh.geometry.getAttribute('fieldEdges') as THREE.InstancedBufferAttribute|undefined;
            if(edges){const look=this.contourFields.look(game,b,this.fieldWaterMode?(fieldWater(game,b).kind==='dry'?1:2):0);edges.setXYZW(i,...look.edges);(mesh.geometry.getAttribute('fieldLook') as THREE.InstancedBufferAttribute).setXYZW(i,...look.look);(mesh.geometry.getAttribute('fieldSoil') as THREE.InstancedBufferAttribute).setXYZW(i,...look.soil);
              const mk=b.shape?this.fieldSurface?.maskSlot(b.id,b.shape):null,mask=mesh.geometry.getAttribute('fieldMask') as THREE.InstancedBufferAttribute|undefined;if(mask)mask.setXYZW(i,mk?mk.x:0,mk?mk.y:0,mk?mk.cols:0,mk?mk.rows:0);}}
          if(mesh.instanceColor){
            if(!civicPartColor(type,part,part==='timber'?identity.timber:identity.roof,_c))_c.set(part==='timber'?(b.plannedCost?"#87b7cb":type==="moat"?"#49787e":type==="trench"?"#493b27":type==="stonewall"?"#aaa494":type==="farm"?"#ffffff":identity.timber):type==="cornerstone"?game.tribe(b.team).color:type==="trainingGround"?"#e6cd8c":identity.roof);
            if(type==="farm"&&part==="extra")_c.set(b.crop?.ripened&&b.crop.remaining>0?"#f1d16b":b.crop?.planted?"#b1df70":"#887453");
            if(type!=="farm"&&type!=="moat"&&!(type==="trainingGround"&&part==="roof")&&!b.plannedCost)_c.set(earnedHex('#'+_c.getHexString(),'paint',this.earnedOf(game,raisedBy(b)))); // rule 5: the classic kit's team roofs and timbers also show only earned colour
            if(type!=="farm"&&!fort)_c.multiplyScalar(character.tint);
            mesh.setColorAt(i,_c);
          }
        };
        if(modular){
          for(const m of plotModules(b))for(const part of ['timber','roof','extra'] as const)write(part,m.x,m.z,m.sx,m.sz);
        }else if(type==="farm"){
          write('timber',0,0,b.w/BUILDINGS.farm.w,b.d/BUILDINGS.farm.d);
          // A marked/planted plot has no roof building or free tool/storage shed.
          if(!this.contourFields)for(const m of plotModules(b))write('extra',m.x,m.z,m.sx,m.sz);
        }else{
          // Upper wall sections share the same footprint, with one roof above them.
          const lift=2.18*st.sy*ys;
          for(let floor=0;floor<floors;floor++)for(const part of ['timber','extra'] as const)write(part,0,0,1,1,1,floor*lift);
          write('roof',0,0,1,1,1,(floors-1)*lift);
        }
      }
      for(const part of ['timber','roof','extra'] as const){
        const mesh=meshes[part];if(!mesh)continue;
        publishInstances(mesh,counts[part]);
        if(!mesh.count)continue;
        const art=mesh.geometry.getAttribute('buildingArt') as THREE.InstancedBufferAttribute|undefined;
        if(art)uploadLiveSlots(art,mesh.count);
      }
    }
    this.syncCarvedBuildings(carvedList);
    this.syncWonders(game);
    if(this.engineLayer||enginesAbout(game))(this.engineLayer??=new EngineLayer(this.scene)).sync(game,(x,z)=>game.visibleAt(x,z));
    if(this.trainLayer||railsAbout(game))(this.trainLayer??=new TrainLayer(this.scene)).sync(game,this.camera,(x,z)=>game.visibleAt(x,z));
    if(this.linerLayer||airportsAbout(game))(this.linerLayer??=new LinerLayer(this.scene)).sync(game,this.camera.position,(x,z)=>game.visibleAt(x,z));
    (this.wreckFires??=new WreckFires(this.scene)).sync(game,this.look);
    this.syncRuins(game);
    if(game.state.settlements||this.borders)(this.borders??=new HallBorders(this.scene)).update(game);
    this.hens?.sync(game,this.camera.position);this.jars?.sync(game.state.piles??[],(x,z)=>game.height(x,z),p=>p.team===0||game.visibleAt(p.x,p.z));
    this.penFences?.sync(game,this.camera.position,this.shadowsEnabled&&this.quality!=='low');
    this.fibreWork?.sync(game,this.camera.position,this.shadowsEnabled&&this.quality!=='low');
    if(!this.irrigationLayer&&(game.state as {irrigation?:unknown}).irrigation){this.irrigationLayer=new IrrigationLayer(this.scene,(x,z)=>game.height(x,z));this.irrigationLayer.setPreview(this.ditchPreview);}
    this.irrigationLayer?.sync(game);
    if(this.growHintUntil&&performance.now()>this.growHintUntil){this.growHintUntil=0;this.setGrowHint([],null);}
    if(game.state.forces&&(this.roadLayer||routeCorridors(game).some(c=>c.surface)))(this.roadLayer??=new RoadLayer(this.scene)).sync(game);
    if(this.renderStyle==='carved'&&game.state.wealth)(this.streets??=new StreetLayer(this.scene)).sync(game,this.look,this.quality==='low',b=>this.dwellingYaw(game,b),b=>b.team===0||game.exploredAt(b.x,b.z));
    (this.ways??=new WaysLayer(this.scene)).sync(game);
    this.contourFields?.sync(game,this.camera.position,b=>{const st=this.villageStyle(game,raisedBy(b),b);return{era:st.era,variant:st.variant};},{quality:this.quality,admit:b=>!this.residency||this.residency.structure({...b,y:game.height(b.x,b.z)})});
    const fields=this.bldMeshes.get('farm')?.timber;
    if(fields?.count)for(const name of ['fieldRows','fieldEdges','fieldLook','fieldSoil','fieldMask']){
      const a=fields.geometry.getAttribute(name) as THREE.InstancedBufferAttribute|undefined;
      if(a)uploadLiveSlots(a,fields.count);
    }
    this.syncEraDetails(game);
    this.foundations?.sync(game,b=>this.residentBuilding(b));
    this.routeField?.update(game,performance.now(),game.state.weather,game.seasonMix().snow);
    if(!this.waystations){this.waystations=new WaystationLayer();this.scene.add(this.waystations.group);}
    this.waystations.sync(game);
    if(this.contactMap&&performance.now()-this.contactAt>350){this.contactAt=performance.now();this.contactMap.update(game.state.buildings.filter(b=>b.team===0||game.exploredAt(b.x,b.z)));}
  }

  private millYaw=new Map<string,number>();
  /** Quarter turn that puts the mill's wheel side (+X in the family frame) toward the river the wheel actually stands in
   * (watermillSite.wheel); a mill with no river in range keeps the placed turn. */
  private millFacing(game:Game,b:import("@/game/types").Building){
    const k=b.id+':'+b.x+':'+b.z,hit=this.millYaw.get(k);if(hit!==undefined)return hit;
    const wheel=watermillSite(game,b.x,b.z).wheel;let yaw=buildingQuarterTurns(b)*Math.PI/2;
    if(wheel&&Math.hypot(wheel.x-b.x,wheel.z-b.z)>.5)yaw=Math.round(Math.atan2(-(wheel.z-b.z),wheel.x-b.x)/(Math.PI/2))*(Math.PI/2);
    this.millYaw.set(k,yaw);return yaw;
  }
  /** Rotor speed (rad/s) from the live mill power (CURRENT-POWER-HOOK): the wheel turns with the real river current and head,
   * the sails with the measured wind at the site and the weather; below the grinding threshold the machine stands still. */
  private millSpin(game:Game,b:import("@/game/types").Building){
    if(!millIsWorking(game,b))return 0;
    const kw=millPowerKw(game,b);if(kw<MILL_RULES.minKw)return 0;
    if(b.type==='watermill')return Math.min(2.4,.45+.6*Math.sqrt(kw/MILL_RULES.referenceKw));
    return -Math.min(1.6,.3+.9*kw/MILL_RULES.maxWindKw);
  }

  private borders?:HallBorders;
  private ruinLayer:RuinLayer|null=null;private ruinTick=0;
  /** Ruins and ancient sites (state.ruins) drawn as aged variants; decay follows game time. Nothing is built until a ruin has been explored. */
  private syncRuins(game:Game){
    const list=game.state.ruins?.sites;if(!list?.length&&!this.ruinLayer)return;
    if(this.ruinLayer&&(this.ruinTick++)%30!==0)return;
    const layer=this.ruinLayer||(this.ruinLayer=new RuinLayer(this.scene));
    layer.sync(ruinViews(game),this.camera.position,(x,z)=>game.height(x,z));
  }
  /** Planes, rockets and tanks (eras after steam); nothing is built until the first one exists. */
  private trainLayer:TrainLayer|null=null;private linerLayer:LinerLayer|null=null;private lorryLayer:LorryLayer|null=null;private lorriesAt=0;private engineLayer:EngineLayer|null=null;private wreckFires:WreckFires|null=null;private standards:StandardLayer|null=null;private fallenArms:FallenArmsLayer|null=null;
  private wonderLayer:WonderLayer|null=null;
  /** Wonders (state.wonders) drawn through the owner's skin; nothing is built until a record exists. */
  private syncWonders(game:Game){
    const list=game.state.wonders;if(!list?.length&&!this.wonderLayer)return;
    const layer=this.wonderLayer||(this.wonderLayer=new WonderLayer(this.scene));
    layer.sync(list||[],this.camera.position,t=>this.skinsOn&&this.styleId==='village'?earnSkin(skinOfTeam(game.state,t),this.earnedOf(game,t)):null,(x,z)=>game.height(x,z),(x,z)=>game.exploredAt(x,z));
  }

  /** The ONE place a roofed building becomes carved-generator input. The finished building (syncBuildings) and the placement ghost (setGhost) both call it, so the preview is the same model, skin, heraldry and facing as what gets built. */
  /** Wood camp, snare and hen house of the first four ages: drawn with the houses (build3d/early/land.ts); later ages keep the classic kit. */
  private earlyLand(game:Game,b:import("@/game/types").Building,type:BldType){return EARLY_LAND.has(type)&&this.skinsOn&&this.styleId==='village'&&(fabricContext(b)?.built.era??(game.tribe(raisedBy(b))?.age||0))<4&&!!skinOfTeam(game.state,raisedBy(b))?.grammar;}
  private carvedInputFor(game:Game,b:import("@/game/types").Building,type:BldType,ys:number):CarvedInstance{
    return {...this.carvedInputBase(game,b,type,ys),y:foundationProfile(game,b).level};
  }
  /** carvedInputFor without the floor level (which itself needs the ground plan of this very input). */
  private carvedInputBase(game:Game,b:import("@/game/types").Building,type:BldType,ys:number):CarvedInstance{
    const fab=fabricContext(b),mill=type==='watermill'||type==='windmill';
    const skin=this.skinsOn&&this.styleId==='village'?this.townSkin(game,b):null,mourn=!!skin&&(this.mourning.get(b.team)?.until??0)>game.state.time;
    if(b.ownCamp)type='hut';
    const campShelter=!!b.ownCamp||type==='hut'&&(b.fabric?b.fabric.built.camp===true&&!b.fabric.upgrades.length:isStoneCamp(game.state,b.team));
    return {worldSeed:game.state.seed,type,id:b.id,...(game.state.away?{airless:true}:{}),campShelter,communal:b.type==='hut'&&!!b.tier,storeys:b.type==='house'?homeStoreys(b):b.type==='watchtower'||b.type==='keep'?1:b.storeys??1,...(b.faced?{faced:true}:{}),era:campShelter?0:fab?.built.era??(game.tribe(raisedBy(b))?.age||0),footprint:{w:b.w,d:b.d},earned:this.earnedOf(game,raisedBy(b)),...this.standOf(game,b),
      settlementSeed:raisedBy(b),...(b.team===0?{orthodox:true}:{}),...(()=>{const h=game.world.ecology?habitatForProvince(provinceAt(game.world.ecology,b.x,b.z).kind):habitatForBaseKind(habitatKindAt(game,b.x,b.z));return h?{habitat:h}:{};})(),lit:type==='hearth'?hearthHeating(game,b.id):undefined,x:b.x,y:b.y,z:b.z,
      ...(skin?{skin,heraldry:villageHeraldry(game.state.seed,b.team),...(mourn?{mourning:true}:{}),...(b.build>=1&&b.maxHp>0?{condition:b.hp/b.maxHp}:{})}:{}),...(b.charred?{burnt:burntShare(b)**.6}:{}),yaw:type==='watermill'?this.millFacing(game,b):this.dwellingYaw(game,b),progress:ys,...(mill&&b.build>=1?{spin:this.millSpin(game,b)}:type==='windFarm'&&b.build>=1?{spin:1.6*windShare(game)}:{})};
  }

  /** How its people stand (game/wealth/standing.ts); the picture follows only when that has really moved. */
  private stood=new Map<number,number>();private streets:StreetLayer|null=null;
  private standOf(game:Game,b:import("@/game/types").Building):{prosperity?:number}{
    if(b.build<1)return {};const v=homeStanding(game,b);if(v===undefined)return {};const old=this.stood.get(b.id);if(old!==undefined&&Math.abs(old-v)<.07)return {prosperity:old};
    if(this.stood.size>4000)this.stood.clear();this.stood.set(b.id,v);return {prosperity:v};
  }

  private planCache=new WeakMap<import("@/game/types").Building,{t:number;plan:DrawnGroundPlan|null}>();
  private planByKey=new Map<string,DrawnGroundPlan>();
  /** Where a finished carved building really touches the ground (groundPlan.ts), in its drawn orientation; null when the classic kit draws it. Cached per sim tick and per variant. */
  private carvedPlanFor(game:Game,b:import("@/game/types").Building):DrawnGroundPlan|null{
    const hit=this.planCache.get(b);if(hit&&hit.t===game.state.time)return hit.plan;
    const type=b.type;let plan:DrawnGroundPlan|null=null;
    const noPlan=this.renderStyle!=='carved'||b.bridge||!carvedType(type)||CARVED_KEEP_CURRENT.has(type)||terrainLaidWorkplace(type)||['palisade','gate','stonewall','trench','moat','dock','aqueduct','quarry','cornerstone','cairn','grove','canal','farm','pen','bridge','lumber'].includes(type)||type==='watchtower'&&!!b.towerPlatform||type!=='warehouse'&&expandedGrainWorkplace(b);
    if(!noPlan){
      const keep=(key:string,make:()=>DrawnGroundPlan)=>{let p=this.planByKey.get(key);if(!p){if(this.planByKey.size>600)this.planByKey.clear();p=make();this.planByKey.set(key,p);}return p;};
      const input=this.carvedInputBase(game,b,type,1),v=carvedVariantFor(input),yaw=type==='warehouse'?0:input.yaw;
      if(v)plan=keep(v.key+'|'+yaw,()=>({...groundPlanOf(variantSpec(v)),yaw}));
    }
    this.planCache.set(b,{t:game.state.time,plan});return plan;
  }

  /** How the people of this town build here: a whole town by the land round its hall, not house by house. */
  private townSkin(game:Game,b:{x:number;z:number;team:number;raisedBy?:number}){
    const skin=skinOfTeam(game.state,raisedBy(b)),grid=game.world.ecology;if(!skin||!grid||game.state.away)return skin;
    let at:{x:number;z:number}=b,low=150*150;for(const h of this.styleHallsByTeam.get(b.team)??NO_HALLS){const d=(h.x-b.x)**2+(h.z-b.z)**2;if(d<low){low=d;at=h;}}
    return landSkin(skin,provinceAt(grid,at.x,at.z).kind);
  }

  /** Quarter-turn yaw of a carved building. Dwellings the player did not turn explicitly swing their door toward the village's plaza (placementFacing.ts). */
  private dwellingYaw(game:Game,b:import("@/game/types").Building){
    const own=buildingQuarterTurns(b);
    if(own||!facesPlaza(b.type,b.w,b.d))return own*Math.PI/2;
    const halls=this.styleHallsByTeam.get(b.team)??NO_HALLS,anchor=nearestAnchor(b.x,b.z,halls.length?halls:[game.campOf(b.team)]);
    return plazaQuarterTurns(b.x,b.z,anchor)*Math.PI/2;
  }

  private syncCarvedBuildings(list:(CarvedInstance&{b:import("@/game/types").Building})[]){
    if(!list.length&&!this.carvedLayer)return;
    const layer=this.carvedLayer||(this.carvedLayer=new CarvedBuildingLayer(this.scene));
    for(const mesh of this.carvedOwners.keys())this.buildingInstances.delete(mesh);this.carvedOwners.clear();
    layer.setSnow(this.carvedSnow);layer.setBump(DETAIL_RULES.bump[getDetailLevel()]);
    layer.sync(list,this.camera.position,m=>buildingTierAt(m),{...BUILDING_DETAIL_BUDGET[this.quality],focus:this.look});
    for(const [mesh,owners] of layer.pickSources()){
      const buildings=(owners as (CarvedInstance&{b:import("@/game/types").Building})[]).map(o=>o.b);
      this.carvedOwners.set(mesh,buildings);this.buildingInstances.set(mesh,buildings);
    }
  }

  private syncEraDetails(game:Game){
    const mesh=this.eraDetails;if(!mesh)return;
    let count=0;const perType=new Map<BldType,number>();
    for(const b of game.state.buildings){
      if(b.hp<=0||b.build<1||b.plannedCost||!this.residentBuilding(b))continue;
      const n=(perType.get(b.type)||0)+1;perType.set(b.type,n);
      if(n>80||b.team!==0&&!game.exploredAt(b.x,b.z)||
        ['warehouse','farm','pen','dock','bridge','lumber','quarry','cornerstone','palisade','gate','stonewall','trench','moat','cairn','grove'].includes(b.type))continue;
      if(!['forge','stables','keep'].includes(b.type)||this.renderStyle==='carved'&&carvedType(b.type)&&!CARVED_KEEP_CURRENT.has(b.type))continue;
      const identity=this.villageStyle(game,raisedBy(b),b),era=identity.era;if(era===0)continue;
      const st=TEAM_STYLE[raisedBy(b)]||TEAM_STYLE[0],yaw=st.yaw,co=Math.cos(yaw),si=Math.sin(yaw);
      const width=Math.max(2,b.w*.85),depth=Math.max(2,b.d*.85);
      const roof=this.bldMeshes.get(b.type)?.roof.geometry;
      if(roof&&!roof.boundingBox)roof.computeBoundingBox();
      const top=(roof?.boundingBox?.max.y||4)*identity.roofHeight;
      const block=(x:number,y:number,z:number,w:number,h:number,d:number,color=identity.trim)=>{
        if(count>=instCap(mesh))return;
        _p.set(b.x+(co*x+si*z)*st.sx,foundationProfile(game,b).level+y*st.sy,b.z+(-si*x+co*z)*st.sz);
        _e.set(0,yaw,0);_q.setFromEuler(_e);_s.set(w*st.sx,h*st.sy,d*st.sz);_m.compose(_p,_q,_s);
        mesh.setMatrixAt(count,_m);_c.set(color);mesh.setColorAt(count++,_c);
      };
      // Legacy enclosed-room trim only. Ground supports belong to actual bearings.

      block(-.72,1.1,depth*.5,.18,2.2,.22);block(.72,1.1,depth*.5,.18,2.2,.22);
      block(0,2.2,depth*.5,1.65,.22,.26);
      if(era>=2)block(0,.1,depth*.5+.35,1.8,.2,.8);
      if(era>=3){
        block(-width*.45,1.2,depth*.48,.23,2.4,.25);block(width*.45,1.2,depth*.48,.23,2.4,.25);
        block(0,2.4,depth*.48,width,.2,.25);
      }
      if(era>=4)block(width*.24,top*.87,-depth*.12,.55,top*.42,.6);
      if(era>=5)block(width*.24,top*1.09,-depth*.12,.8,.18,.85);
    }
    publishInstances(mesh,count);
  }

  private syncCargo(game: Game) {
    this.housingPackets?.sync(game);
    this.bridgePiers?.sync(game);this.bridgeFall?.sync(game,this.shadowsEnabled);
    if(game.state.forces!==undefined){this.forcesScene??=new ForcesScene(this.scene,queueSceneSfx);this.forcesScene.sync(game,this.look);}else if(this.forcesScene){this.forcesScene.dispose();this.forcesScene=null;}
    this.draftCarts?.sync(game,this.quality,this.shadowsEnabled);
    try{this.tradeVisuals?.sync(game,this.shadowsEnabled&&this.quality!=='low');}catch(e){console.error('trade visuals disabled:',e);this.tradeVisuals?.dispose();this.tradeVisuals=null;}
    this.methodRecordMarkers?.sync(game,this.quality,this.shadowsEnabled);
    try{this.groundItems?.sync(game,this.camera.position,this.quality,this.shadowsEnabled);}catch(e){console.error('ground item models disabled:',e);this.groundItems?.dispose();this.groundItems=null;}
    const counts:Record<ResKind,number>={food:0,wood:0,stone:0,copper:0,iron:0};
    const vehicles:Record<HaulageKind,number>={sled:0,cart:0,canoe:0,pack:0};let paddles=0;
    let horses=0,cattle=0,ards=0;this.packHorseOwners=[];this.packCattleOwners=[];this.woodenArdOwners=[];
    const spring=calendar(game).phase===0;
    const ploughing=(u:import("@/game/types").Unit):boolean=>!!(spring&&u.farmTool==='woodenArd'&&farmToolRate(u,0)>1&&u.order==='gather'&&u.node&&'type' in u.node&&u.node.type==='farm'&&draftTractionReady(u));
    const scan=scanVisibleUnits(game.state.units,(x,z)=>game.visibleAt(x,z),isEquine,isBovine,ploughing,this.visibleScan,u=>{
      if(u.selected)return true;
      this.viewSphere.center.set(u.x,u.y+1,u.z);this.viewSphere.radius=12;
      return this.viewFrustum.intersectsSphere(this.viewSphere);
    }),visible=scan.units;
    const neededCargo:Record<ResKind,number>={food:0,wood:0,stone:0,copper:0,iron:0},neededVehicles:Record<HaulageKind,number>={sled:0,cart:0,canoe:0,pack:0};
    for(const u of visible){const kind=u.boat||u.haulage==='pack'&&(!u.packAnimal||u.packAnimal.hp<=0)?undefined:u.haulage==='canoe'?'canoe':(u.type==='worker'&&!u.militia||u.caravanArmed)?u.haulage:undefined;if(kind&&!(kind==='pack'&&(u.packAnimal?.species==='horse'||u.packAnimal?.species==='cattle')))neededVehicles[kind]++;const cargo=u.plantingWork?'food':u.carryType;if(cargo&&(u.plantingWork||u.carry>0))neededCargo[cargo]++;}
    for(const b of game.state.buildings||[])if(b.hp<=0&&b.raidLoot&&game.visibleAt(b.x,b.z))for(const kind of Object.keys(CARGO_COLORS)as ResKind[])if((b.raidLoot[kind]||0)>0)neededCargo[kind]++;
    if(this.packHorses)this.packHorses=ensureInstanceCapacity(this.scene,this.packHorses,scan.packHorses);
    if(this.packCattle)this.packCattle=ensureInstanceCapacity(this.scene,this.packCattle,scan.packCattle);
    if(this.woodenArds)this.woodenArds=ensureInstanceCapacity(this.scene,this.woodenArds,scan.ards);
    for(const [kind,mesh]of this.cargoMeshes)this.cargoMeshes.set(kind,ensureInstanceCapacity(this.scene,mesh,neededCargo[kind]));
    for(const [kind,mesh]of this.haulageMeshes)this.haulageMeshes.set(kind,ensureInstanceCapacity(this.scene,mesh,neededVehicles[kind]));
    if(this.canoePaddles)this.canoePaddles=ensureInstanceCapacity(this.scene,this.canoePaddles,neededVehicles.canoe);
    this.lorryLayer?.begin();const eyeNow=smoothTime(game),lorryDt=Math.min(.1,Math.max(0,eyeNow-this.lorriesAt));this.lorriesAt=eyeNow;
    for (const u of visible) {
      if(u.motor!==undefined&&motorOf(u)&&!u.boat&&(u.type==='worker'&&!u.militia||u.caravanArmed)){
        const {m,bed}=(this.lorryLayer??=new LorryLayer(this.scene)).draw(game,u,lorryDt);
        if(u.carry>0&&u.carryType&&!u.plantingWork)this.haul?.load('b'+u.id,m,{kind:u.carryType as Cargo,share:u.carry/Math.max(1,carryingCapacity(u,u.carryType))},bed);
        continue;
      }
      const kind=u.boat||u.haulage==='pack'&&(!u.packAnimal||u.packAnimal.hp<=0)?undefined:u.haulage==='canoe'?'canoe':(u.type==='worker'&&!u.militia||u.caravanArmed)?u.haulage:undefined;
      const horse=kind==='pack'&&isEquine(u.packAnimal?.species);
      const bovine=kind==='pack'&&isBovine(u.packAnimal?.species);
      const vehicle=horse?this.packHorses:bovine?this.packCattle:kind&&this.haulageMeshes.get(kind);
      const index=horse?horses:bovine?cattle:kind?vehicles[kind]:0;
      const mounted=!!vehicle&&index<instCap(vehicle);
      if(mounted){
        const dx=Math.sin(u.facing),dz=Math.cos(u.facing),offset=kind==='canoe'?0:2.1,x=u.x-dx*offset,z=u.z-dz*offset;
        const pitch=-Math.atan2(game.travelHeight(x+dx*.8,z+dz*.8)-game.travelHeight(x-dx*.8,z-dz*.8),1.6);
        const roll=Math.atan2(game.travelHeight(x+dz*.5,z-dx*.5)-game.travelHeight(x-dz*.5,z+dx*.5),1);
        const water=kind==='canoe'?game.waterAt(x,z):0;
        const afloat=kind==='canoe'&&game.height(x,z)<water+.3;
        _p.set(x,kind==='canoe'?(afloat?water-.12:u.y+1.8):game.travelHeight(x,z)+.04,z);
        _haulEuler.set(kind==='canoe'?0:THREE.MathUtils.clamp(pitch,-.45,.45),u.facing,kind==='canoe'?0:THREE.MathUtils.clamp(roll,-.4,.4));
        // Subtle loaded-animal gait shares the existing instance; no extra meshes.
        if(kind==='pack'&&Math.hypot(u.vx,u.vz)>.1){
          const gait=Math.sin(u.stride*2+u.id*.7);
          _p.y+=Math.abs(gait)*.055;_haulEuler.z+=gait*.025;
        }
        _q.setFromEuler(_haulEuler);_s.set(1,1,1);_haulMatrix.compose(_p,_q,_s);
        vehicle!.setMatrixAt(index,_haulMatrix);
        if(horse||bovine){
          if(horse){horses++;this.packHorseOwners.push(u);}else{cattle++;this.packCattleOwners.push(u);}
          if(this.woodenArds&&ploughing(u)){
            this.woodenArds.setMatrixAt(ards++,_haulMatrix);this.woodenArdOwners.push(u);
          }
        }else vehicles[kind!]++;
        if(this.haul&&(kind==='cart'||kind==='sled'))this.haul.vehicle('u'+u.id,kind,_haulMatrix,game.tribe(u.team)?.age??0,u.carry>0&&u.carryType&&!u.plantingWork?{kind:u.carryType as Cargo,share:u.carry/Math.max(1,carryingCapacity(u,u.carryType))}:null);
        if(kind==='canoe'&&this.canoePaddles&&paddles<instCap(this.canoePaddles)){
          const moving=afloat&&Math.hypot(u.vx,u.vz)>.1;
          if(moving)this.fishAdapter?.wake(x,water,z,u.facing);
          const stroke=moving?Math.sin(game.state.time*4+u.id*.7):0;
          _p.set(.72,afloat?.85:.5,0);
          _e.set(afloat?stroke*.65:Math.PI/2,0,afloat?-.25:0);_q.setFromEuler(_e);_s.set(1,1,1);
          _m.compose(_p,_q,_s).premultiply(_haulMatrix);
          this.canoePaddles.setMatrixAt(paddles++,_m);
          _q.setFromEuler(_haulEuler);
        }
      }
      const carryType=u.plantingWork?'food':u.carryType,carried=u.plantingWork?1:u.carry;
      if(carried<=0||!carryType)continue;
      const mesh=this.cargoMeshes.get(carryType),i=counts[carryType];
      if(!mesh||i>=instCap(mesh))continue;
      const cartMatrix=this.draftCarts?.matrixFor(u);
      if(this.haul&&!u.plantingWork&&(cartMatrix||mounted&&kind!=='canoe'))continue; // lies on the cart or the pack already
      if(cartMatrix&&!u.plantingWork){
        const fullness=Math.min(1,carried/carryingCapacity(u,carryType)),height=.35+fullness*.55;
        _p.set(0,DRAFT_CART_RENDER.deckHeight+height*.5,0).applyMatrix4(cartMatrix);_q.setFromRotationMatrix(cartMatrix);_s.set(1.25,height/.55,1.65);_m.compose(_p,_q,_s);
      }else if(mounted&&!u.plantingWork){
        const fullness=Math.min(1,carried/carryingCapacity(u,carryType)),height=.35+fullness*.55;
        _p.set(0,(kind==='cart'?.7:kind==='pack'?(horse?1.40:bovine?1.46:1.05):.34)+height*.5,kind==='canoe'?-.85:0).applyMatrix4(_haulMatrix);
        _s.set(1.25,height/.55,1.65);_m.compose(_p,_q,_s);
      }else{
        // people v2 carry their load on the body (logs on the shoulder, baskets on the back, jars on the head): see carryLoads.ts
        if(this.people?.active&&!u.haulage&&!u.boat)continue;
        _p.set(u.x-Math.sin(u.facing)*0.5,u.y+1.1,u.z-Math.cos(u.facing)*0.5);
        _e.set(0,u.facing,0);_q.setFromEuler(_e);_s.set(1,1,1);_m.compose(_p,_q,_s);
      }
      mesh.setMatrixAt(i,_m);_c.set(CARGO_COLORS[carryType]);mesh.setColorAt(i,_c);counts[carryType]++;
    }
    this.lorryLayer?.end();
    if(this.haul){for(const u of visible){const m=this.draftCarts?.matrixFor(u);if(m)this.haul.vehicle('o'+u.id,'ox',m,game.tribe(u.team)?.age??0,u.carry>0&&u.carryType?{kind:u.carryType as Cargo,share:u.carry/Math.max(1,carryingCapacity(u,u.carryType))}:null);}
      for(const k of game.state.looseDraftCarts||[])if(game.visibleAt(k.x,k.z))this.haul.vehicle('l'+k.cart.id,'ox',draftCartMatrix(game,k.x,k.z,0,_m),game.state.age??0);this.haul.end(this.shadowsEnabled&&this.quality!=='low');}
    // Reuse cargo batches for visible finite ruin supplies, after residents so
    // decorative piles can never displace their carried loads from the pool.
    for(const b of game.state.buildings||[]){
      if(b.hp>0||!b.raidLoot||!game.visibleAt(b.x,b.z))continue;
      let slot=0;
      for(const kind of Object.keys(CARGO_COLORS) as ResKind[]){
        const amount=b.raidLoot[kind]||0,mesh=this.cargoMeshes.get(kind),i=counts[kind];
        if(amount<=0||!mesh||i>=instCap(mesh))continue;
        const x=b.x+(slot%3-1)*1.5,z=b.z+(Math.floor(slot/3)-.5)*1.5;
        const size=Math.min(1.8,.45+Math.cbrt(amount/12)*.45);
        _p.set(x,game.height(x,z)+.4*size,z);_e.set(0,(b.id%7)*.37,0);_q.setFromEuler(_e);_s.setScalar(size);_m.compose(_p,_q,_s);
        mesh.setMatrixAt(i,_m);_c.set(CARGO_COLORS[kind]);mesh.setColorAt(i,_c);counts[kind]++;slot++;
      }
    }
    for(const [kind,mesh] of this.cargoMeshes)publishInstances(mesh,counts[kind]);
    if(this.woodenArds)publishInstances(this.woodenArds,ards);
    if(this.packCattle)publishInstances(this.packCattle,cattle);
    if(this.packHorses)publishInstances(this.packHorses,horses);
    if(this.canoePaddles)publishInstances(this.canoePaddles,paddles);
    for(const [kind,vehicle] of this.haulageMeshes)publishInstances(vehicle,vehicles[kind]);
  }

  private drawnBoats:Riverboat[]=[];
  private riverboatOwners:Riverboat[]=[];
  private syncRiverboatMeshes(game:Game){
    const boats=visibleBoats(game,this.drawnBoats??=[],this.residency);
    if(boats.length&&!this.moorings)this.moorings=new MooringLayer(this.scene,this.mats.timber);this.moorings?.sync(game,boats,this.shadowsEnabled);
    this.hullFleet?.sync(game,this.shadowsEnabled,boats,this.camera.position);this.harbourParts?.sync(game,this.shadowsEnabled);this.seaFight?.sync(game,boats,this.shadowsEnabled);
    this.sailRigs?.sync(game,this.shadowsEnabled,boats);
    const mesh=this.riverboats;if(!mesh)return;
    const owners=this.riverboatOwners??=[];owners.length=0;
    for(const b of boats){
      if(owners.length>=instCap(mesh))break;
      if(this.hullFleet?.recipeOf(game,b))continue;
      liveHullMatrix(game,b,_m);mesh.setMatrixAt(owners.length,_m);owners.push(b);
    }
    mesh.count=owners.length;mesh.instanceMatrix.needsUpdate=true;
    if(this.boatOars){this.boatOars.begin();this.boatOars.syncLive(game,undefined,boats);this.boatOars.end(this.shadowsEnabled&&this.quality!=='low');}
  }

  private syncUnits(game: Game) {
    this.wornGarments?.beginFrame(this.quality,this.shadowsEnabled);
    this.wornArmor?.beginFrame(this.quality,this.shadowsEnabled);
    this.waterVessels?.beginFrame(this.quality,this.shadowsEnabled);
    this.baskets?.beginFrame(this.quality,this.shadowsEnabled,this.camera.position);
    const grouped = new Map<UnitType, typeof game.state.units>();
    for (const t of UNIT_TYPES) grouped.set(t, []);
    // Cull before reserving instance and rig slots. Off-camera residents still simulate.
    const camera=this.camera;
    camera.updateMatrixWorld();
    this.viewFrustum.setFromProjectionMatrix(this.viewProj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    this.viewSphere.radius=7; // include mounted units, tools and nearby shadow casters
    const workplaces=indexWorkplaces(game);
    const peopleFar=this.drawBandsNow.peopleFar,drawR=Math.min(peopleFar,Math.max(220,this.dist*2.5)),drawR2=drawR*drawR;
    const livingIds:typeof game.state.units=[];
    for (const u of game.state.units) {
      if(u.hp<=0)continue;livingIds.push(u);
      if(u.id===this.hiddenUnitId)continue;
      this.viewSphere.center.set(u.x,u.y+1,u.z);
      if(!u.selected&&((u.x-camera.position.x)**2+(u.z-camera.position.z)**2)>drawR2)continue;
      if(!u.selected&&!this.viewFrustum.intersectsSphere(this.viewSphere))continue;
      if(u.team!==0&&!game.visibleAt(u.x,u.z))continue;
      if(!hiddenIndoors(game,u,workplaces)) grouped.get(u.type)?.push(u);
    }
    const rigPeople=this.people;
    if(rigPeople){const drawn:typeof game.state.units=[];for(const list of grouped.values())for(const u of list)drawn.push(u);rigPeople.seats=this.animals?.seats??null;rigPeople.begin(game,this.camera.position,this.quality,this.shadowsEnabled,livingIds,drawn);
     for(const m of this.unitMeshes.values())(m.material as THREE.Material).visible=!rigPeople.active;}
    const foodWork = new Map<number,{recipe:string;siteId:number}>();
    for(const project of game.state.production?.projects||[]){
      if(project.phase!=='working'||project.actorId===null||project.blockedReason)continue;
      if(/^(threshCereal|winnowCereal|grindGrain|bakeBread|cookFish|cookMeat|cookPorridge)/.test(project.recipe)){
        foodWork.set(project.actorId,{recipe:project.recipe,siteId:project.workplace});
      }
    }
    let feedback=0,toolCount=0;
    const raidRings=new Set<number>();
    for(const list of grouped.values())for(const u of list)if(!u.shelterId){if(u.team!==0&&u.team!==3&&(u.selected||this.previewUnitIds?.has(u.id))&&activeRaider(game,u))raidRings.add(u.id);if(feedback<MAX_SELECTION_RINGS&&unitFeedbackVisible(u,this.hoveredUnitId,true,this.previewUnitIds,raidRings.has(u.id)))feedback++;if(u.type==='worker'&&!u.militia&&(u as FarmToolUnit).farmTool&&(u as FarmToolUnit).farmTool!=='woodenArd')toolCount++;}
    const pickedShips=chosenShips(game);
    this.rings=ensureInstanceCapacity(this.scene,this.rings,feedback+pickedShips.length+Math.max(game.selectedCritter?1:0,game.selectedCritters.length));
    if(this.farmToolMesh)this.farmToolMesh=ensureInstanceCapacity(this.scene,this.farmToolMesh,toolCount);
    let ri = 0, tools = 0;this.healthBars.begin(this.camera);
    for (const t of UNIT_TYPES) {
      const old = this.unitMeshes.get(t);
      if (!old){this.unitInstanceOwners.set(t,[]);continue;}
      const group=grouped.get(t)!,list=admitVisibleUnits(group,group.length,()=>true,this.hoveredUnitId);
      const mesh=ensureInstanceCapacity(this.scene,old,list.length);this.unitMeshes.set(t,mesh);
      this.unitInstanceOwners.set(t,list);
      const n=list.length;
      for (let i = 0; i < n; i++) {
        const u = list[i];
        const spd = Math.hypot(u.vx, u.vz);
        const walking = spd > 0.35;
        const chopping =
          !walking && (u.order === "gather" || u.order === "attack" || u.order === "build" || !!u.copperStudy&&!u.copperStudy.paused);
        const farming=!walking&&u.order==="gather"&&(!!u.plantingWork||u.node&&"type" in u.node&&u.node.type==="farm");
        const work=!walking?foodWork.get(u.id):undefined;
        const site=work?workplaces.buildings.get(work.siteId):undefined;
        const rhythm=game.state.time*(work?.recipe.startsWith('thresh')?10:5)+u.id*.75;
        const swing=(1+Math.sin(rhythm))*.5;
        const workPitch=work?.recipe.startsWith('thresh')?.48*swing**3:
          work?.recipe.startsWith('winnow')?-.12*Math.sin(rhythm):
          work?.recipe.startsWith('grind')?.25+.14*Math.sin(rhythm):.09+.31*swing;
        const phase = u.stride;
        const afloat=u.haulage==="canoe"&&game.height(u.x,u.z)<game.waterAt(u.x,u.z)+.3;
        const bob = afloat ? Math.sin(game.state.time*2+u.id)*.025 : walking
          ? Math.abs(Math.sin(phase)) * 0.035
          : chopping
            ? Math.abs(Math.sin(phase)) * 0.08
            : 0;
        const pitch = afloat ? 0 : walking ? Math.sin(phase) * 0.08 : work ? workPitch : farming ? .18+Math.sin(phase)*.16 : chopping ? Math.sin(phase) * 0.14 : 0;
        const roll = afloat ? 0 : walking ? Math.sin(phase * 2) * 0.04 :
          work?.recipe.startsWith('winnow') ? Math.sin(rhythm)*.23 : 0;
        const yScale = afloat ? 1.3 : walking ? 1.65 * (1 + Math.sin(phase * 2) * 0.01) : 1.65;
        const st = TEAM_STYLE[u.team] || TEAM_STYLE[0];
        const body =
          (u.type === "leader" ? 1.95 : 1.65) *
          (u.stature || 1) *
          (u.team === 1 ? 1.12 : u.team === 2 ? 0.92 : 1);
        if(!afloat&&!u.boat)this.walkerContacts?.write(u.x,u.y,u.z,body*.42);
        _p.set(u.x, u.y + bob, u.z);
        _e.set(pitch, site?Math.atan2(site.x-u.x,site.z-u.z):u.facing, roll);
        _q.setFromEuler(_e);
        _s.set(
          body * st.sx,
          (u.type === "leader" ? yScale * 1.18 : yScale) * (u.stature || 1) * st.sy,
          body * st.sz,
        );
        _m.compose(_p, _q, _s);
        mesh.setMatrixAt(i, _m);
        const garmentCondition=u.garment?.condition??0,chief=this.standards?.isChief(u.id)?CHIEF:1,rigDrew=rigPeople?.active&&afloat&&u.boat&&(u.x-this.camera.position.x)**2+(u.z-this.camera.position.z)**2+(u.y-this.camera.position.y)**2>4200&&rowsUnseen(game,u)||rigPeople?.active&&rigPeople.write(u,[_s.x*chief,(u.type==="leader"?(afloat?1.3:1.65)*1.18:(afloat?1.3:1.65))*(u.stature||1)*st.sy*chief,_s.z*chief],afloat?bob:this.walker?.unit===u?this.walker.lift:0,site?Math.atan2(site.x-u.x,site.z-u.z):u.facing,garmentCondition>0?.64+.36*Math.min(1,garmentCondition):1);
        if(!rigDrew){this.wornGarments?.write(game,u,_m);this.wornArmor?.write(game,u,_m);}
        this.waterVessels?.write(game,u,_m);
        if(!(u.carry>0))this.baskets?.write(game,u,_m);
        const tool=(u as FarmToolUnit).farmTool;
        if(tool&&tool!=='woodenArd'&&u.type==='worker'&&!u.militia&&this.farmToolMesh&&tools<instCap(this.farmToolMesh)){
          this.farmToolMesh.setMatrixAt(tools,_m);
          _c.set(FARM_TOOL_COLORS[tool]);this.farmToolMesh.setColorAt(tools,_c);tools++;
        }
        if(!rigPeople?.active&&mesh.instanceColor){
          _c.set(st.unit);
          _c.offsetHSL(((u.tint || 0) - 0.5) * 0.12, 0.04, ((u.stature || 1) - 1) * 0.12);
          mesh.setColorAt(i, _c);
        }
        // Nobody stands in a circle: a chosen person, and anyone in a fight, has a bar overhead.
        if(!(u.boat?.phase==='aboard'&&u.id!==this.hoveredUnitId)){const chosen=unitFeedbackVisible(u,this.hoveredUnitId,true,this.previewUnitIds,raidRings.has(u.id));if((this.walker?u!==this.walker.unit&&inFight(u)&&Math.hypot(u.x-this.camera.position.x,u.z-this.camera.position.z)<60:chosen||inFight(u))&&!u.floored?.hurt)this.healthBars.put(u,chosen,u.id===this.hoveredUnitId);}
      }
      // Rigged bodies still use the legacy CPU matrices for picking, but never draw these proxies.
      publishInstances(mesh,n,!rigPeople?.active);
    }
    rigPeople?.end(game);
    this.wornGarments?.endFrame();
    this.wornArmor?.writeGround(game,this.camera);
    this.wornArmor?.endFrame();
    this.waterVessels?.endFrame();
    this.baskets?.endFrame();
    if(this.farmToolMesh)publishInstances(this.farmToolMesh,tools);
    // Building selection follows the physical plot. A fixed-width corner outline
    // avoids giant thick floating circles as a warehouse or field expands.
    const selectedBuilding=game.state.selBld;
    this.buildingSelection.visible=!!selectedBuilding&&selectedBuilding.hp>0;
    if(selectedBuilding&&this.buildingSelection.visible){
      const outline=this.buildingSelection.geometry.getAttribute('position');
      const b=selectedBuilding,hx=b.w/2+.18,hz=b.d/2+.18,lx=Math.min(1.35,hx*.55),lz=Math.min(1.35,hz*.55);
      let i=0;const point=(x:number,z:number)=>{outline.setXYZ(i++,b.x+x,game.height(b.x+x,b.z+z)+.12,b.z+z);};
      for(const x of [-1,1])for(const z of [-1,1]){
        point(x*hx,z*hz);point(x*(hx-lx),z*hz);
        point(x*hx,z*hz);point(x*hx,z*(hz-lz));
      }
      outline.needsUpdate=true;
    }
    for(const boat of pickedShips){if(ri>=instCap(this.rings))break;
      _p.set(boat.x,game.world.waterY+.08,boat.z);_e.set(-Math.PI/2,0,0);_q.setFromEuler(_e);{const l=Math.max(4,boatClass(boat).length*.62);_s.set(l,l,1);}_m.compose(_p,_q,_s);
      this.rings.setMatrixAt(ri++,_m);
    }
    // Selection circle under every selected animal (one wild animal, or a drag-boxed group of wild and penned ones), sized to the beast.
    for(const critter of game.selectedCritters.length?game.selectedCritters:game.selectedCritter?[game.selectedCritter]:[]){
      if(critter.hp<=0||ri>=instCap(this.rings)||!((critter as {team?:number}).team===0||game.visibleAt(critter.x,critter.z)))continue;
      const r=critterRingRadius(critter.species,critter.scale);
      _p.set(critter.x,game.height(critter.x,critter.z)+.06,critter.z);_e.set(-Math.PI/2,0,0);_q.setFromEuler(_e);_s.set(r,r,1);_m.compose(_p,_q,_s);
      this.rings.setMatrixAt(ri++,_m);
    }
    const resource = game.selectedResource;
    const reach=game.selectedWaterReach,marker=resource??reach;
    this.resourceRing.visible=!!marker&&(!resource||resource.amount>0)&&game.exploredAt(marker.x,marker.z);
    if(marker&&this.resourceRing.visible){
      // Drape the halo over the slope; a horizontal ring disappears into hills.
      const positions=this.resourceRing.geometry.getAttribute("position") as THREE.BufferAttribute;
      for(let i=0;i<positions.count;i++){
        const x=marker.x+positions.getX(i),z=marker.z+positions.getZ(i);
        positions.setY(i,(reach?Math.max(game.height(x,z),game.waterAt(x,z)):game.height(x,z))+.12);
      }
      positions.needsUpdate=true;this.resourceRing.position.set(marker.x,0,marker.z);
    }
    publishInstances(this.rings,ri);this.healthBars.end();

    let wi = 0;
    const wcap = instCap(this.workRings);
    for (const b of game.state.buildings) {
      if (b.hp <= 0 || b.team !== 0) continue;
      const r =
        b.type === "lumber"
          ? LUMBER_R
          : b.type === "quarry"
            ? QUARRY_R
            : b.type === "dock"
              ? 20
              : 0;
      if (!r) continue;
      if (b.type !== "lumber" && !b.selected && game.state.placing !== b.type) continue;
      if (wi >= wcap) break;
      const scale = r / LUMBER_R;
      _p.set(b.x, b.y + 0.08, b.z);
      _e.set(-Math.PI / 2, 0, 0);
      _q.setFromEuler(_e);
      _s.set(scale, scale, 1);
      _m.compose(_p, _q, _s);
      this.workRings.setMatrixAt(wi, _m);
      wi++;
    }
    if (game.state.placing === "lumber" && this.ghost.visible && wi < wcap) {
      _p.set(this.ghost.position.x, this.ghost.position.y + 0.08, this.ghost.position.z);
      _e.set(-Math.PI / 2, 0, 0);
      _q.setFromEuler(_e);
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      this.workRings.setMatrixAt(wi, _m);
      wi++;
    }
    publishInstances(this.workRings,wi);
  }

  /** F8: placement overlays (piers, flood line, wind arrow, soft-ground hatch). Nothing without state.forces. */
  setForcesGhost(game:Game,input:{type:string;x:number;z:number;w:number;d:number;bridge?:import("@/game/transport").BridgeSpan|null}|null){
    if(!this.forcesScene){if(!input||game.state.forces===undefined)return;this.forcesScene=new ForcesScene(this.scene,queueSceneSfx);}
    this.forcesScene.setGhost(game,input);
  }
  /** F8: route-grade and stress-map overlays (off by default). */
  setForcesOverlay(kind:'stress'|'routes',on:boolean){this.forcesScene?.setOverlay(kind,on);}
  forcesOverlays(){return this.forcesScene?.overlays()??{stress:false,routes:false};}
  private syncGhost(_game: Game) {
    this.ghostGame=_game; /* ghost visibility is owned by Engine.updateGhost / setGhost */
  }

  private fieldDrape:FieldDrape|null=null;
  /** The field being placed: the ground it will take, as one sheet on the land. Empty clears; `ok` false = nothing can be laid here at all. */
  setFieldSheet(pieces:readonly DrapePiece[],ok:boolean){
    const g=this.ghostGame;if(!g||!pieces.length){this.fieldDrape?.set([],true,()=>0);return;}
    (this.fieldDrape??=new FieldDrape(this.scene)).set(pieces.length>40?stripsOf(pieces):pieces,ok,(x,z)=>g.height(x,z));
  }
  private fieldSnapMarks:FieldSnapMarks|null=null;private fieldWaterMode=false;private irrigationLayer:IrrigationLayer|null=null;private ditchPreview:{x0:number;z0:number;x1:number;z1:number;ok:boolean}|null=null;
  private growHint:{way:FieldDrape;to:FieldDrape}|null=null;private growHintUntil=0;
  /** Red on what stands in the way of a larger building, pale on the ground it would take; fades after a few seconds. */
  setGrowHint(way:readonly DrapePiece[],to:DrapePiece|null){
    const g=this.ghostGame;if(!g||!way.length){if(this.growHint){this.growHint.way.set([],true,()=>0);this.growHint.to.set([],true,()=>0);}return;}
    const h=this.growHint??={way:new FieldDrape(this.scene),to:new FieldDrape(this.scene)},y=(x:number,z:number)=>g.height(x,z);
    h.way.set(way,false,y);h.to.set(to?[to]:[],true,y);this.growHintUntil=performance.now()+9000;
  }
  /** Stand the gate being placed across a slanted wall. */
  turnGhost(yaw:number|undefined){if(this.ghost&&yaw!==undefined)this.ghost.rotation.y=yaw;}
  private readonly linePreviewUp=new THREE.Vector3(0,1,0);
  private roadLayer:RoadLayer|null=null;private ways:WaysLayer|null=null;
  /** The road being drawn, laid on the land. Null clears. */
  setRoadPreview(line:readonly number[]|null,ok:boolean){const g=this.ghostGame;if(!g||!line&&!this.roadLayer)return;(this.roadLayer??=new RoadLayer(this.scene)).setPreview(line,ok,(x,z)=>g.height(x,z));}
  /** Planned ditch line (amber when affordable, red when not). Null clears. */
  setDitchPreview(p:{x0:number;z0:number;x1:number;z1:number;ok:boolean}|null){this.ditchPreview=p;this.irrigationLayer?.setPreview(p);}
  /** Water mode: irrigated plots read cool and dark, rain-fed plots pale (painterly look only). */
  setFieldWaterMode(on:boolean){this.fieldWaterMode=on;if(this.fieldSurface)this.fieldSurface.waterMode.value=on?1:0;}
  /** Highlight the seams a field being placed snaps to. Empty clears. */
  setFieldSnap(edges:readonly import('@/game/fieldSnap').SnapEdge[]){
    if(!edges.length){this.fieldSnapMarks?.set([]);return;}
    if(!this.fieldSnapMarks&&this.ghostGame)this.fieldSnapMarks=new FieldSnapMarks(this.scene,(x,z)=>this.ghostGame!.height(x,z));
    this.fieldSnapMarks?.set(edges);
  }

  /** `green` (0..1 fertility) tints valid cells from pale dry yellow-green to deep green; red is for `ok:false` only. `w`/`d` size the marker to its tile/cell. */
  setLinePreview(points:{x:number;z:number;y:number;ok:boolean;w?:number;d?:number;green?:number;reason?:string;/** a section of a drawn wall */wall?:'wall'|'gate'|'old';yaw?:number;length?:number}[]){
    if(!points.length){if(this.linePreview)this.linePreview.visible=false;return;}
    const cap=1024;
    if(!this.linePreview){
      this.linePreview=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.25,1),new THREE.MeshBasicMaterial({transparent:true,opacity:.65,depthWrite:false}),cap);
      this.linePreview.frustumCulled=false;this.scene.add(this.linePreview);
    }
    this.linePreview.visible=true;this.linePreview.count=Math.min(cap,points.length);
    const matrix=new THREE.Matrix4(),color=new THREE.Color(),scale=new THREE.Vector3(),quat=new THREE.Quaternion(),pos=new THREE.Vector3(),dry=new THREE.Color('#d6cf72'),lush=new THREE.Color('#1f9d4f');
    for(let i=0;i<this.linePreview.count;i++){
      const p=points[i],tall=p.wall==='gate'?2.6:p.wall==='wall'?1.3:p.wall==='old'?.5:.25;pos.set(p.x,p.y+.075+tall/2,p.z);scale.set(p.w!==undefined?Math.max(.5,p.w-.15):p.wall?3.6:3.8,tall/.25,p.d!==undefined?Math.max(.5,p.d-.15):p.wall?3.6:3.8);if(p.length!==undefined)scale.set(p.length,tall/.25,p.wall==='gate'?2.4:1.3);quat.setFromAxisAngle(this.linePreviewUp,p.yaw??0);matrix.compose(pos,quat,scale);this.linePreview.setMatrixAt(i,matrix);
      if(!p.ok)color.set('#f06958');else if(p.wall==='gate')color.set('#ffcf5a');else if(p.wall==='old')color.set('#d8cfb8');else if(p.green!==undefined)color.copy(dry).lerp(lush,Math.max(0,Math.min(1,p.green)));else color.set('#75db9a');
      this.linePreview.setColorAt(i,color);
    }
    this.linePreview.instanceMatrix.needsUpdate=true;
    if(this.linePreview.instanceColor)this.linePreview.instanceColor.needsUpdate=true;
  }

  setGhost(type: BldType | null, x: number, z: number, y: number, ok: boolean, quality?: number, bridge?: import("@/game/transport").BridgeSpan|null, size?:{w:number;d:number}, gateFacing?:GateFacing, towerPlatform?:TowerPlatform, quarterTurn=false, turns=0, tier?:SizeTierId) {
    this.fieldDrape?.set([],true,()=>0);
    if (!type) {
      this.ghostIdentity.release();
      this.clearGhost();
      this.ghost.visible = false;
      if(this.ghostGame)this.forcesScene?.setGhost(this.ghostGame,null);
      return;
    }
    this.ghost.visible = true;
    const carved=this.carvedGhostInput(type,x,z,quarterTurn,size,bridge,towerPlatform,turns,tier);
    this.ghost.position.set(x, carved?carved.y:y, z);
    this.ghost.rotation.set(0,carved?carved.yaw:type==='gate'?gateOrientation(gateFacing).yawRadians:turns*Math.PI/2,0);{const k=!carved&&tier?SIZE_TIERS[tier].footprint:1;this.ghost.scale.set(k,k,k);}
    if(bridge){const gg=this.ghostGame;if(gg){const pose=bridgeDeckPose(gg,bridge);this.ghost.position.set(pose.x,pose.y,pose.z);this.ghost.quaternion.setFromEuler(_bridgeEuler.set(pose.pitch,pose.yaw,0));this.ghost.scale.z=pose.scaleZ;}else{this.ghost.position.set((bridge.ax+bridge.bx)/2,y,(bridge.az+bridge.bz)/2);this.ghost.rotation.y=Math.atan2(bridge.bx-bridge.ax,bridge.bz-bridge.az);this.ghost.scale.z=Math.hypot(bridge.bx-bridge.ax,bridge.bz-bridge.az)/12;}}
    const qualityStep = quality === undefined ? null : Math.round(quality*10)/10;
    const carvedVariant=carved?carvedVariantFor(carved.input):null;
    const key = type + (ok ? "-ok" : "-bad") + qualityStep+JSON.stringify(size)+(type==='watchtower'&&towerPlatform?towerPlatformGeometryKey(towerPlatform):'')+(carvedVariant?`|${carvedVariant.key}|${Math.round(carved!.y*20)}|${Math.round(x*2)},${Math.round(z*2)}|${carved!.fake.site?.foundation??''}`:'');
    const fieldGame=type==='farm'?this.ghostGame:null,fieldSa=fieldGame&&(fieldGame.state.terrainModel==='v2'||fieldGame.state.terrainModel==='v3')?fieldGame.siteAssessment('farm',x,z,size?.w??BUILDINGS.farm.w,size?.d??BUILDINGS.farm.d):null;
    const fieldKey=fieldSa?`|f${fieldSa.ok}${fieldSa.terrace?.k}${fieldSa.terrace?.n}${Math.round(x*2)},${Math.round(z*2)}`:'';
    if (this.ghost.userData.key === key+fieldKey) return;
    this.clearGhost();
    this.ghost.userData.key = key+fieldKey;
    // terrain model v2: the terrace strips and walls the field will be built with, tinted like the other slope previews
    if(fieldGame&&fieldSa?.ok&&fieldSa.terrace&&fieldSa.terrace.k!=='none'){
      const tint=new THREE.Color(fieldSa.tier==='moderate'?'#f0b030':'#f08030'),w=size?.w??BUILDINGS.farm.w,d=size?.d??BUILDINGS.farm.d;
      for(const sp of foundationBoxes('strips',{x,z,w,d},{height:(px,pz)=>fieldGame.height(px,pz),level:fieldGame.height(x,z),downhill:fieldSa.downhill,terrace:{n:fieldSa.terrace.n,kind:fieldSa.terrace.k}})){
        const m=new THREE.Mesh(this.ghostBox,new THREE.MeshBasicMaterial({color:tint,transparent:true,opacity:.4,depthWrite:false}));m.position.set(sp.x,sp.y,sp.z);m.rotation.y=sp.yaw;m.scale.set(sp.length,sp.height,sp.width);this.ghostFoot.add(m);
      }
    }
    // terrain model v3: the ordinary way to farm a hill is furrows along the contour and a bank at the lower edge; steep ground (warning tint) shows the same furrows
    if(fieldGame&&fieldSa?.ok&&fieldSa.terrace&&fieldSa.terrace.k==='none'&&fieldSa.terrace.slope>=HILL_RULES.minHillDeg&&fieldGame.state.terrainModel==='v3'){
      const warn=fieldSa.tier==='steep'||fieldSa.terrace.eros>=HILL_RULES.gullyRate,tint=new THREE.Color(warn?'#e07a30':'#d9b24a'),bank=new THREE.Color(warn?'#b8553a':'#9a7a4a'),w=size?.w??BUILDINGS.farm.w,d=size?.d??BUILDINGS.farm.d;
      for(const ln of hillFieldLines((px,pz)=>fieldGame.height(px,pz),{x,z,w,d},fieldSa.downhill)){
        const bk=ln.kind==='bank',m=new THREE.Mesh(this.ghostBox,new THREE.MeshBasicMaterial({color:bk?bank:tint,transparent:true,opacity:bk?.55:.45,depthWrite:false}));
        m.position.set(ln.x,fieldGame.height(ln.x,ln.z)+(bk?.16:.05),ln.z);m.rotation.y=ln.yaw;m.scale.set(ln.length+.02,bk?.32:.08,bk?.5:.14);this.ghostFoot.add(m);
      }
    }
    if(carved&&carvedVariant){this.buildCarvedGhost(carved,carvedVariant,ok);return;}
    const meshes = this.bldMeshes.get(type);
    if (!meshes) return;
    const tint = !ok ? "#b53632" : qualityStep === null ? "#6a8a48" : new THREE.Color("#a69b46").lerp(new THREE.Color("#29df51"),qualityStep).getHex();
    const mt = this.mats.timber.clone();
    mt.transparent = true;
    mt.opacity = 0.55;
    mt.depthWrite = false;
    mt.color.set(tint);
    mt.emissive.set(tint);
    mt.emissiveIntensity = 0.35;
    const mr = this.mats.thatch.clone();
    mr.transparent = true;
    mr.opacity = 0.5;
    mr.depthWrite = false;
    mr.color.set(ok ? "#8aaa58" : "#a05048");
    const add=(geometry:THREE.BufferGeometry,material:THREE.Material,x=0,z=0,sx=1,sz=1)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,0,z);mesh.scale.set(sx,1,sz);this.ghost.add(mesh);};
    if(type==='watchtower'&&towerPlatform){const geo=towerPlatformGeos(towerPlatform);add(geo.timber,mt);if(geo.extra)add(geo.extra,mt);add(geo.roof,mr);
    }else if(size&&(type==='warehouse'||expandedGrainWorkplace({type,...size}))){
      for(const m of plotModules({type,...size} as import("@/game/types").Building)){add(meshes.timber.geometry,mt,m.x,m.z,m.sx,m.sz);add(meshes.roof.geometry,mr,m.x,m.z,m.sx,m.sz);}
    }else if(type==='pen'){
      add(meshes.timber.geometry,mt);add(meshes.roof.geometry,mr);
      const w=size?.w??BUILDINGS.pen.w,d=size?.d??BUILDINGS.pen.d;
      for(const side of[-1,1]){const across=new THREE.BoxGeometry(w,.08,.1),along=new THREE.BoxGeometry(.1,.08,d);across.userData.ownedGhost=along.userData.ownedGhost=true;add(across,mt,0,side*d/2);add(along,mt,side*w/2,0);}
    }else if(size&&type==='farm'){
      add(meshes.timber.geometry,mt,0,0,size.w/BUILDINGS.farm.w,size.d/BUILDINGS.farm.d);
      add(meshes.roof.geometry,mr,(size.w-BUILDINGS.farm.w)/2,(size.d-BUILDINGS.farm.d)/2);
    }else{add(meshes.timber.geometry,mt);add(meshes.roof.geometry,mr);}
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(size?.w??(type==='fibreWorkshop'?BUILDINGS.fibreWorkshop.w:8), size?.d??(type==='fibreWorkshop'?BUILDINGS.fibreWorkshop.d:8)),
      new THREE.MeshBasicMaterial({
        color: tint,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    if(type==='pen')pad.geometry.userData.ownedGhost=true;
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.08;
    if(type!=="bridge")this.ghost.add(pad);else {pad.geometry.dispose();(pad.material as THREE.Material).dispose();}
    if (type === "lumber") {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(LUMBER_R - 0.5, LUMBER_R + 0.25, 48),
        new THREE.MeshBasicMaterial({
          color: ok ? "#8ab050" : "#8a3a32",
          transparent: true,
          opacity: 0.55,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.1;
      this.ghost.add(ring);
    }
  }

  /** Same builder as the finished building, or null for types that keep the classic ghost. Storage compounds share their full-size geometry with placement. */
  private ghostIdentity=new GhostIdentity();
  private carvedGhostInput(type:BldType,x:number,z:number,quarterTurn:boolean,size?:{w:number;d:number},bridge?:unknown,tower?:unknown,turns=0,tier?:SizeTierId){
    const game=this.ghostGame;
    if(!game||this.renderStyle!=='carved'||size&&type!=='warehouse'||bridge||tower||!carvedType(type)||CARVED_KEEP_CURRENT.has(type))return null;
    if(['palisade','gate','stonewall','trench','moat','dock','aqueduct','quarry','cornerstone','cairn','grove','watchtower','canal'].includes(type))return null;
    const t=type==='warehouse'&&size?size:tier?placementFootprint(type,{tier,quarterTurn}):quarterTurn?turnedFootprint(type):BUILDINGS[type];
    const fake={id:this.ghostIdentity.idFor(type,game.state.nextId),kind:'building',type,team:0,x,y:game.height(x,z),z,w:t.w,d:t.d,hp:1,maxHp:1,build:1,...(turns>0?{turn:turns}:{})} as unknown as import("@/game/types").Building;
    const sa=game.state.slopeModel==='graded'?game.siteAssessment(type,x,z,t.w,t.d):null,rec=sa&&sa.ok?siteRecord(sa):undefined;if(rec)fake.site=rec;
    const input=this.carvedInputFor(game,fake,type,1);
    return {input,y:input.y,yaw:input.yaw,fake};
  }
  private buildCarvedGhost(c:NonNullable<ReturnType<WorldView['carvedGhostInput']>>,variant:NonNullable<ReturnType<typeof carvedVariantFor>>,ok:boolean){
    let geo=this.ghostGeo.get(variant.key);
    if(!geo){if(this.ghostGeo.size>48){for(const g of this.ghostGeo.values())g.dispose();this.ghostGeo.clear();}geo=carvedGeometry(buildCarvedMesh(variantSpec(variant),0));this.ghostGeo.set(variant.key,geo);}
    const tier=c.fake.site?.tier,tint=new THREE.Color(!ok?'#f0604e':tier==='moderate'?'#f0b030':tier==='steep'?'#f08030':'#59e07a'),mat=createCarvedMaterial();
    mat.transparent=true;mat.opacity=.66;mat.depthWrite=false;mat.color.set('#ffffff').lerp(tint,.5);mat.emissive.copy(tint);mat.emissiveIntensity=.2;
    this.ghost.add(new THREE.Mesh(geo,mat));
    // the levelled plinth / footings the finished building will stand on, tinted the same way
    const game=this.ghostGame;if(!game)return;
    for(const sp of buildingGroundSupports(game,c.fake)){
      const m=new THREE.Mesh(this.ghostBox,new THREE.MeshBasicMaterial({color:tint,transparent:true,opacity:.35,depthWrite:false}));
      m.position.set(sp.x,sp.y,sp.z);m.rotation.y=sp.yaw;m.scale.set(sp.length,sp.height,sp.width);this.ghostFoot.add(m);
    }
  }

  private clearGhost() {
    while (this.ghost.children.length) {
      const ch = this.ghost.children[0] as THREE.Mesh;
      this.ghost.remove(ch);
      if(ch.geometry?.userData.ownedGhost)ch.geometry.dispose();
      const mat = ch.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) (mat as THREE.Material).dispose();
    }
    for(const ch of [...this.ghostFoot.children] as THREE.Mesh[]){this.ghostFoot.remove(ch);(ch.material as THREE.Material).dispose();}
    this.ghost.userData.key = "";
  }

  private blowLayer:BlowLayer|null=null;private loose=new LooseHorses();
  private arrowClock={sim:0,real:0,rate:1,step:0};
  private syncArrows(game: Game) {
    const ps = game.state.projectiles;
    let arrows=0,stones=0;
    // The world moves in steps; between two of them an arrow goes on along its line, or it would hop.
    const k=this.arrowClock,real=performance.now()/1000,now=game.state.time;
    if(now!==k.sim){const step=now-k.sim,took=real-k.real;if(step>0&&step<1&&took>0&&took<1)k.rate+=(Math.min(40,step/took)-k.rate)*.3;k.step=Math.max(0,Math.min(.25,step));k.sim=now;k.real=real;}
    const on=game.state.paused?0:Math.min(k.step,(real-k.real)*k.rate);
    ps.forEach((p) => {
      if(this.residency&&!this.residency.effect(p.x,p.y,p.z))return;
      if(p.huntingWeapon==='stone'){if(stones<40){_p.set(p.x,p.y,p.z);_q.identity();_s.set(1,1,1);_m.compose(_p,_q,_s);this.huntingStones.setMatrixAt(stones++,_m);}return;}
      if (arrows >= 480) return;
      if(p.vx!==undefined)_p.set(p.x+p.vx*on,p.y+p.vy!*on-4.9*on*on,p.z+p.vz!*on);else _p.set(p.x, p.y, p.z);
      const dx = p.huntingVelocity?.x ?? p.vx ?? p.tx - p.x,
        dy = p.huntingVelocity?.y ?? p.vy ?? p.ty - p.y,
        dz = p.huntingVelocity?.z ?? p.vz ?? p.tz - p.z;
      _e.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ'); // the point leads, up and then down
      _q.setFromEuler(_e);_e.order='XYZ';
      _s.set(1, 1, 1);
      _m.compose(_p, _q, _s);
      this.arrows.setMatrixAt(arrows++, _m);
    });
    // Those that fell stand in the ground until somebody gathers them up.
    for(const f of game.state.fallenArrows??[]){
      if(f.gun||arrows>=636||Math.hypot(f.x-this.look.x,f.z-this.look.z)>110||!game.visibleAt(f.x,f.z))continue;
      for(let k=0,n=Math.min(4,Math.ceil(f.n/3));k<n&&arrows<640;k++){const a=(f.x*7.3+f.z*3.1+k*2.4)%6.283,x=f.x+Math.sin(a*3+k)*.55*Math.min(1,k),z=f.z+Math.cos(a*5+k)*.55*Math.min(1,k);
        _p.set(x,game.height(x,z)+.3,z);_e.set(.75+(a%.5),a,0,'YXZ');_q.setFromEuler(_e);_e.order='XYZ';_s.set(1,1,1);_m.compose(_p,_q,_s);this.arrows.setMatrixAt(arrows++,_m);}
    }
    // And in the shields of those who stand near the player's own eyes.
    if(this.walker)for(const u of game.state.units){
      if(!u.shield||u.hp<=0||Math.abs(u.x-this.camera.position.x)>30||Math.abs(u.z-this.camera.position.z)>30)continue;const sin=Math.sin(u.facing),cos=Math.cos(u.facing);
      for(const a of arrowsInShield(u)){if(arrows>=640)break;const side=.32+(a*5%1-.5)*.34,fwd=.75;_p.set(u.x+sin*fwd+cos*side,u.y+1.02+(a*11%1-.5)*.4,u.z+cos*fwd-sin*side);_e.set(-.12+(a*3%1)*.3,u.facing+Math.PI+(a*7%1-.5)*.6,0,'YXZ');_q.setFromEuler(_e);_e.order='XYZ';_s.set(1,1,1);_m.compose(_p,_q,_s);this.arrows.setMatrixAt(arrows++,_m);}
    }
    this.arrows.count = arrows;
    this.huntingStones.count=stones;this.huntingStones.instanceMatrix.needsUpdate=true;
    this.arrows.instanceMatrix.needsUpdate = true;
  }

  private syncSmoke(game: Game, dt: number) {
    try{(this.workCues??=new WorkCueLayer(this.scene)).sync(game,dt,this.camera.position,this.quality,id=>this.carvedLayer?.ventsOf(id)??null);}catch(e){console.error('work cues disabled:',e);this.workCues?.dispose();this.workCues=null;}
    const night=game.isNight(),{halls,hearths,sources,torches,budget}=villageFireSources(game,b=>this.residentBuilding(b)&&(b.team===0||game.visibleAt(b.x,b.z)),this.camera.position,this.quality,night);
    const upload=(mesh:THREE.InstancedMesh,count:number)=>{
      mesh.count=count;if(!count)return;mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,count*16);mesh.instanceMatrix.needsUpdate=true;
    };
    // Point-light count controls the Three shader loop. Keep it stable for a
    // graphics tier even when individual flames turn on/off.
    applyVillagePointLightBudget(this.quality,this.hearth,this.torchLights,this.walker?.hands?.item==='torch');
    const count=Math.min(this.smokePos.length/3,sources.length*budget.puffs);
    this.smokeGeo.setDrawRange(0,count);
    for(let i=0;i<count;i++){
      const source=sources[i%sources.length];
      const t=game.state.time*.55+i*.67;
      const height=(t%3.2)/3.2;
      this.smokePos[i*3]=source.x+Math.sin(t)*(.16+height*.55);
      this.smokePos[i*3+1]=source.y+(source.type==='oven'?1.6:.3)+height*4.3;
      this.smokePos[i*3+2]=source.z+Math.cos(t*.7)*(.1+height*.35);
    }
    if(count){const attr=this.smokeGeo.attributes.position as THREE.BufferAttribute;attr.clearUpdateRanges();attr.addUpdateRange(0,count*3);attr.needsUpdate=true;}
    flameClock.value=performance.now()/1000%4096;
    if (this.flames) {
      let fi = 0;
      const torchBlds=[...halls,...torches];
      // Genuine heated/cooking sites get their flame before any decorative
      // building or person torch, including in busy late-game towns.
      for(const b of hearths){if(fi>=instCap(this.flames))break;
        _p.set(b.x,foundationProfile(game,b).level+.18,b.z);_q.identity();_s.set(.42,.55+Math.sin(game.state.time*8+b.id)*.06,.42);_m.compose(_p,_q,_s);this.flames.setMatrixAt(fi++,_m);
      }
      for (const h of torchBlds) {
        if (fi >= instCap(this.flames)) break;
        if(!night&&h.type!=='townhall')continue;
        const flicker=.85+Math.sin(game.state.time*11+fi)*.18;
        _p.set(h.x+1.2,h.y+(night?1.35:.28),h.z+(h.type==='townhall'?4.2:1.4));
        _e.set(0,fi,0);_q.setFromEuler(_e);_s.set(.55,flicker,.55);_m.compose(_p,_q,_s);this.flames.setMatrixAt(fi++,_m);
      }
      const torchPools:Game['state']['units']=[];let pi=0;
      for(const h of halls){if(pi>=instCap(this.pits))break;_p.set(h.x+1.6,h.y,h.z+4.2);_q.set(0,0,0,1);_s.setScalar(1);_m.compose(_p,_q,_s);this.pits.setMatrixAt(pi++,_m);}
      if(night)for(const u of game.state.units){
        if(fi>=instCap(this.flames)||pi>=instCap(this.pits))break;
        if(u.hp<=0||!u.expedition||u.expedition.returning||!(u.workReason||"").startsWith("Night camp")||!game.visibleAt(u.x,u.z)||this.residency&&!this.residency.effect(u.x,u.y,u.z))continue;
        _p.set(u.x+.9,u.y,u.z+.8);_q.set(0,0,0,1);_s.setScalar(.5);_m.compose(_p,_q,_s);this.pits.setMatrixAt(pi++,_m);
        _p.y+=.25;_s.set(.3,.5,.3);_m.compose(_p,_q,_s);this.flames.setMatrixAt(fi++,_m);
      }
      upload(this.pits,pi);
      // By day only a raider's torch shows.
      if (night || game.state.raidWar === 1) {
        const able:{u:Game["state"]["units"][number];d:number}[]=[];
        for (const u of game.state.units) {
          if (!night && !TORCH.has(u) && u.workReason !== 'Running with a torch' && u.workReason !== 'Setting the roof alight') continue;
          if (u.hp <= 0 || u.shelterId || u.team!==0&&!game.visibleAt(u.x,u.z)||this.residency&&!this.residency.effect(u.x,u.y,u.z)) continue;
          // whoever works with both hands leaves the torch at home; the walker's own is in his hand before the eye
          const sent=TORCH.has(u)||(u.workReason??'').includes('torch');
          if(u.type==='tank'||u.id===this.hiddenUnitId||!sent&&!(Math.hypot(u.vx??0,u.vz??0)>.4||u.order==='hold'))continue;
          // one in two carries one, always the same people: nobody lights a torch for each man of a crowd
          if(!sent&&u.id%2&&!u.standingGuard)continue;
          able.push({u,d:(u.x-this.look.x)**2+(u.z-this.look.z)**2-(torchBearers.has(u.id)?60:0)-(sent?1e6:0)});
        }
        able.sort((a,b)=>a.d-b.d);torchBearers.clear();
        for(const {u} of able.slice(0,Math.min(budget.personTorches,instCap(this.flames)-fi))){
          torchBearers.add(u.id);const tip=torchTips.get(u.id);if(!tip)continue;
          const flicker = 0.85 + Math.sin(game.state.time * 14 + u.id) * 0.12;
          _p.set(u.x + tip.x, u.y + tip.y-.05, u.z + tip.z);torchPools.push(u);
          _e.set(0, u.facing, 0);
          _q.setFromEuler(_e);
          _s.set(0.17, flicker * 0.5, 0.17);
          _m.compose(_p, _q, _s);
          this.flames.setMatrixAt(fi++, _m);
        }
      }else torchBearers.clear();
      if (this.lawnGlow) {
        // one pool per lit hearth, hall firepit and night camp; breathes with the same flicker bands as the hearth light
        const t = game.state.time, fl = Math.sin(t * 9) * .14 + Math.sin(t * 23.7 + 1.3) * .09 + Math.sin(t * 5.1 + 2.1) * .07;
        const base = night ? 1 : .22;
        let gi = 0;
        const put = (x: number, y: number, z: number, r: number) => {
          if (gi >= budget.glows) return;
          const k = r * (base + fl * (night ? .5 : .15));
          _p.set(x, y + .32, z); _q.identity(); _s.set(k, 1, k); _m.compose(_p, _q, _s);
          this.lawnGlow!.setMatrixAt(gi++, _m);
        };
        for (const b of hearths) put(b.x, foundationProfile(game, b).level, b.z, 8);
        for (const h of halls) put(h.x + 1.6, h.y, h.z + 4.2, 9);
        if(night)for (const u of torchPools) put(u.x, u.y, u.z, 3.6);
        upload(this.lawnGlow,gi);
      }
      upload(this.flames,fi);
      const spots: { x: number; y: number; z: number }[] = [];
      const own=this.walker?.hands?.item==='torch'?this.walker.unit:undefined;if(own)spots.push({x:own.x+Math.sin(own.facing)*.6,y:own.y+2,z:own.z+Math.cos(own.facing)*.6});
      for (const h of torchBlds) {
        if(spots.length>=budget.pointTorches)break;
        if (
          h.type === "townhall" ||
          h.type === "watchtower" ||
          h.type === "keep" ||
          (night && (h.type === "hut"||h.type==='house'))
        ) {
          spots.push({ x: h.x, y: h.y + 2.2, z: h.z });
        }
      }
      this.torchLights.forEach((L, i) => {
        const s = L.visible?spots[i]:undefined;
        if (!s) {
          L.intensity = 0;
          return;
        }
        L.position.set(s.x, s.y, s.z);
        L.intensity = night
          ? (own&&i===0?13:1.55) + Math.sin(game.state.time * 9 + i) * 0.25
          : i === 0
            ? 0.45
            : 0.12;
        L.distance = night ? 24 : 14;
      });
    }
    const fire=hearths.find(b=>b.team===0);
    const home=halls.find(b=>b.team===0);
    if(budget.pointHearth&&(fire||home)){
      const site=(fire||home)!;
      this.hearth.position.set(site.x+(fire?0:1.6),site.y+.85,site.z+(fire?0:4.2));
      // living fire: three incommensurate flicker bands plus a rare gust, hotter/yellower on a surge, deeper orange as it sinks; lit fires only (light follows actual heating), no free light
      const t=game.state.time,fl=Math.sin(t*9)*.14+Math.sin(t*23.7+1.3)*.09+Math.sin(t*5.1+2.1)*.07+(Math.sin(t*1.7)>.93?-.22:0);
      // mourning window for the player's ruler: the hearth burns low and a little cooler (render only; heating and fuel are untouched)
      const mourn=(this.mourning.get(0)?.until??0)>t?.65:1;
      this.hearth.intensity=((game.isNight()?2.4:1.35)*(fire?1:.8)+fl*(game.isNight()?1.6:1))*mourn;
      this.hearth.color.setHSL(.07+fl*.05-(1-mourn)*.02,.95-(1-mourn)*.2,.58+fl*.08);
    }else this.hearth.intensity=0;
    void dt;
  }

  render(observeFrameGap=true) {
    this.latestRenderMetrics=undefined;
    if (this.lost || this.disposed) return;
    // no automatic draw-distance easing here: the settings controller (src/game/graphicsSettings.ts) is the only thing that may ease, and only knobs on Auto
    {const now=performance.now(),gap=this.lastFrameAt?now-this.lastFrameAt:0;this.lastFrameAt=now;if(observeFrameGap&&this.renderScale&&this.renderScale.observe(gap,!document.hidden,this.frameWorkMs)!==null)this.applyRenderScale();}
    if(this.ripples.length)this.runRipples();
    {const w=this.synchronizedGame?.state.away,p=w?.kind&&!w.look?.clouds?KINDS[w.kind].pull:undefined,o=this.walker?this.camera.position:this.look;this.camera.updateMatrixWorld();setBend(p&&ballRadius((p[0]+p[1])/2),o.x,this.look.y,o.z,this.camera);}
    this.updateGroundViews();
    beginRendererFrame(this.renderer.info);
    if (this.nextQuality && this.warmth.prepared(this.scene, this.camera)) this.applyQuality(this.nextQuality);
    this.warmth?.begin();
    try {
    try {
      if (this.room) {this.renderer.setRenderTarget(null);this.room.render(this.renderer);}
      else if (this.composer && this.quality !== "low") this.composer.render();
      else this.renderer.render(this.scene, this.camera);
    } catch {
      this.composer?.dispose();
      this.bloom?.dispose();
      this.composer = null;
      this.bloom = null;
      try {
        this.renderer.render(this.scene, this.camera);
      } catch {
        this.lost = true;
      }
    }
    if (!this.lost) this.warmth?.end(this.scene, this.camera, this.composer && this.quality !== "low" ? this.composer.renderTarget1 : null);
    } finally { this.latestRenderMetrics=rendererFrameMetrics(this.renderer.info); }
  }

  private onGlLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
    this.composer = null;
    this.bloom = null;
    this.onContextLost?.();
  };

  private onGlRestored = () => {
    this.lost = false;
    this.warmth.whole();
    this.routeField?.sendWhole();
    this.resize();
    this.setupComposer();
    this.onContextRestored?.();
  };

  private makeWaterMat() {
    return makeDepthWater(this.terrainSurface!,this.timeU,false,this.mapStyle==='painterly'?'painterly':'classic','sea');
  }

  private setupGodrays() {
    const geo = new THREE.PlaneGeometry(3.2, 44);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: "#ffe6b8",
        transparent: true,
        opacity: 0.03,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        toneMapped: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 4;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.godrays.push(mesh);
    }
  }

  /** Rebuild the fog and territory textures for a size-derived grid (worlds above 2080 m); same-size worlds never reach this. */
  private resizeFow(n: number) {
    this.fowData = new Uint8Array(n * n * 4);
    this.terrData = new Uint8Array(n * n * 4);
    this.terrBlur = null;
    this.fowTex?.dispose();
    this.terrTex?.dispose();
    this.fowTex = new THREE.DataTexture(this.fowData, n, n, THREE.RGBAFormat);
    this.terrTex = new THREE.DataTexture(this.terrData, n, n, THREE.RGBAFormat);
    for (const t of [this.fowTex, this.terrTex]) { t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
    const m = this.fowMesh?.material as THREE.ShaderMaterial | undefined;
    if (m?.uniforms) { m.uniforms.uMap.value = this.fowTex; m.uniforms.uTerr.value = this.terrTex; }
  }

  private setupFow() {
    this.fowTex = new THREE.DataTexture(this.fowData, FOW, FOW, THREE.RGBAFormat);
    this.fowTex.magFilter = THREE.LinearFilter;
    this.fowTex.minFilter = THREE.LinearFilter;
    this.fowTex.needsUpdate = true;
    this.terrTex = new THREE.DataTexture(this.terrData, FOW, FOW, THREE.RGBAFormat);
    this.terrTex.magFilter = THREE.LinearFilter;
    this.terrTex.minFilter = THREE.LinearFilter;
    this.terrTex.needsUpdate = true;
    const air=(this.painterSky??=makePainterSky()).uniforms; // the same values the sky is drawn with, so the two cannot drift apart
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      // the mist takes the scene haze like the ground under it: beyond the haze distance it IS the haze, so unexplored hills never stand out against the sky
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        uMap: { value: this.fowTex },
        uTime: this.timeU,
        uTerr: { value: this.terrTex },
        uHalf: { value: (this.mapSize/2) },
        uSize: { value: this.mapSize },
        uTexel: { value: 1 / FOW },
        ...bendUniform,
        uSkyHorizon: air.uHorizon, uSkyGround: air.uGround, uSkySun: air.uSun, uSkySunDir: air.uSunDir, uSkyNight: air.uNight, uSkyOn: this.mistSky,
      },
      vertexShader: `
        uniform float uHalf;
        uniform float uSize;
        varying vec2 vUv;
        varying vec3 vWay;
        #include <fog_pars_vertex>
        ${BEND_GLSL}
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vUv = (w.xz + vec2(uHalf)) / uSize;
          vWay = w.xyz - cameraPosition;
          vec4 mvPosition = bend(viewMatrix * w);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform sampler2D uMap;
        uniform sampler2D uTerr;
        varying vec2 vUv;
        varying vec3 vWay;
        uniform vec3 uSkyHorizon; uniform vec3 uSkyGround; uniform vec3 uSkySun; uniform vec3 uSkySunDir; uniform float uSkyNight; uniform float uSkyOn;
        #include <fog_pars_fragment>
        uniform float uTexel;
        uniform float uSize;
        void main() {
          // five taps (centre + four diagonals one fog cell out) widen the edge of the known world to a soft bank about three cells across
          vec2 e = vec2(uTexel);
          float v = texture2D(uMap, vUv).r * 0.36 + (texture2D(uMap, vUv + e).r + texture2D(uMap, vUv - e).r + texture2D(uMap, vUv + vec2(e.x, -e.y)).r + texture2D(uMap, vUv + vec2(-e.x, e.y)).r) * 0.16;
          vec4 terr = texture2D(uTerr, vUv);
          float live = smoothstep(0.55, 0.85, v);
          float shroudA = mix(1.0, 0.10, smoothstep(0.05, 0.32, v)) * (1.0 - live); // fully opaque where nothing is known: no ground is drawn under it
          float seen = smoothstep(0.12, 0.28, v);
          // Colored land remains visible without concealing terrain detail.
          // a thin line of steady width on the ground (not a wide band that tints yards and roofs): distance to the edge from the slope of the coverage
          vec2 tx = vec2(uTexel, 0.0);
          vec2 g = vec2(texture2D(uTerr, vUv + tx.xy).a - texture2D(uTerr, vUv - tx.xy).a, texture2D(uTerr, vUv + tx.yx).a - texture2D(uTerr, vUv - tx.yx).a) / (2.0 * uTexel * uSize);
          float edge = abs(terr.a - 0.2) / max(length(g), 0.004);
          float contour = 1.0 - smoothstep(0.22, 0.5, edge);
          float wash = seen * (contour*mix(0.14,0.26,live)); // no territory tint, just a faint border line
          float a = max(shroudA, wash);
          if (a < 0.012) discard;
          float cloud = sin(vUv.x * 115.0 + uTime * 0.08) * sin(vUv.y * 93.0 - uTime * 0.06);
          vec3 mist = mix(vec3(0.72, 0.82, 0.86), vec3(0.9, 0.94, 0.94), 0.5 + cloud * 0.22);
          #ifdef USE_FOG
          // the mist is the colour of the air at this hour (dark at night, warm at dusk), only a little paler and with a faint drift
          float airLight = clamp(dot(fogColor, vec3(0.3, 0.6, 0.1)) * 1.3, 0.05, 1.0);
          mist = mix(fogColor, mist * airLight, 0.42 + cloud * 0.12);
          // toward the edge of the map it goes over into the colour of the air beyond, so the unseen world has no corner
          float rim = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
          mist = mix(fogColor, mist, smoothstep(0.0, 0.16, rim));
          #endif
          vec3 col = mix(mist, terr.rgb, wash / max(a, 0.001));
          gl_FragColor = vec4(col, a);
          #include <fog_fragment>
          // and at the very rim it is the sky behind it, glow of the low sun and all (the same sum as in painterAtmosphere.ts)
          vec3 way = normalize(vWay);
          float sunward = max(dot(way, normalize(uSkySunDir)), 0.0);
          vec3 skyThere = mix(uSkyHorizon, uSkyGround, smoothstep(0.0, -0.35, way.y) * step(way.y, 0.0)) + uSkySun * (pow(sunward, 6.0) * 0.34 + pow(sunward, 48.0) * 0.42) * (1.0 - uSkyNight * 0.8);
          float brink = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
          // seen from low down the last hundred metres are a few pixels high: far mist near the skyline goes over by the angle it is seen at
          float skyline = smoothstep(-0.2, -0.035, way.y) * smoothstep(60.0, 260.0, length(vWay));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, skyThere, max(1.0 - smoothstep(0.0, 0.14, brink), skyline) * uSkyOn);
        }`,
    });
    this.mist = new MistSheet(mat);
    this.fowMesh = this.mist.mesh;
    this.fowMesh.rotation.x = -Math.PI / 2;
    this.fowMesh.position.y = 0.45;
    this.fowMesh.renderOrder = 6;
    this.scene.add(this.fowMesh);
  }

  private setupComposer() {
    try {
      this.composer?.dispose();
      this.bloom?.dispose();
      this.composer = null;
      this.bloom = null;
      if (this.quality === "low") return;
      const el = this.renderer.domElement;
      const w = el.clientWidth || 800;
      const h = el.clientHeight || 600;
      const pr = this.renderer.getPixelRatio(), samples = DETAIL_RULES.msaaSamples[getDetailLevel()];
      // the composer's own target is what the scene is drawn into, so the canvas antialias flag never applied on this path: MSAA must be asked for here
      this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)), { type: THREE.HalfFloatType, samples }));
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      const glow = new GlowPass(new THREE.Vector2(w, h), 0.14, 0.28, 0.92), painterly = this.mapStyle === 'painterly';
      this.bloom = glow;glow.share=.5;
      glow.needsSwap = false;
      this.composer.addPass(glow);
      // Glow, grade, grain and the same display colour conversion as the direct renderer, in one pass straight to the screen.
      this.gradePass = new FinishPass(glow, painterly, painterly ? 0.012 : 0.025);
      this.composer.addPass(this.gradePass);
      this.composer.setSize(w, h);
    } catch {
      this.composer?.dispose();
      this.bloom?.dispose();
      this.composer = null;
      this.bloom = null;
    }
  }

  /** Fog of war and territory textures. The fog grid is read five times a second and uploaded only when a cell changed; the territory wash (with its
   * edge blur, limited to the cells that hold territory) once a second. Before this it ran in full every frame: 37 thousand cells on the standard map and
   * up to a million on the largest, plus two texture uploads. Also feeds the explored-ground draw lists. */
  /** Once a frame: let the ground, the river banks and the mist choose between chunk draws (frustum-culled, also in the sun's shadow pass) and one whole draw. */
  private updateGroundViews() {
    if (!this.exploredTerrain && !this.mist) return;
    this.camera.updateMatrixWorld(); this.groundViewProj.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse); this.groundFrustum.setFromProjectionMatrix(this.groundViewProj);
    if(bent())for(const q of this.groundFrustum.planes)q.constant=1e6; // beyond the rim everything is drawn lower than it is reckoned
    this.exploredTerrain?.updateView(this.groundFrustum); this.mist?.updateView(this.groundFrustum);
  }
  private syncFow(game: Game) {
    if (!this.fowTex) return;
    const src = game.vision, now = performance.now();
    const resized = src.length * 4 !== this.fowData.length;
    if (resized) this.resizeFow(Math.round(Math.sqrt(src.length))); // bigger worlds use a proportionally finer fog grid
    const fresh = resized || this.fowWorld !== game.world || (!this.exploredTerrain && !!this.terrain?.geometry?.index);
    if (!fresh && now - this.fowAt < 200) return;
    this.fowAt = now; this.fowWorld = game.world;
    const n = Math.round(Math.sqrt(src.length)), fow = this.fowData;
    let changed = fresh;
    const seconds = now / 1000;
    if (this.revealAt.length !== src.length) { this.revealAt = new Float32Array(src.length); fow.fill(0); }
    const reveal = this.revealAt;
    if (fresh) reveal.fill(-1e9); // a loaded or rebuilt world shows what is already known at once
    for (let i = 0; i < src.length; i++) {
      const v = src[i] === 2 ? 255 : src[i] === 1 ? 90 : 0, o = i * 4, cur = fow[o];
      if (!fresh && cur === v) continue;
      if (!fresh && cur === 0) reveal[i] = seconds; // first sight of this cell: trees there grow in (revealScale)
      // the mist lifts and settles over a few steps instead of flipping a whole cell at once
      const next = fresh ? v : cur < v ? Math.min(v, cur + 56) : Math.max(v, cur - 56);
      fow[o] = next; fow[o + 1] = next; fow[o + 2] = next; fow[o + 3] = 255; changed = true;
    }
    {const m = this.fowMesh?.material as THREE.ShaderMaterial | undefined; if (m?.uniforms?.uTexel) m.uniforms.uTexel.value = 1 / n;}
    if (changed) {
      this.fowTex.needsUpdate = true;
      // the edge of the world (shore and open sea, plus the decorative land band) is drawn only once some of the ground along the border has been explored; before that, nothing beyond the known map exists
      {const band = 4; let seen = false;
       for (let k = 0; k < band && !seen; k++) for (let j = 0; j < n; j++) { if (src[k * n + j] || src[(n - 1 - k) * n + j] || src[j * n + k] || src[j * n + n - 1 - k]) { seen = true; break; } }
       this.edgeSeen = seen; if (this.horizon) this.horizon.group.visible = seen; if (this.landContinuation) this.landContinuation.mesh.visible = seen;}
      if (this.terrain?.geometry?.index) this.learnGround(game, src, n);
      { let seenCells = 0; for (let i = 0; i < src.length; i++) if (src[i]) seenCells++; this.mist?.sync(src, n, seenCells); }
    } else {
      // another layer may have replaced an index (a new excavation): adopt it without waiting for new exploration
      if (this.exploredTerrain && this.terrain?.geometry?.index) this.exploredTerrain.sync(this.groundShown(game,src), n);
    }
    if (!fresh && now - this.fowTerrAt < 1000) return;
    this.fowTerrAt = now;
    const cols: [number, number, number][] = [];
    for (let t = 0; t < game.state.tribes.length; t++) {
      const raw = game.tribe(t)?.color || "#c4a060";
      // the in-world border is drawn in the colour that society can really make (rule 5)
      let hex = raw; try { hex = earnedHex(raw, "cloth", societyPaletteCached(game, t)); } catch { hex = raw; }
      const c = Number.parseInt(hex.replace("#", ""), 16);
      cols.push([(c >> 16) & 255, (c >> 8) & 255, c & 255]);
    }
    const terr = game.territory, a = this.terrData, strength = game.territoryStrength;
    let x0 = n, x1 = -1, y0 = n, y1 = -1;
    for (let i = 0; i < src.length; i++) {
      const o = i * 4, team = terr ? terr[i] : 255;
      if (src[i] === 0 || team === 255 || team === undefined) { a[o] = 0; a[o + 1] = 0; a[o + 2] = 0; a[o + 3] = 0; continue; }
      const c = team === 254 ? null : cols[team] || cols[0];
      a[o] = c ? c[0] : 196; a[o + 1] = c ? c[1] : 154; a[o + 2] = c ? c[2] : 92;
      a[o + 3] = (strength[i] || 0) > 0.12 ? 255 : 0; // owned or not: the only line drawn is the outer edge
      if (a[o + 3]) { const x = i % n, y = (i - x) / n; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    // Soften the territory edge: two 3x3 passes over the alpha channel turn grid stair-steps into a smooth contour. Only the box that holds territory
    // (plus the two cells the blur can spread) is processed.
    if (x1 >= 0) {
      x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(n - 1, x1 + 2); y1 = Math.min(n - 1, y1 + 2);
      const t = this.terrBlur && this.terrBlur.length === n * n ? this.terrBlur : (this.terrBlur = new Uint8Array(n * n));
      for (let pass = 0; pass < 2; pass++) {
        for (let y = y0; y <= y1; y++) { const ya = Math.max(0, y - 1), yb = Math.min(n - 1, y + 1); for (let x = x0; x <= x1; x++) { const xa = Math.max(0, x - 1), xb = Math.min(n - 1, x + 1); let sum = 0; for (let yy = ya; yy <= yb; yy++) { const r = yy * n; for (let xx = xa; xx <= xb; xx++) sum += a[(r + xx) * 4 + 3]; } t[y * n + x] = Math.round(sum / ((xb - xa + 1) * (yb - ya + 1))); } }
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * n + x; a[i * 4 + 3] = t[i]; if (a[i * 4 + 3] > 0 && a[i * 4] + a[i * 4 + 1] + a[i * 4 + 2] === 0) { a[i * 4] = 196; a[i * 4 + 1] = 154; a[i * 4 + 2] = 92; } }
      }
    }
    if (this.terrTex) this.terrTex.needsUpdate = true;
  }

  private syncRain(game: Game, dt: number) {
    if (!this.rain || !this.rainGeo) return;
    const sn = game.seasonMix();
    const mountain=game.height(this.look.x,this.look.z)>8;
    const flake=(game.state.worldOptions?.region??game.world.mapgen?.preset)!=='desert'&&(snowing(game)||mountain&&sn.winter>.5&&game.state.weather==="rain");
    const wet =
      game.state.weather === "rain" ||
      game.state.weather === "storm" ||
      game.state.weather === "flood";
    this.rain.visible = wet;
    this.rainGeo.setDrawRange(0,this.quality==="low"?96:this.rainPos.length/3);
    if (!wet) return;
    const n = this.rainPos.length / 3;
    const look = this.look;
    const heavy = flake ? 7 : game.state.weather === "storm" ? 28 : 16;
    const mat = this.rain.material as THREE.PointsMaterial;
    mat.color.set(flake ? "#eef4fa" : "#c5d4e4");
    mat.size = flake ? 0.22 : 0.11;
    mat.opacity = flake ? 0.7 : game.state.weather === "storm" ? 0.55 : 0.38;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      let x = this.rainPos[o];
      let y = this.rainPos[o + 1];
      let z = this.rainPos[o + 2];
      if (x === 0 && y === 0 && z === 0) {
        x = look.x + (Math.random() - 0.5) * 42;
        y = look.y + 6 + Math.random() * 14;
        z = look.z + (Math.random() - 0.5) * 42;
      }
      y -= heavy * dt;
      x += dt * (flake ? 1.4 : game.state.weather === "storm" ? -3 : -1.2);
      if (y < look.y - 0.2) {
        x = look.x + (Math.random() - 0.5) * 42;
        y = look.y + 8 + Math.random() * 12;
        z = look.z + (Math.random() - 0.5) * 42;
      }
      this.rainPos[o] = x;
      this.rainPos[o + 1] = y;
      this.rainPos[o + 2] = z;
    }
    const attr = this.rainGeo.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  /** Ground colours (exploredGround.ts): ground is painted before it is drawn; the season repaints explored ground a slice at a time. */
  private knownGround: ExploredGround | null = null;
  private groundSeason: SeasonLook | null = null;
  private groundJob: {season:SeasonLook;ground:SpanWalk;block:number;budget:number}|null = null;
  private groundPainter(season:SeasonLook){const painter=this.painterGround!,out=this.terrain.geometry.getAttribute('color').array as Float32Array;return (from:number,to:number)=>{painter.paint(out,season,from,to);const l=this.awayLook;if(l)strangeGround(out,this.terrain.geometry.getAttribute('position').array as Float32Array,from,to,l.low,l.high);};}
  /** Newly explored land: paint its ground, then hand it to the graphics card, and send for its river banks. */
  private allSeen=new Uint8Array(0);
  /** On another world the bare ground is drawn to the rim, dark where nobody has been: a ball has no ragged edge. */
  private groundShown(game:Game,vision:ArrayLike<number>):ArrayLike<number>{if(!game.state.away)return vision;if(this.allSeen.length!==vision.length)this.allSeen=new Uint8Array(vision.length).fill(1);return this.allSeen;}
  private learnGround(game:Game,seen:ArrayLike<number>,fog:number){
    const vision=this.groundShown(game,seen);
    const width=game.world.segs+1;
    if(!this.knownGround||this.knownGround.width!==width||this.knownGround.size!==game.world.size){this.knownGround=new ExploredGround(width,game.world.size);this.groundSeason=null;this.groundJob=null;}
    const ground=this.knownGround,explored=ground.explored,restarts=ground.restarts,added=ground.extend(vision,fog);
    if(added.length&&this.painterGround)new SpanWalk(joinSpans(added)).step(Infinity,this.groundPainter(this.groundJob?.season??(this.groundSeason??={...game.seasonMix()})));
    (this.exploredTerrain??=new ExploredPool(this.terrain,game.world.size)).sync(vision,fog);
    if(ground.restarts!==restarts)this.bankLayer?.forget();
    if(added.length||ground.restarts!==restarts){const light=this.terrainSurface?.lightmap;light?.setKnown(ground.mask(light.res,GROUND_PAINT_RULES.marginCells));}
    if(ground.explored!==explored||ground.restarts!==restarts)this.bankLayer?.reach((a,b,c,d)=>ground.ring(a,b,c,d));
  }
  private paintGround(game: Game) {
    this.bankLayer?.step(this.look.x,this.look.z);
    const known=this.knownGround;if(!this.painterGround||!known)return;
    if(this.lastSnow<0&&this.groundSeason){ // an explicit repaint: everything known, now
      this.groundJob=null;this.groundSeason={...game.seasonMix()};new SpanWalk(joinSpans(known.spans)).step(Infinity,this.groundPainter(this.groundSeason));
      this.exploredTerrain?.recolor();for(let i=0;i<(this.bankLayer?.blockCount??0);i++)this.bankLayer!.repaint(i);
    }
    const job=this.groundJob;if(!job)return;
    if(job.block<0){if(job.ground.step(job.budget,this.groundPainter(job.season))){job.block=0;this.exploredTerrain?.recolor();}return;}
    const banks=this.bankLayer,last=banks?.blockCount??0;for(let left=job.budget*2;job.block<last&&left>0;job.block++)left-=banks!.repaint(job.block);
    if(job.block>=last){this.groundSeason=job.season;this.groundJob=null;}
  }
  private paintSeason(game: Game, dt: number) {
    this.paintGround(game);
    this.seasonAcc += dt;
    if (this.seasonAcc < 1 && this.lastSnow >= 0) return;
    this.seasonAcc = 0;
    const sn = game.seasonMix();
    this.lastSnow = sn.snow;
    {const wx=game.state.weather,rainy=wx==='rain'||wx==='storm'||wx==='flood'?1:wx==='mist'?.5:0;setBuildingWeather({wet:Math.min(1,rainy*.85+sn.spring*.25+sn.autumn*.2),sun:Math.max(0,sn.summer*.9+sn.spring*.35-rainy*.5),moss:Math.min(1,.25+sn.spring*.45+sn.autumn*.4+sn.winter*.25)});}
    this.carvedSnow = this.styleId==='village'||this.renderStyle==='carved'?sn.snow:0;this.carvedLayer?.setSnow(this.carvedSnow);carvedSnowUniform.value=this.carvedSnow<.02?0:this.carvedSnow;
    if(this.terrainSurface)this.terrainSurface.snow.value=sn.snow;
    const geo = this.terrain.geometry as THREE.BufferGeometry;
    const colAttr = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    const pos = geo.attributes.position;
    const biome = this.terrainBiome;
    const region = this.terrainRegion;
    if (!colAttr || !biome) return;
    const arr = colAttr.array as Float32Array;
    const c = _c;
    if(this.painterGround){
      if(!this.groundJob&&this.knownGround&&seasonMoved(this.groundSeason,sn))this.groundJob={season:{...sn},ground:new SpanWalk(joinSpans(this.knownGround.spans)),block:-1,budget:Math.max(GROUND_PAINT_RULES.leastVertices,Math.ceil(this.knownGround.count/GROUND_PAINT_RULES.frames))};
    } else {
    const snowSeason=(game.state.worldOptions?.region??game.world.mapgen?.preset)==='desert'?0:sn.winter;
    for (let i = 0; i < pos.count; i++) {
      const h = pos.getY(i);
      const b = biome[i];
      const n = (Math.sin(pos.getX(i) * 0.21) + Math.cos(pos.getZ(i) * 0.17)) * 0.08;
      if (b === 0) c.set("#cbb892");
      else if (b === 1) c.set("#c8b89a");
      else if (b === 5) c.set("#b8b4ac");
      else if (b === 6) c.set("#c4a070");
      else if (b === 7) c.set("#c8c4bc");
      else if (b === 4) {
        c.setRGB(
          0.55 * sn.spring + 0.52 * sn.summer + 0.5 * sn.autumn + 0.48 * sn.winter,
          0.48 * sn.spring + 0.46 * sn.summer + 0.38 * sn.autumn + 0.42 * sn.winter,
          0.28 * sn.spring + 0.26 * sn.summer + 0.2 * sn.autumn + 0.32 * sn.winter,
        );
      } else if (b === 8) {
        c.setRGB(
          0.28 * sn.spring + 0.24 * sn.summer + 0.36 * sn.autumn + 0.28 * sn.winter,
          0.44 * sn.spring + 0.39 * sn.summer + 0.33 * sn.autumn + 0.34 * sn.winter,
          0.2 * sn.spring + 0.16 * sn.summer + 0.16 * sn.autumn + 0.25 * sn.winter,
        );
      } else {
        const gR = 0.42 * sn.spring + 0.36 * sn.summer + 0.48 * sn.autumn + 0.4 * sn.winter;
        const gG = 0.72 * sn.spring + 0.62 * sn.summer + 0.38 * sn.autumn + 0.44 * sn.winter;
        const gB = 0.32 * sn.spring + 0.26 * sn.summer + 0.16 * sn.autumn + 0.32 * sn.winter;
        if (b === 3) {
          c.setRGB(gR * 0.92, gG * 1.08, gB * 0.9);
        } else c.setRGB(gR, gG, gB);
      }
      const rk = region ? region[i] : 255;
      if (rk === 0) {
        c.r = c.r * 0.88 + 0.46 * 0.12;
        c.g = c.g * 0.78 + 0.42 * 0.22;
        c.b = c.b * 0.82 + 0.38 * 0.18;
      } else if (rk === 1) {
        c.r = c.r * 0.9;
        c.g = Math.min(1, c.g * 1.12 + 0.04);
        c.b = Math.min(1, c.b * 1.06 + 0.02);
      } else if (rk === 2) {
        c.r = c.r * 0.86;
        c.g = c.g * 0.92;
        c.b = c.b * 0.8;
      } else if (rk === 3) {
        c.r = Math.min(1, c.r * 0.9 + 0.18);
        c.g = c.g * 0.82 + 0.08;
        c.b = c.b * 0.7;
      }
      c.r = Math.min(1, c.r + n);
      c.g = Math.min(1, c.g + n * 0.6);
      // Exposed rock follows real slope; warm layered cliffs and pale ridges share
      // continuous provinces. Snow remains the final seasonal layer.
      const artOffset=i*5,art=this.terrainLandscape;
      if (art.length && b!==0 && b!==1 && b!==6) {
        const blend=art[artOffset]*LANDSCAPE_ART_RULES.rockBlend;
        c.r+=(art[artOffset+1]-c.r)*blend;
        c.g+=(art[artOffset+2]-c.g)*blend;
        c.b+=(art[artOffset+3]-c.b)*blend;
        c.multiplyScalar(art[artOffset+4]);
      }
      const snowH = Math.max(0, Math.min(1, (h - 3.2) / 12));
      let cover = Math.max(
        0,
        Math.min(1, sn.snow * (0.35 + snowH * 0.75) + (b === 7 || b === 5 ? snowSeason * 0.25 : 0)),
      );
      if (rk === 0) cover = Math.min(1, cover + snowSeason * 0.12);
      if (rk === 1) cover *= 0.72;
      if (cover > 0.02) {
        c.r = c.r + (0.93 - c.r) * cover;
        c.g = c.g + (0.95 - c.g) * cover;
        c.b = c.b + (0.97 - c.b) * cover;
      }
      const o = i * 3;
      arr[o] = c.r;
      arr[o + 1] = c.g;
      arr[o + 2] = c.b;
    }
    // Blend neighbouring palette samples; fog remains a separate continuous overlay.
    // Reuse one buffer so the low-memory renderer creates no per-frame allocations.
    if(this.terrainBlend.length!==arr.length)this.terrainBlend=new Float32Array(arr.length);
    const segments=(geo as THREE.PlaneGeometry).parameters.widthSegments;
    const width=segments+1;
    for(let pass=0;pass<2;pass++){
      this.terrainBlend.set(arr);
      for(let i=0;i<pos.count;i++){
        const ix=i%width,iz=Math.floor(i/width),o=i*3;
        for(let channel=0;channel<3;channel++){
          let sum=this.terrainBlend[o+channel]*4,count=4;
          if(ix>0){sum+=this.terrainBlend[o-3+channel];count++;}
          if(ix<segments){sum+=this.terrainBlend[o+3+channel];count++;}
          if(iz>0){sum+=this.terrainBlend[o-width*3+channel];count++;}
          if(iz<segments){sum+=this.terrainBlend[o+width*3+channel];count++;}
          arr[o+channel]=sum/count;
        }
      }
    }
    }
    if(!this.painterGround){this.exploredTerrain?.recolor();if(this.terrainSurface?.bankColors)this.terrainSurface.bankColors.needsUpdate=true;}

    if (this.grass?.instanceColor) {
      const n = this.grass.count;
      this.grass.visible = this.quality !== "low" && sn.snow < 0.72;
      for (let i = 0; i < n; i++) {
        c.setHSL(
          0.3 * sn.spring + 0.28 * sn.summer + 0.09 * sn.autumn + 0.16 * sn.winter,
          0.62 * sn.spring + 0.5 * sn.summer + 0.55 * sn.autumn + 0.18 * sn.winter,
          0.38 * sn.spring + 0.36 * sn.summer + 0.4 * sn.autumn + 0.5 * sn.winter + (i % 5) * 0.02,
        );
        const gk = this.grassRegion ? this.grassRegion[i] : 255;
        if (gk === 0) {
          c.r = Math.min(1, c.r + 0.08);
          c.g = c.g * 0.82;
          c.b = c.b * 0.85;
        } else if (gk === 1) {
          c.g = Math.min(1, c.g + 0.1);
          c.b = Math.min(1, c.b + 0.03);
        } else if (gk === 2) {
          c.r = c.r * 0.88;
          c.g = c.g * 0.9;
        } else if (gk === 3) {
          c.r = Math.min(1, c.r + 0.14);
          c.g = c.g * 0.85;
        }
        if (sn.snow > 0.4) {
          const k = Math.min(1, sn.snow);
          c.r += (0.92 - c.r) * k;
          c.g += (0.94 - c.g) * k;
          c.b += (0.96 - c.b) * k;
        }
        this.grass.setColorAt(i, c);
      }
      this.grass.instanceColor.needsUpdate = true;
    }

    if (this.bushes) {
      const bm = this.bushes.material as THREE.MeshStandardMaterial;
      bm.color.setHSL(
        0.28 * sn.spring + 0.32 * sn.summer + 0.06 * sn.autumn + 0.2 * sn.winter,
        0.45,
        0.38 + sn.spring * 0.08,
      );
    }

    const waterMat = this.water?.material as THREE.ShaderMaterial | undefined;
    if(this.mapStyle==='painterly'){
      const shallow=_c.set('#62b9ae').lerp(new THREE.Color('#6cc1b3'),sn.spring).lerp(new THREE.Color('#68aea4'),sn.autumn).lerp(new THREE.Color('#a3c0c4'),Math.min(1,sn.winter*1.2)).clone();
      const deep=_c.set('#1a5a7a').lerp(new THREE.Color('#1c6482'),sn.spring).lerp(new THREE.Color('#1d5470'),sn.autumn).lerp(new THREE.Color('#33505f'),Math.min(1,sn.winter*1.2)).clone();
      for(const material of this.waterMaterials){const u=(material as THREE.ShaderMaterial).uniforms;if(u?.uColor){(u.uColor.value as THREE.Color).copy(shallow);(u.uDeep.value as THREE.Color).copy(deep);}}
    }else if (waterMat?.uniforms?.uColor) {
      (waterMat.uniforms.uColor.value as THREE.Color).set(sn.winter > 0.5 ? "#8baeb9" : "#53b5b8");
      (waterMat.uniforms.uDeep.value as THREE.Color).set(sn.winter > 0.5 ? "#2a4450" : "#123d61");
    }
  }

  private disposeWorld() {
    this.foundations?.dispose();this.foundations=null;setGroundPlanProvider(null);this.contactMap?.dispose();this.contactMap=null;this.routeField?.dispose();this.routeField=null;if(this.waystations){this.scene.remove(this.waystations.group);this.waystations.dispose();this.waystations=null;}
    this.penFences?.dispose();this.penFences=null;this.hens?.dispose();this.hens=null;this.jars?.dispose();this.jars=null;
    this.wornGarments?.dispose();this.wornGarments=null;
    this.wornArmor?.dispose();this.wornArmor=null;
    this.people?.dispose();this.people=null;this.haul?.dispose();this.haul=null;this.walkerHands?.dispose();this.walkerHands=null;
    this.walkerContacts?.dispose();this.walkerContacts=null;
    this.animals?.dispose();this.animals=null;this.fishAdapter?.dispose();this.fishAdapter=null;
    this.siegeRamLayer?.dispose();this.siegeRamLayer=null;this.siegeEngines?.dispose();this.siegeEngines=null;this.volcanoLayer?.dispose();this.volcanoLayer=null;this.gunLayer?.dispose();this.gunLayer=null;this.airLayer?.dispose();this.airLayer=null;
    this.housingPackets?.dispose();this.housingPackets=null;
    this.bridgePiers?.dispose();this.bridgePiers=null;this.bridgeFall?.dispose();this.bridgeFall=null;this.forcesScene?.dispose();this.forcesScene=null;
    this.draftCarts?.dispose();this.draftCarts=null;
    this.tradeVisuals?.dispose();this.tradeVisuals=null;
    this.methodRecordMarkers?.dispose();this.methodRecordMarkers=null;
    this.groundItems?.dispose();this.groundItems=null;
    this.workCues?.dispose();this.workCues=null;
    this.waterVessels?.dispose();this.waterVessels=null;
    this.baskets?.dispose();this.baskets=null;
    this.fibreWork?.dispose();this.fibreWork=null;
    this.wildPlantLayer?.dispose();this.wildPlantLayer=null;this.plotLayer?.dispose();this.plotLayer=null;this.moorings?.dispose();this.moorings=null;this.streets?.dispose();this.streets=null;this.fireLayer?.dispose();this.fireLayer=null;
    this.landContinuation?.dispose();this.landContinuation=null;this.horizon?.dispose();this.horizon=null;this.horizonGame=null;
    this.knownGround=null;this.groundJob=null;this.bankLayer?.dispose();this.bankLayer=null;this.exploredTerrain?.dispose();this.exploredTerrain=null;
    this.excavationLayer?.dispose();this.excavationLayer=null;
    this.hullFleet?.dispose();this.hullFleet=null;this.harbourParts?.dispose();this.harbourParts=null;this.seaFight?.dispose();this.seaFight=null;
    this.sailRigs?.dispose();this.sailRigs=null;
    this.boatOars?.dispose();this.boatOars=null;
    this.towerPlatforms?.dispose();this.towerPlatforms=null;
    this.contourFields?.dispose();this.contourFields=null;this.fieldSnapMarks?.dispose();this.fieldSnapMarks=null;this.fieldDrape?.dispose();this.fieldDrape=null;this.growHint?.way.dispose();this.growHint?.to.dispose();this.growHint=null;this.irrigationLayer?.dispose();this.irrigationLayer=null;this.roadLayer?.dispose();this.roadLayer=null;this.ways?.dispose();this.ways=null;
    this.biomeScene?.dispose();this.biomeScene=null;
    this.dockPosts=this.megaliths=null;
    this.drawnBoats.length=this.riverboatOwners.length=0;
    this.wildlifeOwners.clear();this.packHorseOwners=[];this.domesticHorseOwners=[];this.packCattleOwners=[];this.domesticCattleOwners=[];this.woodenArdOwners=[];
    if(!this.lost)this.woodenArds?.dispose();
    if(!this.lost){for(const mesh of [this.wildHorses,this.domesticHorses,this.packHorses])mesh?.dispose();if(this.wildHorses)(this.wildHorses.material as THREE.Material).dispose();}
    if(!this.lost){for(const mesh of [this.wildCattle,this.domesticCattle,this.packCattle])mesh?.dispose();if(this.wildCattle)(this.wildCattle.material as THREE.Material).dispose();}
    if(this.wildSheep&&!this.lost)(this.wildSheep.material as THREE.Material).dispose();
    this.terrainSurface?.dispose();this.terrainSurface=null;this.localWater=null;
    for(const material of this.waterMaterials)material.dispose();this.waterMaterials=[];
    this.campVisual?.dispose();this.campVisual=null;
    const keep = new Set([
      this.ghost,
      this.arrows,
      this.huntingStones,
      this.smoke,
      ...this.gunSmoke.meshes,...this.battleDust.meshes,
      this.floaters,
      this.rings,
      this.healthBars.mesh,
      this.resourceRing,
      this.buildingSelection,
      this.trailMesh,
      this.workRings,
      this.hemi,
      this.sun,
      this.sun.target,
      this.fill,
      this.hearth,
      this.sky,
      this.sunDisc,
      this.sunGlow,
      this.bounce,
      this.bounce.target,
    ]);
    for (const L of this.torchLights) keep.add(L);
    for (const r of this.godrays) keep.add(r);
    if (this.fowMesh) keep.add(this.fowMesh);
    if (this.rain) keep.add(this.rain);
    const toRemove: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (o === this.scene || keep.has(o) || keep.has(o.parent as THREE.Object3D)) return;
      if (
        o.parent === this.scene &&
        o !== this.hemi &&
        o !== this.sun &&
        o !== this.fill &&
        o !== this.sun.target
      ) {
        toRemove.push(o);
      }
    });
    for (const o of toRemove) {
      this.scene.remove(o);
      if (this.lost) continue;
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    }
    this.wildSheep=null;this.domesticSheep=null;
    this.wildHorses=null;this.domesticHorses=null;this.packHorses=null;this.woodenArds=null;
    this.wildCattle=null;this.domesticCattle=null;this.packCattle=null;
    if(this.linePreview){(this.linePreview.material as THREE.Material).dispose();this.linePreview=null;}
    if(this.eraDetails){(this.eraDetails.material as THREE.Material).dispose();this.eraDetails=null;}
    this.villageStyles.clear();this.mourning.clear();
    if(this.fieldSurface){this.fieldSurface.dispose();this.fieldSurface=null;}
    for(const [type, meshes] of this.bldMeshes){
      if((type === "farm"||terrainLaidWorkplace(type)||hasBuildingCraftsmanship(type)) && meshes.extra) (meshes.extra.material as THREE.Material).dispose();
      if(hasBuildingCraftsmanship(type))for(const mesh of[meshes.timber,meshes.roof,meshes.extra])mesh?.customDepthMaterial?.dispose();
      (meshes.timber.material as THREE.Material).dispose();
      (meshes.roof.material as THREE.Material).dispose();
    }
    if(this.lawnGlow){const glow=this.lawnGlow.material as THREE.MeshBasicMaterial;glow.map?.dispose();glow.dispose();this.lawnGlow=undefined;}
    this.carvedLayer?.dispose();this.carvedLayer=null;this.fallenArms?.dispose();this.fallenArms=null;this.wonderLayer?.dispose();this.wonderLayer=null;this.engineLayer?.dispose();this.engineLayer=null;this.linerLayer?.dispose();this.linerLayer=null;this.lorryLayer?.dispose();this.lorryLayer=null;this.trainLayer?.dispose();this.trainLayer=null;this.wreckFires?.dispose();this.wreckFires=null;this.standards?.dispose();this.standards=null;this.ruinLayer?.dispose();this.ruinLayer=null;this.carvedOwners.clear();
    this.bldMeshes.clear();this.buildingInstances.clear();
    this.unitMeshes.clear();this.unitInstanceOwners.clear();
    this.haulageMeshes.clear();
    this.canoePaddles=null;this.riverboats=null;
    for(const mesh of this.cargoMeshes.values())(mesh.material as THREE.Material).dispose();
    this.cargoMeshes.clear();
    if(this.farmToolMesh){(this.farmToolMesh.material as THREE.Material).dispose();this.farmToolMesh=null;}
  }

  dispose() {
    this.borders?.dispose();
    if (this.disposed) return;
    this.disposed = true;
    const el = this.renderer.domElement;
    el.removeEventListener("webglcontextlost", this.onGlLost);
    el.removeEventListener("webglcontextrestored", this.onGlRestored);
    this.disposeWorld();
    this.warmth?.dispose();
    this.renderer.setAnimationLoop(null);
    try {
      this.composer?.dispose();
    } catch {
      /* context already gone */
    }
    this.composer = null;
    this.bloom = null;
    try {
      this.renderer.dispose();
    } catch {
      /* already torn down */
    }
    this.buildingSelection.geometry.dispose();this.buildingSelection.material.dispose();
    this.smokeTexture.dispose();this.gunSmoke.dispose();this.battleDust.dispose();
    (this.smoke.material as THREE.PointsMaterial).dispose();
    this.smokeGeo.dispose();
    disposeBuildingSurfaceTextures(Object.values(this.mats));
    for (const k of Object.values(this.mats)) k.dispose();
  }
}

/** Ring scale for a selected wild animal: big grazers get a wider circle than goats and birds. */
export function critterRingRadius(species:string,scale=1){const base=species==='cattle'||species==='ox'||species==='horse'||species==='camel'?1.7:species==='deer'||species==='donkey'||species==='boar'||species==='pig'||species==='wolf'?1.25:species==='bird'?.6:1;return base*Math.max(.5,Math.min(2,Number.isFinite(scale)?scale:1));}
