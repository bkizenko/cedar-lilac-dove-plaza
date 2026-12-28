import {homeStoreys,receiptFloors,houseWallLimits} from '../homeFloors';
/**
 * F3 forces layer for buildings (claude/DESIGN-forces-layer.md 3.1, 3.3, 3.4): roof span, storeys, wind load on tall exposed
 * structures, the four-state margin, collapse to a ruin with part of the materials recovered, the "reinforce" repair, and loss
 * events for the Method loss incentive. Everything returns at once without state.forces, so default games and old saves never
 * reach it. Bridges keep F1's own hp-based state (forces/bridges.ts) and are not judged here.
 *
 * One margin per building (capacity / demand), the worst cause wins:
 *  - span: clear span (smaller footprint side) against the widest roof the society's working method can raise;
 *  - foundation: a skipped footing (F2) settles: Strained;
 *  - height: storeys above the wall material's limit (only reachable if the material changes; raising refuses past it);
 *  - wind: storm or gale wind load on a building of three storeys or more on an exposed site.
 * Margins are recomputed on events only (placement and completion, weather change, raise, bracing, footing laid, a method
 * learned or lost, a completed repair), checked on a coarse review interval. A state worsens at most one step per event, so a
 * structure is always Strained, then Failing (with a countdown), before it can collapse. Improvement applies at once.
 * Saved: Building.stress only when not Sound ({v,state,cause,since,ev,rep?,tag?}); Building.storeys when raised; braced; frameJob.
 */
import type {Game} from '../sim';
import type {Building,Cost} from '../types';
import {BUILDINGS} from '../constants';
import {CLEAR_SPAN_TYPES,ROOF_SPAN_METRES,ROOF_METHOD_NAMES,clearSpan,aisleRowsNeeded,aislePosts,aisleFloorFactor,AISLE_RULES,type RoofMethod} from '../buildingTraits';
import {weightClassOf,SLOPE_COLOURS,type SiteAssessment} from '../slopeTiers';
import {bridgeTechniqueLock} from '../bridgeSpans';
import {methodsOn,teamTracked,methodWorking} from '../methods/state';
import {BUILDING_MAINTENANCE,repairQuote,assignBuildingRepair} from '../buildingMaintenance';
import {supplyDrops} from '../campAnchor';
import {plotArea} from '../plots';
import {groundSaturated} from './ground';
import {foundationStress,queueFootingRetrofit,retrofitIssue} from './foundations';
import {TALL,TALL_TYPES,FLOOR_PRICE,floorPrice} from '../tallBuildings';
import {productionSlots} from '../production';
import {LOFT_SHARE} from '../homeFloors';
import {windHere,exposure,windLoad} from './wind';
import {weatherFactors} from './weather';
import {margin as ratio,stateOf,STRUCTURE_STATES} from './structure';
import {FORCES,type StructureState} from './rules';

export type WallMaterial='wattle'|'timberFrame'|'rubbleStone'|'dressedStone';
export type StressCause='span'|'foundation'|'height'|'wind';
/** Saved only when not Sound. `ev` is a hash of the inputs at the last review (a state worsens only when they change);
 *  `rep` the repair count when Failing began (a completed repair restarts the countdown); `tag` the Method loss family. */
export type BuildingStress={v:1;state:Exclude<StructureState,'sound'>;cause:string;since:number;ev:number;rep?:number;tag?:'build'|'fort'};

export const STRUCTURE_RULES=Object.freeze({
 /** Max storeys by wall material (design 3.3). */maxStoreys:Object.freeze({wattle:2,...houseWallLimits,rubbleStone:4} as Record<WallMaterial,number>),
 /** Storeys a type stands at when never raised. */baseStoreys:Object.freeze({watchtower:3,keep:3,windmill:3} as Record<string,number>),
 /** Types that can be raised a storey at a time. */raiseTypes:TALL_TYPES,
 /** Labour of building one ordinary floor of ground anew; an added floor is a share of it. */floorWork:120,
 storeyHeightMetres:3,
 /** Wind only bears on buildings this many storeys or taller, on sites at least this exposed (0..1). */windMinStoreys:3,windMinExposure:.35,
 /** Design gust over the weather's wind factor; wind below windMinStrength (rain, flood) never strains. */gustFactor:1.25,windMinStrength:1.5,
 /** Wind-load capacity by wall material (forces.windLoad units). */windCapacity:Object.freeze({wattle:.8,timberFrame:2,rubbleStone:6,dressedStone:10} as Record<WallMaterial,number>),
 /** Margin a settling (skipped-footing) building stands at: Strained. */foundationMargin:.9,
 /** Interior posts charged at placement when a span is Strained (wood per metre of clear span). */postsWoodPerMetre:1.5,
 /** Bracing ("reinforce") multiplies span and wind capacity. */braceSpan:1.3,braceWind:1.5,
 /** Bracing goods and labour: wood per metre of clear span, stone per metre for stone buildings, base labour. */braceWoodPerMetre:2,braceStonePerMetre:1,braceWork:60,
 /** Failing: countdown before collapse (sim seconds) and condition lost over that countdown (below the normal wear floor). */failingSeconds:600,failingConditionLoss:.3,
 /** Share of the building's goods recovered from the ruin on collapse. */salvageFraction:.3,
 /** Review interval (sim seconds); weather changes review at once. */reviewSeconds:2,
});
const FORT_TYPES=new Set(['watchtower','keep','palisade','gate','stonewall']);
const forcesOn=(g:Pick<Game,'state'>)=>g.state.forces!==undefined;
const rank=(s:StructureState)=>STRUCTURE_STATES.indexOf(s);
const r1=(n:number)=>Math.round(n*10)/10;
const defCost=(type:string):Cost=>(BUILDINGS as Record<string,Cost>)[type]??{};

const WALL_WORD:Record<WallMaterial,string>={wattle:'wattle',timberFrame:'timber frame',rubbleStone:'rubble stone',dressedStone:'dressed stone'};
/* ---------------- pure tables ---------------- */

/** Wall material from the building's goods: faced stone is dressed, stone-heavy is rubble, light timber is wattle, else timber frame. */
export function wallMaterial(b:Pick<Building,'type'>&{faced?:boolean}):WallMaterial{
 if(b.faced)return 'dressedStone';const c=defCost(b.type);if((c.stone||0)>(c.wood||0))return 'rubbleStone';
 return weightClassOf(b.type)==='light'?'wattle':'timberFrame';
}
export const storeysOf=(b:Pick<Building,'type'|'fabric'|'storeys'>)=>b.type==='house'?homeStoreys(b):b.storeys??STRUCTURE_RULES.baseStoreys[b.type]??1;
export const maxStoreysFor=(m:WallMaterial)=>STRUCTURE_RULES.maxStoreys[m];
/** One state step at most per event when worsening; improvement applies at once. */
export function nextStructureState(cur:StructureState,target:StructureState,event:boolean):StructureState{
 if(rank(target)>rank(cur))return event?STRUCTURE_STATES[Math.min(3,rank(cur)+1)]:cur;
 return target;
}
/** Pure wind margin of a structure (Infinity when wind does not bear on it). */
export function windMargin(material:WallMaterial,storeys:number,exposureIndex:number,strength:number,braced=false):number{
 const R=STRUCTURE_RULES;if(storeys<R.windMinStoreys||exposureIndex<R.windMinExposure||strength<R.windMinStrength)return Infinity;
 return ratio(R.windCapacity[material]*(braced?R.braceWind:1),windLoad(strength,exposureIndex,storeys*R.storeyHeightMetres));
}
/** Design wind strength on structures now at a point: the weather's wind times the design gust, or a sea-storm gale if stronger. */
export function structureWind(g:Game,x:number,z:number):number{
 const s=weatherFactors(g.state.weather).wind*STRUCTURE_RULES.gustFactor;
 let gale=0;try{const w=windHere(g,x,z);if(w.gale)gale=w.strength;}catch{/* no wind model: weather only */}
 return Math.max(s,gale);
}

/* ---------------- roof span ---------------- */

/** Roof methods a society works now. Post and thatch always; timber frame = build.lookout (methods) or the Bronze Age;
 *  timber truss and stone vault share their method with the truss and arch bridges (bridgeTechniqueLock). */
export function roofMethods(g:Game,team:number):RoofMethod[]{
 const out:RoofMethod[]=['postAndThatch'];
 const frame=methodsOn(g)&&teamTracked(g,team)?methodWorking(g,team,'build.lookout'):(g.tribe(team)?.age??0)>=1;
 if(frame)out.push('timberFrame');
 if(bridgeTechniqueLock(g,team,'arch')===null)out.push('stoneVault');
 if(bridgeTechniqueLock(g,team,'truss')===null)out.push('timberTruss');
 return out;
}
type SpanCap={metres:number;method:RoofMethod};
const capCache=new WeakMap<Game,{key:string;byTeam:Map<number,SpanCap>}>();
/** Widest roof a society can raise now (cached per sim time). */
export function spanCapacity(g:Game,team:number):SpanCap{
 const key=String(g.state.time);let c=capCache.get(g);if(!c||c.key!==key){c={key,byTeam:new Map()};capCache.set(g,c);}
 const hit=c.byTeam.get(team);if(hit)return hit;
 let best:SpanCap={metres:ROOF_SPAN_METRES.postAndThatch,method:'postAndThatch'};
 for(const m of roofMethods(g,team))if(ROOF_SPAN_METRES[m]>best.metres)best={metres:ROOF_SPAN_METRES[m],method:m};
 c.byTeam.set(team,best);return best;
}
/** The next roof method that would span `span` metres, for the "to improve" line. */
function spanRemedy(span:number):string{
 const m=(Object.keys(ROOF_SPAN_METRES) as RoofMethod[]).filter(k=>ROOF_SPAN_METRES[k]>=span).sort((a,b)=>ROOF_SPAN_METRES[a]-ROOF_SPAN_METRES[b])[0];
 return m?`learn ${ROOF_METHOD_NAMES[m]}`:'build smaller';
}
/** aisledVersion worlds: a span past the roof the builders can raise is built as an aisled hall, never refused for it. */
export const aisledOn=(g:Pick<Game,'state'>)=>g.state.forces?.aisled===1;
/** The aisled layout a society would raise for this footprint now: rows of interior posts along the long side, their wood and labour, the bay between rows
 *  and the floor lost to posts. Null when the span fits the roof (or the world does not use aisled halls). Pure read; every society, player or rival, pays it. */
export function aisleQuote(g:Game,type:string,w:number,d:number,team=0):SiteAssessment['aisle']|null{
 if(!aisledOn(g)||!CLEAR_SPAN_TYPES.has(type as never))return null;
 const span=clearSpan({w,d}),cap=spanCapacity(g,team),rows=aisleRowsNeeded(span,cap.metres*FORCES.structure.sound);
 if(rows<=0)return null;
 const posts=aislePosts(w,d,rows);
 return{rows,posts,wood:posts*AISLE_RULES.woodPerPost,work:posts*AISLE_RULES.workPerPost,span,bay:r1(span/(rows+1)),cap:cap.metres,method:ROOF_METHOD_NAMES[cap.method],floorLoss:Math.round((1-aisleFloorFactor(rows))*100)};
}
/** Rows of interior posts a building needs at another size (0 when the roof spans it, or the world has no aisled halls). */
export function enlargedAisle(g:Game,b:Pick<Building,'type'|'team'>,size:{w:number;d:number}):number{
 return aisledOn(g)&&CLEAR_SPAN_TYPES.has(b.type)?aisleRowsNeeded(clearSpan(size),spanCapacity(g,b.team).metres*FORCES.structure.sound):0;
}
/** Worlds without aisled halls: an enlargement past what the roof carries is refused up front instead of slowly falling down. */
export function enlargementSpanIssue(g:Game,b:Pick<Building,'type'|'team'>,size:{w:number;d:number}):string|null{
 if(!forcesOn(g)||aisledOn(g)||!CLEAR_SPAN_TYPES.has(b.type))return null;
 const span=clearSpan(size),cap=spanCapacity(g,b.team).metres;
 return ratio(cap,span)<FORCES.structure.sound?`The roof would be too wide: ${span} m, and your builders can span ${cap} m`:null;
}
/** Placement: layer the span rule over a site assessment (after the bearing rule). Strained adds interior posts to the bill;
 *  a span below the Failing line is refused. Identity without state.forces, for types without a clear-span rule, or refused sites. */
export function applySpan(g:Game,a:SiteAssessment,type:string,w:number,d:number,team=0):SiteAssessment{
 if(!forcesOn(g)||!a.ok||!CLEAR_SPAN_TYPES.has(type as never))return a;
 const span=clearSpan({w,d}),cap=spanCapacity(g,team),m=ratio(cap.metres,span);if(m>=FORCES.structure.sound)return a;
 if(aisledOn(g)){
  const q=aisleQuote(g,type,w,d,team);if(!q)return a;
  const summary=`Aisled hall: ${q.rows} row${q.rows===1?'':'s'} of interior posts`;
  return{...a,aisle:q,label:`Aisled · ${a.label}`,colour:SLOPE_COLOURS.moderate,
   detail:`${a.detail?a.detail+' · ':''}${summary}. ${span} m is wider than the ${q.cap} m a ${q.method} roof carries, so posts cut it into ${q.bay} m bays (${q.posts} posts: +${q.wood} wood, +${q.work} s labour, ${q.floorLoss}% less floor). ${spanRemedy(span)==='build smaller'?'':`${spanRemedy(span)[0].toUpperCase()}${spanRemedy(span).slice(1)} to build it open.`}`};
 }
 if(m<FORCES.structure.strained){
  const why=`Roof too wide: ${span} m span, builders raise ${cap.metres} m · ${spanRemedy(span)} or build smaller`; // one short line: the placement card shows two lines
  return{...a,ok:false,issue:why,label:'Roof too wide',tier:'severe',colour:SLOPE_COLOURS.severe,detail:`Clear span ${span} m is too wide: ${cap.metres} m is the widest ${ROOF_METHOD_NAMES[cap.method]} roof your builders can raise — ${spanRemedy(span)} or build smaller`};
 }
 const posts=Math.ceil(span*STRUCTURE_RULES.postsWoodPerMetre);
 return{...a,extraWood:a.extraWood+posts,label:`Strained · ${a.label}`,colour:SLOPE_COLOURS.moderate,
  detail:`${a.detail} · clear span ${span} m over a ${cap.metres} m ${ROOF_METHOD_NAMES[cap.method]} roof: interior posts (+${posts} wood), wears faster, slower work · to improve: ${spanRemedy(span)}, or reinforce later`};
}

/* ---------------- the margin ---------------- */

export type StructureAssessment={margin:number;state:StructureState;cause:string;kind:StressCause|null};
/** Buildings the structure rule judges: finished, standing, with a weight class, not bridges. */
export function structureApplies(g:Game,b:Building){return b.hp>0&&b.type!=='bridge'&&weightClassOf(b.type)!==null&&g.finished(b);}
/** Margin and state of a building now, worst cause first. No mutation. */
export function assessStructure(g:Game,b:Building):StructureAssessment{
 const R=STRUCTURE_RULES,material=wallMaterial(b),storeys=storeysOf(b),braced=b.braced===true;
 let best:StructureAssessment={margin:Infinity,state:'sound',cause:'',kind:null};
 const take=(m:number,kind:StressCause,cause:string)=>{if(m<best.margin)best={margin:m,state:stateOf(m),cause,kind};};
 if(CLEAR_SPAN_TYPES.has(b.type)){const full=clearSpan(b),span=b.aisled&&aisledOn(g)?r1(full/(b.aisled+1)):full,cap=spanCapacity(g,b.team),metres=cap.metres*(braced?R.braceSpan:1),m=ratio(metres,span);
  if(m<FORCES.structure.sound)take(m,'span',`Clear span ${span} m: the ${ROOF_METHOD_NAMES[cap.method]} roof${braced?' (braced)':''} carries ${r1(metres)} m · to improve: ${spanRemedy(span)} or reinforce`);}
 const f=foundationStress(b,groundSaturated(g));if(f)take(f.saturated?FORCES.mud.saturatedFoundationMargin:R.foundationMargin,'foundation',`${f.cause} · to improve: retrofit the footing`);
 // Preserve previously accepted rebuilds while preventing new unsupported floors.
 const max=Math.max(b.faced&&(b.type==='house'||(g.tribe(b.team)?.age??0)>=TALL.steelAge)?TALL.towerFloors:maxStoreysFor(material),b.type==='house'?receiptFloors(b):0);if(storeys>max)take(ratio(max,storeys),'height',`${storeys} storeys on ${WALL_WORD[material]} walls (limit ${max})`);
 if(storeys>=R.windMinStoreys){const e=exposure(g,b.x,b.z);if(e>=R.windMinExposure){const s=structureWind(g,b.x,b.z),m=windMargin(material,storeys,e,s,braced);
  if(m<FORCES.structure.sound)take(m,'wind',`Gale on an exposed ${storeys*R.storeyHeightMetres} m ${material==='timberFrame'||material==='wattle'?'timber':'stone'} structure · to improve: reinforce, build in stone, or site it in shelter`);}}
 return best;
}
/** FNV-1a over the inputs that can worsen a margin: a change is an event. */
function signature(g:Game,b:Building):number{
 const s=`${g.state.weather??''}|${b.w}|${b.d}|${storeysOf(b)}|${b.braced?1:0}|${b.site?.bearing?.laid??'-'}|${b.faced?1:0}|${spanCapacity(g,b.team).metres}|${b.team}|${groundSaturated(g)?1:0}`;
 let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h;
}
export type StructureReview={before:StructureState;after:StructureState;cause:string};
/** One review of one building: applies the state step, the Failing countdown and collapse. Null when the rule does not apply. */
export function reviewStructure(g:Game,b:Building):StructureReview|null{
 if(!forcesOn(g)||!structureApplies(g,b))return null;
 if(b.aisled&&aisledOn(g)){ // a roof method now spans the hall: the interior posts come out (no refund)
  const now=aisleRowsNeeded(clearSpan(b),spanCapacity(g,b.team).metres*FORCES.structure.sound);
  if(now<b.aisled){const name=BUILDINGS[b.type].name.toLowerCase();if(now>0)b.aisled=now;else delete b.aisled;if(b.team===0)g.banner(`The ${name} no longer needs ${now>0?'all of its':'its'} interior posts: your builders can raise the roof clear.`,5);}
 }
 // a store enlarged before posts were part of the extension: the missing rows are put in, so it stops sagging instead of collapsing with the food in it
 const need=enlargedAisle(g,b,b);if(need>(b.aisled??0))b.aisled=need;
 const t=assessStructure(g,b),cur:StructureState=b.stress?.state??'sound',sig=signature(g,b),event=!b.stress||b.stress.ev!==sig;
 let next=nextStructureState(cur,t.state,event);
 const rep=b.maintenance?.repairsCompleted??0;
 if(next==='failing'&&cur==='failing'&&b.stress){
  if(rep>(b.stress.rep??0)){b.stress.since=g.state.time;b.stress.rep=rep;} // a completed repair props it up again
  else if(g.state.time-b.stress.since>=STRUCTURE_RULES.failingSeconds)next='collapsed';
 }
 const cause=t.cause||b.stress?.cause||'';
 if(next==='sound'){delete b.stress;}
 else if(next==='collapsed'){collapseStructure(g,b,cause);}
 else{const since=next===cur&&b.stress?b.stress.since:g.state.time;
  b.stress={v:1,state:next,cause,since,ev:sig,...(next==='failing'?{rep:next===cur&&b.stress?.rep!==undefined?b.stress.rep:rep}:{})};}
 if(b.team===0&&next!==cur&&next!=='collapsed'&&rank(next)>rank(cur))g.banner(next==='failing'?`A ${BUILDINGS[b.type].name.toLowerCase()} is failing: ${cause}. Repair or reinforce it before it collapses.`:`A ${BUILDINGS[b.type].name.toLowerCase()} is strained: ${cause}.`,4);
 return{before:cur,after:next,cause};
}
/** Seconds left before a Failing building collapses (null when not Failing). */
export function failingCountdown(g:Game,b:Building):number|null{
 return b.stress?.state==='failing'?Math.max(0,STRUCTURE_RULES.failingSeconds-(g.state.time-b.stress.since)):null;
}
/** Collapse: the building becomes a ruin (hp 0, kept in place), part of its goods are recovered to the stores, and a loss
 *  event (the saved stress record, tagged build or fort) feeds the Method loss incentive. Nobody is hurt (no injury system). */
export function collapseStructure(g:Game,b:Building,cause:string,salvageScale=1){
 const tag=FORT_TYPES.has(b.type)?'fort':'build',c=defCost(b.type),k=STRUCTURE_RULES.salvageFraction*salvageScale;
 b.hp=0;delete b.frameJob;b.stress={v:1,state:'collapsed',cause,since:g.state.time,ev:0,tag};
 const t=g.tribe(b.team),wood=Math.floor((c.wood||0)*k),stone=Math.floor((c.stone||0)*k);
 if(t){t.wood+=wood;t.stone+=stone;}
 g.state.walkDirty=true;g.workBoard?.reset?.();
 if(b.team===0)g.banner(`A ${BUILDINGS[b.type].name.toLowerCase()} collapsed: ${cause}. ${wood||stone?`${[wood?`${wood} wood`:'',stone?`${stone} stone`:''].filter(Boolean).join(' and ')} recovered from the ruin.`:''}`,6);
 return{wood,stone,tag};
}
/** Collapses of a family within `seconds` (the Method loss incentive reads the same records in methods/incentives.ts). */
export function structureLossEvents(g:Game,team:number,family:'build'|'fort',seconds=2400){
 return g.state.buildings.filter(b=>b.team===team&&b.stress?.state==='collapsed'&&b.stress.tag===family&&g.state.time-b.stress.since<=seconds).length;
}

/* ---------------- raise a storey, reinforce ---------------- */

type Job={materials:Cost;work:number;duration:number;hpBudget:number;conditionBudget:number};
function jobQuote(b:Building,wood:number,stone:number,work:number):Job{
 const rq=repairQuote(b),materials:Cost={};const w=Math.ceil(wood+(rq?.materials.wood||0)),s=Math.ceil(stone+(rq?.materials.stone||0));
 if(w)materials.wood=w;if(s)materials.stone=s;
 return{materials,work,duration:Math.max(BUILDING_MAINTENANCE.minimumWorkSeconds,work+(rq?.duration||0)),hpBudget:rq?.hpBudget??0,conditionBudget:rq?.conditionBudget??0};
}
function workIssue(g:Game,b:Building|undefined,team?:number):string|null{
 if(!forcesOn(g))return 'Structural loads are not part of this world';
 if(!b||team!==undefined&&b.team!==team||!g.finished(b)||b.hp<=0)return 'Finish a standing building first';
 if(b.frameJob||b.site?.bearing?.retro||b.renovation||b.expansion||b.repair||g.state.retainedBuildingRepairs?.some(c=>c.buildingId===b.id))return 'Finish the existing building work first';
 return null;
}
function affordIssue(g:Game,b:Building,q:Job){
 for(const [k,n] of Object.entries(q.materials))if((g.tribe(b.team)[k as 'wood'|'stone']||0)<n!)return `Need ${Math.ceil(n!-(g.tribe(b.team)[k as 'wood'|'stone']||0))} more ${k==='wood'?'logs':'stone'}`;
 if(!supplyDrops(g,b.team).length)return 'Need a store or hall to bring the goods from';
 return null;
}
function queueJob(g:Game,b:Building,q:Job,kind:'raise'|'brace',actorId?:number){
 const near=supplyDrops(g,b.team).slice().sort((a,c)=>Math.hypot(a.x-b.x,a.z-b.z)-Math.hypot(c.x-b.x,c.z-b.z)),cache=near.find(d=>g.workBoard.connected(g,d.x,d.z,b.x,b.z))??near[0];
 g.spend(b.team,q.materials);
 if(b.maintenance){b.maintenance.materialsPaid.wood+=q.materials.wood||0;b.maintenance.materialsPaid.stone+=q.materials.stone||0;}
 const src={x:cache.x,z:cache.z,...(cache.kind==='building'?{cacheId:cache.id}:{})};
 b.repair={version:1,actorId:null,phase:'queued',progress:0,duration:q.duration,referenceMaxHp:b.maxHp,hpBudget:q.hpBudget,conditionBudget:q.conditionBudget,
  materials:{...q.materials},uncollected:{...q.materials},delivered:{},packet:{},source:src,custodyTeam:b.team,paidBy:b.team,started:g.state.time,
  parcel:{kind:'cache',...src},blockedReason:'Waiting for an available builder'};
 b.frameJob=kind;assignBuildingRepair(g,b,actorId,true);
}
/** One floor on the building as it stands, against the price of building the same room anew (tallBuildings.ts). */
export function raiseQuote(b:Building):Job|null{
 const m=wallMaterial(b),d=defCost(b.type),base=BUILDINGS[b.type],area=b.type==='warehouse'?plotArea(b):Math.max(1,b.w*b.d/(base.w*base.d)),tower=b.type==='watchtower'||b.type==='keep';
 const slots=productionSlots({type:b.type,w:base.w,d:base.d}),share=b.type==='house'?1:tower?1/3:b.type==='warehouse'?LOFT_SHARE:Math.max(FLOOR_PRICE.leastShare,slots?1/slots:0);
 const p=floorPrice(storeysOf(b)+1,{wood:(d.wood||0)*area,stone:(d.stone||0)*area,work:STRUCTURE_RULES.floorWork*area},share,m==='rubbleStone'||m==='dressedStone');
 return jobQuote(b,p.wood,p.stone,p.work);
}
/** Why no tower house may rise here, or null. They stood where land inside the walls was short and somebody could pay for the stone. */
export function towerIssue(g:Game,b:Building):string|null{
 const own=g.state.buildings.filter(o=>o.team===b.team&&o.hp>0&&g.finished(o)),homes=own.filter(o=>o.type==='house');
 if(own.filter(o=>o.type==='stonewall'||o.type==='palisade'||o.type==='gate').length<TALL.towerWalls||homes.length<TALL.towerHomes)return 'Only a crowded town behind walls builds higher';
 if(homes.filter(o=>o.id!==b.id&&homeStoreys(o)>TALL.houseFloors).length>=Math.floor(homes.length/TALL.homesPerTower))return 'This town has tower houses enough';
 return null;
}
/** Would one more floor stand through a storm on this site? Planners never raise what the wind would shake down. */
export function floorSafe(g:Game,b:Building):boolean{
 if(!forcesOn(g))return true;
 const storm=weatherFactors('storm').wind*STRUCTURE_RULES.gustFactor;
 return windMargin(wallMaterial(b),storeysOf(b)+1,exposure(g,b.x,b.z),storm,b.braced===true)>=FORCES.structure.sound;
}
/** Why this building cannot be raised a storey now, or null. Timber, rubble and dressed stone each refuse above their limit. */
export function raiseIssue(g:Game,id:number,team?:number):string|null{
 const issue=raiseBlocked(g,id,team);if(issue)return issue;const b=g.state.buildings.find(b=>b.id===id)!;return affordIssue(g,b,raiseQuote(b)!);
}
/** The same, leaving out whether the goods are in store (planners save up for a floor that could stand). */
export function raiseBlocked(g:Game,id:number,team?:number):string|null{
 const b=g.state.buildings.find(b=>b.id===id),w=workIssue(g,b,team);if(w)return w;
 if(!(STRUCTURE_RULES.raiseTypes as readonly string[]).includes(b!.type))return 'This building cannot be raised';
 const m=wallMaterial(b!),now=storeysOf(b!);let max=maxStoreysFor(m);
 if(b!.faced&&(g.tribe(b!.team)?.age??0)>=TALL.steelAge)max=TALL.towerFloors; // a frame of steel carries what no wall could
 else if(b!.type==='house'&&b!.faced&&now>=TALL.houseFloors){const no=towerIssue(g,b!);if(no)return no;if(!floorSafe(g,b!))return 'Storms would shake it down on this open spot';max=TALL.towerFloors;}
 if(now+1>max)return `${m==='wattle'?'Wattle and thatch':m==='timberFrame'?'Timber frame':m==='rubbleStone'?'Rubble stone':'Dressed stone'} walls stand at most ${max} storey${max===1?'':'s'}${m==='timberFrame'||m==='wattle'?': face it in stone to go higher':''}`;
 return null;
}
/** Queue a paid job (existing repair flow) that adds one storey when the builder finishes. */
export function queueRaise(g:Game,id:number,actorId?:number,team?:number):{accepted:boolean;reason:string}{
 const issue=raiseIssue(g,id,team);if(issue)return{accepted:false,reason:issue};
 const b=g.state.buildings.find(b=>b.id===id)!,q=raiseQuote(b)!;queueJob(g,b,q,'raise',actorId);
 return{accepted:true,reason:`Raising to ${storeysOf(b)+1} storeys: a builder must carry the goods and work on site (${Math.round(q.work)}s)`};
}
export function braceQuote(b:Building):Job{
 const R=STRUCTURE_RULES,span=Math.max(clearSpan(b),storeysOf(b)*R.storeyHeightMetres/2),stoneWalls=wallMaterial(b)==='rubbleStone'||wallMaterial(b)==='dressedStone';
 return jobQuote(b,span*R.braceWoodPerMetre,stoneWalls?span*R.braceStonePerMetre:0,R.braceWork+span*4);
}
/** Why this building cannot be reinforced now, or null. A skipped footing is reinforced by F2's retrofit. */
export function reinforceIssue(g:Game,id:number,team?:number):string|null{
 const b=g.state.buildings.find(b=>b.id===id),w=workIssue(g,b,team);if(w)return w;
 const t=assessStructure(g,b!);
 if(t.kind==='foundation'||!t.kind&&b!.site?.bearing&&!b!.site.bearing.laid)return retrofitIssue(g,id);
 if(!b!.stress&&!t.kind)return 'This building stands sound';
 if(b!.braced)return 'Already braced: learn a wider roof method, build in stone or move to shelter';
 if(t.kind==='height')return 'Too many storeys for these walls: bracing does not help';
 return affordIssue(g,b!,braceQuote(b!));
}
/** "Reinforce": removes the cause where it can. Foundation: the footing retrofit (F2). Span or wind: posts and bracing (a paid
 *  repair-flow job); on completion the building is braced (span x1.3, wind x1.5 capacity). */
export function queueReinforce(g:Game,id:number,actorId?:number,team?:number):{accepted:boolean;reason:string}{
 const issue=reinforceIssue(g,id,team);if(issue)return{accepted:false,reason:issue};
 const b=g.state.buildings.find(b=>b.id===id)!,t=assessStructure(g,b);
 if(t.kind==='foundation'||!t.kind&&b.site?.bearing&&!b.site.bearing.laid)return queueFootingRetrofit(g,id,actorId);
 const q=braceQuote(b);queueJob(g,b,q,'brace',actorId);
 return{accepted:true,reason:`Reinforcing with posts and braces: a builder must carry the goods and work on site (${Math.round(q.work)}s)`};
}

/* ---------------- tick ---------------- */

const reviewClock=new WeakMap<Game,{next:number;weather:string}>();
/** Review every building's margin now (tests and event callers). */
export function reviewStructures(g:Game):StructureReview[]{
 if(!forcesOn(g))return [];const out:StructureReview[]=[];
 for(const b of g.state.buildings){const r=reviewStructure(g,b);if(r&&(r.before!==r.after||r.after!=='sound'))out.push(r);}
 return out;
}
/** Tick hook (registered in forces/index.ts): no-op without the layer. Finishes raise/brace jobs, runs Failing condition loss
 *  every tick, and reviews margins every reviewSeconds or at once when the weather changes. */
export function forcesBuildingsTick(g:Game,dt:number){
 if(!forcesOn(g)||!(dt>0))return;
 const R=STRUCTURE_RULES;
 for(const b of g.state.buildings){
  if(b.frameJob&&!b.repair&&!g.state.retainedBuildingRepairs?.some(c=>c.buildingId===b.id)){
   if(b.hp>0){if(b.frameJob==='raise')b.storeys=storeysOf(b)+1;else b.braced=true;}
   delete b.frameJob;
  }
  if(b.stress?.state==='failing'&&b.hp>0){const m=b.maintenance;if(m){const loss=Math.min(m.condition,dt*R.failingConditionLoss/R.failingSeconds);m.condition-=loss;m.totalWear+=loss;b.hp=Math.max(1,Math.min(b.hp,b.hp-b.maxHp*loss));}}
 }
 const w=String(g.state.weather??''),c=reviewClock.get(g);
 if(c&&c.weather===w&&g.state.time<c.next)return;
 reviewClock.set(g,{next:g.state.time+R.reviewSeconds,weather:w});
 reviewStructures(g);
}

/* ---------------- save ---------------- */

const STRESS_STATES=['strained','failing','collapsed'];
/** Repairs the F3 building fields in place; drops them all when the game has no forces layer. Never throws. */
export function sanitizeBuildingForces(s:import('../types').GameState){
 const on=(s as {forces?:unknown}).forces!==undefined;
 for(const b of s.buildings??[]){
  const o=b as Building&Record<string,unknown>;
  if(!on){delete o.stress;delete o.storeys;delete o.lodging;delete o.braced;delete o.frameJob;delete o.aisled;continue;}
  const st=o.stress as Record<string,unknown>|undefined;
  if(st!==undefined){
   const ok=st&&typeof st==='object'&&!Array.isArray(st)&&STRESS_STATES.includes(st.state as string)&&typeof st.cause==='string'&&typeof st.since==='number'&&Number.isFinite(st.since);
   if(!ok)delete o.stress;
   else o.stress={v:1,state:st.state as BuildingStress['state'],cause:String(st.cause).slice(0,240),since:st.since as number,ev:typeof st.ev==='number'&&Number.isFinite(st.ev)?st.ev>>>0:0,
    ...(typeof st.rep==='number'&&Number.isFinite(st.rep)&&st.rep>=0?{rep:Math.floor(st.rep)}:{}),...(st.tag==='build'||st.tag==='fort'?{tag:st.tag}:{})};
  }
  if(o.lodging!==undefined&&(!Number.isSafeInteger(o.lodging)||(o.lodging as number)<1||(o.lodging as number)>TALL.towerFloors))delete o.lodging;
  if(o.storeys!==undefined){const n=o.storeys;if(typeof n!=='number'||!Number.isFinite(n))delete o.storeys;else o.storeys=Math.max(1,Math.min(TALL.towerFloors,Math.round(n)));}
  if(o.braced!==undefined&&o.braced!==true)delete o.braced;
  {const e=o.expansion as {posts?:unknown}|undefined;if(e&&e.posts!==undefined&&(typeof e.posts!=='number'||!Number.isFinite(e.posts)||e.posts<0||e.posts>2000))delete e.posts;}
  if(o.aisled!==undefined){const n=o.aisled;if(typeof n!=='number'||!Number.isFinite(n)||n<1||!CLEAR_SPAN_TYPES.has(o.type as never))delete o.aisled;else o.aisled=Math.min(8,Math.round(n));}
  if(o.frameJob!==undefined&&o.frameJob!=='raise'&&o.frameJob!=='brace')delete o.frameJob;
 }
}
