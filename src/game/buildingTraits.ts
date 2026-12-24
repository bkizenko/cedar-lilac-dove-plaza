import {BUILDINGS} from './constants';
import {compactGrainWorkplace} from './cerealRules';
import type {BldType,Building} from './types';
import {floorSlots,stairFactor} from './tallBuildings';

/** Building traits: behaviours every building gets from ONE shared place instead of per-building special cases.
 *  A new trait is a table plus a resolver here; callers ask the resolver, never `type==='kiln'`. See ARCHITECTURE.md, "Building traits".
 *  Pure data and arithmetic: no sim imports, so tests and the renderer can use it directly. */

// ---------------------------------------------------------------- rotation
/** Why a building does not take the free quarter-turn control. Everything not listed here is rotatable. */
export type RotationExemption='own-facing'|'linear-work'|'bank-aligned'|'excavation'|'planner'|'drawn-plot';
export const ROTATION_EXEMPTIONS:Readonly<Partial<Record<BldType,RotationExemption>>>={
 gate:'own-facing',            // four facings through its own control (gateGeometry.ts)
 palisade:'linear-work',stonewall:'linear-work',     // drawn lines
 dock:'bank-aligned',bridge:'bank-aligned',          // aligned to the bank / drawn span
 trench:'excavation',moat:'excavation',quarry:'excavation',
 house:'planner',                                    // timber homes use the housing planner and face the plaza
 farm:'drawn-plot',pen:'drawn-plot',warehouse:'drawn-plot', // a drawn rectangle is already any orientation
};
/** Can the player turn this building (door and, for non-square footprints, the footprint) in four directions? */
export function rotatable(type:BldType){return !!BUILDINGS[type]&&!(type in ROTATION_EXEMPTIONS);}
/** A quarter turn changes the physical footprint only when it is not square and the building is not a scalable plot (those keep their own w/d). */
export function footprintTurnsWithRotation(type:BldType){const d=BUILDINGS[type];return rotatable(type)&&!compactGrainWorkplace(type)&&Math.abs(d.w-d.d)>1e-6;}

// ---------------------------------------------------------------- size tiers
export type SizeTierId='small'|'medium'|'large';
export const SIZE_TIER_IDS:readonly SizeTierId[]=['small','medium','large'];
/** footprint: linear scale of the base w and d. slots: extra production slots / crafting benches. efficiency: multiplier on work done per worker-second.
 *  cost: multiplier on the building's materials. All design values; one row per tier. */
export type SizeTier={label:string;footprint:number;slots:number;efficiency:number;cost:number};
export const SIZE_TIERS:Readonly<Record<SizeTierId,SizeTier>>={
 small:{label:'Small',footprint:1,slots:0,efficiency:1,cost:1},
 medium:{label:'Medium',footprint:1.35,slots:1,efficiency:1.15,cost:1.8},
 large:{label:'Large',footprint:1.7,slots:2,efficiency:1.3,cost:3},
};
/** Which buildings come in which tiers. Adding a tier to a building is adding it here. Grain plots (threshing floor, grinding stone, oven) are
 *  sized by the existing plot expansion; their tier is read from the plot area below, so they need no row. */
export const SIZE_TIER_TABLE:Readonly<Partial<Record<BldType,readonly SizeTierId[]>>>={
 hut:SIZE_TIER_IDS,
 kiln:SIZE_TIER_IDS,forge:SIZE_TIER_IDS,workshop:SIZE_TIER_IDS,potter:SIZE_TIER_IDS,tanner:SIZE_TIER_IDS,tailor:SIZE_TIER_IDS,
 butcher:SIZE_TIER_IDS,smokehouse:SIZE_TIER_IDS,fibreWorkshop:SIZE_TIER_IDS,dryrack:SIZE_TIER_IDS,hearth:SIZE_TIER_IDS,
};
export function tiersOf(type:BldType):readonly SizeTierId[]{return SIZE_TIER_TABLE[type]??['small'];}
export function validSizeTier(type:BldType,tier:unknown):tier is SizeTierId{return typeof tier==='string'&&tier!=='small'&&(tiersOf(type) as readonly string[]).includes(tier);}
export function tierOf(b:Pick<Building,'type'|'w'|'d'>&{tier?:string}):SizeTierId{
 if(compactGrainWorkplace(b.type)){const base=BUILDINGS[b.type],area=Math.max(1,Math.round(b.w*b.d/(base.w*base.d)));return area>=3?'large':area===2?'medium':'small';}
 return validSizeTier(b.type,b.tier)?b.tier:'small';
}
const round=(n:number)=>Math.round(n*5)/5; // 0.2 m grid
/** Footprint of a tiered building (before any quarter turn). */
export function tierFootprint(type:BldType,tier:SizeTierId){const d=BUILDINGS[type],k=SIZE_TIERS[tier].footprint;return tier==='small'?{w:d.w,d:d.d}:{w:round(d.w*k),d:round(d.d*k)};}
/** Footprint for a placement: tier, then quarter turn. One function so preview and commit agree. */
export function placementFootprint(type:BldType,opts:{tier?:SizeTierId;quarterTurn?:boolean}={}){
 const f=tierFootprint(type,opts.tier&&validSizeTier(type,opts.tier)?opts.tier:'small');return opts.quarterTurn?{w:f.d,d:f.w}:f;
}
type CapacityBuilding=Pick<Building,'type'|'w'|'d'|'fabric'|'storeys'>&{tier?:string};
/** Each paid wing provides a new staffed bench. A planned or incomplete wing
 * never expands capacity, and the placement tier is counted separately. */
export function wingSlots(b:Pick<Building,'fabric'>){return b.fabric?.upgrades.filter(u=>u.mode==='extend').length??0;}
export const tierSlots=(b:CapacityBuilding)=>SIZE_TIERS[tierOf(b)].slots+wingSlots(b)+floorSlots(b);
/** Work-per-worker-second multiplier: bigger is more efficient. Read by craftingWorkplaceRate, so every crafting and production path gets it. */
export const tierEfficiency=(b?:CapacityBuilding&{stress?:{state:string};aisled?:number})=>b?SIZE_TIERS[tierOf(b)].efficiency*(1+.06*wingSlots(b))*stairFactor(b)*(b.stress&&(b.stress.state==='strained'||b.stress.state==='failing')?STRAINED_EFFICIENCY:1)*(b.aisled?aisleFloorFactor(b.aisled):1):1;
export function tierCost<T extends Record<string,number|undefined>>(cost:T,tier:SizeTierId):T{
 if(tier==='small')return cost;const k=SIZE_TIERS[tier].cost,out={...cost};for(const key of Object.keys(out) as (keyof T)[]){const v=out[key];if(typeof v==='number'&&key!=='seeds')out[key]=Math.ceil(v*k) as T[keyof T];}return out;
}

// ---------------------------------------------------------------- local storage
/** Input/output buffer a building holds next to its work: how much finished goods may wait at the bench before a carrier is needed.
 *  Units are the production system's storage units. Scales with tier. */
export const LOCAL_STORE_BASE:Readonly<Partial<Record<BldType,{inputs:number;outputs:number}>>>={
 kiln:{inputs:6,outputs:6},forge:{inputs:6,outputs:6},workshop:{inputs:6,outputs:6},potter:{inputs:4,outputs:6},tanner:{inputs:4,outputs:4},tailor:{inputs:4,outputs:4},
 butcher:{inputs:4,outputs:4},smokehouse:{inputs:4,outputs:6},fibreWorkshop:{inputs:4,outputs:4},dryrack:{inputs:2,outputs:6},hearth:{inputs:3,outputs:3},
 threshingFloor:{inputs:8,outputs:8},grindingStone:{inputs:4,outputs:4},oven:{inputs:4,outputs:4},
 warehouse:{inputs:0,outputs:0},
};
/** Buildings that are not crafting sites still keep a small stock (a house its pantry, a watchtower its arrows). */
export const LOCAL_STORE_DEFAULT={inputs:0,outputs:2};
export function localStoreCapacity(b:CapacityBuilding){
 const base=LOCAL_STORE_BASE[b.type]??LOCAL_STORE_DEFAULT,k=1+tierSlots(b)*.5;
 return{inputs:Math.round(base.inputs*k),outputs:Math.round(base.outputs*k)};
}

// ---------------------------------------------------------------- roof span (forces layer F3, claude/DESIGN-forces-layer.md 3.1)
/** Widest clear roof span (metres, the smaller footprint side) each structural method can raise. Design values. */
export type RoofMethod='postAndThatch'|'timberFrame'|'timberTruss'|'stoneVault';
export const ROOF_SPAN_METRES:Readonly<Record<RoofMethod,number>>=Object.freeze({postAndThatch:6,timberFrame:8.5,timberTruss:14,stoneVault:12});
export const ROOF_METHOD_NAMES:Readonly<Record<RoofMethod,string>>=Object.freeze({postAndThatch:'post and thatch',timberFrame:'timber frame',timberTruss:'timber truss',stoneVault:'stone vault'});
/** Buildings whose clear span is judged: every size-tiered workplace plus the big halls. The founding hall (townhall) is exempt. */
export const CLEAR_SPAN_TYPES:ReadonlySet<BldType>=new Set<BldType>([...Object.keys(SIZE_TIER_TABLE) as BldType[],'barracks','stables','warehouse','temple','market','keep','university']);
/** Clear span of a building: its smaller footprint side. */
export const clearSpan=(b:Pick<Building,'w'|'d'>)=>Math.round(Math.min(b.w,b.d)*10)/10;
/** Work-efficiency multiplier while a building stands Strained or Failing (interior posts, props in the way). Only forces-layer games store stress. */
export const STRAINED_EFFICIENCY=.92;
/** Aisled halls (aisledVersion worlds): a span wider than the roof a society can raise is built with rows of interior posts that cut it into bays
 *  each within reach (Neolithic and Iron Age longhouses were aisled long before trusses). Posts cost wood and labour and take floor. */
export const AISLE_RULES=Object.freeze({postSpacing:3,woodPerPost:3,workPerPost:6,floorLossPerRow:.04,maxFloorLoss:.2});
/** Rows of interior posts needed so each bay is within `metres` (0 when the clear span already fits). */
export function aisleRowsNeeded(span:number,metres:number):number{return metres>0&&span>metres?Math.max(0,Math.ceil(span/metres-1e-9)-1):0;}
/** Posts in an aisled layout: rows run along the long side. */
export function aislePosts(w:number,d:number,rows:number):number{return rows>0?rows*(Math.max(1,Math.floor(Math.max(w,d)/AISLE_RULES.postSpacing))+1):0;}
export const aisleFloorFactor=(rows?:number)=>rows&&rows>0?1-Math.min(AISLE_RULES.maxFloorLoss,rows*AISLE_RULES.floorLossPerRow):1;
/** Extra construction labour (person-seconds) for the posts of an aisled building. */
export const aisleLabour=(b:Pick<Building,'w'|'d'>&{aisled?:number})=>b.aisled?aislePosts(b.w,b.d,b.aisled)*AISLE_RULES.workPerPost:0;
