/**
 * F1 forces layer for bridges (claude/DESIGN-forces-layer.md 2.2 c, d, e). Everything here is a no-op unless the game
 * runs the forces layer (state.forces). Old beam bridges without a `kind` stay exempt from flood checks.
 *
 * - Load rating and routing refusal: a heavy carrier ranked above a span's rating (bridgeSpans.bridgeRating) never plans a
 *   route over its deck (carrierWalkGrid) and never steps onto it (bridgeStepRefused). Rope suspension closes in a gale.
 * - Flood and scour: when the weather turns to flood, and every floodRecheckSeconds while it lasts, each kinded bridge is
 *   checked once: a deck below the flood line takes damage, piers standing in a river current are scoured (trestle most,
 *   arch little, truss and suspension not at all). A check moves a bridge at most one state (Sound, Strained, Failing,
 *   Collapsed): it can never go from Sound to Collapsed in one step.
 * - Centring: a finished stone arch returns part of the timber centring it was built on.
 * No save field: closures, ratings and margins are derived; the last weather and the arches under construction are
 * per-session memory, so a load simply re-arms them.
 */
import type {Game} from '../sim';
import type {Building,Unit} from '../types';
import {onBridge,BRIDGE_FREEBOARD,type BridgeSpan} from '../transport';
import {bridgeKindOf,bridgeRating,ratingRank,archCentringReturn,BRIDGE_FORCES,FLOOD_RISE_METRES,type BridgeRating,type BuildableBridgeKind} from '../bridgeSpans';
import {currentAt} from '../riverCurrents';
import {margin,stateOf} from './structure';
import {FORCES,type StructureState} from './rules';
import {windHere} from './wind';
import {weatherFactors} from './weather';

export const BRIDGE_FLOOD_RULES=Object.freeze({
 /** Deck freeboard over flood water below which the deck takes damage. */deckClearMetres:.25,
 /** Share of max HP a submerged deck loses per check. */deck:Object.freeze({beam:.12,trestle:.1,arch:0,truss:.1,suspension:0} as const),
 /** Share of max HP lost per pier per (m/s of current) per check. */scour:Object.freeze({beam:0,trestle:.09,arch:.02,truss:0,suspension:0} as const),
 /** HP fraction that still counts as Sound (margin = hp fraction / this). */soundHpFraction:.9,
 /** Re-check interval while a flood lasts (sim seconds). */floodRecheckSeconds:180,
});
const forcesOn=(g:Game)=>g.state.forces!==undefined;
const spanMid=(s:BridgeSpan)=>({x:(s.ax+s.bx)/2,z:(s.az+s.bz)/2});
const spanLength=(s:BridgeSpan)=>Math.hypot(s.bx-s.ax,s.bz-s.az);

/* ---------------- load rating and routing ---------------- */

/** The heaviest class a unit counts as on a bridge deck. */
export function carrierClass(u:Unit):BridgeRating{
 if(u.siegeRamId!==undefined)return 'heavy';
 if(u.draftCart)return u.carry>0?'heavy':'cart';
 if(u.haulage==='cart')return 'cart';
 if(u.haulage==='pack'||u.haulage==='sled')return 'pack';
 return 'foot';
}
/** Why a carrier may not cross this span now, or null. Rope suspension closes to everyone in a gale. */
export function bridgeClosedReason(g:Game,b:Building,cls:BridgeRating):string|null{
 const s=b.bridge;if(!s||!forcesOn(g))return null;
 if(bridgeKindOf(s)==='suspension'){const m=spanMid(s);if(windHere(g,m.x,m.z).gale)return 'Closed in a gale';}
 if(cls!=='heavy')return null;
 const r=bridgeRating(s);return ratingRank(cls)>ratingRank(r)?`Rated for ${r} traffic only`:null;
}
type Closures={key:string;byClass:Map<BridgeRating,Building[]>};
const closureCache=new WeakMap<Game,Closures>();
/** Finished bridges closed to each carrier class, cached per sim time and nav revision. */
function closures(g:Game):Closures{
 const key=`${g.state.time}|${g.navigationRevision()}`,old=closureCache.get(g);if(old&&old.key===key)return old;
 const byClass=new Map<BridgeRating,Building[]>();
 const bridges=g.state.buildings.filter(b=>b.type==='bridge'&&b.bridge&&g.finished(b));
 if(bridges.length)for(const cls of BRIDGE_FORCES.ratings){const list=bridges.filter(b=>bridgeClosedReason(g,b,cls)!==null);if(list.length)byClass.set(cls,list);}
 const out={key,byClass};closureCache.set(g,out);return out;
}
/** Bridges closed to this unit right now (empty when the layer is off). */
export function closedBridgesFor(g:Game,u:Unit):Building[]{if(!forcesOn(g))return [];return closures(g).byClass.get(carrierClass(u))??[];}
/** Hook for Game.canStep: refuse a step onto a closed deck. A unit already on that deck may always walk off it. */
export function bridgeStepRefused(g:Game,u:Unit,x:number,z:number):boolean{
 const list=closedBridgesFor(g,u);if(!list.length)return false;
 for(const b of list)if(onBridge(b.bridge!,x,z)&&!onBridge(b.bridge!,u.x,u.z))return true;
 return false;
}
const gridCache=new WeakMap<Game,Map<string,Uint8Array>>();
/** Hook for route planning: a copy of the walk grid with closed decks removed, or null when nothing is closed to this
 * unit (the caller then uses the shared grid, so routing is unchanged). Cached per nav revision and closure set. */
export function carrierWalkGrid(g:Game,u:Unit):Uint8Array|null{
 const list=closedBridgesFor(g,u);if(!list.length)return null;
 const key=`${g.navigationRevision()}|${list.map(b=>b.id).join(',')}`;
 let cache=gridCache.get(g);if(!cache){cache=new Map();gridCache.set(g,cache);}
 const hit=cache.get(key);if(hit)return hit;
 if(cache.size>8)cache.clear();
 const W=g.walkW,half=g.world.size/2,cell=g.world.size/W,grid=g.walk.slice();
 for(const b of list){const s=b.bridge!,pad=3.5;
  const x0=Math.max(0,Math.floor((Math.min(s.ax,s.bx)-pad+half)/cell)),x1=Math.min(W-1,Math.floor((Math.max(s.ax,s.bx)+pad+half)/cell));
  const z0=Math.max(0,Math.floor((Math.min(s.az,s.bz)-pad+half)/cell)),z1=Math.min(W-1,Math.floor((Math.max(s.az,s.bz)+pad+half)/cell));
  for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){const x=-half+(ix+.5)*cell,z=-half+(iz+.5)*cell;if(onBridge(s,x,z,-cell*.5))grid[iz*W+ix]=0;}}
 cache.set(key,grid);return grid;
}

const labelCache=new WeakMap<Uint8Array,Int32Array>();
/** 4-neighbour component labels of a carrier grid (same neighbourhood as WorkBoard), cached per grid copy. */
function carrierLabels(grid:Uint8Array):Int32Array{
 const hit=labelCache.get(grid);if(hit)return hit;
 const n=Math.sqrt(grid.length)|0,labels=new Int32Array(grid.length),queue=new Int32Array(grid.length);let comp=0;
 for(let s=0;s<grid.length;s++){if(!grid[s]||labels[s])continue;comp++;let h=0,t=0;queue[t++]=s;labels[s]=comp;
  while(h<t){const at=queue[h++],x=at%n,z=(at/n)|0;
   if(x>0&&grid[at-1]&&!labels[at-1]){labels[at-1]=comp;queue[t++]=at-1;}
   if(x<n-1&&grid[at+1]&&!labels[at+1]){labels[at+1]=comp;queue[t++]=at+1;}
   if(z>0&&grid[at-n]&&!labels[at-n]){labels[at-n]=comp;queue[t++]=at-n;}
   if(z<n-1&&grid[at+n]&&!labels[at+n]){labels[at+n]=comp;queue[t++]=at+n;}}}
 labelCache.set(grid,labels);return labels;
}
function labelAt(g:Game,labels:Int32Array,x:number,z:number){
 const n=Math.sqrt(labels.length)|0,cx=Math.floor((x+g.world.size/2)/g.world.size*n),cz=Math.floor((z+g.world.size/2)/g.world.size*n);
 if(cx>=0&&cx<n&&cz>=0&&cz<n&&labels[cz*n+cx])return labels[cz*n+cx];
 let best=0,dist=Infinity;
 for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){const ix=cx+dx,iz=cz+dz;if(ix<0||ix>=n||iz<0||iz>=n)continue;const l=labels[iz*n+ix],d=dx*dx+dz*dz;if(l&&d<dist){best=l;dist=d;}}
 return best;
}
/** F1 gap closed in F3: WorkBoard.connected reads the shared walk grid, so a cart could be handed a job across a deck it may not
 *  use. Returns null when nothing is closed to this unit (the caller keeps the shared check), else a test "is (x,z) cut off from
 *  the unit by a closed bridge". */
export function carrierCutter(g:Game,u:Unit):((x:number,z:number)=>boolean)|null{
 const grid=carrierWalkGrid(g,u);if(!grid)return null;
 const labels=carrierLabels(grid),home=labelAt(g,labels,u.x,u.z);
 return(x,z)=>{const l=labelAt(g,labels,x,z);return !home||l!==home;};
}

/* ---------------- flood and scour ---------------- */

const STATES:readonly StructureState[]=['sound','strained','failing','collapsed'];
/** Four-word state of a bridge from its HP (margin = hp fraction / soundHpFraction). */
export function bridgeState(b:Building):StructureState{
 if(b.hp<=0)return 'collapsed';return stateOf(margin(b.hp/Math.max(1,b.maxHp),BRIDGE_FLOOD_RULES.soundHpFraction));
}
/** Lowest HP fraction that still reads as the given state. */
const floorOf=(st:StructureState)=>st==='sound'?FORCES.structure.sound*BRIDGE_FLOOD_RULES.soundHpFraction:st==='strained'?FORCES.structure.strained*BRIDGE_FLOOD_RULES.soundHpFraction:FORCES.structure.failing*BRIDGE_FLOOD_RULES.soundHpFraction;
/** Deck clearance over flood water for a technique (negative: the deck is under). */
export function floodFreeboard(kind:BuildableBridgeKind){return BRIDGE_FREEBOARD+BRIDGE_FORCES.deckRise[kind]-FLOOD_RISE_METRES;}
/** Pure: share of max HP one flood check takes, given the current speed at each pier (m/s). */
export function floodDamage(kind:BuildableBridgeKind,pierSpeeds:readonly number[]):{deck:number;scour:number;total:number}{
 const R=BRIDGE_FLOOD_RULES,deck=floodFreeboard(kind)<R.deckClearMetres?R.deck[kind]:0;
 let scour=0;for(const v of pierSpeeds)scour+=R.scour[kind]*Math.max(0,Number.isFinite(v)?v:0);
 return{deck,scour,total:deck+scour};
}
/** River current speed under each pier (0 in still water or on dry ground). */
export function pierCurrentSpeeds(g:Game,s:BridgeSpan):number[]{
 const L=spanLength(s)||1;return (s.piers??[]).map(t=>currentAt(g,s.ax+(s.bx-s.ax)*t/L,s.az+(s.bz-s.az)*t/L)?.speed??0);
}
export type FloodCheck={before:StructureState;after:StructureState;damage:number;cause:string};
/** One flood check on one bridge: applies the damage, capped so the bridge moves at most one state. Old kindless
 * bridges and unfinished ones are exempt (null). `speeds` may be injected (tests); default reads the river. */
export function floodCheckBridge(g:Game,b:Building,speeds?:readonly number[]):FloodCheck|null{
 const s=b.bridge;if(!s||!s.kind||b.hp<=0||!g.finished(b))return null;
 const kind=bridgeKindOf(s),d=floodDamage(kind,speeds??pierCurrentSpeeds(g,s)),before=bridgeState(b);
 if(d.total<=0)return{before,after:before,damage:0,cause:'clear of the flood'};
 const cause=d.scour>=d.deck?'flood current scouring the piers':'flood water over the deck';
 let hp=b.hp-d.total*b.maxHp;
 const next=STATES[Math.min(3,STATES.indexOf(before)+1)];
 if(before==='failing'){if(hp/b.maxHp<floorOf('failing'))hp=0;}
 else hp=Math.max(hp,floorOf(next)*b.maxHp+.01); // never more than one state per check (+.01 keeps float division inside the band)
 const damage=b.hp-hp;b.hp=Math.max(0,hp);const after=bridgeState(b);
 if(b.hp<=0){g.state.walkDirty=true;g.workBoard?.reset?.();}
 return{before,after,damage,cause};
}
const lastWeather=new WeakMap<Game,{weather:string;nextAt:number}>();
/** Runs every kinded bridge's flood check: once at flood start, then every floodRecheckSeconds while it lasts. */
export function reviewBridgeFloods(g:Game):FloodCheck[]{
 if(!forcesOn(g))return [];
 const w=String(g.state.weather??''),prev=lastWeather.get(g),rising=weatherFactors(w).waterRise>=FLOOD_RISE_METRES;
 const due=rising&&(!prev||prev.weather!==w||g.state.time>=prev.nextAt);
 lastWeather.set(g,{weather:w,nextAt:due?g.state.time+BRIDGE_FLOOD_RULES.floodRecheckSeconds:prev?.nextAt??0});
 if(!due)return [];
 const out:FloodCheck[]=[];
 for(const b of g.state.buildings){if(b.type!=='bridge')continue;const r=floodCheckBridge(g,b);if(!r)continue;out.push(r);
  if(b.team===0&&r.after!==r.before)g.banner(r.after==='collapsed'?`A bridge collapsed: ${r.cause}. Its ruin can be cleared and rebuilt.`:`A bridge is ${r.after}: ${r.cause}. Repair it before the next flood.`,5);}
 return out;
}

/* ---------------- arch centring ---------------- */

const archesBuilding=new WeakMap<Game,Set<number>>();
/** Returns the timber centring share to the stores when an arch seen under construction is finished. */
export function returnArchCentring(g:Game):number{
 if(!forcesOn(g))return 0;let set=archesBuilding.get(g);if(!set){set=new Set();archesBuilding.set(g,set);}
 let returned=0;
 for(const b of g.state.buildings){if(b.type!=='bridge'||b.bridge?.kind!=='arch'||b.hp<=0)continue;
  if(!g.finished(b)){set.add(b.id);continue;}
  if(!set.delete(b.id))continue;const wood=archCentringReturn(b.bridge);const t=g.tribe(b.team);if(!t||wood<=0)continue;
  t.wood+=wood;returned+=wood;if(b.team===0)g.banner(`Arch finished: ${wood} logs of timber centring returned to the stores`,4);}
 return returned;
}

/** Tick hook (registered in forces/index.ts): no-op without the layer. */
export function forcesBridgesTick(g:Game,_dt:number){
 if(!forcesOn(g))return;
 reviewBridgeFloods(g);returnArchCentring(g);
}
