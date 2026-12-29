import type {Game} from './sim';
import {walkCells} from './gridScale';
type Cache={world:Game['world'];banks:Game['world']['bankTerrain'];size:number;waterY:number;baseWaterY:number;heights:Float32Array;heightCopy:Float32Array;water?:Float32Array;waterCopy?:Float32Array;waterBodies:string;bridges:string;cuts:unknown;cutCount:number;grid:Uint8Array;builds:number;hits:number;level:string;levels?:Map<string,Uint8Array>};
/** Grok W5: tides and weather revisit a few sea levels; keep one exact terrain grid per
 * level (all other keys identical), so a returning level costs no rebuild. */
const LEVELS=8;
const levelOf=(w:Game['world'])=>`${w.waterY}|${w.seaTideY??0}`;
const entries=new WeakMap<Game,Cache>();
/** Compare snapshots exactly, without hashing or trusting array identity. Separate
 * float and byte loops keep the hot float load monomorphic; aligned byte grids
 * can be checked four bytes at once without copying. */
export function sameTypedValues(a:Float32Array|Uint8Array|undefined,b:Float32Array|Uint8Array|undefined){
 if(!a||!b)return a===b;
 if(a.length!==b.length)return false;
 if(a instanceof Float32Array&&b instanceof Float32Array)return sameFloatValues(a,b);
 let i=0;
 if(a instanceof Uint8Array&&b instanceof Uint8Array&&a.length>=4&&((a.byteOffset|b.byteOffset)&3)===0){
  const words=Math.floor(a.length/4),aa=new Uint32Array(a.buffer,a.byteOffset,words),bb=new Uint32Array(b.buffer,b.byteOffset,words);
  for(let j=0;j<words;j++)if(aa[j]!==bb[j])return false;
  i=words*4;
 }
 for(;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
}
function sameFloatValues(a:Float32Array,b:Float32Array){
 // Keep numeric equality: opposite signed zero is equal; NaN is never equal.
 for(let i=0,n=a.length;i<n;i++)if(a[i]!==b[i])return false;
 return true;
}
// Test tools/custom worlds may override samplers with closures whose state is
// not represented by WorldData. Preserve explicit rebuild semantics for them.
function customSamplers(g:Game){
 const p=Object.getPrototypeOf(g);
 return g.height!==p.height||g.waterAt!==p.waterAt||g.travelHeight!==p.travelHeight||g.withinWorld!==p.withinWorld||g.finished!==p.finished;
}
/** Only static terrain is cached. Buildings are always rasterized afterward.
 * Exact snapshots detect in-place terrain/water edits; no lossy hash is used. */
export function terrainWalkBase(g:Game,build:(bounds?:Bounds)=>Uint8Array){
 if(customSamplers(g))return build();
 const world=g.world,cuts=(g.state as Game['state']&{excavations?:unknown[]}).excavations,bridges=bridgeKey(g),waterBodies=waterKey(g),old=entries.get(g);
 if(old&&entryValid(old,world,cuts,bridges,waterBodies,g.terrainRevision())){
  const level=levelOf(world);if(old.level===level){old.hits++;return old.grid;}
  const levels=old.levels??=new Map([[old.level,old.grid]]),known=levels.get(level);
  if(known){old.waterY=world.waterY;old.level=level;old.grid=known;old.hits++;return known;}
  // Only a water-level change may reuse cells. All other misses rebuild below.
  const grid=build(tideBounds(old,world.waterY,world.seaTideY));
  levels.set(level,grid);if(levels.size>LEVELS)levels.delete(levels.keys().next().value!);old.waterY=world.waterY;old.level=level;old.grid=grid;old.builds++;return grid;
 }
 const grid=build();entries.set(g,{world,banks:world.bankTerrain,size:world.size,waterY:world.waterY,level:levelOf(world),baseWaterY:world.baseWaterY,heights:world.heights,heightCopy:world.heights.slice(),water:world.waterHeights,waterCopy:world.waterHeights?.slice(),waterBodies,bridges,cuts,cutCount:g.terrainRevision(),grid,builds:(old?.builds||0)+1,hits:old?.hits||0});return grid;
}
const bridgeKey=(g:Game)=>JSON.stringify(g.state.buildings.filter(b=>b.type==='bridge'&&g.finished(b)&&b.bridge).map(b=>b.bridge));
const waterKey=(g:Game)=>{const world=g.world;return world.waterHeights&&world.localWaterVersion!==17?'':JSON.stringify(world.waterBodies||[])+(world.localWaterVersion===17?JSON.stringify(world.waterfalls||[]):'');};
function entryValid(old:Cache,world:Game['world'],cuts:unknown[]|undefined,bridges:string,waterBodies:string,revision:number){
 return old.world===world&&old.banks===world.bankTerrain&&old.size===world.size&&old.baseWaterY===world.baseWaterY&&old.heights===world.heights&&old.water===world.waterHeights&&old.bridges===bridges&&old.waterBodies===waterBodies&&old.cuts===cuts&&old.cutCount===revision&&sameTypedValues(world.heights,old.heightCopy)&&sameTypedValues(world.waterHeights,old.waterCopy);
}
type Bounds={higher?:Uint8Array;lower?:Uint8Array};
// A local water surface is max(sea, inland). Only compare levels when BOTH
// inputs move the same way. The closest comparable grids give tighter bounds.
function tideBounds(entry:Cache,waterY:number,tide:number|undefined):Bounds{
 const sea=waterY+(tide??0),bounds:Bounds={};
 let higher=Infinity,lower=Infinity;
 for(const [key,grid] of entry.levels??[[entry.level,entry.grid] as const]){
  const [y,t]=key.split('|').map(Number),s=y+t;
  if(y!==waterY&&!Number.isFinite(entry.baseWaterY))continue;
  const distance=Math.abs(y-waterY)+Math.abs(s-sea);
  if(y>=waterY&&s>=sea&&distance<higher){higher=distance;bounds.higher=grid;}
  if(y<=waterY&&s<=sea&&distance<lower){lower=distance;bounds.lower=grid;}
 }
 return bounds;
}
/** PERF-SEA: warm the walk grid of an upcoming sea level a few rows per step, so the tide change finds it cached instead of rasterizing ~600 ms in one frame.
 * The level is rasterized with the world's sea fields set to it for the duration of one slice (restored in finally). Only the cache grows: the grid is inserted
 * only if the cache entry is still the one it started from and passes the full validity check, so the later rebuild gets exactly the grid it would have built.
 * Row count per call is fixed (no clock, no Math.random), so runs stay deterministic. */
type Warm={entry:Cache;level:string;waterY:number;tide:number|undefined;grid:Uint8Array;row:number;bounds:Bounds};
const warming=new WeakMap<Game,Warm>();
/** Thin slices: a sea level lasts 120 seconds of the village, never fewer than 141 steps at the fastest speed, so 120 slices are ready in time and each costs a third of what 40 did. */
export const WARM_ROWS_DIVISOR=120;
export function warmWalkLevel(g:Game,waterY:number,tide:number|undefined){
 const entry=entries.get(g);if(!entry||entry.world!==g.world)return;
 const w=g.world as Game['world'];const level=`${waterY}|${tide??0}`;
 if(level===entry.level||entry.levels?.has(level)){warming.delete(g);return;}
 if(customSamplers(g))return;
 let job=warming.get(g);if(!job||job.entry!==entry||job.level!==level){const n=walkCells(w.size);job={entry,level,waterY,tide,grid:new Uint8Array(n*n),row:0,bounds:tideBounds(entry,waterY,tide)};warming.set(g,job);}
 const n=walkCells(w.size),rows=Math.max(1,Math.ceil(n/WARM_ROWS_DIVISOR)),end=Math.min(n,job.row+rows);
 const saveY=w.waterY,saveT=w.seaTideY,had='seaTideY' in w;
 try{w.waterY=waterY;if(tide!==undefined||had)w.seaTideY=tide;g.rasterTerrainWalk(job.grid,job.row,end,job.bounds);}
 finally{w.waterY=saveY;if(had)w.seaTideY=saveT;else delete w.seaTideY;}
 job.row=end;if(end<n)return;
 warming.delete(g);
 if(entries.get(g)!==entry||!entryValid(entry,g.world,(g.state as Game['state']&{excavations?:unknown[]}).excavations,bridgeKey(g),waterKey(g),g.terrainRevision()))return;
 const levels=entry.levels??=new Map([[entry.level,entry.grid]]);if(levels.has(level))return;
 levels.set(level,job.grid);if(levels.size>LEVELS)levels.delete(levels.keys().next().value!);
}
export function terrainWalkCacheStats(g:Game){const entry=entries.get(g);return{builds:entry?.builds||0,hits:entry?.hits||0};}
