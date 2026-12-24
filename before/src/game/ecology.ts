import {difficultyTemperature} from './difficulty';
import {provinceAt,ecologicalConditionsAt} from './ecologicalProvinces';
import {landformLabelsEnabled,landformHabitatAt} from './landformLabels';
import {standYield} from './foragers/state';
import type {ResourceNode} from "./types";
import type { Game } from "./sim";
import {desertTemperature,seasonalTemperature} from './yearClimate';
import {yearSecondsOf,yearScaleOf} from './calendarPacing';
export const HABITATS = {
  plains: { name: "Grassland", crops: 1.2, forage: 1, timber: 0.85, winterFood: 1.08, advice: "Open fertile ground favors fields. Store the autumn harvest; timber is slower to collect." },
  forest: { name: "Woodland", crops: 0.8, forage: 1.2, timber: 1.2, winterFood: 1, advice: "Woodland supports gathering and timber. Smaller harvests make a mixed food supply valuable." },
  hills: { name: "Uplands", crops: 0.7, forage: 0.85, timber: 0.9, winterFood: 1.2, advice: "Thin soils give smaller harvests. Exposed winters need more food; prepare stores and trade for grain." },
} as const;
export function habitatAt(g: Game, x: number, z: number) {
  if(g.world.ecology)return provinceAt(g.world.ecology,x,z);
  let kind: keyof typeof HABITATS = "plains", distance = Infinity;
  for (const biome of g.world.biomes || []) {
    const d = (biome.x-x)**2 + (biome.z-z)**2;
    if (d < distance) { distance = d; kind = biome.kind; }
  }
  return HABITATS[kind];
}

/** Compatibility family supports old discovery/cultivation rules without
 * comparing dynamic ecological profiles to three legacy singleton objects. */
export function habitatKindAt(g:Game,x:number,z:number):'plains'|'forest'|'hills'{
 if(g.world.ecology)return landformLabelsEnabled(g.world)?landformHabitatAt(g.world,x,z):provinceAt(g.world.ecology,x,z).baseHabitat; // Grok W5 opt-in relief labels
 const habitat=habitatAt(g,x,z);return habitat===HABITATS.forest?'forest':habitat===HABITATS.hills?'hills':'plains';
}

/** Distance to the continuous river course, not just its control points. */
export function riverDistance(g:Game,x:number,z:number){
  if(g.world.ecology)return ecologicalConditionsAt(g.world.ecology,x,z).freshwaterDistanceMeters;
  let distance = Infinity;
  for (const river of g.world.rivers || []) for (let i=1;i<river.pts.length;i++) {
    const a=river.pts[i-1], b=river.pts[i], dx=b.x-a.x, dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    distance=Math.min(distance,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));
  }
  return distance;
}

/** Land beside fresh water is more fertile (silt, moisture): up to +0.12 soil within 60 m of a river, fading to nothing. Deterministic; applied on ecology worlds,
 * where the soil map itself carries no river term (the legacy formula below already has its own 40 m river term). Not stored in saves. */
export const RIPARIAN_SOIL_RULES={reachMetres:60,maximumBonus:.12} as const;
export function riparianSoilBonus(distanceMetres:number){const R=RIPARIAN_SOIL_RULES;return Number.isFinite(distanceMetres)?Math.max(0,1-distanceMetres/R.reachMetres)*R.maximumBonus:0;}

/** Site potential, separate from a field's fertility loss through repeated cropping. */
export function soilQuality(g: Game, x: number, z: number) {
  const h = g.height(x,z);
  const slope = Math.max(Math.abs(g.height(x+3,z)-h), Math.abs(g.height(x-3,z)-h),
    Math.abs(g.height(x,z+3)-h), Math.abs(g.height(x,z-3)-h));
  const distance=riverDistance(g,x,z);
  if(g.world.ecology)return Math.max(.15,Math.min(1,ecologicalConditionsAt(g.world.ecology,x,z).soil-Math.max(0,slope-1)*.06+riparianSoilBonus(distance)));
  return Math.max(0.25,Math.min(1,0.35+habitatAt(g,x,z).crops*0.3 +
    Math.max(0,1-distance/40)*0.3 - slope*0.08));
}

/** Rain-fed cultivation remains possible; drought penalizes ground far from water. */
export function cropWater(g:Game,x:number,z:number) {
  if((g.state.worldOptions?.region??g.state.worldOptions?.preset)==='desert')return desertFieldMoisture(g.state.weather,droughtWaterPotential(g,x,z));
  if(g.state.weather!=="drought")return 1;
  return droughtWaterPotential(g,x,z);
}

/** Desert fields depend on groundwater even in clear weather. A completed
 * irrigation channel uses the same supply input as a natural riverbank. */
export function desertFieldMoisture(weather:Game['state']['weather'],supply:number){
  if(weather==='rain'||weather==='storm')return 1;
  if(weather==='flood')return Math.min(1,0.55+supply);
  if(weather==='drought')return Math.max(0.35,supply);
  return Math.min(1,0.5+0.65*supply);
}
export function desertFieldWater(g:Game,current:number,supply:number,dt:number){
  const target=desertFieldMoisture(g.state.weather,supply);
  const wet=g.state.weather==='rain'||g.state.weather==='storm'||g.state.weather==='flood';
  const change=dt/yearSecondsOf(g.state)*(wet?6:g.state.weather==='drought'?2.8:1.2);
  return current+Math.max(-change,Math.min(change,target-current));
}

export function droughtWaterPotential(g:Game,x:number,z:number){
 if(g.world.ecology){const e=ecologicalConditionsAt(g.world.ecology,x,z);return Math.max(.25,Math.min(.95,.2+e.moisture*.65+(e.freshwaterDistanceMeters<24?.15:0)));}
 return riverDistance(g,x,z)<24?.8:.4;
}

/** Local weather drives real spoilage, not merely the calendar label. */
export function climateAt(g:Game,x:number,z:number,time=g.state.time,weather=g.state.weather) {
  const habitat=habitatAt(g,x,z);
  const desert=(g.state.worldOptions?.region??g.state.worldOptions?.preset)==='desert';
  const ambient=desert?desertTemperature(g.state.seed,time,yearSecondsOf(g.state),weather,g.world.mapgen?.seaTemperatureC)
    :seasonalTemperature(g.state.seed,time,yearSecondsOf(g.state));
  let temperature=ambient-Math.max(0,g.height(x,z)-4)*.18;
  let humidity=habitat===HABITATS.forest?.76:habitat===HABITATS.hills?.47:.6;
  if(g.world.ecology){const e=ecologicalConditionsAt(g.world.ecology,x,z);temperature+=e.temperatureOffsetCelsius;humidity=e.moisture;}
  if(weather==="rain"||weather==="storm"||weather==="flood")humidity+=.2;
  if(weather==="mist")humidity+=.1;
  if(weather==="drought"){if(!desert)temperature+=5;humidity-=.28;}
  if(weather==="frost")temperature-=5;
  const adjusted=difficultyTemperature(g,temperature);
  return {temperature:desert?Math.max(2,adjusted):adjusted,humidity:Math.max(.15,Math.min(1,humidity))};
}

/** One ordinary seasonal harvest stresses a patch; repeated stripping can exhaust it. */
export function applyForagePressure(node:ResourceNode,amount=1){
  node.pressure=Math.min(1,(node.pressure||0)+.3*Math.max(0,amount)/Math.max(1,node.maxAmt||8));
}

/** yearSeconds is the DEFAULT (Classic) year; live games use yearSecondsOf(state). */
export const WILD_PLANT_RULES=Object.freeze({version:1,yearSeconds:1800,maximumIntegrationStepSeconds:30,pressureRecoverySeconds:7200,
 pressureYieldReduction:.7,ripeDecayPerSecond:.00012,winterBerryDecayPerSecond:.009,senescentGreensDecayPerSecond:.012,
 drySeedDecayPerSecond:.0012,buriedRootDecayPerSecond:.00025});
export const WILD_PLANT_SPECIES=['spring-greens','summer-berries','autumn-berries','wild-grain','wild-pulses','wild-tubers'] as const;
export type WildPlantSpecies=typeof WILD_PLANT_SPECIES[number];
export type WildPlantState={version:1;species:WildPlantSpecies;year:number;initialFood:number;producedThisYear:number;grownTotal:number;harvestedTotal:number;lostTotal:number;lastTimeSeconds:number};
type SeasonalNode=ResourceNode&{wildPlant?:WildPlantState};
type SeasonalGame=Game['state']&{wildPlantVersion?:1};
export const WILD_PLANT_PROFILES:Record<WildPlantSpecies,{name:string;releaseStart:number;releaseEnd:number;leafStart:number;leafFull:number;leafFall:number;leafGone:number;initialStandingFraction:number;yieldFactor:number;leafColor:string;ripeColor:string}>={
 'spring-greens':{name:'Spring greens',releaseStart:0,releaseEnd:.20,leafStart:0,leafFull:.12,leafFall:.28,leafGone:.45,initialStandingFraction:.12,yieldFactor:1,leafColor:'#78984b',ripeColor:'#b0c85c'},
 'summer-berries':{name:'Summer berries',releaseStart:.25,releaseEnd:.48,leafStart:.03,leafFull:.22,leafFall:.70,leafGone:.86,initialStandingFraction:0,yieldFactor:1,leafColor:'#557641',ripeColor:'#bd536c'},
 'autumn-berries':{name:'Autumn berries',releaseStart:.48,releaseEnd:.70,leafStart:.06,leafFull:.28,leafFall:.74,leafGone:.91,initialStandingFraction:0,yieldFactor:1,leafColor:'#587445',ripeColor:'#7863a4'},
 'wild-grain':{name:'Wild grain',releaseStart:.44,releaseEnd:.65,leafStart:.03,leafFull:.35,leafFall:.69,leafGone:.90,initialStandingFraction:0,yieldFactor:1,leafColor:'#91a75e',ripeColor:'#d9bb67'},
 'wild-pulses':{name:'Wild pulses',releaseStart:.37,releaseEnd:.59,leafStart:.02,leafFull:.27,leafFall:.65,leafGone:.86,initialStandingFraction:0,yieldFactor:1,leafColor:'#71964d',ripeColor:'#b6a864'},
 'wild-tubers':{name:'Wild tubers',releaseStart:.25,releaseEnd:.70,leafStart:.04,leafFull:.24,leafFall:.69,leafGone:.85,initialStandingFraction:.30,yieldFactor:1,leafColor:'#668448',ripeColor:'#99734e'},
};
const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function wildPlantsEnabled(g:Game){return(g.state as SeasonalGame).wildPlantVersion===1;}
export function wildPlantSpecies(g:Game,n:ResourceNode):WildPlantSpecies{
 if(n.cropCandidate)return n.cropCandidate==='grain'?'wild-grain':n.cropCandidate==='pulses'?'wild-pulses':'wild-tubers';
 const hash=(Math.imul(n.id^g.state.seed,0x45d9f3b)>>>0),habitat=habitatKindAt(g,n.x,n.z);
 // Edible leaf patches are genuinely spring producers, rather than every wild
 // plant behaving as a berry bush. Seed-candidate identity remains unchanged.
 return hash%3===0?'spring-greens':habitat==='hills'||hash%2===0?'autumn-berries':'summer-berries';
}
export function wildPlantCapacity(g:Game,n:ResourceNode,species:WildPlantSpecies=wildPlantSpecies(g,n)){
 return Math.max(0,n.maxAmt)*WILD_PLANT_PROFILES[species].yieldFactor*habitatAt(g,n.x,n.z).forage*standYield(g,n);
}
/** Called for new worlds only; loading legacy saves must not erase or grant food. */
export function initializeWildPlants(g:Game){
 if(wildPlantsEnabled(g))return;
 (g.state as SeasonalGame).wildPlantVersion=1;
 initializeNewForage(g,g.state.forage);
}
export function initializeNewForage(g:Game,nodes:ResourceNode[]){
 if(!wildPlantsEnabled(g))return;
 for(const n of nodes){const species=wildPlantSpecies(g,n),initial=wildPlantCapacity(g,n,species)*WILD_PLANT_PROFILES[species].initialStandingFraction;
  n.amount=initial;n.regenT=0;(n as SeasonalNode).wildPlant={version:1,species,year:Math.floor(g.state.time/yearSecondsOf(g.state)),initialFood:initial,producedThisYear:0,grownTotal:0,harvestedTotal:0,lostTotal:0,lastTimeSeconds:g.state.time};
 }
}
function wildPlantWeatherYield(g:Game,n:ResourceNode){return g.state.weather==='drought'?.35+.6*droughtWaterPotential(g,n.x,n.z):g.state.weather==='frost'?.55:g.state.weather==='flood'?.7:g.state.weather==='storm'?.85:1;}
function wildPlantDecay(species:WildPlantSpecies,phase:number){
 const r=WILD_PLANT_RULES,p=WILD_PLANT_PROFILES[species];
 return species==='wild-tubers'?r.buriedRootDecayPerSecond:
 species==='wild-grain'||species==='wild-pulses'?(phase>p.releaseEnd?r.drySeedDecayPerSecond:r.ripeDecayPerSecond):
 species==='spring-greens'&&phase>p.leafFall?r.senescentGreensDecayPerSecond:
 phase>.75?r.winterBerryDecayPerSecond:r.ripeDecayPerSecond;
}
/** Returns true only for the opt-in system, so the caller skips legacy random
 * refill/winter loss. Actual elapsed simulation time grows each seasonal quota
 * once; duplicate calls and paused clocks cannot generate more harvest. */
export function tickWildPlant(g:Game,node:ResourceNode,dt:number):boolean{
 if(node.kind!=='forage'||!wildPlantsEnabled(g))return false;
 const n=node as SeasonalNode,w=n.wildPlant;if(!w||dt<=0)return true;
 const now=g.state.time,elapsed=Math.min(Math.max(0,dt),Math.max(0,now-w.lastTimeSeconds));if(elapsed<=0)return true;
 const r=WILD_PLANT_RULES,Y=yearSecondsOf(g.state),scale=yearScaleOf(g.state),p=WILD_PLANT_PROFILES[w.species],capacity=wildPlantCapacity(g,n,w.species);
 if(n.pressure&&!g.state.units.some(u=>u.hp>0&&u.order==='gather'&&u.node===n))n.pressure=Math.max(0,n.pressure-elapsed/r.pressureRecoverySeconds);
 let cursor=now-elapsed;
 while(cursor<now-1e-8){const year=Math.floor(cursor/Y),end=Math.min(now,cursor+r.maximumIntegrationStepSeconds,(year+1)*Y),seconds=end-cursor;
  if(w.year!==year){w.year=year;w.producedThisYear=0;}
  const startPhase=(cursor-year*Y)/Y,endPhase=(end-year*Y)/Y;
  const growth=Math.max(0,smooth(p.releaseStart,p.releaseEnd,endPhase)-smooth(p.releaseStart,p.releaseEnd,startPhase))*capacity*scale/* annual quota scales with the year, so per-second regrowth is unchanged */*wildPlantWeatherYield(g,n)*(1-(n.pressure||0)*r.pressureYieldReduction);
  const before=Math.max(0,n.amount),available=before+growth,standing=Math.min(capacity,available*Math.exp(-wildPlantDecay(w.species,(startPhase+endPhase)*.5)*seconds));
  w.grownTotal+=growth;w.producedThisYear+=growth;w.lostTotal+=Math.max(0,available-standing);n.amount=standing;cursor=end;
 }
 const currentYear=Math.floor(now/Y);if(w.year!==currentYear){w.year=currentYear;w.producedThisYear=0;}
 w.lastTimeSeconds=now;n.regenT=0;
 if(g.state.worldOptions?.flowFieldVersion===1&&Math.abs(wildImbalance(w,n.amount))>wildTolerance(w)*.5)rebalanceWildPlantRecord(w,n.amount);   // SAVE5: any residual drift is booked, never left to refuse a save
 return true;
}
/** The amount returned is the exact amount removed from the standing crop.
 * Call before adding cargo; the legacy one-unit decrement must then be skipped. */
export function harvestWildPlant(g:Game,node:ResourceNode,requested:number):number{
 if(!wildPlantsEnabled(g)||node.kind!=='forage')return Math.max(0,Math.min(node.amount,requested));
 const n=node as SeasonalNode,w=n.wildPlant;if(!w||!Number.isFinite(requested)||requested<=0)return 0;
 const taken=Math.min(Math.max(0,n.amount),requested);n.amount=Math.max(0,n.amount-taken);w.harvestedTotal+=taken;applyForagePressure(n,taken);return taken;
}
export function wildPlantVisual(g:Game,node:ResourceNode){
 const w=(node as SeasonalNode).wildPlant,species=w?.species??wildPlantSpecies(g,node),p=WILD_PLANT_PROFILES[species],capacity=wildPlantCapacity(g,node,species),YS=yearSecondsOf(g.state),phase=((g.state.time%YS)+YS)%YS/YS;
 const enabled=wildPlantsEnabled(g)&&!!w,growth=enabled?smooth(p.leafStart,p.leafFull,phase)*(1-smooth(p.leafFall,p.leafGone,phase)):1,food=Math.max(0,node.amount),fraction=Math.max(0,Math.min(1,food/Math.max(.001,capacity)));
 const stage=!enabled?'legacy':phase>=p.leafGone?'dormant':food>1e-8?'ripe':phase<p.releaseStart?'growing':phase<p.releaseEnd?'ripening':'spent';
 return{enabled,species,name:p.name,stage,growth,leafScale:enabled?.18+.82*growth:food>0?1:0,fruitScale:food>1e-8?Math.cbrt(fraction):0,leafColor:phase>p.leafFall&&enabled?'#81724f':p.leafColor,ripeColor:p.ripeColor,harvestableFood:food,annualPotentialFood:capacity,producedThisYear:w?.producedThisYear??null,grownTotal:w?.grownTotal??null,harvestedTotal:w?.harvestedTotal??null,lostTotal:w?.lostTotal??null};
}
const wildFinite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e12;
const wildImbalance=(w:{initialFood:number;grownTotal:number;harvestedTotal:number;lostTotal:number},amount:number)=>w.initialFood+w.grownTotal-w.harvestedTotal-w.lostTotal-amount;
const wildTolerance=(w:{initialFood:number;grownTotal:number})=>1e-4*Math.max(1,w.initialFood+w.grownTotal);
/** SAVE5: why one forage node fails the plant ledger: 'balance' (only the accounting identity is off, repairable by rebalancing) or 'record' (the record itself is malformed). */
function wildPlantNodeIssue(node:ResourceNode,state:Game['state'],marker:unknown,Y:number):null|'balance'|'record'{
 const w=(node as SeasonalNode).wildPlant;if(w===undefined)return marker===1?'record':null;
 if(marker!==1||!w||w.version!==1||!WILD_PLANT_SPECIES.includes(w.species)||!Number.isInteger(w.year)||w.year<0)return 'record';
 for(const key of['initialFood','producedThisYear','grownTotal','harvestedTotal','lostTotal','lastTimeSeconds'] as const)if(!wildFinite(w[key]))return 'record';
 if(!wildFinite(node.amount)||!wildFinite(node.maxAmt)||w.lastTimeSeconds>state.time+1e-6||w.year!==Math.floor(w.lastTimeSeconds/Y)||w.producedThisYear>w.grownTotal+1e-6)return 'record';
 if(Math.abs(wildImbalance(w,node.amount))>wildTolerance(w))return 'balance';
 return null;
}
export function validWildPlantState(state:Game['state']):boolean{
 const marker=(state as SeasonalGame).wildPlantVersion;if(marker!==undefined&&marker!==1)return false;
 const Y=yearSecondsOf(state);
 for(const node of state.forage)if(wildPlantNodeIssue(node,state,marker,Y)!==null)return false;
 return true;
}
/** SAVE5: forces the ledger identity initial+grown-harvested-lost=amount without touching the standing amount. A surplus (food that left the node unrecorded) is booked as lost;
 * a deficit (more recorded out than ever went in) first cancels recorded harvest, then is booked as growth. */
export function rebalanceWildPlantRecord(w:WildPlantState,amount:number){
 const d=wildImbalance(w,amount);if(d>0)w.lostTotal+=d;else if(d<0){const cut=Math.min(w.harvestedTotal,-d);w.harvestedTotal-=cut;w.grownTotal+=-d-cut;}
 const e=wildImbalance(w,amount);if(Math.abs(e)>0)w.lostTotal=Math.max(0,w.lostTotal+e);   // float residue
}
/** Removes a node's standing food (clearing a site or pen ground) and books it as lost, so the plant ledger stays balanced. Legacy / non-flow worlds keep the bare zeroing. */
export function clearWildPlantStanding(g:Game,node:ResourceNode){
 const w=(node as SeasonalNode).wildPlant;
 if(w&&node.kind==='forage'&&wildPlantsEnabled(g)&&g.state.worldOptions?.flowFieldVersion===1&&node.amount>0)w.lostTotal+=node.amount;
 node.amount=0;
}
/** SAVE5: write-side repair of a SNAPSHOT state (copy-on-write: the live game and shared node objects are never mutated). Rebalances nodes whose ledger is off and rebuilds
 * malformed records from the node's standing amount. Returns null when nothing needed fixing or the state cannot be repaired (unknown marker). */
export function repairWildPlantSnapshot(state:Game['state']):{fixed:number;rebuilt:number;firstId?:number;sample?:string}|null{
 const marker=(state as SeasonalGame).wildPlantVersion;if(marker!==1||!Array.isArray(state.forage))return null;
 const Y=yearSecondsOf(state);let fixed=0,rebuilt=0,firstId:number|undefined,sample:string|undefined;
 const forage=state.forage.map(node=>{
  const issue=wildPlantNodeIssue(node,state,marker,Y);if(!issue)return node;
  const clone={...node} as SeasonalNode,before=JSON.stringify((node as SeasonalNode).wildPlant)?.slice(0,300);
  if(!wildFinite(clone.amount))clone.amount=0;
  const old=(node as SeasonalNode).wildPlant;
  if(issue==='record'){
   const last=old&&wildFinite(old.lastTimeSeconds)?Math.min(old.lastTimeSeconds,state.time):state.time;
   clone.wildPlant={version:1,species:old&&WILD_PLANT_SPECIES.includes(old.species)?old.species:'autumn-berries',year:Math.floor(last/Y),initialFood:clone.amount,producedThisYear:0,grownTotal:0,harvestedTotal:0,lostTotal:0,lastTimeSeconds:last};rebuilt++;
  }else{clone.wildPlant={...old!};rebalanceWildPlantRecord(clone.wildPlant!,clone.amount);fixed++;}
  firstId??=node.id;sample??=`${issue} node ${node.id} amount ${node.amount} was ${before}`;
  return clone as ResourceNode;
 });
 if(!fixed&&!rebuilt)return null;
 state.forage=forage;
 return{fixed,rebuilt,firstId,sample};
}
