import {anyNear} from './buildingsNear';
import {exposureHarm} from './difficulty';
import {markFatal} from './losses';
import {sharedAuto} from './autoScope';
import {residueFuelAvailable,burnResidueFuel,validResidueFuel,type ResidueFuelLedger} from './residueFuel';
import {herdRules} from './animalSpecies';
import {PACK_ANIMAL_RULES} from './packAnimalState';
import {presentationHearthHeating,presentationSurvivalFireActive} from './presentationSurvivalView';
import{housingShelterBonus}from'./homeFloors';
import{tickGarmentHeat,tickGarmentWetness,GARMENT_WEATHER_RULES}from'./textiles';
import{ecologicalTemperatureOffsetAt}from'./ecologicalProvinces';
import{herdWaterDemand}from'./penWater';
import {scoutIndependentNeeds} from './scoutProvisions';
import{waterVesselCapacity,wearWaterVessel}from'./pottery';
import {coastalIndependentNeeds} from './coastalTrade';
import {CLOTHING_RULES} from './clothingNeed';
import {wearGarment} from './healthRisk';
import {clothingWarmth,PRODUCTION_RECIPES} from './production';
import {campMoveIndependentNeeds} from './nomadicCamp';
import {atCampFire} from './foragers/camps';
import {societyMissionIndependentNeeds} from './rivalActivity';
import {prisonerIndependentNeeds} from './captivity';
import {tickCisterns,cisternTotals,cisternsOf,cisternAt,cisternStored,drawFromCistern} from './cisterns';
import type {Game} from './sim';
import {localWaterRevision} from './indexedLocalWater';
import type {Building,GameState,Unit} from './types';
import {hasTaskCommitment} from './workCommitments';
import {COLD_ROUTINE_RULES} from './coldRoutine';
import {isDependent} from './settlement';
import {supplyApproach,supplyReached,supplyDrops,type SupplyDrop} from './campAnchor';
export const SURVIVAL_RULES={version:1,waterLitersPerPersonSecond:.008,startingWaterSeconds:600,
 waterWarningSeconds:180,autoCollectBelowSeconds:600,waterTripLiters:24,collectSeconds:12,
 sourceSearchMeters:900,thirstGraceSeconds:180,thirstFatalExposureSeconds:1800,
 coldThresholdCelsius:6,fireWarmthCelsius:9,shelterWarmthCelsius:5,fireRadiusMeters:48,hearthSearchMeters:240,maximumHearthCandidates:4,
 woodPerPersonColdSecond:.003,coldGraceSeconds:180,coldFatalExposureSeconds:2400,
 recoverySecondsPerSecond:3} as const;
/** COLD1: Auto work's cold gatherers walk to a lit hearth after this many seconds of exposure (damage starts at SURVIVAL_RULES.coldGraceSeconds). Shared-routes worlds, Auto work on, team 0. */
export const COLD_SEEK_RULES={gathererSeconds:45,on:(g:Game,team=0)=>sharedAuto(g,team)} as const;
export type SurvivalStock={residueFuel?:ResidueFuelLedger;waterHerdTransferredInLiters?:number;waterHerdTransferredOutLiters?:number;waterHerdWithdrawnLiters?:number;waterHerdReturnedLiters?:number;waterHerdConsumedLiters?:number;waterHerdLostLiters?:number;waterLiters:number;waterConsumedLiters:number;waterDeliveredLiters:number;waterLostLiters:number;fuelBurnedWood:number;waterShortageSeconds:number;coldExposurePersonSeconds:number};
export type WaterWork={sourceX:number;sourceZ:number;bankX:number;bankZ:number;phase:'outbound'|'collecting'|'returning';progressSeconds:number;liters:number;paused?:boolean};
const emptyStock=(waterLiters=0):SurvivalStock=>({waterLiters,waterConsumedLiters:0,waterDeliveredLiters:0,waterLostLiters:0,fuelBurnedWood:0,waterShortageSeconds:0,coldExposurePersonSeconds:0});
const residents=(g:Game,team:number)=>g.state.units.filter(u=>u.team===team&&u.hp>0&&!u.expedition&&!u.visit);
const burningFires=new WeakMap<Game,Set<number>>();
const heatingHearths=new WeakMap<Game,Set<number>>();
export const hearthHeating=(g:Game,id:number)=>presentationHearthHeating(g,id)??heatingHearths.get(g)?.has(id)??false;
const huddles=new WeakMap<Unit,{state:GameState;fire:Building;spot:{x:number;z:number};productionId?:number}>();
const warmingReason='Warming up by the lit hearth';

/** Read the real transient warmth visit without creating, advancing or clearing it. */
export function fireWarmingVisit(state:GameState,u:Unit){
 const visit=huddles.get(u);
 if(!visit||visit.state!==state||u.hp<=0||u.order!=='hold'||u.workReason!==warmingReason||u.emergency||u.stuckT>=5||(u.coldSeconds??0)<=0||visit.fire.hp<=0||visit.fire.build<1||!state.buildings.includes(visit.fire))return undefined;
 if(visit.productionId!==undefined){
  const p=state.production?.projects.find(p=>p.id===visit.productionId&&p.id===u.productionProjectId&&p.actorId===u.id&&p.team===u.team);
  if(!p||p.pauseCause||!['collecting','carrying','working','ready','returning'].includes(p.phase)||hasTaskCommitment(u,'productionProjectId'))return undefined;
 }else if(hasTaskCommitment(u))return undefined;
 return {fireId:visit.fire.id,x:visit.fire.x,z:visit.fire.z,atFire:Math.hypot(u.x-visit.spot.x,u.z-visit.spot.z)<=1};
}

function warmingProduction(g:Game,u:Unit){
 const p=g.state.production?.projects.find(p=>p.id===u.productionProjectId&&p.actorId===u.id&&p.team===u.team);
 return p&&!p.pauseCause&&['collecting','carrying','working','ready','returning'].includes(p.phase)&&!hasTaskCommitment(u,'productionProjectId')?p:undefined;
}
export function fireWarmingAI(g:Game,u:Unit,dt:number){
 const visit=huddles.get(u);
 if(!visit)return false;
 if(visit.state!==g.state||u.order!=='hold'||u.workReason!==warmingReason||u.emergency||
    (visit.productionId!==undefined?warmingProduction(g,u)?.id!==visit.productionId:hasTaskCommitment(u))||u.stuckT>=5||!g.finished(visit.fire)||!hearthHeating(g,visit.fire.id)||(u.coldSeconds??0)<=0){
  huddles.delete(u);
  if(u.order==='hold'&&u.workReason===warmingReason){
   u.order=u.team===0&&g.state.autoWorkEnabled===false?'hold':'idle';
   u.workReason='Warmed up at the hearth';
  }
  return false;
 }
 u.tx=visit.spot.x;u.tz=visit.spot.z;
 if(Math.hypot(u.x-u.tx,u.z-u.tz)>1&&u.stuckT<5)g.steer(u,dt);
 return true;
}

function sendColdResidentsToFire(g:Game,people:Unit[],fires:Building[]){
 for(const u of people){
  if(u.team!==0&&!sharedAuto(g,u.team)||(u.coldSeconds??0)<12||huddles.has(u))continue;
  const paid=(u.coldSeconds??0)>=SURVIVAL_RULES.coldGraceSeconds?warmingProduction(g,u):undefined;
  const ordinary=!u.jobLock&&free(g,u)&&['hold','idle'].includes(u.order);
  // COLD1: in a shared-routes Auto village a hand working outside the hearth's reach (wood, stone, forage, hunt) used to stay out until it was freezing, since only idle hands went to the fire.
  // An empty-handed gatherer who has been cold for a while (before damage starts at coldGraceSeconds) walks to the nearest lit hearth, warms up, and the work board hands it work again.
  const seeks=!ordinary&&COLD_SEEK_RULES.on(g,u.team)&&(u.coldSeconds??0)>=COLD_SEEK_RULES.gathererSeconds&&u.order==='gather'&&free(g,u)&&!u.buildOrder&&!u.garmentRepair;
  // COLD2: the old 240 m search left the 300-550 m outliers (wood, stone, forage, hunt) outside, so they stayed out until frozen; the call now reaches 400 m
  if(seeks){const nearest=fires.filter(b=>Math.hypot(b.x-u.x,b.z-u.z)<COLD_ROUTINE_RULES.seekMetres).sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).slice(0,SURVIVAL_RULES.maximumHearthCandidates);
   if(nearest.some(b=>Math.hypot(b.x-u.x,b.z-u.z)<6))continue;
   for(const fire of nearest){const spot=g.interactionSpot(u,fire);if(!spot)continue;g.interruptMission(u);u.order='hold';u.node=null;u.target=null;u.workReason=warmingReason;u.stuckT=0;huddles.set(u,{state:g.state,fire,spot});g.invalidateRoute(u);break;}
   continue;
  }
  if(!ordinary&&(!paid||u.hp<=0||u.militia||u.emergency||u.recalled||u.resting||u.shelterId||u.buildOrder||u.drill!=null||!['hold','idle'].includes(u.order)))continue;
  if(fires.some(b=>Math.hypot(b.x-u.x,b.z-u.z)<6))continue;
  const nearby=fires.filter(b=>Math.hypot(b.x-u.x,b.z-u.z)<SURVIVAL_RULES.hearthSearchMeters)
   .sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z)).slice(0,SURVIVAL_RULES.maximumHearthCandidates);
  for(const fire of nearby){
   const spot=g.interactionSpot(u,fire);
   if(!spot)continue;
   u.order='hold';u.node=null;u.target=null;u.workReason=warmingReason;u.stuckT=0;
   huddles.set(u,{state:g.state,fire,spot,...(paid?{productionId:paid.id}:{})});g.invalidateRoute(u);
   break;
  }
 }
}
export const survivalFireActive=(g:Game,team=0)=>g.state.survivalVersion===1&&(presentationSurvivalFireActive(g,team)??burningFires.get(g)?.has(team)??false);
export function initializeSurvival(g:Game){
 burningFires.delete(g);heatingHearths.delete(g);
 g.state.survivalVersion=1;autoCheck.delete(g);
 for(const t of g.state.tribes)t.survival=emptyStock(residents(g,t.id).length*SURVIVAL_RULES.waterLitersPerPersonSecond*SURVIVAL_RULES.startingWaterSeconds);
}
export function ambientTemperature(g:Game){
 // Match the game's displayed rounded ambient temperature, including night.
 if(g.state.away?.warm!==undefined)return 12; // suits and sealed halls: the number on the clock is the ground outside
 const display=g.clockState().weather.match(/(-?\d+)°C/);return display?Number(display[1]):10;
}
export function localAirTemperature(g:Game,x:number,z:number,ambient=ambientTemperature(g)){
 const grid=g.world.ecology;
 return ambient+(grid?ecologicalTemperatureOffsetAt(grid,x,z):0);
}
const SHELTER_CELL_METRES=16,SHELTER_MAX_CELLS=256;
const housingKind=(b:Building)=>b.type==='hut'||b.type==='house'||b.type==='townhall'||b.type==='keep';
type HousingEntry={building:Building;ordinal:number};
type HousingIndex={cells:Map<number,Map<number,HousingEntry[]>>;large:HousingEntry[];ids:Map<number,HousingEntry>;all:HousingEntry[]};
/** Built once per survival/status pass, not saved or retained between passes.
 * Broadphase contains all possible homes, including unfinished ones: exact
 * current ownership/HP/geometry checks still decide cover and fuel consumption. */
export function survivalHousingIndex(g:Game):HousingIndex{
 const cells=new Map<number,Map<number,HousingEntry[]>>(),large:HousingEntry[]=[],ids=new Map<number,HousingEntry>(),all:HousingEntry[]=[];
 for(const b of g.state.buildings){if(!housingKind(b))continue;
  const e={building:b,ordinal:all.length};all.push(e);ids.set(b.id,e);
  // The warmth radius encloses the smaller physical roof rectangle.
  const r=Math.max(b.w,b.d)*.5+4,x0=Math.floor((b.x-r)/SHELTER_CELL_METRES),x1=Math.floor((b.x+r)/SHELTER_CELL_METRES),z0=Math.floor((b.z-r)/SHELTER_CELL_METRES),z1=Math.floor((b.z+r)/SHELTER_CELL_METRES);
  if(!Number.isFinite(x0+x1+z0+z1)||(x1-x0+1)*(z1-z0+1)>SHELTER_MAX_CELLS){large.push(e);continue;}
  for(let iz=z0;iz<=z1;iz++){let row=cells.get(iz);if(!row){row=new Map();cells.set(iz,row);}for(let ix=x0;ix<=x1;ix++){const list=row.get(ix);if(list)list.push(e);else row.set(ix,[e]);}}
 }
 return{cells,large,ids,all};
}
const NO_HOUSING:HousingEntry[]=[];
function localHousing(index:HousingIndex,u:Unit){
 if(!Number.isFinite(u.x+u.z))return index.all;
 return index.cells.get(Math.floor(u.z/SHELTER_CELL_METRES))?.get(Math.floor(u.x/SHELTER_CELL_METRES))??NO_HOUSING;
}
export function sheltered(g:Game,u:Unit,index?:HousingIndex){
 const requested=u.housingUse?.buildingId??u.shelterId;let best:Building|undefined,distance=Infinity,ordinal=Infinity;
 const consider=(b:Building,i:number)=>{
  if(b.team!==u.team||!housingKind(b)||!g.finished(b))return;
  const d=Math.hypot(u.x-b.x,u.z-b.z);if(u.shelterId!==b.id&&d>=Math.max(b.w,b.d)*.5+4)return;
  if(b.id===requested)return b;
  if(d<distance||d===distance&&best!==undefined&&i<ordinal){best=b;distance=d;ordinal=i;}
 };
 if(!index){for(let i=0;i<g.state.buildings.length;i++){const preferred=consider(g.state.buildings[i],i);if(preferred)return preferred;}return best;}
 // Explicit indoor/shelter ID may lie beyond the normal local radius.
 // Consider it separately while preserving original tie ordering.
 const indoor=u.shelterId===undefined?undefined:index.ids.get(u.shelterId);
 if(indoor){const preferred=consider(indoor.building,indoor.ordinal);if(preferred)return preferred;}
 for(const list of [localHousing(index,u),index.large])for(const e of list){const preferred=consider(e.building,e.ordinal);if(preferred)return preferred;}
 return best;
}

/** Roof cover requires the actual body inside a completed housing footprint.
 * The broader warmth/search radius is not rain protection. */
export function garmentRoofCovered(g:Game,u:Unit,index?:HousingIndex){
 const margin=GARMENT_WEATHER_RULES.roofInsetMetres+Math.max(0,u.r||0);
 const covered=(b:Building)=>b.hp>0&&housingKind(b)&&g.finished(b)&&Math.abs(u.x-b.x)<=Math.max(0,b.w/2-margin)&&Math.abs(u.z-b.z)<=Math.max(0,b.d/2-margin);
 if(!index)return g.state.buildings.some(covered);
 return localHousing(index,u).some(e=>covered(e.building))||index.large.some(e=>covered(e.building));
}

function shelterWarmth(g:Game,u:Unit,index?:HousingIndex){const b=sheltered(g,u,index);return b?SURVIVAL_RULES.shelterWarmthCelsius+housingShelterBonus(b):0;}
function fireDemand(g:Game,team:number,ambient:number,index?:HousingIndex,people=residents(g,team)){
 // Heating follows actual exposed residents, not only weather at the camp.
 let cold=0;for(const u of people)if(localAirTemperature(g,u.x,u.z,ambient)+clothingWarmth(u)+shelterWarmth(g,u,index)<SURVIVAL_RULES.coldThresholdCelsius)cold++;
 return cold*SURVIVAL_RULES.woodPerPersonColdSecond;
}
/** Shared read of the existing household draw; no stock or body state changes. */
export function collectedWaterDemand(g:Game,team=0,people=residents(g,team)){
 return people.filter(u=>!scoutIndependentNeeds(u)&&!prisonerIndependentNeeds(u)&&!societyMissionIndependentNeeds(g,u)&&!coastalIndependentNeeds(g,u)&&!campMoveIndependentNeeds(g,u)).length*SURVIVAL_RULES.waterLitersPerPersonSecond+herdWaterDemand(g,team)+g.state.units.filter(u=>u.team===team&&u.hp>0&&u.haulage==='pack'&&u.packAnimal&&u.packAnimal.hp>0).reduce((n,u)=>n+herdRules(u.packAnimal?.species??'goat').careMultiplier,0)*PACK_ANIMAL_RULES.waterPerSecond;
}
export function survivalStatus(g:Game,team=0){
 const t=g.tribe(team),stock=t?.survival,enabled=g.state.survivalVersion===1&&!!stock,people=residents(g,team),home=g.campOf(team),homeTemp=localAirTemperature(g,home.x,home.z),temp=Math.round(homeTemp);
 const housing=survivalHousingIndex(g),demand=collectedWaterDemand(g,team,people),fuelDemand=fireDemand(g,team,ambientTemperature(g),housing,people);
 const residueFuel=residueFuelAvailable(g,team),water=stock?.waterLiters??0,cistern=cisternTotals(g,team),fuel=t?.wood??0,fuelAvailableWoodEquivalent=fuel+residueFuel.availableWoodEquivalent,waterSeconds=demand?(water+cistern.stored)/demand:Infinity,fuelSeconds=fuelDemand?fuelAvailableWoodEquivalent/fuelDemand:Infinity;
 const coldResidents=people.filter(u=>(u.coldSeconds??0)>0).length,waterWorkers=people.filter(u=>u.waterWork&&!u.waterWork.paused&&!u.emergency&&u.order==='hold').length;
 const warnings:string[]=[];
 if(enabled){
  if(waterSeconds<SURVIVAL_RULES.waterWarningSeconds)warnings.push(water<=0?'Drinking water empty — send a water carrier':'Drinking water low — collect from freshwater');
  if(fuelDemand>0&&fuelSeconds<180)warnings.push(residueFuel.availableWoodEquivalent>0?'Heating fuel low — gather timber':fuel<=0?'No firewood — gather timber before exposure worsens':'Firewood low — gather timber for warmth');
  if(coldResidents)warnings.push(`${coldResidents} residents recovering from cold exposure — shelter and firewood help`);
 }
 return {enabled,water,cisternLiters:cistern.stored,cisternCapacity:cistern.capacity,waterSeconds,fuel,fuelSeconds,residueFuel,fuelAvailableWoodEquivalent,coldResidents,warnings,waterWorkers,
  fuelWorkers:people.filter(u=>u.order==='gather'&&u.job==='wood').length,temp,waterDemandLitersPerSecond:demand,
  fuelDemandWoodPerSecond:fuelDemand,sheltered:people.filter(u=>sheltered(g,u,housing)).length,metrics:stock};
}
function free(g:Game,u:Unit,automatic:boolean|'override'=false,critical=false){
 return u.hp>0&&u.type==='worker'&&!isDependent(g,u)&&!u.militia&&!u.emergency&&!u.boat&&!u.recalled&&!u.expedition&&!u.scout&&!u.visit&&!u.envoy&&!u.foundingJourney&&!u.tributeJourney&&!u.resting&&
 !u.buildOrder&&u.drill==null&&!u.haulage&&u.carry===0&&!hasTaskCommitment(u,'waterWork')&&(!u.waterWork||u.waterWork.paused)&&
 (!automatic||!u.stationOnArrival&&!u.constructionQueue&&(!g.state.fullAutonomy||u.team!==0||!u.jobLock||critical))&&
 (automatic==='override'?['idle','gather','hold'].includes(u.order):automatic?(!u.jobLock&&['idle','gather',...(g.state.autoWorkEnabled===false?['hold']:[])].includes(u.order)):['idle','hold','gather','return','move'].includes(u.order));
}
// Count active trips and workers the critical-water dispatcher can actually
// use. Cargo, rest and paid projects must not hide a shortage of carriers.
export function emergencyWaterHand(g:Game,u:Unit){
 return !!(u.waterWork&&!u.waterWork.paused&&!u.emergency&&u.order==='hold')||free(g,u,'override',true);
}
type Source={sourceX:number;sourceZ:number;bankX:number;bankZ:number};
/** Matches steer's physical destination collision test, including the actor's
 * radius. A coarse walk-grid cell can be free while the exact point is indoors. */
function bankClear(g:Game,u:Pick<Unit,'r'>,x:number,z:number){
 return g.walkable(x,z)&&!anyNear(g,x,z,u.r,b=>Math.abs(x-b.x)<=b.w*.4+u.r&&Math.abs(z-b.z)<=b.d*.4+u.r&&g.solidBuilding(b));
}
/** A cistern only serves as a source while it actually holds water; its tank is the water, not the ground around it. */
const CISTERN_MIN_DRAW=2;
function sourceWet(g:Game,source:Source,team:number){
 // A saved trip can outlive a change of ownership at its source.
 if(g.state.buildings.some(b=>b.type==='well'&&b.team===team&&g.finished(b)&&Math.hypot(b.x-source.sourceX,b.z-source.sourceZ)<.6))return true;
 const tank=cisternAt(g,team,source.sourceX,source.sourceZ);
 if(tank)return cisternStored(tank)>=CISTERN_MIN_DRAW;
 return g.height(source.sourceX,source.sourceZ)<=g.waterAt(source.sourceX,source.sourceZ)+.25;
}
type SourcePoint={x:number;z:number;built?:true;nearBank?:true;shortCourse?:true};
/** PERF1: river/lake bank anchors depend only on the world's river, feature and water-body lists, so they are built once per identity of those lists. */
const waterAnchors=new WeakMap<object,{rivers:unknown;features:unknown;bodies:unknown;points:SourcePoint[]}>();
function staticSources(g:Game):SourcePoint[]{
 const w=g.world,hit=waterAnchors.get(w);if(hit&&hit.rivers===w.rivers&&hit.features===w.features&&hit.bodies===w.waterBodies)return hit.points;
 const sources:SourcePoint[]=[];
 for(const river of g.world.rivers){
  // Long rivers retain their inland sampling (skip the two outlet segments).
  // A two/three-point tributary otherwise has *no* anchors, even if wet.
  const short=river.pts.length<=3,end=short?river.pts.length:river.pts.length-2;
  for(let i=1;i<end;i++){
   const a=river.pts[i-1],b=river.pts[i],steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/8));
   for(let j=0;j<steps;j++)sources.push({x:a.x+(b.x-a.x)*j/steps,z:a.z+(b.z-a.z)*j/steps,...(short?{shortCourse:true as const}:{}),...(river.w<=12?{nearBank:true as const}:{})});
  }
 }
 for(const lake of g.world.features??[])if(lake.kind==='lake')sources.push(lake);
 // Elevated lakes can be wider than the bank search radius. Inspect their
 // actual irregular shoreline rather than treating the lake centre as a bank.
 for(const body of g.world.waterBodies??[])if(body.kind==='lake'&&body.shoreline){
  const stride=Math.max(1,Math.floor(body.shoreline.length/16));
  for(let i=0;i<body.shoreline.length;i+=stride){const p=body.shoreline[i];sources.push({x:body.x+(p.x-body.x)*.94,z:body.z+(p.z-body.z)*.94});}
 }
 waterAnchors.set(w,{rivers:w.rivers,features:w.features,bodies:w.waterBodies,points:sources});return sources;
}
/** Bank-beside-fresh-water test per exact point; valid only inside one proposal (terrain and tide do not move within it). */
type ReachMemo=Map<number,Map<number,boolean>>;
/** The memo lives as long as everything it reads is unchanged: sea level and tide, weather level, cuts in the ground and the water descriptors. */
const reachMemos=new WeakMap<Game,{key:string;bodies:unknown;falls:unknown;world:unknown;memo:ReachMemo}>();
function reachMemoFor(g:Game):ReachMemo{
 const w=g.world as {waterY:number;seaTideY?:number;baseWaterY?:number;waterBodies?:unknown;waterfalls?:unknown},key=`${w.waterY}|${w.seaTideY??0}|${w.baseWaterY}|${g.terrainRevision()}|${localWaterRevision(g.world as never)}`;
 let m=reachMemos.get(g);
 if(!m||m.key!==key||m.world!==g.world||m.bodies!==w.waterBodies||m.falls!==w.waterfalls||m.memo.size>20000){m={key,bodies:w.waterBodies,falls:w.waterfalls,world:g.world,memo:new Map()};reachMemos.set(g,m);}
 return m.memo;
}
function sourceFor(g:Game,u:Pick<Unit,'x'|'z'|'team'|'r'>,avoid?:{x:number;z:number},reachMemo?:ReachMemo,survey?:{radius:number;known:(x:number,z:number)=>boolean}):Source|null{
 // PERF2: the answer is the nearest valid bank (earliest generated on an exact tie). Rather than build and sort every candidate, search the nearest sources first and skip any
 // source or bank that cannot beat the best one already found; the key (source index, radius, angle) is the old generation order, so ties resolve as they did.
 const sources:SourcePoint[]=staticSources(g).slice();
 for(const b of g.state.buildings)if(b.type==='well'&&b.team===u.team&&g.finished(b))sources.push({x:b.x,z:b.z,built:true});
 // Cisterns are a source too, while they hold water: the nearest bank or tank wins on walking distance.
 for(const b of cisternsOf(g,u.team))if(cisternStored(b)>=CISTERN_MIN_DRAW)sources.push({x:b.x,z:b.z,built:true});
 const near:{p:SourcePoint;index:number;dist:number}[]=[];
 for(let index=0;index<sources.length;index++){
  const p=sources[index],dist=Math.hypot(p.x-u.x,p.z-u.z);
  if(dist>(survey?survey.radius+32:SURVIVAL_RULES.sourceSearchMeters)||survey&&!survey.known(p.x,p.z)||!survey&&u.team===0&&p.shortCourse&&!g.exploredAt(p.x,p.z))continue;
  near.push({p,index,dist});
 }
 near.sort((a,b)=>a.dist-b.dist||a.index-b.index);
 let best:Source|null=null,bestD=Infinity,bestKey=Infinity;
 for(const {p,index,dist} of near){
  const radii=p.built?[Math.max(2.2,((g.state.buildings.find(b=>b.x===p.x&&b.z===p.z)?.w??3)/2)+1.2),3,4,6]:p.nearBank?[2,4,6,8,16,24,32]:[8,16,24,32];
  if(best&&dist-Math.max(...radii)>bestD+1e-9)continue;
  if(!p.built){const h=g.height(p.x,p.z),water=g.waterAt(p.x,p.z);if(p.shortCourse?h>=water:h>water+.25)continue;}
  for(let ri=0;ri<radii.length;ri++){const d=radii[ri];for(let i=0;i<12;i++){
   const a=i*Math.PI/6,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;
   const bankD=Math.hypot(x-u.x,z-u.z),key=index*100+ri*12+i;
   if(best&&(bankD>bestD||bankD===bestD&&key>bestKey))continue;
   if(survey?(bankD>survey.radius||!survey.known(x,z)):(u.team===0&&!g.exploredAt(x,z)))continue;
   if(avoid&&Math.hypot(x-avoid.x,z-avoid.z)<4)continue;
   if(!g.workBoard.connected(g,u.x,u.z,x,z)||!bankClear(g,u,x,z))continue; // PERF3: the same two pure tests, the component compare first (nearly every candidate bank is across water; the clear test scans every building)
   // Collection is physically beside fresh water, rather than from a distant
   // dry waypoint that happens to be close to a river's metadata. Finished
   // wells and cisterns are the source themselves.
   const reachAt=()=>Array.from({length:8},(_,j)=>{const a=j*Math.PI/4;return g.height(x+Math.cos(a)*5,z+Math.sin(a)*5)<g.waterAt(x+Math.cos(a)*5,z+Math.sin(a)*5)+.2;}).some(Boolean);
   let reach:boolean;
   if(p.built)reach=true;
   // A narrow stream can sit *inside* the old 5 m probe ring. Its actual
   // wet, known centreline within reach is sufficient, not dry metadata.
   else if(p.nearBank&&d<=5&&(survey||u.team!==0||g.exploredAt(p.x,p.z))&&g.height(p.x,p.z)<g.waterAt(p.x,p.z))reach=true;
   else if(!reachMemo)reach=reachAt();
   else{let col=reachMemo.get(x);if(!col){col=new Map();reachMemo.set(x,col);}const hit=col.get(z);if(hit!==undefined)reach=hit;else{reach=reachAt();col.set(z,reach);}}
   if(reach){best={sourceX:p.x,sourceZ:p.z,bankX:x,bankZ:z};bestD=bankD;bestKey=key;}
  }}
 }
 return best;
}
/** Settlement planners use the exact water-carrier bank rules without
 * creating a carrier, reserving a job or inspecting uncharted sources. */
export function settlementWaterBank(g:Game,site:{x:number;z:number},team:number,radius:number,known:(x:number,z:number)=>boolean){
 const bank=sourceFor(g,{...site,team,r:.5},undefined,reachMemoFor(g),{radius,known});
 return bank?{...bank,distance:Math.hypot(bank.bankX-site.x,bank.bankZ-site.z)}:null;
}
type WaterProposal={reason:string|null;u?:Unit;source?:Source|null};
function proposal(g:Game,team:number,automatic:boolean|'override'=false,only?:(u:Unit)=>boolean):WaterProposal{
 if(g.state.survivalVersion!==1||!g.tribe(team)?.survival)return {reason:'This saved village uses the previous survival rules'};
 const critical=automatic==='override'&&g.state.autoWorkEnabled===true&&g.tribe(team).survival!.waterLiters<SURVIVAL_RULES.waterWarningSeconds*collectedWaterDemand(g,team);
 const adults=[...g.state.units].filter(u=>u.team===team&&(!only||only(u))&&free(g,u,automatic,critical)).sort((a,b)=>Number(b.selected)-Number(a.selected));
 const reachMemo=reachMemoFor(g);
 if(!adults.length)return {reason:'Choose an empty-handed adult without a reserved project'};
 for(const u of adults){
  const paused=u.waterWork;
  if(paused?.paused){
   // Loaded water always returns through its real delivery executor. Empty
   // paused jobs only resume their old bank while it remains physically valid.
   if(paused.phase==='returning'||bankClear(g,u,paused.bankX,paused.bankZ)&&sourceWet(g,paused,team))return {u,source:null,reason:null};
   const source=sourceFor(g,u,{x:paused.bankX,z:paused.bankZ},reachMemo);if(source)return {u,source,reason:null};continue;
  }
  const source=sourceFor(g,u,undefined,reachMemo);if(source)return {u,source,reason:null};
 }
 return {reason:'Explore a freshwater bank reachable by land before collecting water'};
}
const issueCache=new WeakMap<Game,Map<number,{time:number;reason:string|null}>>();
export function waterCollectionIssue(g:Game,team=0){
 let cache=issueCache.get(g);if(!cache){cache=new Map();issueCache.set(g,cache);}
 const prior=cache.get(team);if(prior&&g.state.time>=prior.time&&g.state.time-prior.time<1)return prior.reason;
 const reason=proposal(g,team).reason??null;cache.set(team,{time:g.state.time,reason});return reason;
}
export function pauseWaterCollection(u:Unit){if(u.waterWork)u.waterWork.paused=true;}
export function validSurvivalState(state:GameState):boolean{
 if(state.survivalVersion!==undefined&&state.survivalVersion!==1)return false;
 const finite=(n:unknown,max=1e12)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;
 for(const tr of state.tribes){
  if(tr.survival!==undefined){if(!tr.survival||typeof tr.survival!=='object'||tr.survival.residueFuel!==undefined&&!validResidueFuel(tr.survival.residueFuel))return false;
   for(const key of ['waterLiters','waterConsumedLiters','waterDeliveredLiters','waterLostLiters','fuelBurnedWood','waterShortageSeconds','coldExposurePersonSeconds'] as const)if(!finite(tr.survival[key]))return false;}
  if(state.survivalVersion===1&&!tr.survival)return false;
 }
 for(const u of state.units){
  if(u.thirstSeconds!==undefined&&!finite(u.thirstSeconds))return false;if(u.coldSeconds!==undefined&&!finite(u.coldSeconds))return false;
  const w=u.waterWork;if(w!==undefined){if(!w||typeof w!=='object'||!['outbound','collecting','returning'].includes(w.phase))return false;
   for(const key of ['sourceX','sourceZ','bankX','bankZ'] as const)if(typeof w[key]!=='number'||!Number.isFinite(w[key])||Math.abs(w[key])>(state.worldOptions?.size??1040)/2+32)return false;
   if(!finite(w.liters,waterVesselCapacity(u,SURVIVAL_RULES.waterTripLiters))||!finite(w.progressSeconds,SURVIVAL_RULES.collectSeconds*waterVesselCapacity(u,SURVIVAL_RULES.waterTripLiters)/SURVIVAL_RULES.waterTripLiters)||w.paused!==undefined&&typeof w.paused!=='boolean')return false;
   if(w.phase!=='returning'&&w.liters!==0)return false;
  }
 }
 return true;
}
/** MAN2 / BT9-1: carriers the village needs to keep up with drinking: one per 8 adults (one per 5 once the store is under the warning), at least one. */
export function waterCarriersWanted(g:Game,team=0){
 const n=residents(g,team).filter(u=>u.type==='worker'&&!isDependent(g,u)).length,s=survivalStatus(g,team);
 return Math.max(1,Math.ceil(n/(s.waterSeconds<SURVIVAL_RULES.waterWarningSeconds?5:8)));
}
/** The Collect water button. In shared-routes worlds one press sends as many carriers as the village needs (max 6), not a single one. */
export function beginWaterCollections(g:Game,team=0){
 const first=beginWaterCollection(g,team);
 if(!first.accepted||g.state.worldOptions?.flowFieldVersion!==1)return first;
 const want=waterCarriersWanted(g,team);let sent=1;
 while(sent<6&&survivalStatus(g,team).waterWorkers<want){if(!beginWaterCollection(g,team).accepted&&!beginWaterCollection(g,team,'override').accepted)break;sent++;}
 return sent>1?{...first,reason:`${sent} water carriers dispatched`}:first;
}
export function beginWaterCollection(g:Game,team=0,automatic:boolean|'override'=false,only?:(u:Unit)=>boolean){
 issueCache.delete(g);const p=proposal(g,team,automatic,only);if(p.reason||!p.u)return {accepted:false,reason:p.reason??'No water carrier available'};
 const u=p.u,previous=u.waterWork;g.interruptMission(u);
 if(!previous)u.waterWork={...p.source!,phase:'outbound',progressSeconds:0,liters:0};
 else {u.waterWork=previous;if(p.source){Object.assign(previous,p.source);previous.phase='outbound';}previous.paused=false;}
 u.order='hold';u.node=null;u.target=null;g.invalidateRoute(u);g.workBoard.waterWorkChanged();
 u.workReason='Collecting drinking water from a freshwater bank';return {accepted:true,reason:'Water carrier dispatched',actorId:u.id};
}
/** FOOD3 (BT6-2/6-6): a returning carrier used to wait forever ("Water cargo waiting for a reachable camp or store", 300+ s, 5 m from a
 * finished hearth) when the single nearest supply entrance had no clear approach (an unfinished foundation across it, a crowded frontage).
 * The nearest entrance still wins when it is reachable, so ordinary trips are unchanged. Otherwise: every other supply entrance by distance,
 * then any finished building of the society (the water is poured into the village stock where the carrier can reach), nearest first. */
export function waterDropFor(g:Game,u:Unit):{drop:SupplyDrop;spot:{x:number;z:number}}|null{
 const first=g.nearestDrop(u.x,u.z,u.team),firstSpot=first?supplyApproach(g,u,first):null;
 if(first&&firstSpot)return {drop:first,spot:firstSpot};
 const byDistance=<T extends {x:number;z:number}>(list:T[])=>list.slice().sort((a,b)=>Math.hypot(a.x-u.x,a.z-u.z)-Math.hypot(b.x-u.x,b.z-u.z));
 for(const drop of byDistance(supplyDrops(g,u.team))){if(drop===first)continue;const spot=supplyApproach(g,u,drop);if(spot)return {drop,spot};}
 for(const b of byDistance(g.state.buildings.filter(b=>b.team===u.team&&b.hp>0&&g.finished(b)&&b.type!=='bridge'))){const spot=g.interactionSpot(u,b);if(spot)return {drop:b,spot};}
 return null;
}
/** Credits only cargo that physically reached a real supply entrance. */
export function deliverWaterCargo(g:Game,u:Unit):number{
 const work=u.waterWork,stock=g.tribe(u.team)?.survival;if(!work||work.liters<=0||!stock)return 0;
 const found=waterDropFor(g,u);
 if(!found||!supplyReached(g,u,found.drop,found.spot))return 0;
 const liters=work.liters;stock.waterLiters+=liters;stock.waterDeliveredLiters+=liters;u.waterWork=undefined;wearWaterVessel(g,u);return liters;
}
/** On the way home the carrier keeps to the store chosen, for a few seconds or until the ways change: trying every door in the village at every step was dear. */
const heldDrops=new WeakMap<Unit,{state:Game['state'];revision:number;until:number;from:number;found:ReturnType<typeof waterDropFor>}>();
function heldDrop(g:Game,u:Unit){
 const old=heldDrops.get(u),now=g.state.time,revision=g.navigationRevision();
 if(old&&old.state===g.state&&old.revision===revision&&now<old.until&&now>=old.from&&(!old.found||!('hp' in old.found.drop)||(old.found.drop as Building).hp>0))return old.found;
 const found=waterDropFor(g,u);heldDrops.set(u,{state:g.state,revision,from:now,until:now+(found?4:1),found});return found;
}
export function waterCollectionAI(g:Game,u:Unit,dt:number){
 const w=u.waterWork;
 if(!w||w.paused||u.emergency||g.state.survivalVersion!==1)return false;
 // An interruption can leave a live trip idle. The work board still reserves
 // this carrier, so resume the same trip, including any water already drawn.
 if(u.order==='idle'){
  if(u.hp<=0||u.type!=='worker'||u.militia||u.recalled||u.resting||u.carry>0||
     u.expedition||u.visit||u.envoy||u.scout||u.buildOrder||u.drill!=null||
     u.foundingJourney||u.tributeJourney||hasTaskCommitment(u,'waterWork'))return false;
  u.order='hold';
  g.invalidateRoute(u);
  g.workBoard.waterWorkChanged();
 }
 if(u.order!=='hold')return false;
 if(w.phase==='returning'){
  const found=heldDrop(g,u),drop=found?.drop,spot=found?.spot;
  if(!drop||!spot){u.workReason='Water cargo waiting for a reachable camp or store';return true;}
  u.tx=spot.x;u.tz=spot.z;if(!supplyReached(g,u,drop,spot)){g.steer(u,dt);u.workReason=`Returning ${w.liters.toFixed(0)} L of drinking water`;return true;}
  deliverWaterCargo(g,u);u.order='idle';u.workReason='Drinking water delivered';g.invalidateRoute(u);g.workBoard.waterWorkChanged();return true;
 }
 const replan=(reason='Water bank obstructed')=>{
  const alternate=sourceFor(g,u,{x:w.bankX,z:w.bankZ});
  if(alternate){Object.assign(w,alternate);w.phase='outbound';w.paused=false;u.stuckT=0;g.invalidateRoute(u);u.workReason=`${reason} — approaching another freshwater bank`;}
  else {w.paused=true;u.order='idle';g.invalidateRoute(u);g.workBoard.waterWorkChanged();u.workReason='No known clear freshwater bank — collection paused; explore or clear an approach';}
 };
 if(!bankClear(g,u,w.bankX,w.bankZ)||(u.stuckT??0)>30){replan();return true;}
 if(!sourceWet(g,w,u.team)){replan('Water source unavailable');return true;}
 u.tx=w.bankX;u.tz=w.bankZ;
 if(Math.hypot(u.x-w.bankX,u.z-w.bankZ)>1.5){const arrived=g.steer(u,dt);if(arrived&&Math.hypot(u.x-w.bankX,u.z-w.bankZ)>1.5)replan();else u.workReason='Walking to a freshwater bank';return true;}
 const capacity=waterVesselCapacity(u,SURVIVAL_RULES.waterTripLiters),required=SURVIVAL_RULES.collectSeconds*capacity/SURVIVAL_RULES.waterTripLiters;
 w.phase='collecting';w.progressSeconds=Math.min(required,w.progressSeconds+dt);u.workReason=`Filling water vessels · ${Math.min(100,Math.floor(w.progressSeconds/required*100))}%`;
 if(w.progressSeconds>=required){const tank=cisternAt(g,u.team,w.sourceX,w.sourceZ);w.liters=tank?drawFromCistern(tank,capacity):capacity;if(w.liters<=0){replan();return true;}w.phase='returning';g.invalidateRoute(u);}
 return true;
}
const autoCheck=new WeakMap<Game,number>();
export function tickSurvival(g:Game,dt:number){
 if(g.state.survivalVersion!==1||dt<=0)return;
 const temp=ambientTemperature(g),rules=SURVIVAL_RULES;
 const activeFires=new Set<number>();burningFires.set(g,activeFires);
 const litHearths=new Set<number>();heatingHearths.set(g,litHearths);
 const review=g.state.time>=(autoCheck.get(g)??0);
 const cooking=new Set((g.state.production?.projects||[]).filter(p=>p.phase==='working'&&!p.charcoal&&PRODUCTION_RECIPES[p.recipe].wood>0).map(p=>p.workplace));
 const hearths=g.state.buildings.filter(b=>b.type==='hearth'&&g.finished(b)),housing=survivalHousingIndex(g);
 const reconcileLost=()=>{for(const u of g.state.units)if(u.hp<=0&&u.waterWork){
  const stock=g.tribe(u.team)?.survival;if(stock)stock.waterLostLiters+=u.waterWork.liters;
  u.waterWork=undefined;
 }};reconcileLost();
 for(const tr of g.state.tribes){
  // POP1: a society founded after the world was made (landing, breakaway) can carry no stock, and decodeGame then rejects the whole save (validSurvivalState): shared-routes worlds give it the starting water of its people.
  if(!tr.survival&&g.state.worldOptions?.flowFieldVersion===1)tr.survival=emptyStock(residents(g,tr.id).length*SURVIVAL_RULES.waterLitersPerPersonSecond*SURVIVAL_RULES.startingWaterSeconds);
  const stock=tr.survival;if(!stock)continue;
  const people=residents(g,tr.id);if(!people.length)continue;
  const demand=people.filter(u=>!scoutIndependentNeeds(u)&&!prisonerIndependentNeeds(u)&&!societyMissionIndependentNeeds(g,u)&&!coastalIndependentNeeds(g,u)&&!campMoveIndependentNeeds(g,u)).length*rules.waterLitersPerPersonSecond*dt;
  tickCisterns(g,tr.id,stock,demand/dt,dt);
  const used=Math.min(stock.waterLiters,demand),shortfall=demand>0?1-used/demand:0;
  stock.waterLiters=Math.max(0,stock.waterLiters-used);stock.waterConsumedLiters+=used;stock.waterShortageSeconds+=dt*shortfall;
  const home=g.campOf(tr.id),homeTemp=localAirTemperature(g,home.x,home.z,temp);
  const fuelNeeded=fireDemand(g,tr.id,temp,housing,people)*dt,residueHeat=burnResidueFuel(g,tr.id,fuelNeeded),fuel=Math.min(tr.wood,Math.max(0,fuelNeeded-residueHeat)),fireFraction=fuelNeeded?Math.min(1,(fuel+residueHeat)/fuelNeeded):0;
  if(fuel+residueHeat>0)activeFires.add(tr.id);
  const fires=hearths.filter(b=>b.team===tr.id&&(fireFraction>0||cooking.has(b.id)));
  for(const hearth of fires)litHearths.add(hearth.id);
  if(review&&fires.length)sendColdResidentsToFire(g,people,fires);
  tr.wood=Math.max(0,tr.wood-fuel);stock.fuelBurnedWood+=fuel;
  for(const u of people){
   if(!scoutIndependentNeeds(u)&&!prisonerIndependentNeeds(u)&&!societyMissionIndependentNeeds(g,u)&&!coastalIndependentNeeds(g,u)&&!campMoveIndependentNeeds(g,u)){
   const beforeThirst=u.thirstSeconds??0;u.thirstSeconds=Math.max(0,beforeThirst+dt*(shortfall>0?shortfall:-rules.recoverySecondsPerSecond));
   const thirstDamage=Math.max(0,u.thirstSeconds-rules.thirstGraceSeconds)-Math.max(0,beforeThirst-rules.thirstGraceSeconds);
   if(thirstDamage>0){u.hp-=thirstDamage*u.maxHp/rules.thirstFatalExposureSeconds;markFatal(u,'thirst');}
   }
   let fire=Math.hypot(u.x-home.x,u.z-home.z)<=rules.fireRadiusMeters?fireFraction:0;
   for(const hearth of fires)if(Math.hypot(u.x-hearth.x,u.z-hearth.z)<=8)fire=Math.max(fire,cooking.has(hearth.id)?1:fireFraction);
   if(fire<1&&atCampFire(g,u))fire=1;
   const localTemp=localAirTemperature(g,u.x,u.z,temp);
   if(u.garment||u.spareGarment||u.garmentRepair){
    const weather={raining:['rain','storm','flood'].includes(g.state.weather),immersed:u.boat?.phase!=='aboard'&&g.waterAt(u.x,u.z)>u.y+GARMENT_WEATHER_RULES.immersionDepthMetres,covered:['rain','storm','flood'].includes(g.state.weather)&&garmentRoofCovered(g,u,housing),fireFraction:fire};
    tickGarmentWetness(u,dt,weather);
    if(u.garmentRepair)tickGarmentWetness({hp:u.hp,spareGarment:u.garmentRepair.garment},dt,weather);
   }
   if(u.garment){tickGarmentHeat(u,localTemp,dt);wearGarment(u,dt);}
   const effective=localTemp+clothingWarmth(u)+fire*rules.fireWarmthCelsius+shelterWarmth(g,u,housing);
   const exposure=Math.max(0,Math.min(2,(rules.coldThresholdCelsius-effective)/6)),before=u.coldSeconds??0;
   // G7: without a serviceable garment in a cold season, chill lingers (slower recovery) even when not yet in danger.
   const unclothedChill=exposure<=0&&!(u.garment&&u.garment.condition>0)&&localTemp<rules.coldThresholdCelsius+CLOTHING_RULES.coldMargin?CLOTHING_RULES.unclothedRecoveryFactor:1;
   u.coldSeconds=Math.max(0,before+dt*(exposure>0?exposure:-rules.recoverySecondsPerSecond*unclothedChill));stock.coldExposurePersonSeconds+=dt*exposure;
   const coldDamage=Math.max(0,u.coldSeconds-rules.coldGraceSeconds)-Math.max(0,before-rules.coldGraceSeconds);
   if(coldDamage>0){u.hp-=coldDamage*exposureHarm(g,u.team)*u.maxHp/rules.coldFatalExposureSeconds;markFatal(u,'cold');}
  }
 }
 reconcileLost();
 // At most one ordinary carrier per society; automatic survival execution never
 // overrides a direct order or takes an actor from paid/reserved work.
 if(review){
  autoCheck.set(g,g.state.time+5);
  const flow=g.state.worldOptions?.flowFieldVersion===1;
  for(const tr of g.state.tribes){const status=survivalStatus(g,tr.id);
   // MAN2 / BT9-1 (shared-routes worlds): "keep water stocked" is a standing order, not one carrier. While the store holds under ten minutes of drinking the village keeps
   // waterCarriersWanted people on the water (a locked Food gatherer lends trips, paused trips resume), up to two new carriers per review, so thirst cannot reach everyone.
   if(flow){if(!status.enabled||status.waterSeconds>=rules.autoCollectBelowSeconds)continue;const want=waterCarriersWanted(g,tr.id);let have=status.waterWorkers;
    for(let i=0;i<2&&have<want;i++){if(beginWaterCollection(g,tr.id,true).accepted||beginWaterCollection(g,tr.id,'override').accepted)have++;else break;}
    continue;}
   if(status.enabled&&status.waterSeconds<rules.autoCollectBelowSeconds&&status.waterWorkers<Math.max(1,Math.ceil(residents(g,tr.id).length/25))){
   // STAB2 / BT8-2: when every free hand is job-locked (First Needs says select people and press Food), water must still be carried.
   // A locked adult who is only gathering or waiting (never on paid, reserved or loaded work) lends one trip; the lock stays and resumes afterwards.
   if(!beginWaterCollection(g,tr.id,true).accepted&&status.waterWorkers===0&&g.state.autoWorkEnabled===true&&status.waterSeconds<rules.waterWarningSeconds)beginWaterCollection(g,tr.id,'override');}}
 }
}
