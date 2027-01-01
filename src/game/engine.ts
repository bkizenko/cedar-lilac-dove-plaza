import {oneIsEnough} from './borrowedHands';
import {shipOf} from './walkDeck';
import {beginTownMove,townMoveIssue} from './townMove';
import {canRob} from './nightRaid';
import {spyReport,spyWords} from './spies';
import {PAY_OFF,raidOdds} from './payOff';
import {takesTorch} from './forces/fire';
import {gunNear,gunOf} from './guns';
import {AIRCRAFT,airOrder,craftOf,pickedCraft,type Craft} from './air';
import {isPacked,wholeCompanies} from './company/pack';
import {chosenShips,sendAboard,shipsAttack,shipsBatter} from './sea/orders';
import type {UnitType} from './types';
import {goReady} from './battle';
import {layDrawnRoad,planDrawnRoad,roadsPossible,DRAWN_ROAD,type DrawnRoad} from './drawnRoad';
import {reservedPlot} from './plots';
import {wallPieces} from './wallCurve';
import {aroundCells,lineBrush,newAround,type AroundEdit} from './wallAround';
import {WALL_TYPES,insideLoop,naturalBarrier} from './wallRing';
import {corridorGap,routeCorridors} from './routeWear';
import {takeUpRoad} from './forces/roadCrews';
import {DRAWN_WALL,placeGateInWall,wallGateSpot,wallPreview,drawnWallText,isDrawnWall,layDrawnWall,layWallWorks,planDrawnWall,type DrawnWall,type WallShape,type WallVerdicts} from './drawnWall';
import {buildingEraIssue} from './methodGates';
import {hallOfTown} from './townWar';
import {updateTerrain} from './updateTerrain';
import {simulationSpeed} from './simulationSpeed';
import {firstPersonGameWorld} from './firstPersonBridgeWorld';
import {boxRaiderIds} from './raiderSelection';
import {boxPlayerCombatants,playerCombatant,sameKindOnScreen} from './playerCombatSelection';
import {activeRaider} from './defense';
import {scopeIdle,scopePeople} from '../ui/hearth/settlementScope';
import {sendLocalGameReport} from './liveGameReport';
import {expandCheckpoint,nextFrontierSize,shrinkLabCheckpoint} from './frontier';
import {boxDragIntent} from './boxCapture';
import {enableWildCraft} from './wildCraft';
import {loadProgress,yieldToPaint} from './loadProgress';
import {runSliced,sliceDiagnostics,macrotask} from './runSliced';
import {stockSnapshot,stockSpent,undoPlacement,undoIssue,type PlacementUndo} from '../ui/commandUndo';
import {draftCartChoices} from './draftCart';
import {ProductionDeliveryChannel,type ProductionDelivery} from './productionDelivery';
import {storedVillageCandidates,chooseStoredVillage,type StoredVillageCandidate} from './simulationLifecycle';
import {SimulationCheckpointSaver} from './simulationCheckpointSave';
import type {AuthoritativeCheckpoint} from './simulationCheckpoint';
import {parseStoredSave,serializeStoredSave} from './storageCodec';
import {applyEngineReadQuery,isEngineReadQuery,ENGINE_READ_MODEL_RULES,type EngineReadQuery,type EngineReadReply,type EngineReadReplyFor} from './engineReadModels';
import {SimulationWorkerHost} from './simulationWorkerHost';
import {applyEngineCommand,type EngineDispatchCommand,type EngineDispatchResult,type EngineSelection} from './engineDispatch';
import {commissionWaterEngineering,previewWaterEngineering,type WaterEngineeringKind,type WaterEngineeringPoint} from './waterEngineering';
import {queueConstruction} from "./constructionQueue";
import {turnableBuilding,orientableBuilding} from "./footprints";
import {placementFootprint,validSizeTier,tiersOf,type SizeTierId} from "./buildingTraits";
import {planFieldArea,fieldRefusalSummary,placeFieldArea,type FieldAreaPlan} from './fieldArea';
import {snapFieldRect,snapFieldPoint,type SnapResult} from './fieldSnap';
import {fertilityPreview} from './fertilityPreview';
import {planPaintedFields,placePaintedFields,paintStroke,brushCells,clampBrush,paintRefusalSummary,FIELD_PAINT_RULES,type PaintCache,rectCells,plantedCells,type PaintPlan} from './fieldPaint';
import {FIELD_SHAPE_RULES} from './fieldShape';
import {advanceTide} from './tides';
import {weatherWaterLevel} from './hydrology';
import {seaSurfaceY} from './localWater';
import {surveyReachFish,waterReachAt} from './waterReach';
import { compactGrainWorkplace } from './cerealRules';
import {isWorkplaceTarget,orderWorkAtBuilding} from './workAtBuilding';
import {campBuildingIssue} from './stoneStages';
import {beginHousingUpgrade,beginHomeUse,setHousingPaused,housingAdoptionIssue} from './housing';
import {AutosaveController} from './autosave';
import {fibreWorkshopPlacementLevel} from '../scene/fibreWorkshop';
import {clickCompany} from './company/pick';
import {advanceFrameSimulation,FramePacer} from './frameSimulation';
import {restBeat} from './restClock';
import {clearYaw} from './clearView';
import {isDependent} from './settlement';
import {Glide} from '../scene/glide';
import {WorldAway,type FromWorld} from './worldAway';
import {towerBuildConfiguration} from './towerPlatforms';
import {rememberRenderStyle,type RenderStyle} from './graphics';
import type {DrawDistance} from './drawDistance';
import {isFieldPage} from './fieldStore';
import {GraphicsSettings,loadChoices,type Effective,type GraphicsChoice,type DrawChoice,type TreeChoice,type Knob} from './graphicsSettings';
import {rememberDetailLevel,type DetailLevel} from './detailLevel';
import {gateFacing as normalizeGateFacing,rotateGateFacing,snapGate,suggestGateSnap,placeFacingGate,type GateFacing} from './gateGeometry';
import {RuntimeProfile,RUNTIME_PROFILE_RULES} from './runtimeProfile';
import {projectedTreeInBox} from './treeDesignation';
import {orderGatherTargets} from './treeDesignation';
import {animalsWhere,boxAnimalIntent,selectAnimalGroup,addAnimalsToSelection,clickAnimal} from './animalSelection';
import type {WorldRequest} from './worldOptions';
import {linearStructure,joinedConstructionLine,placeConstructionLine} from './linearConstruction';
import {buildingCost} from './construction';
import {penPlacementSummary} from './penPasture';
import {dragPlot,plotDragIntent,scalablePlot,maximumPlotAxisMultiple,fieldSeedIssue,type PlotSize} from './plots';
import {bridgeHeight,type BridgeSpan} from './transport';
import {millSnap} from './autoWatermill';
import {millWorkRate,MILL_RULES} from './millPower';
import {bridgeQuote,planTeamBridge,settleDrawnBridge} from './bridgeSpans';
import {footingSkip,setFootingSkip} from './forces/foundations';
import { calendar } from "./settlement";
import { cultivationIssue } from "./cultivation";
import {groundReport,plotNear} from "./foragers/plots";
import { encodeGame, openGame,checkOpenable,gameSnapshot,validateGameSave,validateGameSnapshotForWriteRepairing } from "./persistence";
import { KeyboardCommands } from "./keyboard";
import { saveStorage } from "./saveStore";
import {isolatedProfile} from './saveStore';
import {archiveWorld,openSavedWorld,savedWorlds} from "./savedWorlds";
import {coreStartOptions,defaultStartOptions,newWorldArgs} from './startOptions';
import {land,townsOf,report,resume as resumeTown,takeReport,worldRequest,worldSeed} from "./eras/solar/world";
import { BUILD_ORDER, BUILDINGS, TILE, SAVE_KEY } from "./constants";
import { buildingHoverText } from "./buildingHoverText";
import { fireHoverText } from "./fireView";
import { firebreakIssue, queueFirebreak } from "./forces/fire";
import { orderWaterChain, clearForBreak } from "./forces/fireStrategy";
import {slopeClassOf} from "./slopeTiers";
import {turnedFootprint} from "./footprints";
import { Game } from "./sim";
import { GameAudio } from "./audio";
import type { FightDetail } from "./fightSounds";
import { probeWorld } from "./audioProbe";
import { seeFight } from "../scene/blows";
import { drainWorkImpacts } from "../scene/characterAnim";
import { updateRestoreIssue, decideRestore, beginRestoreAttempt, clearRestoreAttempt, finishRestoredBoot, quarantineSlots, restoreKeptSlots, MAX_RESTORE_CHARS, type KeyStore } from "./bootRestore";
import { labSaveKey, saveGame, loadRaw, loadBootVillage, hasSave, saveSlotChars, protectGame, exportGame, saveTestLabGame, loadTestLabGame } from "./save";
import type { BldType, Building, HudSnapshot } from "./types";
import { WorldView } from "@/scene/world";
import { bindMapPinch, cameraFrameSeconds, cameraOwnsWheel, mapKeyMotion, wheelZoomFactor } from "./cameraInput";
import {beginMeeting,meetableIssue,questHudLine} from "./firstPersonInteract";
import {WalkMode} from "./walkMode";
import {trainHeard as railsHeard} from './trainSound';
import {planeHeard} from './planeSound';
import {lorryHeard} from './lorrySound';
import type {CompanyOrder} from "./fighterHands";
import {windOf} from "./running";
import {newPossession,chooseVillager,liveUnit,followOrder,followSent,taskGiven,takeOver,eyeTowardUnit,handBack,isArmed,meleeTarget,heldLabel,crosshairVerb,type Possession} from "./firstPersonActions";
import {FIRST_PERSON_RULES,FIRST_PERSON_PREF_KEY,parseFirstPersonPrefs,newMode as newFirstPerson,enter as enterFirstPersonMode,exit as exitFirstPersonMode,stepBody as stepFirstPersonBody,eyePose as firstPersonEye,lookDelta as firstPersonLook,forwardOf as firstPersonForward,walkingDrawLevel,type FirstPersonWorld,type FirstPersonMode} from "./firstPerson";

export type VillageSaveResult={saved:boolean;message:string;serialized?:string};
export type VillageImportResult={applied:boolean;saved:boolean;message:string};

type PreparedVillage={game:Game;host:SimulationWorkerHost|null};
type LifecycleToken={sequence:number;game:Game;host:SimulationWorkerHost|null;epoch:number};

type HudFn = (s: HudSnapshot) => void;

/** A queued animation frame can predate expensive synchronous world setup.
 * Never let that stale timestamp create simulation debt or reverse timers. */
export function frameDeltaSeconds(timestamp:number,last:number):number {
  if(!Number.isFinite(timestamp)||!Number.isFinite(last))return 0;
  return last ? Math.max(0,Math.min((timestamp-last)/1000,0.1)) : 0.016;
}

/** A fresh profile boots into the same world generation Menu > New world makes (the tour found gen 18 with its camp anchor off the band). */
export const FIRST_BOOT_GENERATION=21 as const;
/** The very first world is the whole game too: until 29 Dec it was the classic one, which ends with the Renaissance. */
export const firstWorld=()=>{const w=newWorldArgs(coreStartOptions(defaultStartOptions('new')));return{...w,request:{...w.request,difficulty:'normal' as const,outerIslesVersion:1 as const,ownShoresVersion:1 as const}};};
/** Plain localStorage for the tiny boot marker; an inert store when storage is unavailable. */
const browserMarkStore=():KeyStore=>{try{if(typeof localStorage!=="undefined")return localStorage;}catch{/* blocked */}return{getItem:()=>null,setItem:()=>{}};};
// Cosmetic identity is already persistent. Changing a village name must not change its music.
function identifyScore(audio:GameAudio,game:Game){
 const skins=game.state?.skins;
 audio.setScoreIdentity?.(game.state?.seed??0,skins?.people?.id??skins?.slots?.[0]?.id??'hearth');
}
/** Most people one order may name (engineDispatch.ts checks the same number). */
const ORDER_LIMIT=600;
/** What the cut-away part of a field is, in a word or two. */
const groundWord=(why:string)=>/water|shore/i.test(why)?'wet ground':/steep|cliff|slope/i.test(why)?'steep ground':/Explore/i.test(why)?'unexplored ground':/building/i.test(why)?'built ground':/stone|rock/i.test(why)?'rock':'some ground';
export class Engine {
  private productionDeliveries=new ProductionDeliveryChannel();
  /** Native authoritative owner only while the experimental Worker remains parked. */
  subscribeProductionDeliveries(listener:(delivery:ProductionDelivery)=>void){return this.productionDeliveries.subscribe(listener);}
  get productionDeliveryAvailable(){return this.ownerReady&&!this.workerHost;}
  private calledAt=0;
  /** An order to fighting people is called out: a shout to go, the horn and a roar to attack. */
  private orderHeard(g:Game){const now=performance.now();if(now-this.calledAt<350)return;const us=g.selectedUnits().filter(u=>u.team===0&&(u.militia||u.type!=='worker'));if(!us.length)return;this.calledAt=now;const at={x:this.view.look.x,z:this.view.look.z},on=us.some(u=>u.order==='attack'||u.order==='attackmove'||!!u.assault);this.audio.play(on?'fight:horn':'fight:cry',at,{heavy:true});if(on||us.length>5)setTimeout(()=>this.audio.play('fight:roar',at,{heavy:us.length>20}),on?420:260);}
  private bindNativeCallbacks(game:Game){game.onSfx=(n:string,at?:{x:number;z:number},detail?:FightDetail)=>{if(n==='move'&&!at)this.orderHeard(game);seeFight(n,at,detail);this.audio.play(n,at,detail);this.walk.heard(n,at);};game.onProductionDelivery=delivery=>{if(this.game===game&&!this.disposed&&!this.closing&&delivery.team===0)this.productionDeliveries.emit(delivery);};}
  private checkpointSaver?:SimulationCheckpointSaver;
  private get checkpointService(){return this.checkpointSaver??=new SimulationCheckpointSaver({checkpoint:()=>this.authoritativeCheckpoint(),currentEpoch:()=>this.dispatchEpoch,allowed:()=>this.ownerReady&&!this.sandbox});}
  private lifecycleSequence=0;
  private lifecycleBusy=false;
  /** True while a new or loaded village's scene is being built in slices: the frame loop and pointer input leave the half-built scene alone. */
  private sceneBuilding=false;
  private closing=false;
  private disposal:Promise<void>|null=null;
  private lastLifecycle:{operation:string;mode:'main'|'worker';save?:string}|null=null;
  private get ownerReady(){return !this.disposed&&!this.workerBridgeTransition&&(!this.workerHost||this.workerHost.ready);}
  private beginLifecycle():LifecycleToken{
    if(this.disposed||this.closing)throw new Error('The village is closing');
    const token={sequence:this.lifecycleSequence=(this.lifecycleSequence??0)+1,game:this.game,host:this.workerHost??null,epoch:this.dispatchEpoch};
    this.lifecycleBusy=true;this.autosave.invalidate();return token;
  }
  private currentLifecycle(t:LifecycleToken){return !this.disposed&&!this.closing&&this.lifecycleSequence===t.sequence&&this.game===t.game&&(this.workerHost??null)===t.host&&this.dispatchEpoch===t.epoch;}
  private finishLifecycle(t:LifecycleToken){if(this.lifecycleSequence===t.sequence){this.lifecycleBusy=false;if(!this.disposed&&!this.closing)this.pushHud();}}
  private async pauseLifecycleOwner(t:LifecycleToken){if(!this.currentLifecycle(t))throw new Error('Village changed during transition');if(t.host)await t.host.dispatch({kind:'pause',paused:true});else t.game.state.paused=true;if(!this.currentLifecycle(t))throw new Error('Village changed during transition');}
  private createLifecycleWorker(){const host=new SimulationWorkerHost({onPresentation:()=>{if(this.workerHost===host)this.pushHud();},onFault:error=>console.error(error)});return host;}
  private async prepareVillage(snapshot:unknown,worker:boolean,testMode=false,revealMap=false):Promise<PreparedVillage>{
    if(worker){const host=this.createLifecycleWorker();try{await host.initialize(snapshot,{started:true,awaitingStart:false,testMode,revealMap});host.projection.setDisplaySettings(this.game.quality,this.fps);return{game:host.game,host};}catch(error){host.dispose();throw error;}}
    const game=openGame(snapshot);game.testMode=testMode;game.revealMap=testMode&&revealMap;game.state.paused=testMode;if(testMode)game.updateVision();return{game,host:null};
  }
  private installVillage(next:PreparedVillage,retainPrevious=false){
    const previous={game:this.game,host:this.workerHost??null},quality=this.game.quality,muted=this.game.muted;
    if(next.host)next.host.projection.setDisplaySettings(quality,this.fps);else{next.game.quality=quality;next.game.muted=muted;this.bindNativeCallbacks(next.game);}
    // Renderer preparation may fail. Keep the real paused owner alive until it succeeds.
    try{loadProgress.reach('scene');this.gfx?.hold();this.view.rebuild(next.game);const c=next.game.campOf(0);this.view.look.set(c.x,next.game.height(c.x,c.z)+.55,c.z);if(next.game.state.time<5){this.faceClear(next.game,c);const a=next.game.state.age;if(a>=2){/* over the roofs of a grown town */this.view.dist=58+a*8;this.view.pitch=Math.min(.85,.38+a*.05);}}identifyScore(this.audio,next.game);this.audio.unlock();this.canvas.focus();if(!next.host)this.profile?.personMethods.attach(next.game);}catch(error){if(next.host&&next.host!==previous.host)next.host.dispose();try{this.gfx?.hold();this.view.rebuild(previous.game);}catch{/* Existing owner and durable checkpoint remain; never construct a fallback village. */}throw error;}
    this.workerHost=next.host;this.game=next.game;this.workerBridgeTransition=false;this.dispatchGeneration=(this.dispatchGeneration??1)+1;
    this.dispatchObservedState=next.host?undefined:next.game.state;this.dispatchRevision=0;this.dispatchSequence=0;this.readModelCache?.clear();this.presentationFeedback=null;
    this.autosave.invalidate();this.simAccumulator=0;this.keyboard.groups.clear();
    if(!retainPrevious&&previous.host&&previous.host!==next.host)previous.host.dispose();
    loadProgress.reach('frame');
  }
  /** installVillage for a new or loaded village, with the scene rebuilt in short slices between frames so the page stays responsive (the loading screen shows the real stage). The frame loop is parked while the scene is half built. */
  private async installVillageAsync(next:PreparedVillage,retainPrevious=false,stillCurrent:()=>boolean=()=>true){
    const previous={game:this.game,host:this.workerHost??null},quality=this.game.quality,muted=this.game.muted;
    if(next.host)next.host.projection.setDisplaySettings(quality,this.fps);else{next.game.quality=quality;next.game.muted=muted;this.bindNativeCallbacks(next.game);}
    // Renderer preparation may fail. Keep the real paused owner alive until it succeeds.
    this.sceneBuilding=true;
    try{loadProgress.reach('scene');this.gfx?.hold();if(typeof this.view.rebuildSliced==='function')await this.view.rebuildSliced(next.game,{onProgress:f=>loadProgress.advance(f),cancelled:()=>this.disposed,onSlice:sliceDiagnostics('scene')});else this.view.rebuild(next.game);/* a view without sliced support (headless test doubles) rebuilds in one piece */if(this.disposed||!stillCurrent())throw new Error('Village changed during transition');const c=next.game.campOf(0);this.view.look.set(c.x,next.game.height(c.x,c.z)+.55,c.z);if(next.game.state.time<5){this.faceClear(next.game,c);const a=next.game.state.age;if(a>=2){/* over the roofs of a grown town */this.view.dist=58+a*8;this.view.pitch=Math.min(.85,.38+a*.05);}}identifyScore(this.audio,next.game);this.audio.unlock();this.canvas.focus();if(!next.host)this.profile?.personMethods.attach(next.game);}catch(error){if(next.host&&next.host!==previous.host)next.host.dispose();try{this.gfx?.hold();this.view.rebuild(previous.game);}catch{/* Existing owner and durable checkpoint remain; never construct a fallback village. */}this.sceneBuilding=false;throw error;}
    this.sceneBuilding=false;this.last=0;
    this.workerHost=next.host;this.game=next.game;this.workerBridgeTransition=false;this.dispatchGeneration=(this.dispatchGeneration??1)+1;
    this.dispatchObservedState=next.host?undefined:next.game.state;this.dispatchRevision=0;this.dispatchSequence=0;this.readModelCache?.clear();this.presentationFeedback=null;
    this.autosave.invalidate();this.simAccumulator=0;this.keyboard.groups.clear();
    if(!retainPrevious&&previous.host&&previous.host!==next.host)previous.host.dispose();
    loadProgress.reach('frame');
  }
  private async savedVillage(worker:boolean,protectedOnly=false):Promise<PreparedVillage>{
    if(!worker){const raw=loadRaw(protectedOnly);if(!raw)throw new Error('No compatible save. Older partial saves cannot be restored.');return this.prepareVillage(raw,false);}
    const validated:StoredVillageCandidate[]=[];
    for(const candidate of storedVillageCandidates(protectedOnly)){let probe:PreparedVillage|undefined;try{probe=await this.prepareVillage(candidate.snapshot,true);validated.push(candidate);}catch{/* Match native loadRaw terrain reconstruction fallback. */}finally{probe?.host?.dispose();}}
    const chosen=chooseStoredVillage(validated);if(!chosen)throw new Error('No compatible save. Older partial saves cannot be restored.');return this.prepareVillage(chosen.snapshot,true);
  }
  lifecycleReport(){return{busy:this.lifecycleBusy,closing:this.closing,last:this.lastLifecycle};}
  private presentationFeedback:{message:string;expires:number}|null=null;
  private workerHost:SimulationWorkerHost|null=null;
  private workerBridgeTransition=false;
  private dispatchGeneration=1;
  private dispatchObservedState:Game['state']|undefined;
  /** Main resets can replace state without replacing the Game identity. */
  /** Which village this is: known without waiting for its step to end. */
  get dispatchEpoch(){
    this.dispatchGeneration??=1;
    if(this.workerHost||this.workerBridgeTransition)return this.dispatchGeneration;
    if(this.dispatchObservedState!==this.world.state){this.dispatchObservedState=this.world.state;this.dispatchGeneration++;}
    return this.dispatchGeneration;
  }
  get sessionEpoch(){return this.dispatchEpoch;}
  get commandReady(){return this.ownerReady&&!this.lifecycleBusy&&!this.closing;}
  private readModelRequest=0;
  private readModelCache=new Map<string,{epoch:number;at:number;completed:boolean;promise:Promise<EngineReadReply>}>();
  private readModelMeasurements:{kind:EngineReadQuery['kind'];cpuMilliseconds:number}[]=[];
  /** Bounded asynchronous owner reads. Cached results are advisory; commands revalidate. */
  readModel<Q extends EngineReadQuery>(query:Q):Promise<EngineReadReplyFor<Q>>{
    if(!isEngineReadQuery(query))return Promise.reject(new Error('Unsupported or malformed owner read query'));
    if(!this.commandReady)return Promise.reject(new Error('No authoritative session is ready'));
    const captured=structuredClone(query);
    const epoch=this.dispatchEpoch,key=JSON.stringify(captured),cached=this.readModelCache.get(key),now=performance.now();
    if(cached&&cached.epoch===epoch&&(!cached.completed||now-cached.at<ENGINE_READ_MODEL_RULES.cacheMilliseconds))return cached.promise as Promise<EngineReadReplyFor<Q>>;
    const requestId=++this.readModelRequest;
    const entry={epoch,at:now,completed:false,promise:null as unknown as Promise<EngineReadReply>};
    const task=async():Promise<EngineReadReply>=>{
      if(this.workerHost){const result=await this.workerHost.readModel(captured);return{...result,epoch};}
      const start=performance.now(),model=applyEngineReadQuery(this.game,captured),cpuMilliseconds=Math.max(0,performance.now()-start);
      return{model,epoch,requestId,stateRevision:this.dispatchRevision,navigationRevision:this.game.navigationRevision(),cpuMilliseconds};
    };
    entry.promise=task().then(result=>{this.readModelMeasurements.push({kind:query.kind,cpuMilliseconds:result.cpuMilliseconds});if(this.readModelMeasurements.length>ENGINE_READ_MODEL_RULES.maximumMeasurements)this.readModelMeasurements.shift();return result;}).finally(()=>{entry.completed=true;entry.at=performance.now();});
    this.readModelCache.delete(key);this.readModelCache.set(key,entry);
    while(this.readModelCache.size>ENGINE_READ_MODEL_RULES.maximumCacheEntries)this.readModelCache.delete(this.readModelCache.keys().next().value!);
    return entry.promise as Promise<EngineReadReplyFor<Q>>;
  }
  ownerReadModelReport(){return{cacheEntries:this.readModelCache.size,measurements:this.readModelMeasurements.map(m=>({...m}))};}
  private dispatchSequence=0;
  private dispatchRevision=0;
  /** Captures IDs at the click; native handlers revalidate original entities. */
  async dispatch(command:EngineDispatchCommand,selection?:EngineSelection,opts?:{notice?:boolean}):Promise<EngineDispatchResult>{
    const result=await this.dispatchRaw(command,selection);
    /* A refused order is never silent: one visible banner with the reason plus the refusal cue. Callers with their own feedback list (council) pass notice:false. */
    if(!result.accepted&&opts?.notice!==false&&result.reason&&!this.disposed){this.presentationNotice(result.reason,4);try{this.audio?.play('invalid');}catch{/* cue is optional */}}
    return result;
  }
  private async dispatchRaw(command:EngineDispatchCommand,selection?:EngineSelection):Promise<EngineDispatchResult>{
    const captured=selection??{selectedUnitIds:this.game.selectedUnits().map(u=>u.id),selectedBuildingId:this.game.state.selBld?.id,selectedBoatId:this.game.selectedBoat??undefined};
    const epoch=this.dispatchEpoch;
    if(!this.commandReady)throw new Error('No authoritative session is ready');
    if(this.workerHost){const result=await this.workerHost.dispatch(command,captured);this.readModelCache.clear();if(result.accepted&&(command.kind==='defense-horn'||command.kind==='arm-town'||command.kind==='repel-raider'||command.kind==='repel-raiders')&&epoch===this.dispatchEpoch){try{this.audio?.play('horn');}catch{/* optional cue */}}return{...result,epoch};}
    const sequence=++this.dispatchSequence;
    const outcome=applyEngineCommand(this.game,command,captured);this.awayActed();
    this.readModelCache.clear();
    const result={...outcome,sequence,stateRevision:++this.dispatchRevision,epoch};
    this.pushHud();return result;
  }

  /** Isolated Test Lab harness only. No public worker option until all UI/save bridges qualify. */
  async startWorkerBridgeForTestLab(){
    if(!this.originalGame||!this.game.testMode)throw new Error('Worker experiment requires an isolated Test Lab session');
    if(this.workerHost||this.workerBridgeTransition)throw new Error('A worker session already exists');
    const original=this.game,snapshot=encodeGame(original),context={started:original.started,awaitingStart:original.awaitingStart,testMode:original.testMode,revealMap:original.revealMap};this.autosave.invalidate();
    // Observe any replacement state before the worker transition freezes the epoch.
    void this.dispatchEpoch;
    this.workerBridgeTransition=true;this.dispatchGeneration++;const transitionEpoch=this.dispatchGeneration;
    const host=new SimulationWorkerHost({onPresentation:()=>{if(this.workerHost===host)this.pushHud();},onFault:error=>console.error(error)});
    try{
      await host.initialize(snapshot,context);if(this.disposed||this.closing||this.game!==original||this.dispatchGeneration!==transitionEpoch)throw new Error('Worker startup was superseded by a village transition');
      host.projection.setDisplaySettings(this.view.quality,this.fps);this.workerHost=host;this.game=host.game;
      this.simAccumulator=0;this.gfx?.hold();this.view.rebuild(this.game);this.view.resize();
      this.workerBridgeTransition=false;this.pushHud();return host.report;
    }catch(error){host.dispose();if(this.game===original&&this.dispatchGeneration===transitionEpoch){this.workerHost=null;this.workerBridgeTransition=false;}throw error;}
  }
  workerBridgeReport(){return this.workerHost?.report??null;}
  get isWorkerSession(){return !!this.workerHost;}
  presentationNotice(message:string,seconds=2){
    if(!Number.isFinite(seconds)||seconds<0)throw new RangeError('Invalid notice duration');
    if(this.workerHost)this.presentationFeedback={message,expires:performance.now()+seconds*1000};
    else this.game.banner(message,seconds);this.pushHud();
  }
  cancelPresentationInteraction(){
    this.attackMoveArmed=false;this.lastPlayerClick=null;this.moveMode=false;this.loggingMode=false;this.firebreakMode=false;this.plotStart=null;this.plotPointerStart=null;
    this.view.setGhost(null,0,0,0,false);this.view.setLinePreview([]);
    if(this.workerHost)this.workerHost.select({selectedUnitIds:[]});
    void this.dispatch({kind:'cancel-interaction'}).catch(error=>this.presentationNotice(error instanceof Error?error.message:String(error),4));
  }
  async authoritativeCheckpoint():Promise<AuthoritativeCheckpoint>{
    if(!this.ownerReady)throw new Error('No authoritative session is ready');
    await this.away?.world.settle();
    const sessionEpoch=this.dispatchEpoch;
    if(this.workerHost){const result=await this.workerHost.checkpoint();return{source:'worker',sessionEpoch,serialized:result.serialized,clock:result.clock,rng:result.rng,context:result.context};}
    const g=this.game,context={started:g.started,awaitingStart:g.awaitingStart,testMode:g.testMode,revealMap:g.revealMap};
    // A paused village cannot change between steps, so the long encode, validate and serialise work runs as separate tasks (the page keeps answering); a running one is captured in one go.
    const settled=g.state.paused&&(this.lifecycleBusy||this.sceneBuilding);
    const snapshot={...encodeGame(g),savedAt:Date.now(),...(g.testMode?{testLabRevealMap:g.revealMap}:{})};if(settled)await macrotask();
    if(this.game!==g||this.dispatchEpoch!==sessionEpoch)throw new Error('Village changed during checkpoint');
    validateGameSnapshotForWriteRepairing(snapshot);if(settled)await macrotask();
    if(this.game!==g||this.dispatchEpoch!==sessionEpoch)throw new Error('Village changed during checkpoint');
    return{source:'main',sessionEpoch,serialized:serializeStoredSave(snapshot),clock:{tick:0,time:g.state.time,paused:g.state.paused,speed:g.state.speed,stateRevision:this.dispatchRevision,appliedSequence:this.dispatchSequence},rng:null,context};
  }
  checkpointWorker(){if(!this.workerHost)throw new Error('No authoritative worker');return this.workerHost.checkpoint();}
  /** Selection is local presentation plus validated digest before worker ticks. */
  setWorkerSelection(selection:EngineSelection){if(!this.workerHost)throw new Error('No authoritative worker');this.workerHost.select(selection);}

  private waterDraft:{state:Game['state'];kind:WaterEngineeringKind;source:WaterEngineeringPoint|null;target:WaterEngineeringPoint|null;plan:ReturnType<typeof previewWaterEngineering>|null}|null=null;
  /** Grok World T3: canal/aqueduct tool. Two world clicks; preview and commit share one planner. */
  beginWaterEngineering(kind:WaterEngineeringKind){
    const era=buildingEraIssue(this.game,kind);if(era){this.game.banner(`${kind==='canal'?'Canals':'Aqueducts'}: ${era.toLowerCase().replace(/ age$/,' Age')}`,4);return;}
    this.attackMoveArmed=false;this.lastPlayerClick=null;this.game.state.placing=null;this.loggingMode=false;this.moveMode=false;this.firebreakMode=false;
    this.waterDraft={state:this.game.state,kind,source:null,target:null,plan:null};this.updateGhost();this.pushHud();
  }
  cancelWaterEngineering(){this.waterDraft=null;this.pushHud();}
  /** Field Water mode: irrigated and rain-fed plots tinted on the map. Display only. */
  fieldWaterMode=false;
  setFieldWaterMode(on:boolean){this.fieldWaterMode=on;this.view.setFieldWaterMode(on);this.pushHud();}
  /** Planned irrigation ditch drawn on the terrain while the player reads the quote. */
  previewDitch(plan:{from:{x:number;z:number};to:{x:number;z:number};ok:boolean;length:number}|null){this.view.setDitchPreview(plan&&plan.length>0?{x0:plan.from.x,z0:plan.from.z,x1:plan.to.x,z1:plan.to.z,ok:plan.ok}:null);}
  waterEngineeringStatus(){
    if(this.waterDraft&&this.waterDraft.state!==this.game.state)this.waterDraft=null;
    const d=this.waterDraft,p=d?.plan,issue=p?.issues[0]??null;
    return{kind:d?.kind??null,source:d?.source??null,issue,canCommit:!!p&&!issue,
      summary:!d?'Choose a water project.':!d.source?'Click the water source.':!d.target?'Click the destination.':issue??`${Math.round(p!.lengthMetres)} m · ${p!.stages.length} digs · ${Math.round(p!.workSeconds)} work-s${d.kind==='aqueduct'?' · channel earthworks only':''}`};
  }
  chooseWaterEngineeringPoint(point:WaterEngineeringPoint){
    const d=this.waterDraft;if(!d||d.state!==this.game.state)return false;
    if(!Number.isFinite(point.x)||!Number.isFinite(point.z)||Math.abs(point.x)>this.game.world.size/2||Math.abs(point.z)>this.game.world.size/2||!this.game.exploredAt(point.x,point.z)){this.game.banner('Explore the project site first',3);this.pushHud();return false;}
    if(!d.source||d.target){d.source={...point};d.target=null;d.plan=null;}
    else{d.target={...point};d.plan=previewWaterEngineering(this.game,d.kind,d.source,d.target);}
    this.pushHud();return true;
  }
  commitWaterEngineering(){
    const d=this.waterDraft;if(!d?.source||!d.target||d.state!==this.game.state)return{ok:false,reason:'Choose the source and destination first'};
    const result=commissionWaterEngineering(this.game,d.kind,d.source,d.target);
    if(result.ok)this.waterDraft=null;else d.plan=previewWaterEngineering(this.game,d.kind,d.source,d.target);this.pushHud();return result;
  }
  setWorldFeature(feature:'flow'|'tides',enabled:boolean){
    const options=this.game.state.worldOptions??this.game.world.options;if(!options)return;
    const next={...options};if(feature==='flow'){if(enabled)next.flowFieldVersion=1;else delete next.flowFieldVersion;}else{if(enabled)next.tideVersion=2;else delete next.tideVersion;}
    this.game.state.worldOptions=next;this.game.world.options=next;this.game.configureFlowFields();
    if(feature==='tides'&&!enabled){this.game.world.seaTideY=0;this.game.world.waterY=weatherWaterLevel(this.game.world.baseWaterY,this.game.state.weather);this.game.rebuildWalk();}
    else if(feature==='tides')advanceTide(this.game);this.pushHud();
  }

  readonly profile = new RuntimeProfile();
  entityFrustumCensus(){return this.view.entityFrustumCensus(this.game);}
  setPerformanceExpanded(open:boolean){this.profile.simulationPhases.enabled=open;this.profile.personMethods.setEnabled(open,this.game);}
  private world!:Game;
  /** Set while the picture is made: that part of the frame reads the world and never changes it. */
  private looking=false;
  private pacer=new FramePacer();private glide=new Glide();
  /** The world in a worker (worldAway.ts). For now only with ?world=away in the address. */
  private away:{world:WorldAway;worker:Worker}|null=null;private awayTouched=0;private awayWanted=(()=>{try{return new URLSearchParams(location.search).get('world')==='away';}catch{return false;}})();
  get paceReport(){const p=this.pacer;return{step:p.stepMs,rest:p.restMs,panels:p.extraMs,length:p.quantum};}
  /** F8, or ?fps=1: how fast it runs here (src/ui/speedPanel.ts, loaded only then). */
  private speedKey=(e:KeyboardEvent)=>{if(e.key!=='F8'||e.repeat)return;e.preventDefault();this.showSpeed();};
  showSpeed(stay=false){void import('../ui/speedPanel').then(m=>{if(!this.disposed)(stay?m.openSpeedPanel:m.toggleSpeedPanel)(this);}).catch(console.error);}
  get awayReport(){const a=this.away?.world;return a?{ready:a.ready,failed:a.failed,stepMs:a.stepMs,findMs:a.findMs,steps:a.steps,act:a.lastAct}:null;}
  /** In person the hands on the page move the walker in every picture, and a battle page has its own clock, dials and signal: there the world stays here. */
  private get awayFits(){const g=this.world;return this.awayWanted&&!this.workerHost&&!this.workerBridgeTransition&&!this.lifecycleBusy&&!this.sceneBuilding&&!this.closing&&!this.firstPerson.active&&!g.fieldOnly&&!g.testMode&&g.started&&!g.awaitingStart&&this.commandReady;}
  private tendAway(){
    if(this.away&&(this.away.world.game!==this.world||!this.awayFits))this.bringHome();
    if(!this.away&&this.awayFits){
      const g=this.world;g.finishStep();let worker:Worker;try{worker=new Worker(new URL('./away.worker.ts',import.meta.url),{type:'module'});}catch(error){console.error(error);this.awayWanted=false;return;}
      const world=new WorldAway(g,m=>worker.postMessage(m),{steps:()=>this.glide.note(g.state,performance.now()),heard:h=>{for(const [name,at,detail] of h.sfx)g.onSfx(name,at,detail as never);for(const d of h.deliveries)g.onProductionDelivery(d as never);},
        failed:message=>{console.error('The world came home:',message);this.awayWanted=false;worker.terminate();if(this.away?.world===world)this.away=null;}});
      worker.onmessage=(e:MessageEvent<FromWorld>)=>{if(this.away?.world===world)world.receive(e.data);};worker.onerror=e=>{e.preventDefault();world.receive({t:'failed',message:e.message||'worker error'});};
      this.away={world,worker};
    }
  }
  /** The page's copy goes on as the world itself. It is at most a third of a second old. */
  private bringHome(){const a=this.away;if(!a)return;this.away=null;a.world.release();a.worker.terminate();this.simAccumulator=0;}
  /** Whatever is pressed or chosen may change the world. Looked at now, and once more for what follows a moment later. */
  private awayActed=(e?:Event)=>{if(!this.away||(e as KeyboardEvent|undefined)?.repeat)return;this.away.world.touch();const at=this.awayTouched=performance.now();setTimeout(()=>{if(this.awayTouched===at)this.away?.world.touch();},250);};
  /** The village. A step still open from the last picture is finished before anybody reads, orders or saves; only the picture itself looks at `world` as it stands. */
  get game():Game{const g=this.world;if(!this.looking&&g?.stepOpen)g.finishStep();return g;}
  set game(g:Game){this.world=g;}
  readonly autosave:AutosaveController;
  private originalGame: Game | null = null;
  private originalWorkerHost:SimulationWorkerHost|null=null;
  async startTestSession():Promise<boolean>{
    if(this.originalGame)return true;const t=this.beginLifecycle();let next:PreparedVillage|undefined;
    try{
      await this.pauseLifecycleOwner(t);const saved=await this.checkpointService.save('village',true);
      if(!this.currentLifecycle(t))return false;if(saved.status!=='committed'||!saved.checkpoint)throw new Error('Save your village successfully before entering test mode');
      next=await this.prepareVillage(parseStoredSave(saved.checkpoint.serialized),!!t.host,true,false);if(!this.currentLifecycle(t)){next.host?.dispose();return false;}
      await this.installVillageAsync(next,true,()=>this.currentLifecycle(t));this.originalGame=t.game;this.originalWorkerHost=t.host;this.lastLifecycle={operation:'enter-lab',mode:next.host?'worker':'main'};this.pushHud();return true;
    }catch(error){if(this.currentLifecycle(t))this.presentationNotice(error instanceof Error?error.message:String(error),5);return false;}finally{this.finishLifecycle(t);}
  }
  /** On a release navigation restore the exact durable lab checkpoint while
   * retaining the independently restored original village for Return. */
  async restoreLabAfterReload(expected?:{seed:number;time:number;terrain?:string}):Promise<boolean>{
    if(this.originalGame||this.game.testMode||this.disposed)return false;
    const t=this.beginLifecycle();let next:PreparedVillage|undefined;
    try{
      const raw=saveStorage.getItem(labSaveKey());if(!raw)throw new Error('No saved Test Lab run');
      const snapshot=parseStoredSave(raw);checkOpenable(snapshot);
      const saved=snapshot as {state:{seed:number;time:number};testLabRevealMap?:boolean};
      if(expected&&(saved.state.seed!==expected.seed||saved.state.time!==expected.time))throw new Error('The saved Test Lab run does not match the update checkpoint');
      await this.pauseLifecycleOwner(t);
      next=await this.prepareVillage(snapshot,!!t.host,true,saved.testLabRevealMap===true);
      if(!this.currentLifecycle(t)){next.host?.dispose();return false;}
      if(expected?.terrain!==undefined&&updateTerrain(next.game)!==expected.terrain){
        next.host?.dispose();return false;
      }
      await this.installVillageAsync(next,true,()=>this.currentLifecycle(t));
      this.originalGame=t.game;this.originalWorkerHost=t.host;this.restoreFailure=null;this.lastLifecycle={operation:'restore-lab-update',mode:next.host?'worker':'main'};this.pushHud();return true;
    }catch(error){if(this.currentLifecycle(t))this.presentationNotice(error instanceof Error?error.message:String(error),5);return false;}
    finally{this.finishLifecycle(t);}
  }
  async loadTestSession(automatic=false):Promise<string>{
    if(!this.originalGame||!this.game.testMode)return 'Open the Test Lab first.';const t=this.beginLifecycle();let next:PreparedVillage|undefined;
    try{const raw=saveStorage.getItem(labSaveKey(automatic));if(!raw)throw new Error('There is no saved Test Lab run');const snapshot=parseStoredSave(raw);checkOpenable(snapshot);const reveal=(snapshot as {testLabRevealMap?:boolean}).testLabRevealMap===true;
      await this.pauseLifecycleOwner(t);next=await this.prepareVillage(snapshot,!!t.host,true,reveal);if(!this.currentLifecycle(t)){next.host?.dispose();return 'Test Lab load cancelled: village changed';}
      await this.installVillageAsync(next,false,()=>this.currentLifecycle(t));this.lastLifecycle={operation:'load-lab',mode:next.host?'worker':'main'};this.pushHud();return 'Test Lab run loaded.';
    }catch(error){return error instanceof Error?error.message:'Could not load the Test Lab run.';}finally{this.finishLifecycle(t);}
  }
  async endTestSession():Promise<void>{
    if(!this.originalGame)return;const t=this.beginLifecycle(),original={game:this.originalGame,host:this.originalWorkerHost??null};
    try{await this.pauseLifecycleOwner(t);if(!this.currentLifecycle(t))throw new Error('Return cancelled: active village changed');
      if(original.host)await original.host.dispatch({kind:'pause',paused:true});else original.game.state.paused=true;
      if(!this.currentLifecycle(t))throw new Error('Return cancelled: active village changed');await this.installVillageAsync(original,false,()=>this.currentLifecycle(t));this.originalGame=null;this.originalWorkerHost=null;this.lastLifecycle={operation:'return-from-lab',mode:original.host?'worker':'main'};this.pushHud();
    }finally{this.finishLifecycle(t);}
  }
  view: WorldView;
  audio: GameAudio;
  canvas: HTMLCanvasElement;
  keys = new Set<string>();
  hud: HudFn;
  running = false;
  last = 0;
  hudAcc = 0;
  saveAcc = 0;
  private readonly observeInput=(e:Event)=>{this.profile.presentation.input(e.timeStamp);};
  /** When a person last pressed something. Looking round with the map keys does not count: nothing on the panels changes by it. */
  private touchedAt=0;
  private readonly noteTouch=(e:Event)=>{if(e.type==='keydown'&&/^(Key[WASDQE]|Arrow|Shift)/.test((e as KeyboardEvent).code))return;this.touchedAt=performance.now();};

  private frontierCheckAt=0;
  private frontierRetryAt=0;
  private liveReportAt=0;
  private lastSeasonName='';private lastAutosaveTime=-1;
  fpsAcc = 0;
  frames = 0;
  fps = 60;
  drag: { sx: number; sy: number; x: number; y: number } | null = null;
  panDrag: { x: number; y: number } | null = null;
  rotDrag: { x: number; y: number; sx: number; sy: number } | null = null;
  private unbindMapPinch?:()=>void;
  keyboard = new KeyboardCommands(this);
  /** First-person mode (src/game/firstPerson.ts). Presentation only: nothing here is saved, the sim keeps running, orders go through leftClick/rightClick at the crosshair. */
  firstPerson:FirstPersonMode={...newFirstPerson(),bobEnabled:(()=>{try{return parseFirstPersonPrefs(localStorage.getItem(FIRST_PERSON_PREF_KEY)).bob;}catch{return false;}})()};
  /** What the crosshair is on (person, animal or building), refreshed a few times a second while walking. */
  firstPersonLabel="";
  /** The villager the walker controls (null = bodiless witness). It follows the avatar through ordinary move orders; the village AI resumes on exit. */
  possession:Possession=newPossession();
  /** What the controlled villager holds or carries, and what a right-click would do at the crosshair. */
  firstPersonHeld="";
  /** Free cursor while walking (key ` or Tab): the pointer is released so the dock panels can be clicked, and walking resumes on a click in the view. */
  firstPersonCursorFree=false;
  /** The nearest open quest by bearing from the eye ("" when none), refreshed with the crosshair label. */
  firstPersonQuest="";
  private fpLockHeld=false;
  /** The page may not hold the mouse (a frame without leave): then moving or dragging it turns the head, and resting it at the edge goes on turning. */
  private fpRefused=false;private fpEdge:{x:number;y:number}|null=null;
  get mouseWanted(){return this.firstPerson.active&&!this.fpRefused&&document.pointerLockElement!==this.canvas;}
  private fpSolids:{at:number;list:{x:number;z:number;w:number;d:number}[];circles:{x:number;z:number;r:number}[]}={at:-1,list:[],circles:[]};
  private fpHoverAt=0;
  private fpFpsAt=0;
  private fpLevelEased=false;
  private simAccumulator = 0;
  moveMode = false;
  attackMoveArmed = false;
  private lastPlayerClick:{id:number;at:number;x:number;y:number}|null=null;
  loggingMode = false;
  /** FIRE2: order a water chain to one of the player's burning buildings (a click on it, or the selection panel / Forces card button). Selected workers go first. No-op unless it is burning in a world with fire strategy. */
  fightFire(id:number,crew?:readonly number[]){const f=this.game.state.fires;if(f?.strategy!==1||!f.burning.some(x=>x.bid===id))return null;const r=orderWaterChain(this.game,0,id,crew&&crew.length?crew:undefined);this.game.banner(r.reason,4);this.pushHud();return r;}
  /** Everybody picked goes to the nearest fires, shared out among them. Pressed again they hurry and more come. */
  fightFires(){
    const f=this.game.state.fires,us=this.game.selectedUnits().filter(u=>u.team===0&&u.hp>0),fires=(f?.burning??[]).filter(b=>b.team===0);if(f?.strategy!==1||!fires.length)return;
    const groups=new Map<number,number[]>(),share=Math.max(1,Math.ceil(us.length/fires.length));
    for(const u of us){const to=fires.filter(b=>(groups.get(b.bid)?.length??0)<share).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z))[0]??fires[0];groups.set(to.bid,[...(groups.get(to.bid)??[]),u.id]);}
    let said='';for(const [bid,ids] of groups){const r=orderWaterChain(this.game,0,bid,ids);if(r.ok||!said)said=r.reason;}this.game.banner(said,3);this.pushHud();
  }
  /** FIRE2: pull down the neighbouring thatch the fire is likeliest to take, so it has nothing to cross to. */
  clearFirebreakFrom(id:number){const r=clearForBreak(this.game,0,id);this.game.banner(r.reason,4);this.pushHud();return r;}
  /** D2: click the ground to cut a firebreak (state.fires only); Esc or the button again ends it */firebreakMode = false;
  /** Puts what is being placed on the nearest good ground by the camp: for whoever is learning, and has clicked in vain. */
  placeForMe():boolean{
    const g=this.game,type=g.state.placing;if(!type||linearStructure(type))return false;const at=g.campOf(0),spot=g.findOpenSpot(at.x,at.z,type,0);if(!spot||!g.placeBuilding(type,spot.x,spot.z,0)){this.presentationNotice('No free ground here. Look around for a flat place',4);return false;}
    g.state.placing=null;this.view.setGhost(null,0,0,0,false);this.pushHud();return true;
  }
  toggleFirebreakMode(){if(!this.game.state.fires)return false;if(this.roadMode)this.setRoadMode(false);this.firebreakMode=!this.firebreakMode;if(this.firebreakMode){this.game.state.placing=null;this.loggingMode=false;this.moveMode=false;}this.game.banner(this.firebreakMode?'Firebreak: click clear ground between roofs. Costs wood. Esc to finish.':'Firebreak mode off',3);return this.firebreakMode;}
  firebreakHint(x:number,z:number){return firebreakIssue(this.game,0,x,z);}
  pointer = { x: 0, y: 0 };
  private nextHoverAt=0;
  /** Hover card for a building under the cursor (era, condition, repair) via the plain `title`; empty when none. */
  private hoverBuildingTitle(x:number,y:number){const hit=this.view.pickEntity(x,y,this.game);const b=hit?.kind==='building'?this.game.state.buildings.find(v=>v.id===hit.id):undefined;if(!b||b.hp<=0)return "";const t=buildingHoverText(b as never,BUILDINGS[b.type]?.name),fx=this.game.state.fires?fireHoverText(this.game,b):"";return fx?`${t} · ${fx}`:t;}
  private selectPlayerGroup(ids:number[]){
    if(this.workerHost){if(ids.length>128){this.presentationNotice('This experimental session can select up to 128 fighters at once. Draw a smaller box.',4);return;}this.workerHost.select({selectedUnitIds:ids});}
    else{this.game.clearSelect();const wanted=new Set(ids);for(const u of this.game.state.units)if(wanted.has(u.id))this.game.selectEntity(u,true);}
    this.pushHud();
  }
  /** Of those picked, keep only this kind. */
  keepKind(type:UnitType){const ids=this.game.selectedUnits().filter(u=>u.type===type).map(u=>u.id);if(ids.length)this.selectPlayerGroup(ids);}
  lookAt(x:number,z:number){this.view.look.set(x,this.game.height(x,z)+.5,z);this.canvas.focus();this.pushHud();}
  toggleAttackMove(){
    if(this.attackMoveArmed){this.attackMoveArmed=false;this.pushHud();return;}
    if(!this.game.selectedUnits().some(playerCombatant)&&!chosenShips(this.game).length||this.game.state.placing||this.loggingMode||this.firebreakMode||this.waterDraft)return;
    this.moveMode=false;this.lastPlayerClick=null;this.attackMoveArmed=true;
    this.canvas.focus();this.presentationNotice('Attack-move: click a destination. Esc cancels.',4);
  }
  /** Run: whoever is picked runs, and so does everybody he sends off next, until it is pressed again. */
  runOrders=false;
  toggleRun(){this.runOrders=!this.runOrders;this.tellRun();this.pushHud();}
  /** After an order to go: at the pace asked for. */
  private tellRun(){const ids=this.fighterIds();if(ids.length)void this.dispatch({kind:'pace',unitIds:ids,run:this.runOrders},undefined,{notice:false}).catch(()=>{});}
  /** Groups he makes himself. Everybody is in one group at most; the fallen drop out; an empty group is gone. */
  soldierGroups():{n:number;ids:number[]}[]{
    const alive=new Set(this.game.state.units.filter(playerCombatant).map(u=>u.id)),out:{n:number;ids:number[]}[]=[];
    for(const [n,ids] of [...this.keyboard.groups].sort((a,b)=>a[0]-b[0])){const up=ids.filter(i=>alive.has(i));if(up.length)out.push({n,ids:up});}
    return out;
  }
  saveGroup(){
    const ids=this.fighterIds();if(!ids.length)return;const mine=new Set(ids),groups=this.keyboard.groups;
    for(const [n,old] of [...groups]){const left=old.filter(i=>!mine.has(i));if(left.length)groups.set(n,left);else groups.delete(n);}
    let n=1;while(groups.has(n)&&n<9)n++;groups.set(n,ids);this.pushHud();
  }
  dropGroup(n:number){this.keyboard.groups.delete(n);this.pushHud();}
  /** Pick these; pressed again while they are picked, go to them. */
  pickSoldiers(ids:number[]){
    const now=this.game.selectedUnits().map(u=>u.id);
    if(now.length===ids.length&&now.every(i=>ids.includes(i))){const us=this.game.selectedUnits();this.lookAt(us.reduce((v,u)=>v+u.x,0)/us.length,us.reduce((v,u)=>v+u.z,0)/us.length);return;}
    if(ids.length)this.selectPlayerGroup(ids);
  }
  army(){return this.game.state.units.filter(playerCombatant).map(u=>u.id);}
  private fighterIds(){return this.game.selectedUnits().filter(playerCombatant).map(u=>u.id).slice(0,ORDER_LIMIT);}
  /** One Attack button: at once at the nearest enemy in sight; the next click may name another enemy, a building or a place. */
  attack(){
    if(this.attackMoveArmed){this.attackMoveArmed=false;this.pushHud();return;}
    const ids=this.fighterIds();if(!ids.length)return;
    this.moveMode=false;this.lastPlayerClick=null;this.attackMoveArmed=true;this.canvas.focus();
    void this.dispatch({kind:'assault',unitIds:ids},undefined,{notice:false}).then(r=>{this.presentationNotice(r.accepted?'Attacking the nearest enemy. Click another to change.':'Click an enemy, a building or a place to attack.',4);this.pushHud();}).catch(error=>this.presentationNotice(String(error),4));
  }
  /** Guard, patrol, drill, stand down, disband or call up the selected soldiers. */
  soldierOrder(order:'guard'|'patrol'|'drill'|'stand-down'|'disband'|'call-up'){
    const ids=order==='call-up'?this.game.selectedUnits().filter(u=>u.reserve).map(u=>u.id).slice(0,ORDER_LIMIT):this.fighterIds();this.attackMoveArmed=false;if(!ids.length)return;
    void this.dispatch({kind:'soldier-life',unitIds:ids,order}).then(r=>{if(r.accepted)this.presentationNotice(r.reason,3);this.pushHud();}).catch(error=>this.presentationNotice(String(error),4));
  }
  /** Shooters hold their fire, loose one volley together, or shoot as they like. */
  fireWord(word:'hold'|'fire'|'free'|import('./arms/cover').StanceWord){const ids=this.fighterIds();if(!ids.length)return;if(word==='fire')this.audio.play('fight:cry');void this.dispatch({kind:'fire-word',unitIds:ids,word},undefined,{notice:false}).then(()=>this.pushHud()).catch(error=>this.presentationNotice(String(error),4));}
  formUp(formation:import('./formations').FormationKind){const ids=this.fighterIds();if(ids.length)void this.dispatch({kind:'form-up',unitIds:ids,formation}).catch(error=>this.presentationNotice(String(error),4));}
  /** Fall in for the road, or show with a drag where the line shall stand and which way it looks. */
  lineArmed=false;
  private lineDrag:{x:number;z:number}|null=null;
  packUp(){const ids=this.fighterIds();this.disarmLine();if(!ids.length)return;void this.dispatch({kind:'column',unitIds:ids,action:'pack'}).then(r=>{if(r.accepted)this.pickCompanies();this.pushHud();}).catch(error=>this.presentationNotice(String(error),4));}
  toggleUnfold(){if(this.lineArmed){this.disarmLine();this.pushHud();return;}if(!this.fighterIds().length)return;this.attackMoveArmed=false;this.moveMode=false;this.lineArmed=true;this.canvas.focus();this.presentationNotice('Drag a line on the ground: they form up along it, facing the enemy.',4);this.pushHud();}
  disarmLine(){this.lineArmed=false;if(this.lineDrag){this.lineDrag=null;this.view.setLinePreview([]);}}
  /** The line is drawn from one end to the other; it looks away from where they stand now. */
  private lineMiddle(to:{x:number;z:number}|null){const a=this.lineDrag!;return to&&Math.hypot(to.x-a.x,to.z-a.z)>2?{x:(a.x+to.x)/2,z:(a.z+to.z)/2}:a;}
  private lineFacing(to:{x:number;z:number}|null){const a=this.lineMiddle(to),b=this.lineDrag!,us=this.game.selectedUnits(),x=us.reduce((n,u)=>n+u.x,0)/us.length,z=us.reduce((n,u)=>n+u.z,0)/us.length;if(a!==b){const nx=-(a.z-b.z),nz=a.x-b.x,foes=this.game.state.units.filter(u=>u.team!==0&&u.hp>0),fx=foes.length?foes.reduce((n,u)=>n+u.x,0)/foes.length:2*a.x-x,fz=foes.length?foes.reduce((n,u)=>n+u.z,0)/foes.length:2*a.z-z,k=nx*(fx-a.x)+nz*(fz-a.z)>=0?1:-1;return Math.atan2(nx*k,nz*k);}return Math.atan2(a.x-x,a.z-z);}
  private showLine(to:{x:number;z:number}|null){
    const a=this.lineMiddle(to),f=this.lineFacing(to),wide=to?Math.hypot(to.x-this.lineDrag!.x,to.z-this.lineDrag!.z):0,n=wide>2?Math.min(40,Math.max(3,Math.round(wide/2)+1)):Math.min(40,Math.max(3,Math.round(this.fighterIds().length*.36))),dot=(x:number,z:number)=>({x,z,y:this.game.height(x,z),ok:this.game.walkable(x,z),w:1.3,d:1.3}),out=[];
    for(let i=0;i<n;i++){const s=(i-(n-1)/2)*2;out.push(dot(a.x+Math.cos(f)*s,a.z-Math.sin(f)*s));}
    for(let i=1;i<=4;i++)out.push(dot(a.x+Math.sin(f)*i*1.8,a.z+Math.cos(f)*i*1.8));for(const k of [-1,1])out.push(dot(a.x+Math.sin(f)*5.6+Math.cos(f)*k*1.6,a.z+Math.cos(f)*5.6-Math.sin(f)*k*1.6));
    this.view.setLinePreview(out);
  }
  /** Of a packed company nobody is picked alone. */
  pickCompanies(){const us=this.game.selectedUnits().filter(playerCombatant);if(!us.some(u=>isPacked(this.game,u)))return;const ids=wholeCompanies(this.game,us).men.map(u=>u.id);if(ids.length>us.length)this.selectPlayerGroup(ids);}
  /** Warriors sent at a town: the player is asked once what they are to do there. */
  townAttack:{hallId:number;town:string;unitIds:number[];/** the house clicked, and whom to send there by night */house:{id:number;name:string;rob:boolean;burn:boolean};all:number[];/** what our spy last heard there */heard?:string;/** whether they would sooner pay than fight, as far as we can tell */pays?:boolean}|null=null;
  /** The people whose peace terms are on the screen now. */
  peaceWith:number|null=null;
  openPeace(team:number){this.peaceWith=team;this.pushHud();}
  closePeace(){this.peaceWith=null;this.pushHud();}
  closeTownAttack(){this.townAttack=null;this.pushHud();}
  private askTownGoal(target:{kind:string;team?:number}|null|undefined,ids:number[],all:number[]=ids):boolean{
    if(!target||target.kind!=='building'||!target.team||target.team===3||!all.length||this.game.fieldOnly)return false;
    const house=target as import('./types').Building,hall=hallOfTown(this.game,house),rob=canRob(house),burn=takesTorch(house);if(!hall&&!rob&&!burn||!ids.length&&!rob&&!burn)return false;
    this.townAttack={house:{id:house.id,name:BUILDINGS[house.type]?.name.toLowerCase()??'house',rob,burn},all:all.slice(0,ORDER_LIMIT),hallId:hall?.id??-1,town:this.game.tribe(house.team)?.name??'the town',unitIds:ids.slice(0,ORDER_LIMIT),...(()=>{const r=spyReport(this.game,0,house.team);const men=this.game.state.units.filter(u=>ids.includes(u.id)),known=men.length>0&&!!hall&&(!!r||this.game.visibleAt(hall.x,hall.z));return{...(r?{heard:spyWords(this.game,r)}:{}),...(known?{pays:men.length>=PAY_OFF.party&&raidOdds(this.game,men,house.team)>=1}:{})};})()};this.pushHud();return true;
  }
  /** Break off and go home together; works on the fighters now selected. */
  fallBack(){
    const ids=this.game.selectedUnits().filter(playerCombatant).map(u=>u.id);
    this.attackMoveArmed=false;
    if(!ids.length)return;
    if(!this.workerHost)this.game.issueRetreat();
    else void this.dispatch({kind:'fall-back',unitIds:ids.slice(0,ORDER_LIMIT)}).catch(error=>this.presentationNotice(String(error),4));
    this.pushHud();
  }
  /** Ships under our hand obey like soldiers: an enemy ship is attacked, a town battered by guns, anywhere else is where they go. */
  private shipOrder(cx:number,cy:number,fight=false):boolean{
    const g=this.game,ships=chosenShips(g);if(!ships.length)return false;
    const hit=this.view.pickEntity?.(cx,cy,g),foe=this.view.pickBoat?.(cx,cy,g)??(hit?.kind==='unit'&&hit.team!==0&&hit.boat?.phase==='aboard'?g.state.boats?.find(b=>b.id===hit.boat!.id):undefined);
    if(foe&&foe.team!==0){this.presentationNotice(shipsAttack(g,ships,foe.id).reason,2);this.pushHud();return true;}
    if(hit?.kind==='building'&&hit.team!==0&&g.visibleAt(hit.x,hit.z)){const r=shipsBatter(g,ships,hit);if(r.accepted||g.isFoe(0,hit.team)||hit.team===3){this.presentationNotice(r.reason,3);this.pushHud();return true;}}
    const at=this.view.groundAt(cx,cy),land=at&&Math.abs(at.x)<g.world.size/2&&Math.abs(at.z)<g.world.size/2?at:null,sea=this.view.waterAt(cx,cy,seaSurfaceY(g.world)),p=land&&g.height(land.x,land.z)>g.waterAt(land.x,land.z)+.3?land:sea??land;
    if(p)g.issueMove(p.x,p.z,fight);this.pushHud();return true;
  }
  /** An enemy close by the pointer: a click that just missed them still means them. */
  private foeBy(cx:number,cy:number){
    const g=this.game;let foe:import('./types').Unit|undefined,near=26;for(const u of g.state.units){if(u.team===0||u.hp<=0||u.prisoner||!g.isFoe(0,u.team)||!g.visibleAt(u.x,u.z))continue;const p=this.view.project(u.x,u.y+.9,u.z),d=p.behind?1e9:Math.hypot(p.x-cx,p.y-cy);if(d<near){near=d;foe=u;}}return foe;
  }
  /** On the battle page a click on or close by an enemy always means: attack them. */
  private fieldAttackClick(cx:number,cy:number):boolean{
    const g=this.game,ids=g.fieldOnly?this.fighterIds():[];if(!ids.length)return false;const hit=this.view.pickEntity?.(cx,cy,g);if(hit&&(hit.team===0||hit.kind!=='unit'))return false;
    let foe=hit?.kind==='unit'?hit:undefined,near=34;
    if(!foe)for(const u of g.state.units){if(u.team===0||u.hp<=0||u.prisoner||!g.visibleAt(u.x,u.z))continue;const p=this.view.project(u.x,u.y+.9,u.z),d=p.behind?1e9:Math.hypot(p.x-cx,p.y-cy);if(d<near){near=d;foe=u;}}
    if(!foe)return false;
    void this.dispatch({kind:'assault',unitIds:ids,targetId:foe.id,targetKind:'unit'}).then(()=>this.pushHud()).catch(error=>this.presentationNotice(String(error),4));g.onSfx('move');return true;
  }
  private attackMoveClick(cx:number,cy:number){
    if(!this.attackMoveArmed)return false;
    this.attackMoveArmed=false;
    if(!this.workerHost&&chosenShips(this.game).length)return this.shipOrder(cx,cy,true);
    const ids=this.game.selectedUnits().filter(playerCombatant).map(u=>u.id);
    const named=this.view.pickEntity?.(cx,cy,this.game);
    if(this.askTownGoal(named&&named.kind==='building'&&this.game.visibleAt(named.x,named.z)?named:null,ids))return true;
    if(ids.length&&named&&(named.kind==='unit'||named.kind==='building')&&named.team!==0&&this.game.visibleAt(named.x,named.z)){
      void this.dispatch({kind:'assault',unitIds:ids.slice(0,ORDER_LIMIT),targetId:named.id,targetKind:named.kind}).catch(error=>this.presentationNotice(String(error),4));this.pushHud();return true;
    }
    const point=this.view.groundAt(cx,cy);
    if(!ids.length||!point){this.presentationNotice('Select fighters and choose a reachable destination.',3);return true;}
    if(!this.workerHost&&(ids.length>ORDER_LIMIT||this.game.selectedUnits().length>ORDER_LIMIT)){this.selectPlayerGroup(ids);this.game.issueMove(point.x,point.z,true);}
    else void this.dispatch({kind:'move',unitIds:ids,x:point.x,z:point.z,attackMove:true}).catch(error=>this.presentationNotice(String(error),4));
    this.pushHud();return true;
  }
  private groupDoubleClick(cx:number,cy:number,additive:boolean,at:number){
    if(additive||this.attackMoveArmed||this.moveMode||this.loggingMode||this.firebreakMode||this.waterDraft||this.game.state.placing){this.lastPlayerClick=null;return false;}
    const hit=this.view.pickEntity(cx,cy,this.game);
    if(hit?.kind!=='unit'||hit.team!==0){this.lastPlayerClick=null;return false;}
    const previous=this.lastPlayerClick;
    this.lastPlayerClick={id:hit.id,at,x:cx,y:cy};
    if(!previous||previous.id!==hit.id||at<previous.at||at-previous.at>350||Math.hypot(cx-previous.x,cy-previous.y)>8)return false;
    this.lastPlayerClick=null;
    const ids=sameKindOnScreen(this.game.state.units,hit,{minx:0,miny:0,maxx:this.canvas.clientWidth,maxy:this.canvas.clientHeight},(x,y,z)=>this.view.project(x,y,z));
    if(!ids.length)return false;
    this.selectPlayerGroup(ids);return true;
  }
  /** The pointer says what a click would do: a sword over an enemy while fighters are picked. */
  private showAim(x:number,y:number){
    const fighters=this.game.selectedUnits().some(playerCombatant),hit=fighters?this.view.pickEntity?.(x,y,this.game):null;
    const aim=fighters&&(this.attackMoveArmed||!!hit&&hit.team!==0&&this.game.isFoe(0,hit.team)&&this.game.visibleAt(hit.x,hit.z))?'attack':'';
    if(this.canvas.dataset.aim!==aim)this.canvas.dataset.aim=aim;
  }
  private updateDragPreview(alt=false,additive=false){const d=this.drag;if(!d||Math.hypot(d.x-d.sx,d.y-d.sy)<=8){this.view.previewUnitIds=null;return;}const x0=Math.min(d.sx,d.x),x1=Math.max(d.sx,d.x),y0=Math.min(d.sy,d.y),y1=Math.max(d.sy,d.y),ids=new Set<number>();const bounds={minx:x0,maxx:x1,miny:y0,maxy:y1};const combatIds=this.loggingMode||alt?null:boxPlayerCombatants(this.game.state.units,bounds,(x,y,z)=>this.view.project(x,y,z),additive);if(combatIds){this.view.previewUnitIds=new Set(combatIds);return;}const raidIds=this.loggingMode||alt?[]:boxRaiderIds(this.game,bounds,(x,y,z)=>this.view.project(x,y,z),additive);if(raidIds.length){this.view.previewUnitIds=new Set(raidIds);return;}for(const u of this.game.state.units){if(u.team!==0||u.hp<=0||u.shelterId)continue;const q=this.view.project(u.x,u.y+.6,u.z);if(!q.behind&&q.x>=x0&&q.x<=x1&&q.y>=y0&&q.y<=y1)ids.add(u.id);}this.view.previewUnitIds=ids;}
  private onPointerLeave=()=>{this.view.hoveredUnitId=null;this.canvas.title="";};
  gateFacing:GateFacing="north";
  /** How a palisade or stone wall is drawn, and the gates it gets. A line may do without one; a closed ring always has at least one. */
  wallShape:WallShape='line';/** a drawn ring also gets the ditch and towers this people builds */wallWorks=false;wallGates={line:1,ring:4};
  /** The wall being drawn now: preview and commit read the same plan. */
  drawnWall:DrawnWall|null=null;private wallVerdicts:WallVerdicts=new Map();
  wallGateCount(){return (this.wallShape??'line')==='line'?this.wallGates?.line??1:this.wallGates?.ring??4;}
  /** "Around my buildings": the line proposed, and what was pulled, pushed or moved by hand before it is laid. */
  private around:{edit:AroundEdit;near:{x:number;z:number};key:string;plan:DrawnWall|null}|null=null;
  private aroundDrag:{gate:number;from:{x:number;z:number};loop:{x:number;z:number}[];edit:AroundEdit}|null=null;
  private aroundPlan():DrawnWall|null{
    const type=this.game.state.placing;if(!isDrawnWall(type))return null;
    const a=this.around??={edit:newAround(),near:{x:this.view.look.x,z:this.view.look.z},key:'',plan:null},g=this.game,key=[type,this.wallGateCount(),a.edit.add.size,a.edit.cut.size,[...a.edit.add].reduce((v,k)=>v+k,0),[...a.edit.cut].reduce((v,k)=>v+k,0),JSON.stringify(a.edit.gates),g.state.buildings.length,g.state.buildings.filter(b=>b.hp>0).length].join();
    if(a.key===key)return a.plan;a.key=key;const seen=this.wallVerdicts??=new Map(),free=(x:number,z:number)=>{const k=`${type}:${x},${z}`;let v=seen.get(k);if(v===undefined)seen.set(k,v=g.placementIssue(type,x,z,0));return v===null||g.state.buildings.some(b=>b.team===0&&b.hp>0&&WALL_TYPES.has(b.type)&&Math.abs(b.x-x)<2&&Math.abs(b.z-z)<2)||naturalBarrier(g,x,z);};
    const cells=aroundCells(g,a.near,a.edit,0,free);return a.plan=planDrawnWall(g,type,'around',a.near,a.near,this.wallGateCount(),0,seen,{cells,gates:a.edit.gates});
  }
  private aroundPress(p:{x:number;z:number}){
    const plan=this.aroundPlan();this.aroundDrag=null;if(!plan||!this.around)return;const e=this.around.edit;let gate=-1,d=6,line=8;const gates=plan.cells.filter(c=>c.k==='g');
    gates.forEach((c,i)=>{const v=Math.hypot(c.x-p.x,c.z-p.z);if(v<d){d=v;gate=i;}});for(const c of plan.cells)line=Math.min(line,Math.hypot(c.x-p.x,c.z-p.z));
    if(gate>=0)e.gates=gates.map(c=>({x:c.x,z:c.z}));else if(line>=8)return;
    this.aroundDrag={gate,from:p,loop:plan.cells.map(c=>({x:c.x,z:c.z})),edit:{add:new Set(e.add),cut:new Set(e.cut),gates:e.gates.map(q=>({...q}))}};
  }
  private aroundMove(p:{x:number;z:number}){
    const m=this.aroundDrag,a=this.around;if(!m||!a)return;
    if(m.gate>=0){a.edit.gates=m.edit.gates.map((q,i)=>i===m.gate?{x:p.x,z:p.z}:q);return;}
    const out=!insideLoop(m.loop,p.x,p.z),next:AroundEdit={add:new Set(m.edit.add),cut:new Set(m.edit.cut),gates:a.edit.gates},n=Math.max(1,Math.ceil(Math.hypot(p.x-m.from.x,p.z-m.from.z)/4));
    for(let i=0;i<=n;i++)for(const k of lineBrush({x:m.from.x+(p.x-m.from.x)*i/n,z:m.from.z+(p.z-m.from.z)*i/n}))if(out){next.add.add(k);next.cut.delete(k);}else{next.cut.add(k);next.add.delete(k);}
    a.edit=next;
  }
  resetAround(){this.around=null;this.aroundDrag=null;this.updateGhost(true);this.pushHud();}
  buildAround(){const plan=this.aroundPlan();if(plan&&!plan.issue){this.setPlacing(null);this.commitWall(plan);}this.pushHud();}
  private commitWall(plan:DrawnWall){
    const group:PlacementUndo[]=[];let stock=stockSnapshot(this.game);
    const each=(b:Building)=>{const now=stockSnapshot(this.game);group.push({buildingId:b.id,spent:stockSpent(stock,now),placedAt:performance.now()});stock=now;};
    const {laid,reason}=layDrawnWall(this.game,plan,0,each),more=this.wallWorks&&laid.length?layWallWorks(this.game,plan,0,each).text:'';
    if(laid.length){this.lastPlacement=group.length>1?{...group[0],group}:group[0];(this.placementHistory??=[]).push(this.lastPlacement);}
    this.drawnWall=null;this.view.setLinePreview([]);this.game.banner(more?`${reason} · then ${more}`:reason,5);
  }
  setWallWorks(on:boolean){this.wallWorks=on;this.pushHud();}
  setWallShape(shape:WallShape){this.around=null;this.aroundDrag=null;this.wallShape=shape;this.drawnWall=null;this.plotStart=null;this.updateGhost(true);this.pushHud();}
  setWallGates(n:number){const ring=this.wallShape!=='line',v=Math.max(ring?1:0,Math.min(DRAWN_WALL.maximumGates,Math.round(n)));this.wallGates={...this.wallGates,[ring?'ring':'line']:v};this.updateGhost(true);this.pushHud();}
  /** Show on the ground what keeps a building from growing: the ground it wants, and what stands on it. */
  showGrowth(blockers:readonly {x:number;z:number;w:number;d:number}[],to:{x:number;z:number;w:number;d:number}|null){this.view.setGrowHint?.(blockers.length?blockers:[],to);}
  /** Road tool: drag from place to place, or click several places and lay it. Preview and order read one plan. */
  roadMode=false;/** the next click takes a road up instead */roadRemoving=false;roadStops:{x:number;z:number}[]=[];drawnRoad:DrawnRoad|null=null;private roadPress:{x:number;z:number;px:number;py:number}|null=null;private nextRoadAt=0;
  setRoadMode(on:boolean){
    if(on&&!roadsPossible(this.game)){this.game.banner('Roads are not part of this world',3);return;}
    if(on)this.setPlacing(null);
    this.roadMode=on;this.roadRemoving=false;this.roadStops=[];this.drawnRoad=null;this.roadPress=null;this.view.setRoadPreview?.(null,true);
    if(on){this.moveMode=false;this.firebreakMode=false;this.waterDraft=null;this.canvas.focus();}this.pushHud();
  }
  setRoadRemoving(on:boolean){this.roadRemoving=on;this.roadStops=[];this.previewRoad(true,false);this.pushHud();}
  dropRoadStop(){this.roadStops=this.roadStops.slice(0,-1);this.previewRoad(true,false);this.pushHud();}
  /** Only the points clicked, without the stretch to the pointer. */
  canLayRoad(){return this.roadStops.length>1&&planDrawnRoad(this.game,this.roadStops).issue===null;}
  layRoad(stops=this.roadStops){
    const plan=planDrawnRoad(this.game,stops),{road,reason}=layDrawnRoad(this.game,plan,0);this.game.banner(reason,5);
    if(road){this.lastPlacement={buildingId:-1,road:road.id,spent:{},placedAt:performance.now()};(this.placementHistory??=[]).push(this.lastPlacement);this.roadStops=[];}
    else try{this.audio?.play('invalid');}catch{/* cue is optional */}
    this.roadPress=null;this.previewRoad(true,false);this.pushHud();
  }
  private removeRoadAt(p:{x:number;z:number}){
    let near:{id:number;d:number}|null=null;for(const c of routeCorridors(this.game))if(c.surface?.team===0){const d=corridorGap(c,p.x,p.z);if(d<5&&(!near||d<near.d))near={id:c.id,d};}
    this.game.banner(near?takeUpRoad(this.game,0,near.id).reason:'Click on one of your roads',4);this.pushHud();
  }
  private roadPoint(p:{x:number;z:number}){
    if(this.roadRemoving){this.removeRoadAt(p);return;}
    const last=this.roadStops.at(-1);
    if(last&&Math.hypot(last.x-p.x,last.z-p.z)<4){if(this.roadStops.length>1)this.layRoad();return;} // the last place again: that is the whole road
    if(this.roadStops.length>=DRAWN_ROAD.maximumStops){this.game.banner('That is as many points as one road can have. Lay it, then draw on.',3);return;}
    this.roadStops=[...this.roadStops,{x:p.x,z:p.z}];this.previewRoad(true,false);this.pushHud();
  }
  private roadRelease(px:number,py:number){
    const press=this.roadPress,g=this.view.groundAt(px,py);this.roadPress=null;if(g&&this.roadRemoving){this.removeRoadAt(g);return;}if(!g){this.previewRoad(true,false);return;}
    if(press&&!this.roadStops.length&&Math.hypot(px-press.px,py-press.py)>10)this.layRoad([press,g]);else this.roadPoint(g);
  }
  private previewRoad(force=false,pointer=true){
    const now=performance.now();if(!force&&now<this.nextRoadAt)return;this.nextRoadAt=now+110;
    const g=pointer?this.view.groundAt(this.pointer.x,this.pointer.y):null,start=this.roadRemoving?[]:this.roadStops.length?this.roadStops:this.roadPress?[this.roadPress]:[],last=start.at(-1);
    const stops=g&&last&&Math.hypot(g.x-last.x,g.z-last.z)>4?[...start,{x:g.x,z:g.z}]:start;
    const plan=this.drawnRoad=stops.length>1?planDrawnRoad(this.game,stops):null;this.view.setRoadPreview?.(plan?.line.length?plan.line:null,plan?.issue===null);
  }
  /** GW-08 / T8 (Grok): quarter-turn for the current placement; preview and commit both read it. */
  quarterTurn=false;turnCount=0;
  /** GW-02 / T9 (Grok): a farm drag wider than one field becomes several fields with headlands. */
  fieldArea:FieldAreaPlan|null=null;
  /** A dragged field with ground in it that cannot be farmed: the same rectangle cut to what will be planted, on the field grid. */
  fieldTrim:PaintPlan|null=null;private fieldTrimCells:PaintCache=new Map();private fieldNote='';
  fieldSnap:SnapResult|null=null;
  private fertilityKey='';private fertilityCellsKey='';
  /** Toggle the quarter turn for a turnable building (R key or the Rotate button). */
  rotatePlacement(dir:1|-1=1){const t=this.game.state.placing;if(!t||!orientableBuilding(t)||(scalablePlot(t)&&this.plotSize))return false;this.turnCount=(this.turnCount+dir+4)%4;this.quarterTurn=this.turnCount%2===1&&turnableBuilding(t);this.updateGhost(true);this.pushHud();return true;}
  /** True while a gate or any turnable building is being placed: the rotate buttons and R/Q/E keys act. */
  canRotateAnyPlacement(){return this.game.state.placing==='gate'||this.canRotatePlacement();}
  /** One explicit step: -1 left (Q), +1 right (E or R). Gates step their four facings; other buildings flip the quarter turn. */
  rotatePlacementBy(dir:1|-1){
    if(this.game.state.placing==='gate'){this.setGateFacing(rotateGateFacing(this.gateFacing,dir));return true;}
    return this.rotatePlacement(dir);
  }
  canRotatePlacement(){const t=this.game.state.placing;return !!t&&t!=='gate'&&orientableBuilding(t);}
  private gateFacingExplicit=false;
  ghostPos = { x: 0, z: 0 };
  plotStart: {x:number;z:number}|null=null;
  plotPointerStart:{x:number;y:number}|null=null;
  plotSize: PlotSize|undefined;
  bridgeSpan: BridgeSpan|undefined;
  plotWidth=1;plotDepth=1;
  plotPreviewKey="";
  slopeNoteKey="";
  private nextFieldPreviewAt=0;
  /** Free-form painted fields (fieldPaint.ts): a brush drag paints cells; releasing commits the connected pieces as fields. */
  paintMode=false;paintBrush:number=FIELD_PAINT_RULES.defaultBrush;
  private paintCells=new Set<string>();private paintLast:{x:number;z:number}|null=null;private paintStroking=false;private paintCache:PaintCache=new Map();private paintKey='';
  setPaintMode(on:boolean){
    if(on){
      if(this.game.state.placing!=='farm')this.setPlacing('farm');
      if(this.game.state.placing!=='farm')return;
      this.clearPaint();this.paintMode=true;this.game.banner(`Paint field — drag to paint · [ ] brush size (${this.paintBrush}) · release lays out the field`,4);
    }else{this.paintMode=false;this.clearPaint();this.view.setLinePreview([]);}
    this.nextFieldPreviewAt=0;this.updateGhost(true);this.pushHud();
  }
  resizePaintBrush(delta:number){this.paintBrush=clampBrush(this.paintBrush+delta);this.paintKey='';this.updateGhost(true);this.game.banner(`Brush ${this.paintBrush} · [ ] smaller / larger`,2);this.pushHud();}
  private clearPaint(){this.paintCells=new Set();this.paintLast=null;this.paintStroking=false;this.paintCache=new Map();this.paintKey='';}
  private stampPaint(g:{x:number;z:number}){paintStroke(this.paintCells,this.paintLast,g,this.paintBrush);this.paintLast={x:g.x,z:g.z};this.updateGhost(true);}
  /** Painted cells plus the hover brush, tinted by fertility (green = more fertile), red where the rectangle rules refuse. */
  private updatePaintPreview(force:boolean){
    this.view.setGhost(null,0,0,0,false);this.view.setFieldSnap([]);
    const g=this.view.groundAt(this.pointer.x,this.pointer.y),cells=new Set(this.paintCells);
    if(g&&!this.paintStroking)for(const k of brushCells(g.x,g.z,this.paintBrush))cells.add(k);
    const key=`${cells.size}|${this.paintBrush}|${this.paintStroking?1:0}|${[...cells].slice(-3).join(';')}`;
    if(!force&&key===this.paintKey)return;this.paintKey=key;
    const plan=planPaintedFields(this.game,cells,0,this.paintCache),C=FIELD_SHAPE_RULES.cellMetres;
    const good=plantedCells(plan);
    this.view.setFieldSheet?.(good.length?good:plan.cells.map(c=>({x:c.x,z:c.z,w:C,d:C})),good.length>0);
    const area=plan.fields.reduce((a,f)=>a+f.area,0),short=plan.dropped.length?` · ${plan.dropped.reduce((a,d)=>a+d.cells,0)} cells too small`:'';
    this.game.state.placeIssue=null;
    this.game.banner(plan.cells.length?`${plan.fields.length} field${plan.fields.length===1?'':'s'} · ${area.toFixed(1)} plots · ${plan.seeds} seeds${plan.blocked?` · left out: ${paintRefusalSummary(plan)}`:''}${short} · brush ${this.paintBrush}`:`Paint field · brush ${this.paintBrush} · [ ] size`,3);
  }
  private commitPaint(){
    this.paintStroking=false;this.paintLast=null;
    const plan=planPaintedFields(this.game,this.paintCells,0);
    if(!plan.fields.length){this.game.banner(plan.cells.length?(plan.dropped[0]?.reason??paintRefusalSummary(plan))||'No field could be laid out there':'Paint over open ground to lay out a field',3);}
    else{const placed=placePaintedFields(this.game,plan,0);this.game.banner(placed.length?`${placed.length} field${placed.length>1?'s':''} laid out · ${placed.reduce((a,f)=>a+f.area,0).toFixed(1)} plots${placed.length<plan.fields.length?' · ran short of seeds':''}`:'No field could be laid out there',3);}
    this.clearPaint();this.updateGhost(true);this.pushHud();
  }
  resizePlot(delta:number,depth=false){
    if(this.paintMode&&this.game.state.placing==='farm'){this.resizePaintBrush(delta);return;}
    if(depth)this.plotDepth=Math.max(1,Math.min(maximumPlotAxisMultiple(this.game.state.placing??"farm"),this.plotDepth+delta));else this.plotWidth=Math.max(1,Math.min(maximumPlotAxisMultiple(this.game.state.placing??"farm"),this.plotWidth+delta));
    this.updateGhost(true);this.game.banner(`Plot ${this.plotWidth} × ${this.plotDepth} · [ ] width · Shift+[ ] depth`,3);this.pushHud();
  }
  private importSequence = 0;
  disposed = false;
  ro: ResizeObserver | null = null;
  failFrames = 0;
  /** Display settings: what the player chose and what is in force. The only thing that may lower the picture automatically, and only for knobs left on Auto. */
  gfx!: GraphicsSettings;

  constructor(canvas: HTMLCanvasElement, hud: HudFn) {
    this.canvas = canvas;
    this.hud = hud;
    this.game = new Game();
    this.view = new WorldView(canvas);
    this.audio = new GameAudio();
    this.game.muted = this.audio.settings.muted;
    this.autosave=new AutosaveController({onFailed:reason=>{try{window.dispatchEvent(new CustomEvent('hearthwild:autosave-failed',{detail:{reason}}));}catch{/* cue only */}},onCommitted:()=>{try{window.dispatchEvent(new CustomEvent('hearthwild:autosaved'));}catch{/* cue only */}},getGame:()=>this.game,allowed:()=>!this.disposed&&!this.sandbox&&!this.workerHost&&!this.workerBridgeTransition&&!this.lifecycleBusy&&!this.closing,onMainThreadWork:work=>this.profile.recordMainThreadWork(work)});
    this.profile.setAutosaveReporter(()=>this.autosave.report(),()=>this.autosave.resetMeasurements());
    this.game.quality = this.view.quality;
    this.bindNativeCallbacks(this.game);
    const own=loadChoices(),fight=isFieldPage((window as unknown as {__hwSearch?:string}).__hwSearch??location.search);
    // two armies need every picture the machine can make: the battle page starts plain, and he can turn it up
    this.gfx = new GraphicsSettings((e, changed) => this.applyEffective(e, changed),undefined,fight?{...own,graphics:own.graphics==='auto'?'low':own.graphics,trees:own.trees==='auto'?1:own.trees}:own);
    this.gfx.start();
    this.view.onContextLost = () => { this.safetyLower('the graphics context was lost'); };
    this.view.onContextRestored = () => {
      try {
        this.gfx?.hold();this.view.rebuild(this.game);
        this.view.resize();
        this.game.banner("The island steadies", 2);
        this.pushHud();
      } catch {
        this.safetyLower('the scene could not be rebuilt');
        try {
          this.gfx?.hold();this.view.rebuild(this.game);
        } catch {
          /* stay paused on lost context */
        }
      }
    };
    this.bind();
    this.view.resize();
    this.ro = new ResizeObserver(() => this.view.resize());
    this.ro.observe(canvas.parentElement || canvas);
    // begin() publishes the first HUD after the tribes and world exist.
    this.installProbe();
    (window as unknown as { __engine?: Engine }).__engine = this;
  }

  /** Set when a stored village was not restored at boot: the start screen shows `Restore failed: <reason>` with Try again. The copies are kept (bootRestore.ts). */
  restoreFailure:{reason:string;kept:number;unsafe:string[]}|null=null;
  /** Put the kept copies back into the active slots so the next boot can try again. */
  retryRestore():number{try{return restoreKeptSlots(saveStorage,SAVE_KEY);}catch{return 0;}}
  private titleOpen=false;
  private titlePreview:Game|null=null;
  setTitleVisible(open:boolean,preview=false){
    this.titleOpen=open;
    if(preview)this.titlePreview=this.game;
    if(!open)this.titlePreview=null;
    this.profile?.presentation.interrupt();
    this.keys?.clear();
    this.last=performance.now();
  }
  /** True on a sandbox page: this engine never reads or writes a saved village. */
  private sandbox=false;
  /** How far the small map is drawn in when it opens: a sandbox shows only its own ground. */
  mapZoom=1;
  /** Show one ready-made game on a page of its own (/?sandbox=build). */
  beginSandbox(game:Game){
    this.sandbox=true;this.game=game;this.game.quality=this.view.quality;this.bindNativeCallbacks(game);
    try{identifyScore(this.audio,game);this.audio.unlock();}catch{/* audio unavailable */}
    loadProgress.reach('scene');this.gfx?.hold();this.view.rebuild(game);this.homeLook();this.view.resize();
    this.running=true;this.last=performance.now();this.view.renderer.setAnimationLoop(t=>this.frame(t));this.pushHud();
  }
  begin(opts:{skipRestore?:boolean}={}) {
    if (this.running && this.game.started && !this.game.awaitingStart) {
      this.pushHud();
      return;
    }
    this.restoreFailure=null;
    const restoreStarted=Date.now();
    const present=hasSave();let saved:ReturnType<typeof loadBootVillage>=null,restoredVillage=false;
    if(!present||opts.skipRestore)clearRestoreAttempt(browserMarkStore()); // nothing to restore: no stale marker may outlive this start
    if(present){
      const mark=browserMarkStore();
      // Never plant a boot-loop marker on storage that cannot clear it.
      // Leave held saves untouched if recovery cannot safely rotate slots.
      const canClear=typeof mark.removeItem==='function';
      const interrupted=opts.skipRestore||!canClear?false:beginRestoreAttempt(mark,restoreStarted);
      const chars=saveSlotChars(),reasons:string[]=[];
      if(!opts.skipRestore&&!interrupted&&chars<=MAX_RESTORE_CHARS){try{saved=loadBootVillage(reasons);}catch(e){reasons.push(e instanceof Error?e.message:String(e));}}
      const decision=decideRestore({skipRestore:!!opts.skipRestore,present,interrupted,chars,loadable:!!saved,reasons});
      if(decision.action==='fresh'){
        if(!canClear)throw new Error('The saved village could not be restored safely. Storage cannot clear recovery markers. The original remains in place.');
        saved=null;
        const q=decision.quarantine?quarantineSlots(saveStorage,SAVE_KEY,[{slot:'primary',slotKey:SAVE_KEY},{slot:'backup',slotKey:SAVE_KEY+':bak'},{slot:'protected',slotKey:SAVE_KEY+':protected'}],decision.failure??'new game after skipped restore',Date.now()):{kept:0,unsafe:[]};
        if(decision.failure)this.restoreFailure={reason:decision.failure+(q.unsafe.length?'; the originals were left in place because a spare copy could not be written':''),kept:q.kept,unsafe:q.unsafe};
        clearRestoreAttempt(mark);
      } else restoredVillage=true;
    }
    const storedVillage=restoredVillage;
    try {
      if(saved){loadProgress.reach('save');this.game=saved;this.profile.personMethods.attach(this.game);this.game.quality=this.view.quality;this.bindNativeCallbacks(this.game);}
      else {loadProgress.reach('terrain');{const w=firstWorld();this.game.reset(undefined,FIRST_BOOT_GENERATION,w.request);this.game.awaitingStart = true;}}
      if(this.game.awaitingStart){this.game.enterIsland();if(firstWorld().wildCraft)enableWildCraft(this.game);}
      this.game.state.paused = false; // the village starts running; pausing is the player's choice
      // GameAudio owns the one-shot gesture listeners and removes them on disposal.
      try{identifyScore(this.audio,this.game);this.audio.unlock();}catch{/* audio unavailable */}
      loadProgress.reach('scene');this.gfx?.hold();this.view.rebuild(this.game);
      this.homeLook();
      this.view.resize();
    } catch (err) {
      console.error(err);
      if(storedVillage)throw err;
      this.safetyLower('the scene could not be built');
      try {
        this.game.reset(undefined,FIRST_BOOT_GENERATION,{difficulty:'normal',outerIslesVersion:1,ownShoresVersion:1});
        this.game.enterIsland();
        this.game.state.paused = false;
        this.gfx?.hold();this.view.rebuild(this.game);
        this.homeLook();
        this.view.resize();
      } catch (err2) {
        console.error(err2);
        this.running = false;
        throw err2 instanceof Error ? err2 : new Error("The camp could not be raised.");
      }
    }
    this.running = true;
    this.last = performance.now();
    loadProgress.reach('frame');
    this.view.renderer.setAnimationLoop((t) => this.frame(t));
    this.pushHud();
    if(restoredVillage)finishRestoredBoot(browserMarkStore(),restoreStarted,window);
  }

  /** The last fresh-world arguments (start screen or New world form), so "Begin again" keeps the same world options (Full Hearthwild etc). Session-only; absent after a page reload. */
  private lastWorldArgs:{request:WorldRequest;previewRiverbanks:boolean;wildCraft:boolean}|null=null;
  /** Restart with the options of the last fresh world when known, else the plain legacy restart. */
  async beginAgain():Promise<boolean>{
    const a=this.lastWorldArgs;
    if(a&&!(this.originalGame&&!this.game.testMode))return this.configureNewWorld({...a.request,skin:a.request.skin},a.previewRiverbanks,a.wildCraft);
    return this.restart(undefined,21,true);
  }
  /** `seed` (favourite seeds): build exactly this world; absent = the allocator's fresh seed, as always. */
  async configureNewWorld(request:WorldRequest,previewRiverbanks=false,wildCraft=false,seed?:number,anyway=false):Promise<boolean>{
    if(this.originalGame&&!this.game.testMode)return false;
    this.lastWorldArgs={request:{...request},previewRiverbanks,wildCraft};
    return this.restart({...request,geologyVersion:1,forestEcologyVersion:1,mountainVersion:1,outerIslesVersion:1,ownShoresVersion:1,climateVersion:1},previewRiverbanks&&this.game.testMode?19:21,wildCraft,seed,anyway); // fresh worlds carry the geology layer; saved v21 worlds without the flag regenerate unchanged
  }

  enterIsland() {
    this.audio.unlock();
    this.game.enterIsland();
    this.canvas.focus();
    this.pushHud();
  }

  enterAsBand() {
    this.audio.unlock();
    this.game.enterAsBand();
    this.canvas.focus();
    this.pushHud();
  }

  hasSavedGame() {
    return hasSave();
  }
  /** Freeze the authoritative owner, keep protected checkpoints intact, and
   * wait for IndexedDB. A successful enqueue alone cannot authorize a reload. */
  async saveForUpdate(reload:(savedTime?:number)=>void):Promise<string>{
    if(!this.commandReady||this.restoreFailure)return 'Village unavailable. Update postponed.';
    const t=this.beginLifecycle(),paused=t.game.state.paused,lab=t.game.testMode;let switching=false;
    try{
      await this.pauseLifecycleOwner(t);
      const result=await this.checkpointService.save(lab?'test-lab':'village',!!lab,true);
      if(result.status!=='committed'||!result.checkpoint)return result.reason;
      await saveStorage.flush();
      if(!this.currentLifecycle(t))return 'Village changed. Update postponed.';
      if(saveStorage.status().pending||!await saveStorage.verifyDurable(lab?labSaveKey():SAVE_KEY,result.checkpoint.serialized)||!this.currentLifecycle(t))
        return 'Save could not be confirmed. The village is still open.';
      await macrotask();
      if(!this.currentLifecycle(t))return 'Village changed. Update postponed.';
      if(!lab){
        const issue=updateRestoreIssue(saveSlotChars());
        if(issue)return issue;
      }
      reload(result.checkpoint.clock?.time??t.game.state.time);switching=true;
      // Suppress pagehide's second checkpoint while the page is departing.
      return '';
    }catch{return 'Could not save and reload. The village is still open.';}
    finally{
      if(!switching&&this.currentLifecycle(t)){
        try{if(!paused){if(t.host)await t.host.dispatch({kind:'pause',paused:false});else t.game.state.paused=false;}}
        finally{this.finishLifecycle(t);}
      }
    }
  }
  async saveNow():Promise<VillageSaveResult>{
    if(!this.commandReady)return{saved:false,message:'Village transition is still in progress'};
    const epoch=this.dispatchEpoch,lab=this.game.testMode;
    const result=await this.checkpointService.save(lab?'test-lab':'village',true);
    if(this.disposed||this.dispatchEpoch!==epoch)return{saved:false,message:'Village changed before saving finished'};
    let saved=result.status==='committed',message=saved?(lab?'Test Lab run saved':'Village saved'):result.reason;
    if(saved&&lab){
      try{await saveStorage.flush();saved=!!result.checkpoint&&!saveStorage.status().pending&&saveStorage.getItem(labSaveKey())===result.checkpoint.serialized;}catch{saved=false;}
      if(!saved)message='Test Lab save could not be verified. Keep the run open and export a village file.';
    }
    if(saved&&!lab){const protectedCopy=await this.checkpointService.save('protected',true);if(this.disposed||this.dispatchEpoch!==epoch)return{saved:false,message:'Village changed before saving finished'};if(protectedCopy.status!=='committed')message+=' · extra copy unavailable';}
    if(!this.workerHost){this.game.banner(message,5);this.pushHud();}
    return{saved,message};
  }
  async protectVillage():Promise<VillageSaveResult>{
    if(!this.commandReady)return{saved:false,message:'Village transition is still in progress'};
    const epoch=this.dispatchEpoch,result=await this.checkpointService.save('protected',true);
    if(this.disposed||this.dispatchEpoch!==epoch)return{saved:false,message:'Village changed before protection finished'};
    return{saved:result.status==='committed',message:result.status==='committed'?'Protected village saved':result.reason};
  }
  async shrinkMap():Promise<string>{
    return this.resizeMap(true);
  }
  async expandMap():Promise<string>{return this.resizeMap(false);}
  private async resizeMap(shrink:boolean):Promise<string>{
    if(!this.commandReady||!this.game.started||this.game.awaitingStart)return 'Open a village first.';
    const t=this.beginLifecycle(),lab=t.game.testMode;
    let next:PreparedVillage|undefined;
    try{
      await this.pauseLifecycleOwner(t);
      const before=await this.checkpointService.save(lab?'export':'protected',true);
      if(!this.currentLifecycle(t))return 'Village changed.';
      if(before.status!=='committed'||!before.checkpoint)throw Error('Could not secure the original map.');
      const raw=(shrink?shrinkLabCheckpoint:expandCheckpoint)(parseStoredSave(before.checkpoint.serialized) as ReturnType<typeof encodeGame>);
      next=await this.prepareVillage(raw,!!t.host,lab,t.game.revealMap);
      if(!this.currentLifecycle(t)){next.host?.dispose();return 'Village changed.';}
      await this.installVillageAsync(next,false,()=>this.currentLifecycle(t));
      this.pushHud();
      return (shrink?'Map shrunk to ':'Map expanded to ')+next.game.world.size+' m across. Save to keep it.';
    }catch(error){return error instanceof Error?error.message:'Map resize failed.';}
    finally{this.finishLifecycle(t);}
  }
  async exportVillage():Promise<VillageSaveResult>{
    if(!this.commandReady)return{saved:false,message:'Village transition is still in progress'};
    const epoch=this.dispatchEpoch;
    // Export remains available for storage recovery; its payload comes from the owner.
    const result=await this.checkpointService.save('export',true);
    if(this.disposed||this.dispatchEpoch!==epoch)return{saved:false,message:'Village changed before export finished'};
    if(result.status!=='committed'&&!result.checkpoint&&!this.workerHost&&this.game.started&&!this.game.awaitingStart){
      // A validator regression must never prevent the player from taking a
      // recovery copy. This is unvalidated JSON only, not an accepted save.
      try{const raw={...gameSnapshot(this.game),savedAt:Date.now()};return{saved:false,message:'Recovery file downloaded. Keep it until saving is repaired.',serialized:JSON.stringify(raw)};}catch{/* retain the original failure */}
    }
    return{saved:result.status==='committed',message:result.status==='committed'?'Village file prepared':result.reason,...(result.checkpoint?{serialized:result.checkpoint.serialized}:{})};
  }
  async archiveCurrentWorld(name?:string):Promise<string>{
    if(!this.commandReady||!this.game.started||this.game.awaitingStart)return 'No active village to save.';
    const t=this.beginLifecycle();
    try{
      const result=await this.checkpointService.save('export',true);
      if(!this.currentLifecycle(t)||result.status!=='committed'||!result.checkpoint)throw new Error('Could not capture the active village.');
      const entry=await archiveWorld(result.checkpoint.serialized,t.game.testMode?'lab':'campaign',name);
      return 'Saved: '+entry.name;
    }catch(error){return error instanceof Error?error.message:'Could not archive world.';}finally{this.finishLifecycle(t);}
  }
  async loadArchivedWorld(id:string):Promise<VillageImportResult>{
    if(this.originalGame)return {applied:false,saved:false,message:'Return to your campaign or make the Lab a campaign first.'};
    try{
      const owner=this.game,epoch=this.dispatchEpoch;
      const raw=await openSavedWorld(id);
      if(owner!==this.game||epoch!==this.dispatchEpoch||!this.commandReady)return {applied:false,saved:false,message:'The active village changed. Choose the world again.'};
      return await this.importVillage(new File([JSON.stringify(raw)],'saved-world.json',{type:'application/json'}));
    }catch(error){return {applied:false,saved:false,message:error instanceof Error?error.message:'Could not load saved world.'};}
  }
  /** Keep both worlds independently before replacing the primary campaign with the exact current Lab state. */
  async promoteTestSession():Promise<string>{
    if(!this.originalGame||!this.game.testMode)return 'Open the Test Lab first.';
    const t=this.beginLifecycle();let next:PreparedVillage|undefined,applied=false;
    loadProgress.start('save');this.sceneBuilding=true;
    try{
      await this.pauseLifecycleOwner(t);
      const result=await this.checkpointService.save('test-lab',true,true);
      if(!this.currentLifecycle(t)||result.status!=='committed'||!result.checkpoint)throw new Error('Could not capture the current Test Lab run.');
      if(!await saveStorage.verifyDurable(labSaveKey(),result.checkpoint.serialized))throw new Error('Could not verify the Test Lab checkpoint.');
      const original=saveStorage.getItem(SAVE_KEY);if(!original)throw new Error('The original campaign is missing; no world has been replaced.');
      await archiveWorld(original,'campaign','Previous campaign');
      await archiveWorld(result.checkpoint.serialized,'lab','Promoted Test Lab');
      if(!this.currentLifecycle(t))throw new Error('World changed during promotion.');
      next=await this.prepareVillage(parseStoredSave(result.checkpoint.serialized),!!t.host,false,false);
      if(next.host)await next.host.dispatch({kind:'pause',paused:true});else next.game.state.paused=true;
      await this.installVillageAsync(next,false,()=>this.currentLifecycle(t));applied=true;
      const originalHost=this.originalWorkerHost;this.originalGame=null;this.originalWorkerHost=null;if(originalHost&&originalHost!==next.host)originalHost.dispose();
      const saved=await this.checkpointService.save('village',true);
      const durable=saved.status==='committed'&&!!saved.checkpoint&&await saveStorage.verifyDurable(SAVE_KEY,saved.checkpoint.serialized);
      const message=durable?'Test Lab is now your campaign. Both worlds saved.':'Campaign opened; primary save failed. Both independent copies are safe.';
      this.lastLifecycle={operation:'promote-lab',mode:next.host?'worker':'main',save:saved.status};this.presentationNotice(message,6);return message;
    }catch(error){return error instanceof Error?error.message:'Could not promote Test Lab.';}finally{this.sceneBuilding=false;if(!applied){next?.host?.dispose();loadProgress.finish();}this.finishLifecycle(t);}
  }
  /** Go and live in a town of ours on another world. The old world is kept whole on the shelf of saved worlds and stands still meanwhile. */
  async goToWorld(colonyId:number):Promise<string>{
    if(this.originalGame||this.game.testMode||!this.commandReady)return 'Leave the test first.';
    const t=this.beginLifecycle();let raw:unknown,name='';
    try{
      const town=t.game.state.future?.colonies.find(c=>c.id===colonyId&&c.team===0);if(!town||town.people<1)return 'Nobody is there.';name=town.name;
      const saved=await this.checkpointService.save('export',true);if(!this.currentLifecycle(t)||saved.status!=='committed'||!saved.checkpoint)return 'The old world could not be kept safe first.';
      const home=JSON.parse(JSON.stringify(parseStoredSave(saved.checkpoint.serialized))) as {state:Game['state']},kept=home.state.future?.colonies.find(c=>c.id===colonyId);if(!kept)return 'Nobody is there.';
      const shelf=await archiveWorld(saved.checkpoint.serialized,'campaign',`Old world, left for ${name}`,undefined,true);
      let game:Game;const known=kept.map&&savedWorlds().some(w=>w.id===kept.map)?await openSavedWorld(kept.map):null;
      if(known){game=openGame(known);if(!resumeTown(game,kept,home.state))return 'That world could not be opened.';game.state.away!.home={id:shelf.id,name:game.state.away!.home.name,time:home.state.time};}
      else{game=new Game();const made=await runSliced(game.resetSteps(worldSeed(home.state.seed,kept.world,kept.id),21,worldRequest(home.state,kept.world)),{onProgress:f=>loadProgress.advance(f),cancelled:()=>!this.currentLifecycle(t)});if(made===undefined&&!this.currentLifecycle(t))return 'The voyage was broken off.';land(game,home.state,kept,shelf.id);}
      game.state.away!.home.towns=townsOf(home.state);
      raw=encodeGame(game);
    }catch(error){return error instanceof Error?error.message:'The voyage was broken off.';}finally{this.finishLifecycle(t);}
    const done=await this.importVillage(new File([JSON.stringify(raw)],'world.json',{type:'application/json'}),true);return done.applied?`You are at ${name}. The old world waits.`:done.message;
  }
  /** Home (null) or a town of ours on another world, from wherever the player is. */
  async switchWorld(colonyId:number|null):Promise<string>{
    const said=async(m:string)=>{this.presentationNotice(m,6);this.pushHud();return m;};
    if(this.game.state.away){if(colonyId!==null&&this.game.state.away.town.id===colonyId)return 'You are here.';const back=await this.returnHome();if(colonyId===null||this.game.state.away)return said(back);}
    return colonyId===null?'You are home.':said(await this.goToWorld(colonyId));
  }
  /** Where the player can go: home first, then every town of ours on another world with somebody in it. */
  worlds():{id:number|null;name:string;here:boolean}[]{
    const a=this.game.state.away,list=a?[...(a.home.towns??[])]:townsOf(this.game.state);if(a&&!list.some(t=>t.id===a.town.id))list.unshift({id:a.town.id,name:a.town.name});
    return list.length?[{id:null,name:'Home',here:!a},...list.map(t=>({...t,here:a?.town.id===t.id}))]:[];
  }
  private homeward=false;
  /** Nobody is left alive in the town the player is in: he is taken home, where the others live on. */
  private leaveTheDead(){if(this.homeward||this.game.state.away?.lost===undefined)return;this.homeward=true;setTimeout(()=>{if(this.disposed||this.game.state.away?.lost===undefined){this.homeward=false;return;}void this.switchWorld(null).finally(()=>{setTimeout(()=>{this.homeward=false;},20000);});},6000);}
  /** Back to the old world, with word of what has become of the town. The town's own map is kept for the next visit. */
  async returnHome():Promise<string>{
    if(!this.commandReady||!this.game.state.away)return 'This is home.';
    const t=this.beginLifecycle();let raw:unknown;
    try{
      const saved=await this.checkpointService.save('export',true);if(!this.currentLifecycle(t)||saved.status!=='committed'||!saved.checkpoint)return 'This world could not be kept safe first.';
      const town=report(t.game),from=t.game.state.away;if(!town||!from)return 'This is home.';const shelf=await archiveWorld(saved.checkpoint.serialized,'campaign',town.name,undefined,true);
      const home=JSON.parse(JSON.stringify(await openSavedWorld(from.home.id))) as {state:Game['state']};if(!takeReport(home.state,town,shelf.id,from.home.spent))return 'The old world does not know this town.';raw=home;
    }catch(error){return error instanceof Error?error.message:'The way home was lost.';}finally{this.finishLifecycle(t);}
    const done=await this.importVillage(new File([JSON.stringify(raw)],'world.json',{type:'application/json'}),true);return done.applied?'You are home. No time has passed here.':done.message;
  }
  /** `kept`: the outgoing world is already on the shelf. */
  async importVillage(file:File,kept=false):Promise<VillageImportResult>{
    const cancelled=():VillageImportResult=>({applied:false,saved:false,message:'Import cancelled — the active village changed.'});
    if(this.disposed||this.closing)return cancelled();
    if(this.originalGame){const message='Leave test mode before importing a village';this.presentationNotice(message,4);return{applied:false,saved:false,message};}
    const t=this.beginLifecycle();let next:PreparedVillage|undefined,applied=false;loadProgress.start('save');this.sceneBuilding=true;
    try{
      loadProgress.reach('save');const text=await file.text();if(!this.currentLifecycle(t))return cancelled();const raw=JSON.parse(text);checkOpenable(raw);
      next=await this.prepareVillage(raw,!!t.host);if(!this.currentLifecycle(t)){next.host?.dispose();return cancelled();}
      await this.pauseLifecycleOwner(t);
      if(!kept&&t.game!==this.titlePreview&&t.game.started&&!t.game.awaitingStart){const protectedCopy=await this.checkpointService.save('protected',true);if(!this.currentLifecycle(t))return cancelled();if(protectedCopy.status!=='committed'||!protectedCopy.checkpoint)throw new Error('Could not protect your current village. Download it before importing another save.');await archiveWorld(protectedCopy.checkpoint.serialized,'campaign');if(!this.currentLifecycle(t))return cancelled();}
      // Keep the outgoing village's recoverable primary too; never encode a projection.
      if(t.game!==this.titlePreview&&t.game.started&&!t.game.awaitingStart){await this.checkpointService.save('village',true);if(!this.currentLifecycle(t))return cancelled();}
      await this.installVillageAsync(next,false,()=>this.currentLifecycle(t));applied=true;const appliedEpoch=this.dispatchEpoch;
      const saved=await this.checkpointService.save('village',true);if(this.lifecycleSequence!==t.sequence||this.disposed||this.closing||this.game!==next.game||this.dispatchEpoch!==appliedEpoch)return{applied:true,saved:false,message:'Import completed; a newer village transition superseded saving'};const message=saved.status==='committed'?'Village imported; previous village kept as a protected checkpoint':'Village imported but local saving failed. Keep the original file.';
      this.lastLifecycle={operation:'import',mode:next.host?'worker':'main',save:saved.status};this.presentationNotice(message,5);return{applied:true,saved:saved.status==='committed',message};
    }catch(error){if(!applied&&!this.currentLifecycle(t))return cancelled();const detail=error instanceof Error?error.message:'Invalid village backup';this.presentationNotice(detail,5);return{applied,saved:false,message:detail};}
    finally{this.sceneBuilding=false;if(!applied){loadProgress.finish();if(next?.host)next.host.dispose();}this.finishLifecycle(t);}
  }
  private restoreVillage(restored:Game){this.installVillage({game:restored,host:null});}
  async resumeSaved(protectedOnly=false):Promise<void>{
    if(this.originalGame){await this.endTestSession();return;}const t=this.beginLifecycle();let next:PreparedVillage|undefined,applied=false;loadProgress.start('save');this.sceneBuilding=true;
    try{loadProgress.reach('save');await this.pauseLifecycleOwner(t);next=await this.savedVillage(!!t.host,protectedOnly);if(!this.currentLifecycle(t)){next.host?.dispose();throw new Error('Restore cancelled: active village changed');}
      if(protectedOnly&&t.game.started&&!t.game.awaitingStart){const saved=await this.checkpointService.save('village',true);if(!this.currentLifecycle(t))throw new Error('Restore cancelled: active village changed');if(saved.status!=='committed')throw new Error('Could not save the current village before restoring. Download it first.');}
      await this.installVillageAsync(next,false,()=>this.currentLifecycle(t));applied=true;const appliedEpoch=this.dispatchEpoch;if(protectedOnly)await this.checkpointService.save('village',true);
      if(this.lifecycleSequence!==t.sequence||this.disposed||this.closing||this.game!==next.game||this.dispatchEpoch!==appliedEpoch)throw new Error('Restore superseded by a newer transition');
      this.lastLifecycle={operation:'restore',mode:next.host?'worker':'main'};this.presentationNotice('Village restored · P to resume',4);
    }catch(error){if(this.currentLifecycle(t))this.presentationNotice(error instanceof Error?error.message:'Cannot restore save',4);throw error;}finally{this.sceneBuilding=false;if(!applied){loadProgress.finish();next?.host?.dispose();}this.finishLifecycle(t);}
  }
  /** Why the last new world was not made, in plain words; null when it was. */
  newWorldIssue:string|null=null;
  /** Put the village that is being left behind on the shelf of saved worlds. Null when it is safe there, else why not. A passing clash with an
   * autosave or another tab is tried again; it used to stop the new game for good (owner, 2026-12-24). */
  private async keepOutgoing(t:LifecycleToken):Promise<string|null>{
    const lab=t.game.testMode;let reason='';
    for(let i=0;i<3&&this.currentLifecycle(t);i++){
      const saved=await this.checkpointService.save(lab?'test-lab':'protected',true);
      if(saved.status==='committed'&&saved.checkpoint){
        try{await archiveWorld(saved.checkpoint.serialized,lab?'lab':'campaign');return null;}
        catch(error){reason=error instanceof Error?error.message:'it did not fit on the disk';}
        if(!this.currentLifecycle(t))return null;
        // The protected copy itself is written and checked: that is enough to go on when only the extra shelf copy did not fit.
        if(!lab&&await saveStorage.verifyDurable(SAVE_KEY+':protected',saved.checkpoint.serialized)){this.presentationNotice('Your last village is kept as the protected village; there was no room for another shelf copy.',8);return null;}
      }else reason=saved.reason;
      await new Promise(r=>setTimeout(r,250));
    }
    return `Your village could not be stored first: ${reason}`;
  }
  async restart(request?:WorldRequest,generation:18|19|20|21=21,wildCraft=false,seed?:number,anyway=false):Promise<boolean>{
    this.newWorldIssue=null;const t=this.beginLifecycle();let applied=false;loadProgress.start('new');this.sceneBuilding=true; // the loading screen covers the view: park the frame loop so no frame is drawn behind it
    try{await this.pauseLifecycleOwner(t);
      if(!anyway&&t.game!==this.titlePreview&&t.game.started&&!t.game.awaitingStart){const why=await this.keepOutgoing(t);if(!this.currentLifecycle(t))return false;if(why)throw new Error(why);}
      loadProgress.reach('terrain');await yieldToPaint();if(!this.currentLifecycle(t))return false;
      const game=new Game();
      // World making runs in slices between frames (the loading screen shows its stages); same code and random draws as game.reset.
      const made=await runSliced(game.resetSteps(seed,generation,{...request,difficulty:request?.difficulty??t.game.state.difficulty??'normal'}),{onProgress:f=>loadProgress.advance(f),cancelled:()=>!this.currentLifecycle(t),onSlice:sliceDiagnostics('world')});
      if(made===undefined&&!this.currentLifecycle(t))return false;
      game.enterIsland();game.state.paused=!!t.game.testMode;game.testMode=t.game.testMode;if(wildCraft===true)enableWildCraft(game);
      if(!this.currentLifecycle(t))return false;
      // Explicit fresh-world MAIN-mode replacement. Worker world creation is not implemented.
      await this.installVillageAsync({game,host:null},false,()=>this.currentLifecycle(t));applied=true;this.lastLifecycle={operation:'new-world',mode:'main'};this.pushHud();return true;
    }catch(error){this.newWorldIssue=error instanceof Error?error.message:'Could not create world';if(this.currentLifecycle(t))this.presentationNotice(this.newWorldIssue,5);return false;}finally{this.sceneBuilding=false;if(!applied)loadProgress.finish();this.finishLifecycle(t);}
  }

  private homeLook() {
    const c = this.game.campOf(0);
    this.view.look.set(c.x, this.game.height(c.x, c.z) + 0.55, c.z);
    this.faceClear(this.game,c);
  }
  /** Stand where no crown is between the eye and the people. */
  private faceClear(g:Game,c:{x:number;z:number}){this.view.yaw=clearYaw(c,(g.state.trees??[]).filter(t=>t.amount>0&&Math.hypot(t.x-c.x,t.z-c.z)<70),this.view.yaw,this.view.pitch,this.view.dist);}

  private bind() {
    const c = this.canvas;
    c.style.touchAction = "none";
    window.addEventListener("resize", this.onResize);
    for(const kind of ['pointerdown','keydown','wheel'])window.addEventListener(kind,this.observeInput,{capture:true,passive:true});
    for(const kind of ['pointerdown','pointerup','keydown','change'])window.addEventListener(kind,this.noteTouch,{capture:true,passive:true});
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("pagehide",this.onPageHide);
    window.addEventListener("beforeunload",this.onPageHide);
    c.addEventListener("pointerdown", this.onPointerDown);
    c.addEventListener("pointermove", this.onPointerMove);
    for(const kind of ['pointerdown','pointerup','click','keydown','change','input'])window.addEventListener(kind,this.awayActed);
    window.addEventListener('keydown',this.speedKey);try{if(new URLSearchParams(location.search).get('fps')==='1')this.showSpeed(true);}catch{/* no address here */}
    c.addEventListener("pointerleave",this.onPointerLeave);
    c.addEventListener("pointerup", this.onPointerUp);
    c.addEventListener("pointercancel", this.onPointerUp);
    document.addEventListener("pointerlockchange", this.onLockChange);
    document.addEventListener("pointerlockerror", this.lockRefused);
    window.addEventListener("wheel", this.onWheel, { passive: false });
    this.unbindMapPinch=bindMapPinch(c,factor=>this.zoomMap(factor));
    c.addEventListener("contextmenu", (e) => e.preventDefault());
    document.addEventListener("visibilitychange", this.onVis);
  }

  private onResize = () => this.view.resize();
  private onBlur = () => {
    this.walk.loose();
    this.keys.clear();
    this.simAccumulator = 0;
  };
  private backgroundTimer:ReturnType<typeof setInterval>|null=null;
  private backgroundCheckpoint:Promise<void>|null=null;
  private requestBackgroundCheckpoint(){
    if(this.titleOpen||this.sandbox)return;
    if(this.disposed||this.closing||this.lifecycleBusy||this.workerBridgeTransition)return;
    if(!this.workerHost){if(this.game.testMode)void this.checkpointService.save('test-lab',false);else saveGame(this.game);return;}
    if(this.backgroundCheckpoint)return;
    const owner=this.workerHost,epoch=this.dispatchEpoch;
    this.backgroundCheckpoint=(async()=>{const saved=await this.checkpointService.save(this.game.testMode?'test-lab':'village',false);if(this.workerHost===owner&&this.dispatchEpoch===epoch)this.lastLifecycle={operation:'background-checkpoint',mode:'worker',save:saved.status};})().catch(error=>console.error(error)).finally(()=>{this.backgroundCheckpoint=null;});
  }
  private onPageHide=()=>{this.requestBackgroundCheckpoint();};
  private onVis=()=>{
    this.profile.presentation.interrupt();
    this.keys.clear();this.simAccumulator=0;this.last=0;
    if(this.backgroundTimer){clearInterval(this.backgroundTimer);this.backgroundTimer=null;}
    if(document.visibilityState==='hidden'){
      this.requestBackgroundCheckpoint();let last=performance.now();
      this.backgroundTimer=setInterval(()=>{
        const now=performance.now(),dt=Math.min(1,Math.max(0,(now-last)/1000));last=now;
        if(this.disposed||this.closing||this.lifecycleBusy||this.workerBridgeTransition||this.game.state.paused||this.game.state.ended||!this.game.started)return;
        if(this.workerHost)this.workerHost.advanceWallTime(dt);
        else for(let i=0;i<Math.min(12,Math.ceil(dt*30));i++)this.game.step(1/30);
      },250);
    }
    if(document.visibilityState==='visible'){this.view.resize();if(this.audio.ctx?.state==='suspended')void this.audio.ctx.resume();}
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if(this.titleOpen)return;
    if(!(e.target as HTMLElement|null)?.closest?.('input,textarea,select,dialog[open]')&&this.walk.key(e,true)){e.preventDefault();return;}
    if(e.code==='Escape'&&this.waterDraft)this.cancelWaterEngineering();
    if(e.code==='Escape'&&this.sowing){this.setSowing(null);this.pushHud();return;}
    if(e.code==='Escape'&&this.roadMode){this.setRoadMode(false);return;}
    const target=e.target as HTMLElement|null;
    if(e.code==='KeyZ'&&(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&!target?.closest?.('input,textarea,select,[contenteditable=true]')){e.preventDefault();if(!e.repeat)this.undoViaKeyboard();return;}
    const rot=e.code==='KeyR'?(e.shiftKey?-1:1):e.code==='KeyQ'?-1:e.code==='KeyE'?1:0;
    if(rot&&this.canRotateAnyPlacement()&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!target?.closest?.('input,textarea,select,[contenteditable=true],dialog[open],[role=dialog]')){
      e.preventDefault();if(!e.repeat)this.rotatePlacementBy(rot);return;
    }
    this.keyboard.key(e);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.walk.key(e,false);
    this.keys.delete(e.code);
  };

  private scrolledAt=0;
  private onWheel = (e: WheelEvent) => {
    // UI scrolls itself: never preventDefault or zoom for events that start inside interface chrome.
    // Only the bare canvas (or empty page) owns the wheel: any other element, known HUD class or not, scrolls itself.
    if (!cameraOwnsWheel(e.target, this.canvas)) return;
    e.preventDefault();
    if(this.walk.band){if(performance.now()-this.scrolledAt>90&&e.deltaY){this.scrolledAt=performance.now();this.walk.scroll(e.deltaY);}return;}
    this.zoomMap(wheelZoomFactor(e));
  };

  /** Share the world zoom path with the minimap and its on-screen controls. */
  zoomMap(factor:number){
    if(this.firstPerson.active||this.disposed||this.sceneBuilding||!Number.isFinite(factor)||factor<=0||factor===1)return;
    this.view.zoomMap(factor);
  }

  private canvasXY(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private onPointerDown = (e: PointerEvent) => {
    if(this.sceneBuilding)return;
    if(this.firstPerson.active){this.firstPersonPointerDown(e);return;}
    this.keyboard.mode = false;
    this.canvas.focus();
    this.canvas.setPointerCapture(e.pointerId);
    const p = this.canvasXY(e);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    if (e.button === 1 || e.buttons === 4) {
      this.panDrag = { x: e.clientX, y: e.clientY };
      return;
    }
    if (e.button === 2) {
      this.rotDrag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
      return;
    }
    if (e.button === 0) {
      if(this.lineArmed){const g=this.view.groundAt(p.x,p.y);this.drag=null;if(g){this.lineDrag={x:g.x,z:g.z};this.showLine(null);}return;}
      if(this.waterDraft){this.drag=null;return;}
      if(this.roadMode){const g=this.view.groundAt(p.x,p.y);this.roadPress=g?{x:g.x,z:g.z,px:p.x,py:p.y}:null;this.drag=null;return;}
      if(this.paintMode&&this.game.state.placing==='farm'){const g=this.view.groundAt(p.x,p.y);this.paintStroking=true;this.paintLast=null;if(g)this.stampPaint(g);this.drag=null;return;}
      if (this.game.state.placing) {
        this.plotPointerStart={x:p.x,y:p.y};this.wallVerdicts=new Map();this.fieldTrimCells=new Map();
        this.plotStart=(scalablePlot(this.game.state.placing)||this.game.state.placing==="bridge"||linearStructure(this.game.state.placing))?this.view.groundAt(p.x,p.y):null;
        if(isDrawnWall(this.game.state.placing)&&this.wallShape==='around'){const at=this.plotStart;this.plotStart=null;if(at)this.aroundPress({x:at.x,z:at.z});}
        this.drag = null;
        return;
      }
      this.drag = { sx: p.x, sy: p.y, x: p.x, y: p.y };
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if(this.sceneBuilding)return;
    if(this.firstPerson.active){
      const held=document.pointerLockElement===this.canvas;
      if(this.walk.band&&(this.heldButtons||held)&&e.buttons!==this.heldButtons)this.walkButtons(e.buttons);
      if(held||e.buttons&3||this.fpRefused&&!this.firstPersonCursorFree)this.firstPersonLook(e.movementX,e.movementY);
      const r=this.canvas.getBoundingClientRect();this.fpEdge=held||!r.width?null:{x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height};
      return;
    }
    // Moving the pointer only looks. It must not make a picture wait for the rest of an open step.
    const looked=this.looking;this.looking=!this.workerHost;
    try{this.pointerMoved(e);}finally{this.looking=looked;}
  };
  private pointerMoved(e: PointerEvent){
    const p = this.canvasXY(e);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    if(this.lineDrag){this.showLine(this.view.groundAt(p.x,p.y));return;}
    const now=performance.now();
    if(!this.drag&&this.view.previewUnitIds)this.view.previewUnitIds=null;
    if(this.game.state.placing||this.roadMode||this.loggingMode||this.drag||this.panDrag||this.rotDrag)this.view.hoveredUnitId=null;
    else if(now>=this.nextHoverAt){this.nextHoverAt=now+(this.fps<30?350:160);this.view.hoveredUnitId=this.view.hoverPerson(p.x,p.y,this.game);this.showAim(p.x,p.y);const animal=this.view.hoveredUnitId===null?this.view.pickWildlife(p.x,p.y,this.game):null;this.canvas.title=animal?(animal.hp>0?`Wild ${animal.species} · click with hunters selected to hunt`:`${animal.species} carcass · ${Math.ceil(animal.carcass?.meat||0)} raw meat remains`):(this.view.hoveredUnitId===null?this.hoverBuildingTitle(p.x,p.y):"");}
    if (this.panDrag) {
      const dx = e.clientX - this.panDrag.x;
      const dy = e.clientY - this.panDrag.y;
      this.panDrag.x = e.clientX;
      this.panDrag.y = e.clientY;
      const sp = 0.04 * (this.view.dist / 30);
      const fx = -Math.sin(this.view.yaw);
      const fz = -Math.cos(this.view.yaw);
      const rx = Math.cos(this.view.yaw);
      const rz = -Math.sin(this.view.yaw);
      this.view.look.x += -rx * dx * sp + fx * dy * sp;
      this.view.look.z += -rz * dx * sp + fz * dy * sp;
      return;
    }
    if (this.rotDrag) {
      const dx = e.clientX - this.rotDrag.x;
      const dy = e.clientY - this.rotDrag.y;
      this.rotDrag.x = e.clientX;
      this.rotDrag.y = e.clientY;
      this.view.yaw -= dx * 0.005;
      this.view.pitch += dy * 0.004;
      return;
    }
    if (this.drag) {
      this.drag.x = p.x;
      this.drag.y = p.y;
      this.updateDragPreview(e.altKey,e.shiftKey);
    }
    if(this.paintMode&&this.paintStroking){this.looking=false;const g=this.view.groundAt(p.x,p.y);if(g)this.stampPaint(g);return;}
    this.updateGhost();
  }

  private onPointerUp = (e: PointerEvent) => {
    if(this.firstPerson.active){this.walkButtons(e.buttons);try{this.canvas.releasePointerCapture(e.pointerId);}catch{/* already released */}return;}
    try {
      this.canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    const p = this.canvasXY(e);
    this.pointer.x = p.x;
    this.pointer.y = p.y;
    if(e.button===0&&this.lineArmed){
      const from=this.lineDrag,ids=this.fighterIds();if(!from){return;}const to=this.view.groundAt(p.x,p.y),facing=this.lineFacing(to),at=this.lineMiddle(to);this.disarmLine();
      if(ids.length)void this.dispatch({kind:'column',unitIds:ids,action:'unfold',x:at.x,z:at.z,facing}).then(()=>this.pushHud()).catch(error=>this.presentationNotice(String(error),4));
      this.pushHud();return;
    }
    if(e.button===0&&this.roadMode){this.roadRelease(p.x,p.y);this.drag=null;return;}
    if(e.button===0&&this.waterDraft){this.leftClick(p.x,p.y,false);this.drag=null;return;}
    if (this.rotDrag && e.button === 2) {
      const moved = Math.hypot(e.clientX - this.rotDrag.sx, e.clientY - this.rotDrag.sy);
      this.rotDrag = null;
      if (moved < 6) this.rightClick(p.x, p.y,e.shiftKey);
      return;
    }
    this.rotDrag = null;
    this.panDrag = null;
    if(e.button===0&&this.paintMode&&this.paintStroking&&this.game.state.placing==='farm'){this.commitPaint();this.drag=null;return;}
    if (e.button === 0 && this.game.state.placing) {
      this.leftClick(p.x, p.y, e.shiftKey);
      this.plotStart=null;this.plotPointerStart=null;this.plotSize=undefined;
      this.drag = null;
      this.updateGhost();
      this.pushHud();
      return;
    }
    this.view.previewUnitIds=null;
    if (this.drag && e.button === 0) {
      this.drag.x=p.x;this.drag.y=p.y;
      const dx = this.drag.x - this.drag.sx;
      const dy = this.drag.y - this.drag.sy;
      if (Math.hypot(dx, dy) > 8) {
        const raidBox={minx:Math.min(this.drag.sx,this.drag.x),maxx:Math.max(this.drag.sx,this.drag.x),miny:Math.min(this.drag.sy,this.drag.y),maxy:Math.max(this.drag.sy,this.drag.y)};
        this.lastPlayerClick=null;this.attackMoveArmed=false;
        // Own fighters win a plain combat box, then hostile inspection retains
        // priority over civilians. Alt retains the existing animal gesture.
        const combatIds=this.loggingMode||e.altKey?null:boxPlayerCombatants(this.game.state.units,raidBox,(x,y,z)=>this.view.project(x,y,z),e.shiftKey);
        if(combatIds){this.selectPlayerGroup(combatIds);this.drag=null;return;} // a box takes those inside it, no more
        const raidIds=this.loggingMode||e.altKey?[]:boxRaiderIds(this.game,raidBox,(x,y,z)=>this.view.project(x,y,z),e.shiftKey);
        if(raidIds.length){
          if(this.workerHost)this.workerHost.select({selectedUnitIds:raidIds});
          else{this.game.clearSelect();for(const id of raidIds){const raider=this.game.state.units.find(u=>u.id===id);if(raider)this.game.selectEntity(raider,true);}}
          this.drag=null;this.pushHud();return;
        }
        if(this.captureInBox({minx:Math.min(this.drag.sx,this.drag.x),maxx:Math.max(this.drag.sx,this.drag.x),miny:Math.min(this.drag.sy,this.drag.y),maxy:Math.max(this.drag.sy,this.drag.y)},e.altKey)){this.drag=null;this.pushHud();return;}
        if(this.workerHost){
          const ids=e.shiftKey?this.game.selectedUnits().map(u=>u.id):[];
          for(const u of this.game.state.units){if(u.team!==0||u.hp<=0)continue;const point=this.view.project(u.x,u.y+.6,u.z);if(!point.behind&&point.x>=Math.min(this.drag.sx,this.drag.x)&&point.x<=Math.max(this.drag.sx,this.drag.x)&&point.y>=Math.min(this.drag.sy,this.drag.y)&&point.y<=Math.max(this.drag.sy,this.drag.y)&&!ids.includes(u.id))ids.push(u.id);}
          if(!ids.length){
            const box={minx:Math.min(this.drag.sx,this.drag.x),maxx:Math.max(this.drag.sx,this.drag.x),miny:Math.min(this.drag.sy,this.drag.y),maxy:Math.max(this.drag.sy,this.drag.y)},treeIds:number[]=[];
            for(const tree of this.game.state.trees){if(tree.amount<=0||!this.game.exploredAt(tree.x,tree.z))continue;if(projectedTreeInBox((x,y,z)=>this.view.project(x,y,z),tree,box))treeIds.push(tree.id);}
            if(treeIds.length){this.markTrees(treeIds);this.drag=null;this.pushHud();return;}
            if(this.gatherInBox(box)){this.drag=null;this.pushHud();return;}
          }
          this.workerHost.select({selectedUnitIds:ids});this.drag=null;this.pushHud();return;
        }
        const minx = Math.min(this.drag.sx, this.drag.x),
          maxx = Math.max(this.drag.sx, this.drag.x);
        const miny = Math.min(this.drag.sy, this.drag.y),
          maxy = Math.max(this.drag.sy, this.drag.y);
        // Animals are boxed like people: any species, wild or penned. Hunters already selected + animals alone = a hunt order; nobody selected = select the animals.
        const boxedAnimals=this.animalsInBox({minx,maxx,miny,maxy});
        const peopleBoxed=this.loggingMode?0:this.game.state.units.filter(u=>u.team===0&&u.hp>0&&this.boxHas({minx,maxx,miny,maxy},u.x,u.y+.6,u.z)).length;
        const animalIntent=boxAnimalIntent(this.game,{peopleBoxed,animals:boxedAnimals,loggingMode:this.loggingMode});
        if(animalIntent==='hunt'&&this.gatherInBox({minx,maxx,miny,maxy})){this.drag=null;this.pushHud();return;}
        if(animalIntent==='select'||animalIntent==='hunt'){selectAnimalGroup(this.game,boxedAnimals,e.shiftKey);this.drag=null;this.pushHud();return;}
        if (!e.shiftKey && !this.loggingMode) this.game.clearSelect();
        let picked = 0;
        for (const u of this.game.state.units) {
          if (this.loggingMode || u.team !== 0 || u.hp <= 0) continue;
          const p = this.view.project(u.x, u.y + 0.6, u.z);
          if (p.behind) continue;
          if (p.x >= minx && p.x <= maxx && p.y >= miny && p.y <= maxy) {
            u.selected = true;
            picked++;
          }
        }
        if(picked>0&&boxedAnimals.length)addAnimalsToSelection(this.game,boxedAnimals);
        for(const c of craftOf(this.game,0))if(!this.loggingMode&&this.boxHas({minx,maxx,miny,maxy},c.x,c.y,c.z)){c.picked=true;picked++;}
        if (picked === 0) {
          const ids: number[] = [];
          for (const tree of this.game.state.trees) {
            if (tree.amount <= 0 || !this.game.exploredAt(tree.x, tree.z)) continue;
            if (projectedTreeInBox((x,y,z)=>this.view.project(x,y,z),tree,{minx,maxx,miny,maxy})) ids.push(tree.id);
          }
          if (ids.length) this.markTrees(ids);
          else if(!this.loggingMode&&this.gatherInBox({minx,maxx,miny,maxy})){/* stone / animal order issued */}
          else if(this.loggingMode)this.game.banner("No trees in the box — drag across the trunks or crowns",3);
        }
      } else {
        if(!this.groupDoubleClick(p.x,p.y,e.shiftKey||e.altKey,e.timeStamp))this.leftClick(p.x,p.y,e.shiftKey);
      }
      this.drag = null;
      this.pushHud();
    }
  };

  private residentMovePoint(cx:number,cy:number,ground:{x:number;z:number}) {
    const people = this.game.selectedUnits();
    if (!people.length || !people.every(u => u.haulage === 'canoe') ||
      this.game.height(ground.x,ground.z) >= this.game.waterAt(ground.x,ground.z)) return ground;
    const water = this.view.waterAt(cx,cy,seaSurfaceY(this.game.world));
    return water && this.game.height(water.x,water.z) < this.game.waterAt(water.x,water.z) ? water : ground;
  }

  /** Plain drag box (no modifier): capture order for every boxed wild herd animal a pen can take, decided by
   *  boxDragIntent from what is inside the box (see BOX_CAPTURE_HINT). Returns false to fall through to ordinary selection. */
  captureInBox(box:{minx:number;maxx:number;miny:number;maxy:number},altKey=false):boolean{
    const inBox=(x:number,y:number,z:number)=>{const p=this.view.project(x,y,z);return !p.behind&&p.x>=box.minx&&p.x<=box.maxx&&p.y>=box.miny&&p.y<=box.maxy;};
    const animals=this.game.state.wildlife.filter(c=>c.hp>0&&this.game.visibleAt(c.x,c.z)&&inBox(c.x,this.game.height(c.x,c.z)+.6,c.z));
    if(!animals.length)return false;
    const ownUnitsBoxed=this.loggingMode?0:this.game.state.units.filter(u=>u.team===0&&u.hp>0&&inBox(u.x,u.y+.6,u.z)).length;
    const intent=boxDragIntent(this.game,{animals,ownUnitsBoxed,altKey,loggingMode:this.loggingMode});
    if(intent.mode!=='capture'){
      if(altKey&&!this.loggingMode&&!ownUnitsBoxed){this.game.banner('Nothing in the box can be captured — it needs a herd animal and a finished pen within reach',4);return true;}
      return false;
    }
    for(const o of intent.orders)void this.dispatch(o).catch(console.error);
    this.game.banner(`Capture ordered for ${intent.orders.length} animal${intent.orders.length>1?'s':''}`,3);return true;
  }

  private boxHas(box:{minx:number;maxx:number;miny:number;maxy:number},x:number,y:number,z:number){const p=this.view.project(x,y,z);return !p.behind&&p.x>=box.minx&&p.x<=box.maxx&&p.y>=box.miny&&p.y<=box.maxy;}
  /** Every wild animal in sight and every penned animal of the village whose body projects inside a drag box (any species). */
  animalsInBox(box:{minx:number;maxx:number;miny:number;maxy:number}){
    return animalsWhere(this.game,c=>this.boxHas(box,c.x,this.game.height(c.x,c.z)+.6,c.z));
  }

  /** Box-select of stone or huntable animals orders extraction through Game.issueGather (worker mode: a command). */
  gatherInBox(box:{minx:number;maxx:number;miny:number;maxy:number}):boolean{
    const inBox=(n:{x:number;z:number},y:number)=>{const p=this.view.project(n.x,y+.6,n.z);return !p.behind&&p.x>=box.minx&&p.x<=box.maxx&&p.y>=box.miny&&p.y<=box.maxy;};
    const stoneIds=this.game.state.stones.filter(n=>n.amount>0&&this.game.exploredAt(n.x,n.z)&&inBox(n,this.game.height(n.x,n.z))).map(n=>n.id).slice(0,512);
    const animalIds=this.game.state.wildlife.filter(c=>c.hp>0&&this.game.visibleAt(c.x,c.z)&&inBox(c,this.game.height(c.x,c.z))).map(c=>c.id).slice(0,512);
    if(!stoneIds.length&&!animalIds.length)return false;
    if(this.workerHost){void this.dispatch({kind:'gather-targets',stoneIds,animalIds}).catch(console.error);return true;}
    return orderGatherTargets(this.game,stoneIds,animalIds)>0||true;
  }

  /** Mine order for selected stone outcrops: same worker-mode command path as box-select gathering. */
  mineStones(ids:number[]):boolean{
    ids=ids.slice(0,512);if(!ids.length)return false;
    if(this.workerHost){void this.dispatch({kind:'gather-targets',stoneIds:ids,animalIds:[]}).catch(console.error);return true;}
    return orderGatherTargets(this.game,ids,[])>0;
  }

  /** Fell marks: in worker mode the real simulation owns them, so the order is sent as a command; otherwise the game takes it directly. */
  markTrees(ids:number[],clear=true){
    if(this.workerHost){void this.dispatch({kind:'mark-chop',treeIds:ids.slice(0,1024),clear}).catch(console.error);return;}
    this.game.markChop(ids,clear);
  }

  /** On a sandbox page: takes the next clicks on the ground, true when the click was used. */
  fieldClick:((p:{x:number;z:number})=>boolean)|null=null;
  /** The craft under the pointer. */
  private craftAt(cx:number,cy:number){
    let best:Craft|undefined,near=Infinity;for(const c of craftOf(this.game)){if(c.team!==0&&!this.game.visibleAt(c.x,c.z))continue;const lift=c.kind==='balloon'?5.5:0,p=this.view.project(c.x,c.y+lift,c.z),low=this.view.project(c.x,c.y,c.z),q=this.view.project(c.x,c.y+lift+AIRCRAFT[c.kind].span,c.z);if(p.behind)continue;const d=Math.min(Math.hypot(p.x-cx,p.y-cy),Math.hypot(low.x-cx,low.y-cy)),r=Math.max(22,Math.hypot(q.x-p.x,q.y-p.y));if(d<r&&d<near){near=d;best=c;}}
    return best;
  }
  /** Click a plane: it is picked. Click anything else then: it goes there and attacks. False when the click is for somebody else. */
  private airClick(cx:number,cy:number,additive:boolean,order=false):boolean{
    if(!this.game.state.air||this.game.state.placing||this.workerHost)return false;const mine=pickedCraft(this.game),c=this.craftAt(cx,cy);
    if(c?.team===0&&!order){if(additive)c.picked=!c.picked;else{this.game.clearSelect();c.picked=true;}this.game.onSfx('move');this.pushHud();return true;}
    if(!mine.length)return false;const others=this.game.selectedUnits().length>0;
    if(c&&c.team!==0){airOrder(this.game,mine,{craft:c});this.game.onSfx('move');this.pushHud();return true;}
    const e=this.view.pickEntity(cx,cy,this.game);if(e?.team===0&&!order)return false;
    const at=e&&this.game.isFoe(0,e.team)?e:undefined,p=at??this.view.groundAt(cx,cy);if(!p)return false;airOrder(this.game,mine,at?{at}:{ground:{x:p.x,z:p.z}});this.game.onSfx('move');this.pushHud();return !others;
  }
  pickCraft(kind:string){const l=craftOf(this.game,0).filter(c=>c.kind===kind),all=l.length>0&&l.every(c=>c.picked);if(all){this.lookAt(l[0].x,l[0].z);return;}this.game.clearSelect();for(const c of l)c.picked=true;this.pushHud();}
  tellCraft(o:'free'|'stop'){airOrder(this.game,pickedCraft(this.game),o==='free'?{free:true}:{stop:true});this.pushHud();}
  /** In first person: what is to be built stands where one looks; the left button sets it down, the right one lets it be. True when the press was for that. */
  placeOnFoot(button:number):boolean{
    const t=this.game.state.placing;if(!t||!this.walk.band)return false;if(button===2){this.setPlacing(null);this.pushHud();return true;}if(button!==0)return true;
    this.aimPlacement();const at=this.footAim();if(!at){this.game.banner('Look at the ground nearer by',1.5);return true;}
    if((linearStructure(t)||t==='bridge')&&!this.plotStart){this.plotStart=at;this.presentationNotice('Now look where it ends and click',3);this.pushHud();return true;}
    this.leftClick(this.pointer.x,this.pointer.y,false);this.plotStart=null;return true;
  }
  private footGhostAt=0;
  private footAim(){const g=this.view.groundAt(this.pointer.x,this.pointer.y),b=this.firstPerson.body;return g&&Math.hypot(g.x-b.x,g.z-b.z)<70?g:null;}
  private aimPlacement(){this.pointer.x=this.canvas.clientWidth/2;this.pointer.y=this.canvas.clientHeight/2;}
  leftClick(cx: number, cy: number, additive: boolean) {
    this.clickMark?.(cx,cy,false);
    if(this.sandbox&&this.fieldClick){const p=this.view.groundAt(cx,cy);if(p&&this.fieldClick(p)){this.pushHud();return;}}
    if(this.airClick(cx,cy,additive))return;
    if(this.attackMoveArmed&&(this.game.state.placing||this.loggingMode||this.firebreakMode||this.waterDraft||this.moveMode))this.attackMoveArmed=false;
    if(this.attackMoveClick(cx,cy))return;
    if(this.fieldAttackClick(cx,cy))return;
    if(!additive&&!this.roadMode&&!this.moveMode&&!this.loggingMode&&this.ontoWall(cx,cy))return;
    if(this.workerHost){
      const entity=this.view.pickEntity(cx,cy,this.game);
      if(entity?.kind==='building'){this.workerHost.select({selectedUnitIds:[],selectedBuildingId:entity.id});return;}
      if(entity&&entity.kind==='unit'){
        const mates=clickCompany(this.game,entity,additive);if(mates){this.workerHost.select({selectedUnitIds:mates});return;}
        const ids=additive?(entity.team===0?this.game.selectedUnits().map(u=>u.id):activeRaider(this.game,entity)?this.game.state.units.filter(u=>u.selected&&activeRaider(this.game,u)&&this.game.visibleAt(u.x,u.z)).map(u=>u.id):[]):[];
        this.workerHost.select({selectedUnitIds:ids.includes(entity.id)?ids.filter(id=>id!==entity.id):[...ids,entity.id]});return;
      }
      const point=this.view.groundAt(cx,cy);if(point&&this.game.selectedUnits().length){void this.dispatch({kind:'move',unitIds:this.game.selectedUnits().map(u=>u.id),x:point.x,z:point.z,sent:true}).catch(console.error);}
      return;
    }
    if(this.roadMode){const point=this.view.groundAt(cx,cy);if(point)this.roadPoint(point);return;}
    if(this.firebreakMode){const point=this.view.groundAt(cx,cy);if(point){const r=queueFirebreak(this.game,0,point.x,point.z);this.game.banner(typeof r==='string'?r:'Firebreak: cutting the ground clear. It works in a few seconds.',3);}return;}
    if(this.waterDraft){const point=this.view.groundAt(cx,cy);if(point)this.chooseWaterEngineeringPoint(point);return;}
    const boatOrder=this.game.selectedBoat!==null&&!this.game.state.placing;
    const g = boatOrder ? this.view.waterAt(cx,cy,seaSurfaceY(this.game.world)) : this.view.groundAt(cx, cy);
    if (!g) {
      if (this.game.state.placing) this.game.banner("Aim at the valley floor", 1.2);
      return;
    }
    if (this.game.state.placing) {
      this.updateGhost(true);
      if(isDrawnWall(this.game.state.placing)&&this.wallShape==='around'){this.aroundMove(g);this.aroundDrag=null;this.updateGhost(true);this.pushHud();return;}
      if(isDrawnWall(this.game.state.placing)&&this.plotStart){
        this.commitWall(planDrawnWall(this.game,this.game.state.placing,this.wallShape??'line',this.plotStart,g,this.wallGateCount()));this.pushHud();return;
      }
      if(linearStructure(this.game.state.placing)&&this.plotStart){
        placeConstructionLine(this.game,this.game.state.placing,this.plotStart,g);
        this.pushHud();return;
      }
      if(this.game.state.placing==='farm'&&this.fieldTrim&&this.plotStart){
        const plan=this.fieldTrim,placed=placePaintedFields(this.game,plan,0);this.fieldTrim=null;
        this.game.banner(placed.length?`${placed.length} field${placed.length>1?'s':''} laid out · ${paintRefusalSummary(plan)?'the rest cannot be farmed':''}${placed.length<plan.fields.length?' · ran short of seeds':''}`:'No field could be laid out there',3);
        this.updateGhost();this.pushHud();return;
      }
      if(this.game.state.placing==='farm'&&this.fieldArea&&this.plotStart){
        const plan=planFieldArea(this.game,this.fieldStart()??this.plotStart,g,0,{merge:true}),placed=placeFieldArea(this.game,plan,0);
        this.fieldArea=null;this.view.setLinePreview([]);
        this.game.banner(placed.length?`${placed.length} field${placed.length>1?'s':''} laid out${placed.length<plan.valid?' · ran short of seeds':''}`:'No field could be laid out there',3);
        this.updateGhost();this.pushHud();return;
      }
      if(this.game.state.placing==='gate'){const spot=wallGateSpot(this.game,g.x,g.z),made=spot?placeGateInWall(this.game,spot):placeFacingGate(this.game,this.ghostPos,this.gateFacing);if(spot&&made)this.game.banner('Gate laid out in the wall',3);}
      else{const before=new Set(this.game.state.buildings.map(b=>b.id)),stock=stockSnapshot(this.game);if(this.game.placeBuilding(this.game.state.placing, this.ghostPos.x, this.ghostPos.z, 0,this.plotSize,this.bridgeSpan,this.placementTurn(),this.placementTurns(),this.placementTier())){const site=this.game.state.buildings.find(b=>!before.has(b.id)&&b.team===0);if(site){this.lastPlacement={buildingId:site.id,spent:stockSpent(stock,stockSnapshot(this.game)),placedAt:performance.now()};this.placementHistory.push(this.lastPlacement);if(this.placementHistory.length>40)this.placementHistory.shift();if(site.settlerOrigin===undefined)queueConstruction(this.game,site,[]);if(this.movingTown!==null){if(site.type==='townhall'){this.game.banner(beginTownMove(this.game,this.movingTown,site).reason,5);this.game.state.placing=null;this.view.setGhost(null,0,0,0,false);}this.movingTown=null;}}
        // With nothing left to pay for another, the hand is empty again.
        const next=this.game.state.placing;if(next){const price=buildingCost(next,this.game,0,this.plotSize,this.bridgeSpan);if(price&&!this.game.canAfford(0,price)||oneIsEnough(this.game.state.buildings,next)){this.game.state.placing=null;this.view.setGhost(null,0,0,0,false);}}}} // New town halls already have a founding crew.
      this.updateGhost();
      this.pushHud();
      return;
    }
    if (this.loggingMode) {
      const tree = this.game.state.trees.filter(t => t.amount > 0 && this.game.visibleAt(t.x, t.z))
        .filter(t => Math.hypot(t.x - g.x, t.z - g.z) < 8)
        .sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0];
      if (tree) this.markTrees([tree.id]);
      else this.game.banner("Aim at a visible tree, or drag over a stand", 1.8);
      this.pushHud();
      return;
    }
    if(this.sowing){const crop=this.sowing;void this.dispatch({kind:'sow-plot',crop,x:g.x,z:g.z,unitIds:this.game.selectedUnits().filter(u=>u.team===0).map(u=>u.id)}).then(r=>{if(r.accepted){this.setSowing(null);this.presentationNotice(r.reason,3);const p=plotNear(this.game,g.x,g.z);if(p){this.game.clearSelect();this.game.selectedPlotId=p.id;}}this.pushHud();}).catch(console.error);return;}
    if (this.moveMode) {
      const target = boatOrder ? g : this.residentMovePoint(cx,cy,g);
      this.game.issueMove(target.x,target.z);
      this.moveMode = false;
      return;
    }
    const boat=this.view.pickBoat(cx,cy,this.game);
    if(boat&&boat.team===0){this.game.selectBoat(boat.id);this.pushHud();return;}
    if(boat&&boat.team!==0){this.game.selectForeignBoat(boat.id);this.pushHud();return;}
    const entity = this.view.pickEntity(cx, cy, this.game);
    // A gun is chosen with everybody who serves it.
    const piece=entity?.kind==='unit'&&entity.team===0?gunOf(this.game,entity):!entity&&this.game.state.guns?gunNear(this.game,g):undefined;
    if(piece?.team===0&&piece.crew.length){if(!additive)this.game.clearSelect();for(const u of this.game.state.units)if(u.gunId===piece.id)this.game.selectEntity(u,true);this.pushHud();return;}
    const mates=entity?.kind==='unit'?clickCompany(this.game,entity,additive):null;
    if(mates){this.game.clearSelect();if(mates.length)this.selectPlayerGroup(mates);}
    else if(entity?.kind==="building"&&entity.team===0&&!this.game.finished(entity)&&!additive&&this.game.selectedUnits().length)this.game.orderConstruction(entity);
    else if (entity) {const crew=entity.kind==="building"&&entity.team===0&&!additive?this.game.selectedUnits().filter(u=>u.type==="worker").map(u=>u.id):[];this.game.selectEntity(entity, additive, true);if(entity.kind==='unit'&&entity.team===0)this.pickCompanies();if(entity.kind==="building"&&entity.team===0&&!additive)this.fightFire(entity.id,crew);}
    else {
      const animal=this.view.pickWildlife(cx,cy,this.game);
      const plot=animal||additive?undefined:plotNear(this.game,g.x,g.z);
      const resource=animal||plot?null:this.view.pickResource(cx,cy,this.game,true);
      if(animal)clickAnimal(this.game,animal,additive);
      else if(plot){this.game.clearSelect();this.game.selectedPlotId=plot.id;}
      else if(resource){if(!additive)this.game.clearSelect();this.game.selectedResource=resource;}
      else if(!additive&&(this.game.selectedUnits().length||this.game.selectedBoat!==null)){
        const target = boatOrder ? g : this.residentMovePoint(cx,cy,g);
        this.game.issueMove(target.x,target.z,!chosenShips(this.game).length&&goReady(this.game,this.game.selectedUnits()));if(this.runOrders)this.tellRun();
      }
      else {
        const surface=this.view.waterAt(cx,cy,seaSurfaceY(this.game.world));
        const camera=this.view.camera.position;
        const reach=surface&&surface.distanceTo(camera)<=g.distanceTo(camera)+.2?waterReachAt(this.game,surface):null;
        if(reach){this.game.clearSelect();this.game.selectedWaterReach=reach;surveyReachFish(this.game,reach);}
        else this.game.selectAt(g.x,g.z,additive);
      }
    }
    this.pushHud();
  }

  /** A ring over the ground answers every click. */
  private clickMark(cx:number,cy:number,order:boolean){
    if(this.firstPerson?.active||this.game.state.placing||order&&!this.game.selectedUnits().length)return;const on=this.view.pickEntity(cx,cy,this.game),p=on??this.view.groundAt(cx,cy);if(!p||!order&&!on)return;
    this.view.ripple?.(p.x,p.z,order?on&&on.team!==0&&this.game.isFoe(0,on.team)?'foe':'go':'pick');
  }
  rightClick(cx: number, cy: number,queue=false) {
    if(this.airClick(cx,cy,false,true))return;
    this.clickMark?.(cx,cy,true);this.orderAt(cx,cy,queue);if(this.runOrders)this.tellRun();
  }
  /** Soldiers sent to a wall of ours go up on it; in a battle, to a wall of theirs with ladders. */
  private ontoWall(cx:number,cy:number):boolean{
    const ids=this.game.selectedUnits().filter(playerCombatant).map(u=>u.id).slice(0,ORDER_LIMIT);if(!ids.length||this.game.state.placing)return false;const b=this.view.pickEntity(cx,cy,this.game);
    if(b?.kind!=='building'||b.team!==0&&!this.game.isFoe(0,b.team)||!['palisade','stonewall','gate'].includes(b.type)||!this.game.finished(b))return false;
    void this.dispatch({kind:'man-wall',unitIds:ids,wallId:b.id}).then(r=>{if(r.reason)this.presentationNotice(r.reason,3);this.pushHud();}).catch(error=>this.presentationNotice(String(error),4));return true;
  }
  private orderAt(cx: number, cy: number,queue=false) {
    if(!this.roadMode&&this.ontoWall(cx,cy))return;
    if(this.roadMode){if(this.roadStops.length)this.dropRoadStop();else this.setRoadMode(false);return;}
    if(this.sowing){this.setSowing(null);this.pushHud();return;}
    this.attackMoveArmed=false;this.lastPlayerClick=null;
    if(this.workerHost){
      const selected=this.game.selectedUnits(),target=this.view.pickEntity(cx,cy,this.game);
      if(target&&target.team!==0&&this.game.visibleAt(target.x,target.z)){
        if(this.askTownGoal(target,selected.filter(playerCombatant).map(u=>u.id),selected.map(u=>u.id)))return;
        if(selected.length)void this.dispatch({kind:'attack',unitIds:selected.map(u=>u.id),targetId:target.id,targetKind:target.kind}).catch(console.error);
        return;
      }
      const point=this.view.groundAt(cx,cy);
      if(point&&selected.length){
        if(target?.kind!=='building'&&!selected.every(playerCombatant)){
          const ore=this.view.pickResource?.(cx,cy,this.game);
          if(ore?.kind==='iron'){
            void this.dispatch({kind:'gather-iron',nodeId:ore.id},{selectedUnitIds:selected.map(u=>u.id)}).catch(console.error);
            return;
          }
        }
        void this.dispatch({kind:'move',unitIds:selected.map(u=>u.id),x:point.x,z:point.z,sent:true}).catch(console.error);
      }
      return;
    }
    const g = this.game.selectedBoat!==null ? this.view.waterAt(cx,cy,seaSurfaceY(this.game.world)) : this.view.groundAt(cx, cy);
    if (!g) return;
    if (this.game.state.placing) {
      this.game.state.placing = null;
      this.view.setGhost(null, 0, 0, 0, false);
      return;
    }
    if(this.game.selectedBoat!==null){
      // right-click on a visible foreign hull names it as the target; anywhere else on water it is a sailing order
      const target=this.view.pickBoat(cx,cy,this.game),own=this.game.selectedBoat;
      if(target&&target.team!==0){const original=this.game;void this.dispatch({kind:'naval-order',action:'attack',boatId:own,targetBoatId:target.id}).then(r=>{if(this.game===original)if(r.accepted)this.presentationNotice(r.reason,2);}).catch(er=>this.presentationNotice(er instanceof Error?er.message:String(er),4));this.pushHud();return;}
      if(this.shipOrder(cx,cy))return;this.game.issueMove(g.x,g.z);this.pushHud();return;
    }
    if(this.shipOrder(cx,cy))return;
    {const own=this.game.selectedUnits().length?this.view.pickBoat?.(cx,cy,this.game):null;if(own&&own.team===0){this.presentationNotice(sendAboard(this.game,own.id).reason,2);this.pushHud();return;}}
    const record=this.view.pickMethodRecord?.(cx,cy,this.game);
    if(record){
      const actor=this.game.selectedUnits().find(u=>u.team===0&&u.hp>0);
      if(!actor){this.presentationNotice('Select a resident to collect this method record',3);return;}
      const original=this.game,epoch=this.sessionEpoch;void this.dispatch({kind:'method-record-pickup',unitId:actor.id,recordId:record.id},{selectedUnitIds:[actor.id]}).then(result=>{if(this.game===original&&this.sessionEpoch===epoch&&!this.disposed)this.presentationNotice(result.reason,result.accepted?2:4);}).catch(error=>{if(this.game===original&&this.sessionEpoch===epoch&&!this.disposed)this.presentationNotice(error instanceof Error?error.message:String(error),4);});return;
    }
    const looseCart=this.view.pickDraftCart?.(cx,cy,this.game);
    if(looseCart){
      const selected=this.game.selectedUnits().filter(u=>u.team===0&&u.hp>0),actor=selected.find(u=>draftCartChoices(this.game,u.id).loose.some(c=>c.id===looseCart.cart.id&&!c.issue))??selected[0];
      if(!actor){this.presentationNotice('Select a nearby resident to recover this cart',3);return;}
      const original=this.game;void this.dispatch({kind:'recover-draft-cart',unitId:actor.id,cartId:looseCart.cart.id}).then(result=>{if(this.game===original)this.presentationNotice(result.reason,result.accepted?2:4);}).catch(error=>this.presentationNotice(error instanceof Error?error.message:String(error),4));return;
    }
    const selected=this.game.selectedUnits();
    if(selected.length&&selected.every(playerCombatant)){
      const target=this.view.pickEntity(cx,cy,this.game)??this.foeBy(cx,cy);
      if(target&&target.team!==0&&this.game.visibleAt(target.x,target.z)){if(!this.askTownGoal(target,selected.map(u=>u.id)))this.game.issuePlayerAttack(target);}
      else this.game.issueMove(g.x,g.z,goReady(this.game,selected));
      this.pushHud();return;
    }
    const ent = this.view.pickEntity(cx, cy, this.game) || this.game.entityAt(g.x, g.z);
    if (ent && ent.team !== 0 && this.game.visibleAt(ent.x, ent.z)) {if(this.askTownGoal(ent,selected.filter(playerCombatant).map(u=>u.id),selected.map(u=>u.id))){/* the card asks */}else if(selected.length)this.game.issuePlayerAttack(ent);}
    else if(ent?.kind==="building"&&ent.team===0&&(!this.game.finished(ent)||ent.expansion)){if(queue)this.game.queueConstruction(ent);else this.game.orderConstruction(ent);}
    else if(ent?.kind==="building"&&this.game.selectedUnits().length&&isWorkplaceTarget(this.game,ent)){orderWorkAtBuilding(this.game,ent,this.game.selectedUnits());this.pushHud();}
    else {
      const node = this.view.pickWildlife(cx,cy,this.game) || this.view.pickResource(cx,cy,this.game) || (this.game.exploredAt(g.x, g.z) ? this.game.resourceAt(g.x, g.z) : null);
      if (node) this.game.issueGather(node);
      else {
        const target = this.residentMovePoint(cx,cy,g);
        this.game.issueMove(target.x,target.z);
      }
    }
  }

  /** Choosing where to put seed in the ground. Presentation only until the click. */
  sowing:import('./types').CropKind|null=null;sowLook:ReturnType<typeof groundReport>|null=null;
  setSowing(crop:import('./types').CropKind|null){this.sowing=crop;this.sowLook=null;if(!crop)this.view.setSowSpot?.(null);else{this.game.state.placing=null;this.moveMode=false;}this.pushHud();}
  private nextSowAt=0;
  private lookAtSoil(){
    const crop=this.sowing,now=performance.now();if(!crop||now<this.nextSowAt)return;this.nextSowAt=now+110;const p=this.view.groundAt(this.pointer.x,this.pointer.y);if(!p)return;
    const r=this.sowLook=groundReport(this.game,crop,p);this.view.setSowSpot?.({x:p.x,z:p.z,tone:r.issue?'no':r.dry||r.thin||r.late?'poor':'good'});this.pushHud();
  }
  private nextGhostAt=0;
  private updateGhost(force=false) {
    if(this.lineDrag)return; // the drawn line stays while it is drawn
    if(this.sowing){this.lookAtSoil();return;}
    if(this.roadMode){if(!this.game.state.placing){this.previewRoad(force);return;}this.setRoadMode(false);}
    if(this.game.state.placing&&this.game.state.placing!=='farm'&&!force){const now=performance.now();if(now<this.nextGhostAt)return;this.nextGhostAt=now+65;}
    if(this.paintMode&&this.game.state.placing==='farm'){const now=performance.now();if(!force&&now<this.nextFieldPreviewAt)return;this.nextFieldPreviewAt=now+120;this.updatePaintPreview(force);return;}
    // A 131m field has 4,489 full-footprint survey points. Preview at most 5Hz;
    // clicks always refresh the exact pointer and validate again in placeBuilding.
    if(this.game.state.placing==='farm'){const now=performance.now();if(!force&&now<this.nextFieldPreviewAt)return;this.nextFieldPreviewAt=now+200;}
    this.view.setLinePreview([]);this.view.setFieldSnap([]);
    const type = this.game.state.placing;
    if (!type) {
      const b=this.game.state.selBld;
      if(b?.expansion){const o=reservedPlot(b);this.view.setGhost(b.type,o.x,o.z,b.y,true,undefined,null,b.expansion);return;}
      this.view.setGhost(null, 0, 0, 0, false);
      return;
    }
    const g = this.view.groundAt(this.pointer.x, this.pointer.y);
    if (!g) return;
    const snap = compactGrainWorkplace(type) ? 0.25 : TILE;
    let x = Math.round(g.x / snap) * snap;
    let z = Math.round(g.z / snap) * snap;
    if (type === "dock") {
      const site = this.game.nearestDockSite(g.x, g.z, 14);
      if (site) {
        x = site.x;
        z = site.z;
      }
    }
    this.plotSize=scalablePlot(type)&&(this.plotWidth>1||this.plotDepth>1)?{w:BUILDINGS[type].w*this.plotWidth,d:BUILDINGS[type].d*this.plotDepth}:undefined;
    const dragStart=type==='farm'?this.fieldStart()??this.plotStart:this.plotStart;
    if(dragStart&&scalablePlot(type)&&plotDragIntent(this.plotPointerStart,this.pointer,dragStart,g)){
      const plot=dragPlot(type,dragStart,g);x=plot.x;z=plot.z;this.plotSize={w:plot.w,d:plot.d};
    }
    let sheet:{x:number;z:number;w:number;d:number;green?:number}[]=[],sheetOk=true;
    this.fieldArea=null;this.fieldTrim=null;this.fieldNote='';
    if(type==='farm'&&dragStart&&plotDragIntent(this.plotPointerStart,this.pointer,dragStart,g)&&this.dragNeedsTrim(dragStart,g)){
      const cells=rectCells(dragStart,g);
      if(cells.length<=FIELD_PAINT_RULES.maximumPaintedCells){
        const plan=planPaintedFields(this.game,cells,0,this.fieldTrimCells??=new Map());
        if(plan.fields.length){
          const seeds=this.game.tribe(0).seeds||0,why=paintRefusalSummary(plan).replace(/^\d+ blocked cells?: /,'');
          this.fieldTrim=plan;this.fieldNote=`${plan.seeds} seeds${seeds<plan.seeds?` · only ${Math.floor(seeds)} in store`:''}${why?` · ${groundWord(why)} left out`:''}`;
          this.view.setGhost(null,0,0,0,false);this.view.setFieldSheet?.(plantedCells(plan),true);this.game.state.placeIssue=null;this.ghostPos.x=x;this.ghostPos.z=z;return;
        }
      }
    }
    if(type==='farm'&&this.plotStart&&plotDragIntent(this.plotPointerStart,this.pointer,this.plotStart,g)&&(Math.abs(g.x-this.plotStart.x)>BUILDINGS.farm.w*3||Math.abs(g.z-this.plotStart.z)>BUILDINGS.farm.d*3||this.dragNeedsTrim(dragStart!,g))){
      const plan=planFieldArea(this.game,dragStart!,g,0,{merge:true});
      if(plan.tiles.length>1){
        this.fieldArea=plan;this.fertilityCellsKey='';const open=plan.tiles.filter(t=>!t.issue);sheet=(open.length?open:plan.tiles).map(t=>({x:t.x,z:t.z,w:t.w,d:t.d,green:t.fertility??undefined}));sheetOk=open.length>0;
        const fert=fertilityPreview(this.game,{x:(this.plotStart.x+g.x)/2,z:(this.plotStart.z+g.z)/2,w:Math.abs(g.x-this.plotStart.x),d:Math.abs(g.z-this.plotStart.z)});
        const key=`area${plan.valid}/${plan.tiles.length}/${plan.seeds}/${fieldRefusalSummary(plan)}`;
        if(key!==this.plotPreviewKey){this.plotPreviewKey=key;this.game.banner(`${plan.valid}/${plan.tiles.length} fields · ${plan.seeds} seeds${plan.trimmed?' · blocked ground trimmed':''}${fert.summary?` · ${fertilityText(fert)}`:''}${plan.valid<plan.tiles.length?` · left out: ${fieldRefusalSummary(plan)}`:''}`,4);}
      }
    }
    this.fieldSnap=null;
    const dragging=!!dragStart&&plotDragIntent(this.plotPointerStart,this.pointer,dragStart,g);
    if(type==='farm'&&!this.fieldArea){
      const size=this.plotSize??{w:BUILDINGS.farm.w,d:BUILDINGS.farm.d};
      // Grid: put the plot's own corner (not its centre) on the tile grid so edges, not middles, line up.
      if(!dragging){x=Math.round((x-size.w/2)/snap)*snap+size.w/2;z=Math.round((z-size.d/2)/snap)*snap+size.d/2;}
      // Neighbours: flush against an adjacent field; a dragged plot keeps its size and is only nudged flush.
      const fs=snapFieldRect(this.game,{x,z,w:size.w,d:size.d},0);
      if(fs.snapped){x=fs.rect.x;z=fs.rect.z;this.fieldSnap=fs;}
    }
    this.view.setFieldSnap(this.fieldSnap?this.fieldSnap.edges:[]);
    if(type==='farm'&&!this.fieldArea){
      const fert=fertilityPreview(this.game,{x,z,w:this.plotSize?.w,d:this.plotSize?.d}),key=fert.summary?fertilityText(fert):'';
      if(key&&key!==this.fertilityKey&&!this.plotStart){this.fertilityKey=key;this.game.banner(`Field · ${key}`,2);}
    }
    if(scalablePlot(type)&&!this.fieldArea){
      const key=type+JSON.stringify(this.plotSize);
      if(key!==this.plotPreviewKey){this.plotPreviewKey=key;const cost=buildingCost(type,this.game,0,this.plotSize);this.game.banner(type==="farm"?`Field · ${cost.seeds} seeds · drag to size`:`${type==='pen'?'Pen':'Store'} · ${cost.wood} logs · drag to size`,4);}
    }
    this.drawnWall=null;
    if(isDrawnWall(type)&&this.wallShape==='around'){
      if(this.aroundDrag)this.aroundMove(g);const plan=this.drawnWall=this.aroundPlan();
      this.view.setLinePreview(plan?wallPreview(this.game,plan):[]);this.game.state.placeIssue=plan?.issue??null;this.view.setGhost(null,0,0,0,false);return;
    }
    if(isDrawnWall(type)&&this.plotStart){
      const plan=this.drawnWall=planDrawnWall(this.game,type,this.wallShape??'line',this.plotStart,g,this.wallGateCount(),0,this.wallVerdicts??=new Map());
      this.view.setLinePreview(wallPreview(this.game,plan));
      this.game.state.placeIssue=plan.issue;this.ghostPos.x=x;this.ghostPos.z=z;
      if(this.wallShape!=='line'&&this.wallShape){this.view.setGhost(null,0,0,0,false);return;}
      const end=plan.cells.at(-1);if(!end)return;x=end.x;z=end.z;
    }else if(linearStructure(type)&&this.plotStart){
      const line=joinedConstructionLine(this.game.state.buildings,type,this.plotStart,g),end=line[line.length-1];
      if(!end)return;
      x=end.x;z=end.z;
      let blocked=false;
      this.view.setLinePreview(line.map(p=>{blocked=blocked||!!this.game.playerPlacementIssue(type,p.x,p.z,0);return {...p,y:this.game.height(p.x,p.z),ok:!blocked};}));
      const unitCost=buildingCost(type,this.game),costs=[unitCost.wood?`${(unitCost.wood||0)*line.length} logs`:'',unitCost.stone?`${(unitCost.stone||0)*line.length} stone`:''].filter(Boolean).join(' · ');
      this.game.banner(`${line.length} sections${costs?' · '+costs:''}${blocked?' · red sections blocked':' · leave a gate'}`,2);
    }
    this.bridgeSpan=undefined;
    if(type==='bridge'&&this.plotStart&&Math.hypot(g.x-this.plotStart.x,g.z-this.plotStart.z)>2){
      this.bridgeSpan=settleDrawnBridge(this.game,0,{ax:this.plotStart.x,az:this.plotStart.z,bx:g.x,bz:g.z});
      x=(this.bridgeSpan.ax+this.bridgeSpan.bx)/2;z=(this.bridgeSpan.az+this.bridgeSpan.bz)/2;
      this.game.banner(bridgeQuote(this.game,0,this.bridgeSpan),2); // span type, length, piers, cost, and why a longer span is refused
    }
    if(type==='gate'){
      // over a standing wall the gate takes the place of the section under the pointer and looks across the wall
      const spot=wallGateSpot(this.game,g.x,g.z);
      if(spot){const b=spot.section;this.ghostPos.x=b.x;this.ghostPos.z=b.z;this.gateFacing=spot.facing;this.game.state.placeIssue=null;const own=this.game.state.buildings.filter(o=>o.team===0&&o.hp>0&&['palisade','stonewall','gate'].includes(o.type)),at=wallPieces(own).get(b.id)?.[0];
        this.view.setGhost('gate',at?.x??b.x,at?.z??b.z,this.game.height(b.x,b.z)+.05,true,undefined,null,undefined,spot.facing);this.view.turnGhost?.(at?.yaw);return;}
    }
    if(type==='gate'){
      const snap=this.gateFacingExplicit?snapGate(this.game.state.buildings,{x,z},this.gateFacing):suggestGateSnap(this.game.state.buildings,{x,z},this.gateFacing);
      if(snap){x=snap.x;z=snap.z;this.gateFacing=snap.facing;}
    }
    if(type==='watermill'){const bank=millSnap(this.game,x,z);if(bank){x=bank.x;z=bank.z;}} // the pointer may hang over the stream; the mill takes the nearest bank that works
    const geometryIssue = this.game.playerPlacementIssue(type, x, z, 0,this.plotSize,this.bridgeSpan,this.placementTurn(),this.placementTier());
    const issue = geometryIssue ?? (type==='farm'?fieldSeedIssue(this.game.tribe(0).seeds||0,buildingCost(type,this.game,0,this.plotSize).seeds||0):null);
    this.game.state.placeIssue = issue;
    if((type==='watermill'||type==='windmill')&&!issue){const rate=millWorkRate(this.game,{type,x,z});this.game.banner(`Grinds ${rate.toFixed(1)}× a hand stone here${type==='watermill'&&rate<MILL_RULES.maxRate?' · faster where the river falls steeper':''}`,2);}
    // Graded slope: say what the ground costs (tier word, goods, labour, foundation) once per change, like the field/pen cost line.
    if(this.game.state.slopeModel==='graded'&&type!=='bridge'&&!this.plotStart&&(!issue||(!!this.game.state.terrainModel&&/^(Too steep|Bare rock|Stone|Drystone|Terrace|Needs terraces)/.test(issue)))){
      // Terrain model v2 also names level sites that carry a nuance (Natural shelf, Sun slope...), points at a nearby shelf when the ground is refused, and says what a terrace field still needs.
      const dims=this.plotSize??(this.placementTier()?placementFootprint(type,{tier:this.placementTier(),quarterTurn:this.placementTurn()}):this.placementTurn()?turnedFootprint(type):BUILDINGS[type]),v2=!!this.game.state.terrainModel,sa=slopeClassOf(type)==='exempt'?null:this.game.siteAssessment(type,x,z,dims.w,dims.d,v2),note=sa?(issue&&!sa.ok?`${issue}${sa.shelfHint?` · ${sa.shelfHint}`:''}`:`${sa.label} · ${sa.detail}`):'';
      if(note!==this.slopeNoteKey){this.slopeNoteKey=note;if(sa&&(sa.tier!=='level'||!sa.ok||(v2&&(sa.tags?.length||sa.terrace?.k&&sa.terrace.k!=='none'))))this.game.banner(note,3);}
    }
    if(type==='farm'&&!this.fieldArea){
      // one sheet over the plot, a little greener where the soil is richer; red only when the plot as a whole is refused (the card says why)
      const size=this.plotSize??{w:BUILDINGS.farm.w,d:BUILDINGS.farm.d},fp=fertilityPreview(this.game,{x,z,w:size.w,d:size.d}),cw=size.w/fp.columns,cd=size.d/fp.rows;
      sheet=fp.cells.map((c,k)=>({x:x+(((k%fp.columns)+.5)/fp.columns-.5)*size.w,z:z+((Math.floor(k/fp.columns)+.5)/fp.rows-.5)*size.d,w:cw,d:cd,green:c?.greenness}));sheetOk=!issue;
    }
    this.ghostPos.x = x;
    this.ghostPos.z = z;
    if(type==='farm'){if(this.fieldArea&&sheetOk)this.game.state.placeIssue=null;this.view.setGhost(null,0,0,0,false);this.view.setFieldSheet?.(sheet,sheetOk);return;} // the field is its own preview: one sheet on the land
    const bridge=type==="bridge"?(this.bridgeSpan??planTeamBridge(this.game,0,x,z)):null;
    this.view.setGhost(type, x, z, bridge?bridgeHeight(this.game,bridge,x,z):type==='fibreWorkshop'?fibreWorkshopPlacementLevel(this.game,x,z):this.game.height(x, z), !issue, undefined,bridge,this.plotSize,type==='gate'?this.gateFacing:undefined,type==='watchtower'?towerBuildConfiguration(this.game,0):undefined,this.placementTurn(),this.placementTurns(),this.placementTier());
    if(this.game.state.forces!==undefined){const dm=this.forcesPlacementDims(type);this.view.setForcesGhost(this.game,{type,x,z,w:dm.w,d:dm.d,bridge});} // F8 ghost overlays
  }
  /** F8: the footprint the ghost is drawn at (plot size, size tier, quarter turn). */
  private forcesPlacementDims(type:BldType){const tier=this.placementTier();return this.plotSize??(tier?placementFootprint(type,{tier,quarterTurn:this.placementTurn()}):this.placementTurn()?turnedFootprint(type):BUILDINGS[type]);}
  /** F8: what the placement card needs to judge the building or bridge being placed (null without state.forces or a placing type). */
  forcesPlacementInput(){
    const type=this.game.state.placing;if(!type||this.game.state.forces===undefined)return null;
    const dm=this.forcesPlacementDims(type);
    return{type,x:this.ghostPos.x,z:this.ghostPos.z,w:dm.w,d:dm.d,team:0,bridge:type==='bridge'?(this.bridgeSpan??planTeamBridge(this.game,0,this.ghostPos.x,this.ghostPos.z)):null};
  }
  /** F8: flip the footing-skip switch (F2) for the next placement and redraw the ghost and its bill. */
  toggleFootingSkip(){const on=!footingSkip(this.game);setFootingSkip(this.game,on);this.slopeNoteKey='';this.updateGhost(true);this.pushHud();return on;}
  /** F8: route-grade and stress-map overlays. */
  setForcesOverlay(kind:'stress'|'routes',on:boolean){this.view.setForcesOverlay(kind,on);this.pushHud();}
  forcesOverlays(){return this.view.forcesOverlays();}
  /** A dragged field that would be refused whole is planned as an area instead, so only its blocked pieces are trimmed away. */
  private dragNeedsTrim(a:{x:number;z:number},b:{x:number;z:number}){const plot=dragPlot('farm',a,b);return !!this.game.placementIssue('farm',plot.x,plot.z,0,{w:plot.w,d:plot.d});}
  /** Field drags start from a neighbouring field's edge or corner when pressed close to it. */
  private fieldStart(){return this.plotStart&&this.game.state.placing==='farm'?snapFieldPoint(this.game,this.plotStart,0):null;}
  /** The quarter turn only applies to turnable, unsized placements (same rule as placementIssue). */
  /** Size tier chosen for the current placement (buildingTraits.ts); undefined = small. */
  sizeTier:SizeTierId='small';
  private placementTier():SizeTierId|undefined{const t=this.game.state.placing;return t&&!this.plotSize&&this.sizeTier!=='small'&&validSizeTier(t,this.sizeTier)?this.sizeTier:undefined;}
  /** Tiers the current placement offers (empty when the building has only one size). */
  placementTiers(){const t=this.game.state.placing;return t&&tiersOf(t).length>1?tiersOf(t):[];}
  setSizeTier(tier:SizeTierId){const t=this.game.state.placing;if(!t||!validSizeTier(t,tier)&&tier!=='small')return false;this.sizeTier=tier;this.updateGhost(true);this.pushHud();return true;}
  private placementTurns(){const t=this.game.state.placing;return t&&!this.plotSize&&orientableBuilding(t)?this.turnCount:0;}
  private placementTurn(){const t=this.game.state.placing;return this.quarterTurn&&!!t&&!this.plotSize&&turnableBuilding(t);}

  setGateFacing(facing:GateFacing){
    this.gateFacing=normalizeGateFacing(facing);this.gateFacingExplicit=true;this.updateGhost();this.pushHud();
  }

  toggleLogging() {
    if(this.roadMode)this.setRoadMode(false);
    this.attackMoveArmed=false;this.lastPlayerClick=null;
    this.loggingMode = !this.loggingMode;
    this.game.state.placing = null;
    this.moveMode = false;
    this.game.banner(this.loggingMode ? "Mark trees: drag over a stand, or aim and press Enter. Repeat to clear marks. Esc to finish." : "Tree marking finished", 3);
    this.canvas.focus();
    this.pushHud();
  }

  upgradeHome(id:number){const r=beginHousingUpgrade(this.game,id);this.game.banner(r.reason,5);this.pushHud();return r;}
  tryHome(id:number){const r=beginHomeUse(this.game,id);this.game.banner(r.reason,5);this.pushHud();return r;}
  pauseHome(id:number,paused:boolean){const accepted=setHousingPaused(this.game,id,paused);this.pushHud();return accepted;}

  /** The hall whose town is to move: the next hall laid out is its new seat. */movingTown:number|null=null;
  moveTown(hall:number){const why=townMoveIssue(this.game,hall);if(why){this.game.banner(why,3);return;}this.setPlacing('townhall');this.movingTown=hall;this.game.banner('Choose where the town goes',5);this.pushHud();}
  setPlacing(type: BldType | null) {
    this.movingTown=null;
    if(this.roadMode){this.roadMode=false;this.roadStops=[];this.drawnRoad=null;this.roadPress=null;this.view.setRoadPreview?.(null,true);}
    this.paintMode=false;this.clearPaint();
    this.nextFieldPreviewAt=0;this.waterDraft=null;
    this.bridgeSpan=undefined;this.plotStart=null;this.plotPointerStart=null;this.plotSize=undefined;this.plotWidth=1;this.plotDepth=1;
    if(type==='gate')this.gateFacingExplicit=false;
    if(!isDrawnWall(type)){this.around=null;this.aroundDrag=null;}else this.around=null;
    if(type!==this.game.state.placing){this.quarterTurn=false;this.turnCount=0;this.sizeTier='small';}
    this.loggingMode = false;
    if (type && this.game.state.ended) return;
    const lock=type&&campBuildingIssue(this.game,type);
    if(lock){this.game.banner(lock,4);this.pushHud();return;}
    if(type==="house"&&housingAdoptionIssue(this.game)){this.game.banner(housingAdoptionIssue(this.game)!,5);this.pushHud();return;}
    if(type==="farm"&&cultivationIssue(this.game)){
      this.game.banner(cultivationIssue(this.game)!,5);this.pushHud();return;
    }
    if(type==='canal'){this.beginWaterEngineering('canal');this.game.banner('Canal: click the water it starts from, then the water it reaches',5);return;} // a canal is a line between two waters, not a single placed plot
    this.game.state.placing = this.game.state.placing === type ? null : type;
    if (this.game.state.placing) {
      const t = this.game.state.placing;
      const d = BUILDINGS[t];
      this.game.banner(
        t === "cornerstone"
          ? "Outpost — choose explored dry ground at least 64m from your halls and other outposts. Costs 70 logs; plans can wait for materials."
          : t === "dock"
          ? "Fishing Dock — click the white posts by the water"
          : t === "farm"
            ? "Farm — drag a rectangle. Larger fields need more seeds and workers."
            : t === "warehouse" ? "Storehouse — drag a rectangle. Larger stores cost more and hold more." : t === "quarry"
              ? "Quarry — choose a stone outcrop or gentle mountain slope. Two miners dig and haul stone."
              : t === "bridge"
                ? "Bridge — drag bank to bank (5–28 m), or click a narrow river for an automatic crossing."
              : isDrawnWall(t) ? "Drag to draw the wall. Choose a line, a box or a circle below."
              : linearStructure(t) ? "Drag a defensive line. Each section needs materials and builders. Leave room for a gate."
              : "Click the valley to raise a " + d.name + "  ·  Esc cancel",
        2.6,
      );
    }
    this.updateGhost();
    this.pushHud();
  }

  /** The most recent build placement, for the short undo chip. */
  lastPlacement:PlacementUndo|null=null;
  /** Ctrl/Cmd+Z: undo placements newest first, skipping sites already gone; stops at one whose building work has started. */
  placementHistory:PlacementUndo[]=[];
  undoViaKeyboard(){
    while(this.placementHistory.length){const u=this.placementHistory[this.placementHistory.length-1];const issue=undoIssue(this.game,u);
      if(issue==='That site is already gone'){this.placementHistory.pop();continue;}
      if(issue){this.game.banner(issue,3);return{accepted:false,reason:issue};}
      this.placementHistory.pop();this.lastPlacement=u;return this.undoLastPlacement();}
    this.game.banner('Nothing to undo',2);return{accepted:false,reason:'Nothing to undo'};
  }
  undoLastPlacement(){const u=this.lastPlacement;this.lastPlacement=null;if(!u)return{accepted:false,reason:'Nothing to undo'};const r=undoPlacement(this.game,u);this.game.banner(r.reason,3);this.pushHud();return r;}
  recycle() {
    this.game.recycleSelected();
    this.pushHud();
  }

  craftFarmTool(kind: Parameters<Game["craftFarmTool"]>[0], workplaceId?:number) {
    this.game.craftFarmTool(kind,workplaceId);
    this.pushHud();
  }

  craftHaulage(kind: "sled" | "cart" | "canoe" | "pack", workplaceId?:number) {
    this.game.craftHaulage(kind,workplaceId);
    this.pushHud();
  }

  craftWeapon(kind: "spear" | "bow" | "blade", workplaceId?:number) {
    this.game.craftWeapon(kind,workplaceId);
    this.pushHud();
  }

  /** Gather an army: they arm, meet at one spot and stand selected, ready for an order. Without one they go back to work. */
  callToArms() {
    const picked=this.game.selectedUnits().length>0;
    this.game.callToArms(0);
    if(!picked&&!this.workerHost){const army=this.game.state.units.filter(u=>u.team===0&&u.hp>0&&u.militia&&u.called);if(army.length){this.game.clearSelect();for(const u of army)this.game.selectEntity(u,true);}}
    this.pushHud();
  }

  standDown() {
    this.game.standDown(0);
    this.pushHud();
  }

  train(type: Parameters<Game["trainSelected"]>[0],buildingId?:number) {
    void this.dispatch({kind:'train-unit',unitType:type,buildingId}).then(result=>{
      if(result.accepted)this.presentationNotice(result.reason,3);
      this.pushHud();
    });
  }

  clearSelection() {
    this.attackMoveArmed=false;this.lastPlayerClick=null;
    this.game.clearSelect();
    this.moveMode=false;
    if(this.workerHost)this.workerHost.select({selectedUnitIds:[]});
    this.pushHud();
  }

  private lastEscape:{at:number;ids:number[];animal?:number}|null=null;
  /** Escape once deselects (the keyboard does that); Escape twice within 0.7 s also clears the orders of the people (or the hunt on the animal) that were just deselected.
   *  Returns true when this press was the second one and has been handled completely (selection is already empty). */
  escapeSelection():boolean{
    if(this.lineArmed){this.disarmLine();this.pushHud();return true;}
    if(this.attackMoveArmed){this.attackMoveArmed=false;this.lastPlayerClick=null;this.pushHud();return true;}
    const now=performance.now(),prev=this.lastEscape,g=this.game;
    if(prev&&now-prev.at<700&&(prev.ids.length||prev.animal!==undefined)){
      this.lastEscape=null;this.moveMode=false;g.clearSelect();
      if(this.workerHost)this.workerHost.select({selectedUnitIds:[]});
      void this.dispatch(prev.ids.length?{kind:'clear-orders',unitIds:prev.ids}:{kind:'clear-orders',animalId:prev.animal}).then(r=>{if(r.accepted&&!this.disposed)this.presentationNotice(r.reason,3);}).catch(()=>{});
      this.pushHud();return true;
    }
    const ids=g.selectedUnits().filter(u=>u.team===0).map(u=>u.id),animal=g.selectedCritter?.id??g.selectedCritters[0]?.id;
    this.lastEscape=ids.length||animal!==undefined?{at:now,ids,animal}:null;
    return false;
  }

  /** The Clear button: stop the selected people (or the hunt on the selected animal), keep them selected so the player sees them standing. */
  clearOrdersNow(){
    const g=this.game,ids=g.selectedUnits().filter(u=>u.team===0).map(u=>u.id),animal=g.selectedCritter?.id;
    const command:EngineDispatchCommand=ids.length?{kind:'clear-orders',unitIds:ids}:{kind:'clear-orders',animalId:animal};
    return this.dispatch(command);
  }

  /** The first step of a new village: whoever stands about goes for food, two in five for wood. */
  async gatherFirst(){
    const g=this.game,free=g.state.units.filter(u=>u.team===0&&u.hp>0&&u.type==='worker'&&!u.prisoner&&!isDependent(g,u)&&(u.order==='idle'||u.order==='hold')).map(u=>u.id);
    if(!free.length){this.presentationNotice('Everybody is at work already.',4);return;}
    const wood=g.tribe(0).wood>free.length*30?0/* logs enough already */:Math.floor(free.length*.4),cut=free.slice(0,wood),pick=free.slice(wood);
    if(cut.length)await this.dispatch({kind:'assign-job',job:'wood'},{selectedUnitIds:cut},{notice:false});
    await this.dispatch({kind:'assign-job',job:'food'},{selectedUnitIds:pick},{notice:false});
    this.game.clearSelect();if(this.workerHost)this.workerHost.select({selectedUnitIds:[]});
    this.presentationNotice(`${pick.length} gather food${cut.length?`, ${cut.length} cut${cut.length===1?'s':''} wood`:''}. Click a person to change their work.`,7);this.pushHud();
  }
  assignJob(job: Parameters<Game["assignJob"]>[0]) {
    void this.dispatch({kind:'assign-job',job}).then(()=>this.pushHud());
  }

  trade(deal: Parameters<Game["tryTrade"]>[0]) {
    this.game.tryTrade(deal);
    this.pushHud();
  }

  bankTrade(give: Parameters<Game["bankTrade"]>[0], get: Parameters<Game["bankTrade"]>[1]) {
    this.game.bankTrade(give, get);
    this.pushHud();
  }

  cycleTrade() {
    this.game.cycleTrade();
    this.pushHud();
  }

  focusTribe(id: number) {
    const camp = this.game.world.camps.find((c) => c.team === id);
    if (!camp) return;
    if (id !== 0 && !this.game.exploredAt(camp.x, camp.z)) {
      this.game.banner("That shore is still in fog. Send someone to explore.", 1.8);
      this.pushHud();
      return;
    }
    if (id !== 0) this.game.setTradeTeam(id);
    this.view.look.set(camp.x, this.game.height(camp.x, camp.z) + 0.5, camp.z);
    this.pushHud();
  }

  raidRival() {
    const rival=this.game.pickRaidRival(),hall=rival&&this.game.state.buildings.find(b=>b.team===rival.id&&b.type==='townhall'&&b.hp>0);
    if(hall&&this.askTownGoal(hall,this.game.commandedMilitary().filter(playerCombatant).map(u=>u.id)))return;
    this.game.raidRival();
    this.pushHud();
  }

  offerPact() {
    this.game.offerPact();
    this.pushHud();
  }

  acceptRoute() {
    this.game.acceptRoute();
    this.pushHud();
  }

  declineRoute() {
    this.game.declineRoute();
    this.pushHud();
  }

  halt() {
    this.game.haltSelected();
    this.pushHud();
  }

  ageUp() {
    this.game.tryAgeUp(0);
    this.pushHud();
  }

  pickAge(which: "econ" | "army") {
    this.game.commitAge(0, which);
    this.pushHud();
  }

  cancelAge() {
    this.game.state.pendingAge = false;
    this.pushHud();
  }

  trainPeople() {
    this.game.assignJob("drill");
    this.pushHud();
  }

  activeSettlementHall:number|null=null;
  focusIdle() {
    if(this.activeSettlementHall!==null||this.workerHost){
      const people=scopeIdle(this.game,this.activeSettlementHall),i=people.findIndex(u=>this.game.selectedUnits().some(s=>s.id===u.id));
      const u=people[(i+1)%people.length];if(!u)return;
      if(this.workerHost)this.workerHost.select({selectedUnitIds:[u.id]});else this.game.selectEntity(u);
      this.view.look.set(u.x,u.y+.5,u.z);this.pushHud();return;
    }
    const u = this.game.focusIdleWorker();
    if (u) this.view.look.set(u.x, u.y + 0.5, u.z);
    this.pushHud();
  }

  cycleBuilding(direction=1) {
    const current=this.game.state.selBld;if(!current)return;
    const peers=this.game.state.buildings.filter(b=>b.type===current.type&&b.team===current.team&&b.hp>0&&(b.team===0||this.game.exploredAt(b.x,b.z))).sort((a,b)=>a.id-b.id);
    if(peers.length<2)return;const i=peers.findIndex(b=>b.id===current.id),b=peers[(i+direction+peers.length)%peers.length];
    if(this.workerHost)this.workerHost.select({selectedUnitIds:[],selectedBuildingId:b.id});else this.game.selectEntity(b);this.view.look.set(b.x,this.game.height(b.x,b.z)+.5,b.z);this.pushHud();
  }

  cycleVillager(direction=1) {
    if(this.activeSettlementHall!==null||this.workerHost){
      const people=scopePeople(this.game,this.activeSettlementHall).sort((a,b)=>a.id-b.id),i=people.findIndex(u=>this.game.selectedUnits().some(s=>s.id===u.id));
      if(!people.length)return;
      const u=people[i<0?(direction<0?people.length-1:0):(i+direction+people.length)%people.length];
      if(this.workerHost)this.workerHost.select({selectedUnitIds:[u.id]});else this.game.selectEntity(u);
      this.view.look.set(u.x,u.y+.5,u.z);this.canvas.focus();this.pushHud();return;
    }
    const u=this.game.cycleVillager(direction);
    if(u)this.view.look.set(u.x,u.y+0.5,u.z);
    this.canvas.focus();this.pushHud();
  }

  focusHome() {
    const c = this.game.state.buildings.find(b=>b.id===this.activeSettlementHall&&b.team===0&&b.hp>0&&b.type==='townhall'&&this.game.finished(b))??this.game.campOf(0);
    this.view.look.set(c.x, this.game.height(c.x, c.z) + 0.5, c.z);
    this.canvas.focus();
  }

  explore() {
    this.game.issueExplore();
    this.pushHud();
  }

  setPaused(p: boolean) {
    if(this.workerHost)return this.dispatch({kind:'pause',paused:p});
    this.game.state.paused = p;
    if(p)this.autosave.request(); // the background save path (worker serialises); the old synchronous saveGame froze the page on a long game
    this.pushHud();
  }

  setSpeed(s: number) {
    const speed=simulationSpeed(s);
    if(this.workerHost)return this.dispatch({kind:'speed',speed,resume:true});
    this.game.state.speed = speed;
    this.game.state.paused = false;
    this.pushHud();
  }

  private audioProbeAt = 0;
  private scoreContextAt=0;
  private scoreContextGame:Game|null=null;
  private scoreContext:{mood:ReturnType<Game['musicMood']>;age:number;people:number;season:string;night:boolean}|null=null;
  /** The deck crossfades every frame; expensive threat/population/season sensing
   * runs five times per second. A game replacement always invalidates the cache. */
  private updateScore(dt:number){
    const now=performance.now(),g=this.game;
    if(!this.scoreContext||this.scoreContextGame!==g||now>=this.scoreContextAt){
      this.scoreContextGame=g;this.scoreContextAt=now+200;
      identifyScore(this.audio,g);
      this.scoreContext={mood:g.musicMood(),age:g.tribe(0).age,people:g.popNow(),season:g.seasonMix().name,night:g.isNight()};
    }
    const c=this.scoreContext;
    this.audio.setMood(c.mood,c.age,c.people,dt,g.state.paused,c.season,c.night);
  }
  private audioWorld: ReturnType<typeof probeWorld> | null = null;
  /** Procedural score and environment: probe real state at ~2 Hz, feed the mixer every frame. Fails silent. */
  private updateProceduralAudio(dt: number) {
    const strikes = drainWorkImpacts();
    if (!this.audio.proc.active) return;
    try {
      const L = this.view.look;
      if(!document.hidden&&!this.game.state.paused)for (const h of strikes) { const dx = h.x - L.x, dz = h.z - L.z; if (dx*dx+dz*dz < 90*90&&this.game.visibleAt(h.x,h.z)) this.audio.proc.playSfx(h.kind, dx, dz, this.view.dist, this.view.yaw); }
    } catch { /* audio must never break the frame */ }
    try {
      const now = performance.now();
      const paused = !!this.game.state.paused;
      if (!this.audioWorld || now - this.audioProbeAt > 500) {
        this.audioProbeAt = now;
        this.audioWorld = probeWorld(this.game, { x: this.view.look.x, z: this.view.look.z, yaw: this.view.yaw, dist: this.view.dist }, this.game.state.seed, paused, this.scoreContext?.mood??'peace', false);
      }
      this.audio.proc.lorryNear(lorryHeard(this.game,{x:this.view.look.x,z:this.view.look.z,yaw:this.view.yaw,dist:this.view.dist}),paused);
      if(this.game.state.airways)this.audio.proc.planeNear(planeHeard(this.game,{x:this.view.look.x,z:this.view.look.z,yaw:this.view.yaw,dist:this.view.dist},this.walk.band?.leader.ride?.train),paused);
      this.audio.proc.trainNear(railsHeard(this.game,{x:this.view.look.x,z:this.view.look.z,yaw:this.view.yaw,dist:this.view.dist},this.walk.band?.leader.ride?.train),paused);
      this.audio.updateWorld(dt, { ...this.audioWorld, paused, listener:{x:this.view.look.x,z:this.view.look.z,yaw:this.view.yaw,dist:this.view.dist} });
    } catch {
      /* audio must never break the frame */
    }
  }

  toggleMute() {
    this.game.muted = !this.audio.settings.muted;
    this.audio.setMuted(this.game.muted);
    this.pushHud();
  }

  setRenderStyle(style:RenderStyle) {
    if(style!=='current'&&style!=='optionH'&&style!=='village')return;
    this.view.setStyle(style);
    rememberRenderStyle(style);
  }

  /** The player's explicit picks (or Auto). Persisted as chosen; never overridden by the governor; picking anything clears an earlier automatic easing. */
  chooseGraphics(v: GraphicsChoice) { this.gfx.choose('graphics', v); this.noticeBanner(); this.pushHud(); }
  chooseDrawDistance(v: DrawChoice) { this.gfx.choose('draw', v); this.noticeBanner(); this.pushHud(); }
  chooseTreeDetail(v: TreeChoice) { this.gfx.choose('trees', v); this.noticeBanner(); this.pushHud(); }
  /** "Restore my setting": undo every automatic or safety lowering. */
  restoreGraphics() { this.gfx.restore(); this.pushHud(); }
  /** Kept for callers that set the draw distance directly: same as choosing it. */
  setDrawDistance(level: DrawDistance) { this.chooseDrawDistance(level); }
  /** Lower the picture because it cannot run (not because the player asked): not persisted, shown with Restore. */
  private safetyLower(reason: string) {
    const n = this.gfx.safetyDowngrade(reason);
    if (n) { try { this.game.banner(n.text, 4); } catch { /* the banner is a courtesy */ } }
  }
  private noticeBanner() { if (this.gfx.notice) { try { this.game.banner(this.gfx.notice.say, 4); } catch { /* courtesy */ } } }
  /** Put the effective tiers in force. Never stores anything: persistence belongs to chooseX only. */
  private applyEffective(e: Effective, changed: readonly Knob[]) {
    if (changed.includes('draw')) this.view.setEffectiveDrawDistance(e.draw);
    if (changed.includes('trees')) this.view.setTreeDetail(e.trees);
    if (changed.includes('graphics') && e.graphics !== this.view.wantedQuality) this.setQuality(e.graphics);
  }
  /** Apply a graphics tier to the renderer (no persistence; also re-applies the current tier after a shadow toggle). */

  /** Detail (model-tier distances and High/Ultra fidelity): render-only, browser preference, never part of a save. */
  setDetailLevel(level: DetailLevel) {
    this.view.setDetailLevel(level);
    rememberDetailLevel(level);
  }

  setQuality(q: "low" | "med" | "high") {
    if(this.workerHost)this.workerHost.projection.setDisplaySettings(q,this.fps);else this.game.quality = q;
    this.view.changeQuality(q);
  }

  focusMinimap(nx: number, nz: number) {
    this.view.look.x = nx;
    this.view.look.z = nz;
    this.view.look.y = this.game.height(nx, nz) + 0.4;
  }

  /** Walk mode toggle (key Y, Rail button). Enters as the first selected villager, else at the view centre, facing the way the strategic camera looked. */
  toggleFirstPerson(){if(this.firstPerson.active)this.exitFirstPerson();else this.enterFirstPerson();this.pushHud();}
  get firstPersonActive(){return this.firstPerson.active;}
  setFirstPersonBob(on:boolean){this.firstPerson={...this.firstPerson,bobEnabled:on};try{localStorage.setItem(FIRST_PERSON_PREF_KEY,JSON.stringify({bob:on}));}catch{/* preference only */}this.pushHud();}
  get firstPersonBobEnabled(){return this.firstPerson.bobEnabled;}
  /** Keep the controlled villager the one selected, so the ordinary select/order paths act for it. Never throws: no selection, dead unit and worker mode are all quiet no-ops. */
  /** The player in the body of one of the people (src/game/walkMode.ts). Its band is null above the village, and for a witness without a body. */
  walk=new WalkMode(this,{world:()=>this.world,whole:()=>{const l=this.looking;this.looking=false;const g=this.game;this.looking=l;return g;},crossed:()=>this.pushHud()});
  /** What the picture over the view needs while the player is one of the people. */
  get fighterView(){return this.walk.view();}
  commandCompany(order:CompanyOrder){this.walk.order(order);}
  fighterStrike(on:boolean){const h=this.walk.hand;if(h&&!h.work){h.out=true;h.strike=on;}}
  fighterRun(){this.walk.runs=!this.walk.runs;this.pushHud();}
  /** Speak with this stranger. */
  firstPersonTalk(id:number){const r=beginMeeting(this.game,id,this.firstPerson.body);this.presentationNotice(r.reason,3);this.pushHud();}
  private selectControlled(){
    try{
      const u=liveUnit(this.possession,this.game.state.units);if(!u)return;
      if(this.workerHost){this.setWorkerSelection({selectedUnitIds:[u.id]});return;}
      if(!(this.game.selectedUnits().length===1&&this.game.selectedUnits()[0].id===u.id)){this.game.clearSelect();const real=this.game.state.units.find(x=>x.id===u.id);if(real)real.selected=true;}
    }catch(error){console.error(error);}
  }
  /** Hand the villager back: a bare follow-move is stopped where it stands; a real task is left to finish; the village AI takes over either way. */
  private releaseControlled(){
    try{
      const u=liveUnit(this.possession,this.game.state.units);
      if(u&&handBack(this.possession,u)==='stop'){void Promise.resolve(this.dispatch({kind:'move',unitIds:[u.id],x:u.x,z:u.z})).catch(()=>{});}
    }catch(error){console.error(error);}
    this.possession=newPossession();
  }
  /** Left-click while walking: an armed villager swings at a hostile in reach (the existing attack order); anything else selects what the crosshair is on. */
  private firstPersonPrimary(cx:number,cy:number,shift:boolean){
    try{
      const u=liveUnit(this.possession,this.game.state.units);
      if(u&&isArmed(u)&&!this.workerHost){
        const foes=this.game.state.units.filter(f=>f.team!==0&&f.hp>0&&this.game.isFoe(0,f.team)&&this.game.visibleAt(f.x,f.z));
        const foe=meleeTarget(this.firstPerson.body,foes);
        if(foe){this.selectControlled();this.game.issueAttack(foe);this.possession=taskGiven(this.possession);this.pushHud();return;}
      }
    }catch(error){console.error(error);}
    this.leftClick(cx,cy,shift);
  }
  private personAtCrosshair(cx:number,cy:number){
    try{const id=this.view.hoverPerson(cx,cy,this.game);return id===null?undefined:this.game.state.units.find(u=>u.id===id);}catch{return undefined;}
  }
  /** F while walking: talk to the peaceful stranger at the crosshair (rival trader, visitor, scout), else select what it is on (building, villager). */
  firstPersonInteract(){
    if(!this.firstPerson.active)return;
    const cx=this.canvas.clientWidth/2,cy=this.canvas.clientHeight/2;this.pointer.x=cx;this.pointer.y=cy;this.view.updateCamera(0);
    const hu=this.personAtCrosshair(cx,cy);
    if(hu&&hu.team!==0){
      if(this.workerHost){this.game.banner("Meetings are not available in this session type yet",3);return;}
      const r=beginMeeting(this.game,hu.id,this.firstPerson.body);
      this.game.banner(r.reason,r.ok?3:4);this.pushHud();return;
    }
    this.leftClick(cx,cy,false);this.pushHud();
  }
  /** Release (or take back) the mouse without leaving walk mode, so the Realm, Quests, Halls and Peoples panels can be clicked. */
  toggleFirstPersonCursor(){
    if(!this.firstPerson.active)return;
    if(document.pointerLockElement===this.canvas||!this.firstPersonCursorFree){
      this.fpLockHeld=false;this.firstPersonCursorFree=true;this.walk.loose();this.canvas.style.cursor='';this.keys.clear();
      try{if(document.pointerLockElement===this.canvas)document.exitPointerLock();}catch{/* already free */}
    }else{this.firstPersonCursorFree=false;this.requestFirstPersonLock();}
    this.pushHud();
  }
  private firstPersonOrder(cx:number,cy:number,shift:boolean){
    // A right-click on a peaceful stranger is a greeting, not an attack (the label says so).
    const hu=this.personAtCrosshair(cx,cy);
    if(hu&&hu.team!==0&&!this.workerHost&&meetableIssue(this.game,hu)===null){this.firstPersonInteract();return;}
    this.selectControlled();
    const had=liveUnit(this.possession,this.game.state.units)!==null;
    this.rightClick(cx,cy,shift);
    if(had)this.possession=taskGiven(this.possession);
  }
  private firstPersonWorld():FirstPersonWorld{
    const g=this.game,now=performance.now();
    if(now-this.fpSolids.at>250){
      const bx=this.firstPerson.body.x,bz=this.firstPerson.body.z,near=(o:{x:number;z:number;amount:number})=>o.amount>0&&Math.abs(o.x-bx)<48&&Math.abs(o.z-bz)<48;
      const st=g.state,circles:{x:number;z:number;r:number}[]=[];
      for(const o of st.trees||[])if(near(o))circles.push({x:o.x,z:o.z,r:.45});
      for(const list of [st.stones,st.copper,st.iron])for(const o of list||[])if(near(o))circles.push({x:o.x,z:o.z,r:.9});
      this.fpSolids={at:now,list:g.state.buildings.filter(b=>g.solidBuilding(b)).map(b=>({x:b.x,z:b.z,w:b.w,d:b.d})),circles};
    }
    return firstPersonGameWorld(g,this.fpSolids.list,this.fpSolids.circles);
  }
  enterFirstPerson(){
    if(this.firstPerson.active||!this.game.started||this.game.awaitingStart||this.view.lost)return false;
    const g=this.game,v=this.view;
    let unit=null as ReturnType<typeof chooseVillager>;
    try{unit=chooseVillager(g.state.units,g.selectedUnits().map(u=>u.id),{x:v.look.x,z:v.look.z});}catch(error){console.error(error);}
    const at={x:unit?.x??v.look.x,z:unit?.z??v.look.z,yaw:v.yaw};
    try{
      const prefs=parseFirstPersonPrefs(localStorage.getItem(FIRST_PERSON_PREF_KEY));
      const next=enterFirstPersonMode({...this.firstPerson,bobEnabled:prefs.bob},(b=>b?{...this.firstPersonWorld(),height:()=>b.y,water:()=>b.y-1,walkable:()=>true}:this.firstPersonWorld())(unit&&(shipOf(g,unit as unknown as Parameters<typeof shipOf>[1])??((unit as unknown as {ride?:object}).ride?unit as unknown as {y:number}:undefined))),at,{lookX:v.look.x,lookY:v.look.y,lookZ:v.look.z,yaw:v.yaw,pitch:v.pitch,dist:v.dist,drawLevel:v.getEffectiveDrawDistance()});
      if(!next){g.banner("No open ground to walk on here",3);return false;}
      this.firstPerson=next;
    }catch(error){console.error(error);return false;}
    this.possession={...newPossession(),unitId:unit?.id??null};this.fpSolids={at:-1,list:[],circles:[]};
    const picked=g.selectedUnits(),real=unit&&g.state.units.find(q=>q.id===unit.id);
    // Taken in hand, a man who was running turns round: he used to be watched from the old walking view instead.
    if(real?.rout&&real.team===0&&!this.workerHost&&!real.prisoner){delete real.rout;real.nerve=Math.max(real.nerve??0,.5);real.order='idle';}
    if(real&&!this.workerHost&&!real.rout&&(!real.boat||real.boat.phase==='aboard')&&!real.prisoner)this.walk.enter(real,picked);
    this.view.hiddenUnitId=unit?.id??null;if(this.walk.band)g.clearSelect();else this.selectControlled();
    this.keyboard.mode=!this.walk.band;this.moveMode=false;this.drag=null;this.fpEdge=null;this.panDrag=null;this.rotDrag=null;
    this.view.dist=14;this.view.hoveredUnitId=null;this.fpLevelEased=false;this.firstPersonLabel="";this.firstPersonCursorFree=false;this.firstPersonQuest="";
    this.requestFirstPersonLock();
    if(!this.walk.band)g.banner("Walking · WASD move · mouse look · Shift run · click select · right-click order · F talk or use · ` free cursor · Y or Esc return",5);
    return true;
  }
  /** Where the person walked stood on leaving: the view above comes back there. */
  private firstPersonAt:{x:number;z:number}|null=null;
  exitFirstPerson(){
    if(!this.firstPerson.active)return;
    this.firstPersonAt=this.walk.band?{x:this.firstPerson.body.x,z:this.firstPerson.body.z}:null;
    if(this.walk.band){this.walk.leave();this.possession=newPossession();}else this.releaseControlled();
    const r=exitFirstPersonMode(this.firstPerson);this.firstPerson=r.mode;this.fpLockHeld=false;this.view.hiddenUnitId=null;this.view.walker=null;this.firstPersonHeld="";
    try{if(document.pointerLockElement===this.canvas)document.exitPointerLock();}catch{/* already free */}
    this.canvas.style.cursor='';this.fpRefused=false;
    const s=r.restore,v=this.view;
    v.setEyePose(null);
    if(s){const b=this.firstPersonAt;if(b)v.look.set(b.x,this.world.height(b.x,b.z)+.5,b.z);else v.look.set(s.lookX,s.lookY,s.lookZ);v.yaw=s.yaw;v.pitch=s.pitch;v.dist=s.dist;if(s.drawLevel&&this.fpLevelEased)v.setEffectiveDrawDistance(s.drawLevel);}
    this.fpLevelEased=false;this.keyboard.mode=false;this.view.hoveredUnitId=null;this.firstPersonLabel="";this.canvas.title="";this.firstPersonCursorFree=false;this.firstPersonQuest="";
    this.keys.clear();
  }
  private lockRefused=()=>{if(!this.firstPerson.active)return;this.fpLockHeld=false;this.fpRefused=true;this.canvas.style.cursor=this.walk.band&&!this.firstPersonCursorFree?'none':'';this.pushHud();};
  private requestFirstPersonLock(){
    if(!this.canvas.requestPointerLock){this.lockRefused();return;}
    try{const r=this.canvas.requestPointerLock?.() as unknown;if(r&&typeof (r as Promise<void>).catch==="function")(r as Promise<void>).catch(this.lockRefused);}catch{this.lockRefused();}
  }
  private onLockChange=()=>{
    if(document.pointerLockElement===this.canvas){this.fpLockHeld=true;this.fpRefused=false;this.canvas.style.cursor='';if(this.firstPersonCursorFree){this.firstPersonCursorFree=false;this.pushHud();}return;}
    // Escape (or the browser) released the mouse: that is the way out.
    if(this.firstPerson.active&&this.fpLockHeld){this.fpLockHeld=false;this.exitFirstPerson();this.pushHud();}
  };
  private firstPersonLook(dx:number,dy:number){
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    if(this.walk.look(dx,dy))return;
    const k=this.walk.band?this.walk.steady:1,b=this.firstPerson.body,l=firstPersonLook(b,dx*k,dy*k);
    this.firstPerson={...this.firstPerson,body:{...b,yaw:l.yaw,pitch:l.pitch}};
  }
  /** While one button is held the browser tells of a second one only as a movement: so the buttons are compared, not the events. */
  private heldButtons=0;
  private walkButtons(now:number){const was=this.heldButtons;this.heldButtons=now;for(const [bit,button]of [[1,0],[2,2]]){if(now&bit&&!(was&bit))this.walk.press(button);else if(was&bit&&!(now&bit))this.walk.release(button);}}
  private firstPersonPointerDown(e:PointerEvent){
    this.canvas.focus();
    // With the cursor free, the first click in the view only takes the mouse back: it must not also select or order.
    if(this.firstPersonCursorFree){this.firstPersonCursorFree=false;this.requestFirstPersonLock();this.pushHud();return;}
    if(document.pointerLockElement!==this.canvas){
      const first=!this.fpRefused;this.requestFirstPersonLock();
      // The click that takes the mouse is not a blow.
      if(first&&this.walk.band)return;
      if(this.walk.band)try{this.canvas.setPointerCapture(e.pointerId);}catch{/* the drag ends at the edge then */}
    }
    if(this.walk.band){this.walkButtons(e.buttons);return;}
    const cx=this.canvas.clientWidth/2,cy=this.canvas.clientHeight/2;
    this.pointer.x=cx;this.pointer.y=cy;
    if(e.button===0)this.firstPersonPrimary(cx,cy,e.shiftKey);
    else if(e.button===2)this.firstPersonOrder(cx,cy,e.shiftKey);
  }
  /** Per frame: integrate the body from held keys, draw from the eye, name what the crosshair is on, and ease draw distance when frames run slow. */
  private updateFirstPerson(dt:number){
    const fp=this.firstPerson;
    if(!fp.active){if(this.view.inFirstPerson)this.view.setEyePose(null);return;}
    const k=this.keys,down=(a:string,b?:string)=>k.has(a)||(b?k.has(b):false);
    const input={forward:(down("KeyW","ArrowUp")?1:0)-(down("KeyS","ArrowDown")?1:0),strafe:(down("KeyD","ArrowRight")?1:0)-(down("KeyA","ArrowLeft")?1:0),turn:this.walk.band?0:(k.has("KeyE")?1:0)-(k.has("KeyQ")?1:0),run:k.has("ShiftLeft")||k.has("ShiftRight")};
    // The mouse is handed to the meeting dialog; the walker stands still until it closes (a click re-captures the mouse).
    const meeting=!!this.world.state.encounter;
    if(meeting&&document.pointerLockElement===this.canvas){this.fpLockHeld=false;try{document.exitPointerLock();}catch{/* already free */}}
    if(this.walk.band){
      const edge=this.fpRefused&&!this.firstPersonCursorFree&&!meeting?this.fpEdge:null;
      if(edge){const push=(v:number)=>v<.08?v/.08-1:v>.92?(v-.92)/.08:0,l=firstPersonLook(fp.body,push(edge.x)*2.4*dt/FIRST_PERSON_RULES.mouseSensitivity,push(edge.y)*1.2*dt/FIRST_PERSON_RULES.mouseSensitivity);fp.body.yaw=l.yaw;fp.body.pitch=l.pitch;}
      if(this.firstPersonCursorFree){input.forward=input.strafe=input.turn=0;}
      const body=this.walk.frame({...fp.body,yaw:fp.body.yaw-input.turn*FIRST_PERSON_RULES.turnRate*dt},input,dt);
      if(!body){this.exitFirstPerson();this.pushHud();return;}
      this.firstPerson={...this.firstPerson,body};this.easeWalkingView();if(this.game.state.placing){this.aimPlacement();const n=performance.now();if(n-this.footGhostAt>90){this.footGhostAt=n;this.updateGhost(true);}}return;
    }
    const unit=liveUnit(this.possession,this.game.state.units);
    if(this.possession.unitId!==null&&!unit){this.possession=newPossession();this.view.hiddenUnitId=null;this.firstPersonHeld="";this.game.banner("Your villager is gone. You walk on as a witness.",4);}
    const moving=input.forward!==0||input.strafe!==0;
    if(meeting)input.forward=input.strafe=input.turn=0;
    let body=stepFirstPersonBody(fp.body,meeting?{...input,run:false}:input,dt,this.firstPersonWorld(),fp.bobEnabled);
    if(!this.firstPerson.active)return;
    if(unit){
      this.possession=takeOver(this.possession,moving&&!meeting);
      if(this.possession.working){const e=eyeTowardUnit(body,unit,dt);body={...body,x:e.x,z:e.z};}
      else{
        const to=followOrder(this.possession,unit,body,performance.now()/1000);
        if(to){this.possession=followSent(this.possession,to,performance.now()/1000);try{void Promise.resolve(this.dispatch({kind:'move',unitIds:[unit.id],x:to.x,z:to.z})).catch(()=>{});}catch(error){console.error(error);}}
      }
    }
    this.firstPerson={...fp,body};
    this.view.setEyePose(firstPersonEye(body,fp.bobEnabled));
    this.pointer.x=this.canvas.clientWidth/2;this.pointer.y=this.canvas.clientHeight/2;
    const now=performance.now();
    if(now>=this.fpHoverAt&&!this.game.state.placing){
      this.fpHoverAt=now+160;
      const {x,y}=this.pointer;this.view.updateCamera(0);
      this.view.hoveredUnitId=this.view.hoverPerson(x,y,this.game);
      const animal=this.view.hoveredUnitId===null?this.view.pickWildlife(x,y,this.game):null;
      const what=animal?(animal.hp>0?`Wild ${animal.species}`:`${animal.species} carcass`):(this.view.hoveredUnitId===null?this.hoverBuildingTitle(x,y):this.personLabel(this.view.hoveredUnitId));
      let verb="";
      try{
        const g=this.game,hu=this.view.hoveredUnitId===null?undefined:g.state.units.find(q=>q.id===this.view.hoveredUnitId);
        const kind=animal?'animal':hu?'unit':what?'building':'ground';
        verb=crosshairVerb({kind,hostile:!!hu&&hu.team!==0&&g.isFoe(0,hu.team),stranger:!!hu&&hu.team!==0,workplace:kind==='building'},!!unit&&isArmed(unit));
      }catch{/* label only */}
      this.firstPersonLabel=[what,verb&&`right-click: ${verb}`].filter(Boolean).join(" · ");
      this.firstPersonHeld=heldLabel(unit);
      try{this.firstPersonQuest=questHudLine(this.game,this.firstPerson.body);}catch{this.firstPersonQuest="";}
    }
    this.easeWalkingView();
  }
  /** Near the ground a slow picture draws less far. */
  private easeWalkingView(){
    const now=performance.now();
    if(now>=this.fpFpsAt){
      this.fpFpsAt=now+2000;
      const chosen=this.view.getDrawDistance(),want=walkingDrawLevel(chosen,this.fps);
      if(want!==this.view.getEffectiveDrawDistance()&&(want!==chosen||this.fpLevelEased)){this.view.setEffectiveDrawDistance(want);this.fpLevelEased=want!==chosen||this.fpLevelEased;}
    }
  }
  private personLabel(id:number){const u=this.game.state.units.find(x=>x.id===id);return u?`${u.name||u.type}`:"";}

  private frame = (t: number) => {
    const frameStart=performance.now();
    if (this.disposed) return;
    // The opaque dawn illustration owns the screen. Draw the first frame
    // for loading, then leave the hidden village and the save clock alone.
    if(this.titleOpen&&!loadProgress.isLoading()){this.last=t;return;}
    if (this.sceneBuilding) { this.profile.presentation.interrupt();this.last = t; return; }
    try {
      const frameGap=this.profile.frame(t);
      const workerWallDt=Number.isFinite(t)&&Number.isFinite(this.last)&&this.last>0?Math.max(0,(t-this.last)/1000):0;
      const dt = frameDeltaSeconds(t,this.last);
      const cameraDt = cameraFrameSeconds(t,this.last);
      this.last = t;
      this.frames++;
      this.fpsAcc += frameGap/1000;
      if (this.fpsAcc >= 0.4) {
        this.fps = this.profile.frameRate(RUNTIME_PROFILE_RULES.displayRateWindowMilliseconds);
        if(this.workerHost)this.workerHost.projection.setDisplaySettings(this.view.quality,Math.round(this.fps));else this.game.fps = Math.round(this.fps);
        this.frames = 0;
        this.fpsAcc = 0;
      }

      if (this.view.lost) {
        this.hudAcc += dt;
        if (this.hudAcc > 0.3) {
          this.hudAcc = 0;
          this.pushHud();
        }
        return;
      }

      this.tendAway();
      if(this.away&&!this.away.world.opening){if(performance.now()-this.awayTouched>1500)this.awayActed(); // and what no key or click has told of
        this.away.world.beat(document.hidden||this.lifecycleBusy||this.closing?0:dt);this.simAccumulator=0;}
      else if(this.workerHost){if(!document.hidden&&!this.lifecycleBusy&&!this.closing)this.workerHost.advanceWallTime(workerWallDt);}
      else if(this.workerBridgeTransition||this.lifecycleBusy||this.closing){/* Sole authority is transferring; main never steps. */}
      else if (document.hidden) {
        this.simAccumulator = 0;
      } else {
        const world=this.world,pacer=this.pacer,profiled=this.profile.personMethods.enabled||this.profile.simulationPhases.enabled;
        if(this.profile.personMethods.enabled)this.profile.personMethods.attach(this.game);
        // Someone reading the timers wants whole steps, timed as such.
        const scheduling=profiled?advanceFrameSimulation(this.simAccumulator,dt,
          step=>this.profile.measure('simulation',()=>this.game.step(step,this.profile.simulationPhases))):
          (pacer.pending=this.simAccumulator,pacer.advance(dt,{get open(){return world.stepOpen;},begin:step=>world.beginStep(step),more:stop=>this.profile.measure('simulation',()=>world.moreOfStep(stop))},undefined,simulationSpeed(world.state.speed),this.hudAcc+dt>this.hudPeriod(world)));
        if(scheduling.steps>0)this.glide.note(world.state,performance.now());
        this.simAccumulator=scheduling.pendingSeconds;
        this.profile.recordScheduling(scheduling);
      }
      const afterStep=performance.now();
      this.looking=!this.workerHost&&(!this.firstPerson.active||!!this.walk.band);
      this.updateScore(dt);
      this.updateProceduralAudio(dt);
      if(this.firstPerson.active||document.hidden){
        this.view.pan.x=0;this.view.pan.z=0;
      }else{
        const motion=mapKeyMotion(this.keys,this.view.pan,cameraDt);
        this.view.yaw+=motion.yaw;
        if(motion.zoom!==1)this.zoomMap(motion.zoom);
      }
      this.updateFirstPerson(dt);
      this.view.updateCamera(cameraDt);
      if (this.keyboard.mode) this.keyboard.center();
      this.updateGhost();
      const speed=this.game.state.speed;
      const fast=speed>=4&&!this.game.state.paused&&!this.firstPerson.active;
      // Present every visible frame. Camera motion has no authority over time.
      if(!document.hidden){
        this.profile.measure('scene',()=>this.workerHost||this.firstPerson.active&&!this.walk.band?this.view.sync(this.game,dt):this.glide.show(this.world.state,performance.now(),()=>this.view.sync(this.game,dt),this.walk.band?.leader));
        this.profile.measure('draw',()=>this.view.render());
        this.profile.presentation.submitted(performance.now(),this.game.state.time,this.game.state.paused?0:speed);
        this.profile.recordRenderer(this.view.latestRenderMetrics);
      }
      if(loadProgress.isLoading())loadProgress.finish(); // first drawn frame ends the loading screen

      {const n=this.gfx.observe(frameGap,!document.hidden,this.view.frameWorkMs,this.view.scaleSpent);if(n)this.presentationNotice(n.text,5);}

      this.pacer.noteRest(performance.now()-afterStep);
      this.hudAcc += dt;
      // The panels read a finished step, all of them together. They wait for its end instead of forcing the rest of it into this picture.
      const between=!this.world.stepOpen,period=this.hudPeriod();
      if(between||this.hudAcc>period+1){
        const stroke=Math.floor(performance.now()/(period*1000)),due=this.lively?this.hudAcc>period:stroke!==this.hudStroke;if(due){this.hudAcc=0;this.hudStroke=stroke;}
        this.looking=false;const from=performance.now();
        let drew=false;this.profile.measure('interface',()=>{drew=restBeat(due?()=>this.pushHud():undefined);});
        if(between&&drew)this.pacer.noteExtra(performance.now()-from);
        this.looking=!this.workerHost&&(!this.firstPerson.active||!!this.walk.band);
      }
      {const sname=this.game.seasonMix().name;if(this.lastSeasonName&&sname!==this.lastSeasonName&&this.saveAcc>3)this.saveAcc=19;this.lastSeasonName=sname;}
      // Only real explorers approaching an edge can grow the world. The normal
      // checkpoint lifecycle protects the occupied map before loading its outer ring.
      this.looking=false;const world=this.world;
      const now=performance.now();
      if(between&&now>=this.frontierCheckAt&&this.commandReady&&!this.game.testMode&&this.game.started&&!this.game.state.paused){
        this.frontierCheckAt=now+3000;
        const state=this.game.state,size=this.game.world.size;
        if(now>=this.frontierRetryAt&&nextFrontierSize(state)>0&&state.units.some(u=>u.team===0&&u.hp>0&&(u.order==='explore'||u.boat&&state.boats?.some(b=>b.id===u.boat!.id&&b.exploration))&&Math.max(Math.abs(u.x),Math.abs(u.z))>size/2-45)){
          this.frontierRetryAt=now+120000;const wasPaused=state.paused,speed=simulationSpeed(state.speed),look=this.view.look.clone();
          void this.expandMap().then(async message=>{if(message.startsWith('Map expanded')){this.view.look.copy(look);await this.dispatch({kind:'speed',speed,resume:!wasPaused});this.presentationNotice('Explorers charted a wider frontier.',5);}else this.presentationNotice(message,4);}).catch(()=>{});
        }
      }
      if(between&&!isolatedProfile&&now>=this.liveReportAt&&this.game.started&&!this.game.testMode){
        this.liveReportAt=now+15000;
        try{
          const {frames,drawn,stages,renderer,heap,scheduling}=this.profile.report();
          sendLocalGameReport(this.game,drawn.fps,this.audio.diagnostic(),{frames,drawn,stages,renderer,heap,scheduling,worker:this.workerHost?.report??null},!!this.workerHost);
        }catch{/* Diagnostics must never change gameplay. */}
      }
      this.saveAcc += dt;
      if (this.saveAcc > 18 && between) {
        this.saveAcc = 0;
        // Nothing to save while paused or before the clock moved: skip the full snapshot (about 1 MB of state) instead of rebuilding it every 18 s.
        if(world.state.time!==this.lastAutosaveTime){this.lastAutosaveTime=this.game.state.time;const save=()=>this.profile.measure('save',()=>this.autosave.request()),a=this.away?.world;if(a)void a.settle().then(()=>{if(this.away?.world===a)save();});else save();}
      }
      this.failFrames = 0;
    } catch (err) {
      console.error(err);
      this.failFrames++;
      if (this.failFrames >= 2 && this.game.quality !== "low") {
        this.failFrames = 0;
        this.safetyLower('the renderer reported errors');
      }
    } finally {this.looking=false;if(this.view)this.view.frameWorkMs=performance.now()-frameStart;}
  };

  /** Seconds between two readings of the panels. Reading and drawing them costs the picture, so they follow closely only while the person is doing something;
   *  every order and every click shows its result at once anyway (pushHud). Numbers on their own are read twice a second at any speed, once a second when time stands still. */
  /** Somebody pressed something within the last moment. */
  get lively(){return performance.now()-this.touchedAt<1200;}
  private hudStroke=0;
  private hudPeriod(g:Game=this.world){
    const s=g.state;
    if(this.lively)return s.units.length+s.buildings.length>=400?.35:.18;
    return s.placing?.25:s.paused?1:.5;
  }
  pushHud() {
    this.leaveTheDead();
    if(this.workerHost){if(this.workerHost.ready){const notice=this.presentationFeedback&&this.presentationFeedback.expires>performance.now()?this.presentationFeedback.message:this.workerHost.hud.banner;const hud=this.workerHost.hud;
      const plotSummary=hud.placing==='pen'?[penPlacementSummary(this.game,this.ghostPos,this.forcesPlacementDims('pen')),hud.plotSummary].filter(Boolean).join(' · '):hud.plotSummary;
      this.hud({...hud,plotSummary,muted:this.audio?.settings?.muted??this.workerHost.hud.muted,fps:this.fps,banner:notice});}return;}
    try {
      const type=this.game.state.placing;
      const cost=type?buildingCost(type,this.game,0,this.plotSize,this.bridgeSpan):null;
      const sections=type&&linearStructure(type)&&this.plotStart?joinedConstructionLine(this.game.state.buildings,type,this.plotStart,this.ghostPos).length:1;
      const materials=cost?Object.entries(cost).filter(([,amount])=>amount>0).map(([kind,amount])=>`${amount*sections} ${kind==='wood'?'logs':kind}`).join(' · '):'';
      const capacity=type==='pen'?penPlacementSummary(this.game,this.ghostPos,this.forcesPlacementDims('pen'))+' · ':'';
      const summary=this.fieldNote&&type==='farm'?this.fieldNote:this.drawnWall&&!this.drawnWall.issue?drawnWallText(this.drawnWall)+(this.drawnWall.note?` · ${this.drawnWall.note}`:''):type?`${capacity}${sections>1?sections+' sections · ':''}${materials||'Labor only'}`:undefined;
      this.hud({...this.game.snapshot(),muted:this.audio?.settings?.muted??this.game.muted,plotSummary:summary});
    } catch (err) {
      console.error(err);
    }
  }

  getDragRect() {
    if (!this.drag) return null;
    if (Math.hypot(this.drag.x - this.drag.sx, this.drag.y - this.drag.sy) < 8) return null;
    return this.drag;
  }

  private installProbe() {
    window.__controlsTest = {
      getYaw: () => this.view.yaw,
      getSpeed: () =>
        Math.hypot(this.view.pan.x, this.view.pan.z) + (this.running ? this.view.dist * 0.001 : 0),
      setKeys: (codes: string[]) => {
        this.keys.clear();
        for (const c of codes) this.keys.add(c);
      },
    };
    (window as unknown as { __engine?: Engine }).__engine = this;
  }

  dispose():Promise<void>{
    if(this.disposal)return this.disposal;if(this.disposed)return Promise.resolve();
    const source=this.game,owner=this.workerHost??null,retained=this.originalWorkerHost??null;
    this.closing=true;this.lifecycleBusy=true;this.lifecycleSequence=(this.lifecycleSequence??0)+1;this.dispatchGeneration=(this.dispatchGeneration??1)+1;
    this.productionDeliveries?.clear();
    this.running=false;this.profile?.personMethods.dispose();if(this.profile)this.profile.simulationPhases.enabled=false;this.autosave.dispose();
    this.view.renderer.setAnimationLoop(null);
    this.ro?.disconnect();
    window.removeEventListener("resize", this.onResize);
    for(const kind of ['pointerdown','keydown','wheel'])window.removeEventListener(kind,this.observeInput,true);
    for(const kind of ['pointerdown','pointerup','keydown','change'])window.removeEventListener(kind,this.noteTouch,true);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("pagehide",this.onPageHide);
    window.removeEventListener("beforeunload",this.onPageHide);
    if(this.backgroundTimer)clearInterval(this.backgroundTimer);
    document.removeEventListener("visibilitychange", this.onVis);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    for(const kind of ['pointerdown','pointerup','click','keydown','change','input'])window.removeEventListener(kind,this.awayActed);
    window.removeEventListener('keydown',this.speedKey);void import('../ui/speedPanel').then(m=>m.closeSpeedPanel()).catch(()=>{});
    this.bringHome();
    this.canvas.removeEventListener("pointerleave",this.onPointerLeave);
    this.canvas.removeEventListener("pointerup", this.onPointerUp);
    this.canvas.removeEventListener("pointercancel", this.onPointerUp);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    document.removeEventListener("pointerlockerror", this.lockRefused);
    if(this.firstPerson.active)this.exitFirstPerson();
    window.removeEventListener("wheel", this.onWheel);
    this.unbindMapPinch?.();
    this.view.dispose();
    this.audio.dispose();

    this.disposal=(async()=>{
      try{
        if(source===this.titlePreview)return;
        if(owner?.ready)await owner.dispatch({kind:'pause',paused:true});
        const saved=await this.checkpointService.save(source.testMode?'test-lab':'village',false);
        this.lastLifecycle={operation:'dispose',mode:owner?'worker':'main',save:saved.status};
      }catch(error){this.lastLifecycle={operation:'dispose',mode:owner?'worker':'main',save:'failed'};console.error(error);}
      finally{owner?.dispose();if(retained&&retained!==owner)retained.dispose();this.workerHost=null;this.originalWorkerHost=null;this.disposed=true;this.lifecycleBusy=false;}
    })();return this.disposal;
  }

}

declare global {
  interface Window {
    __controlsTest?: {
      getYaw: () => number;
      getSpeed: () => number;
      setKeys?: (codes: string[]) => void;
    };
  }
}

/** T9 (Grok): fertility words for the field-placement banner, from fertilityPreview (fieldTerrain when fully explored). */
function fertilityText(f:ReturnType<typeof fertilityPreview>){const s=f.summary;if(!s)return '';const soil=s.soil>=.7?'rich soil':s.soil>=.45?'fair soil':'poor soil';return `${soil} · grain ×${s.grainYieldFactor.toFixed(2)}${f.state==='partial'?' (partly explored)':''}`;}
