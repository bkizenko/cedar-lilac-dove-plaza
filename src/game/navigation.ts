import {WALK_SLOPE_COST} from './slopeTiers';
/** Bounded A*, 1=walkable, eight directions with no corner cutting. */
// PERF2: the search used to allocate three grid-sized arrays and an object per heap entry on every call. The scratch arrays below are reused (a cell's cost/parent/closed state is
// valid only when its stamp is this call's), and the heap keeps the same sift order on parallel arrays, so the expanded cells and the returned path are exactly as before.
let scratchSize = 0, stampNow = 0;
let costBuf = new Float64Array(0), fromBuf = new Int32Array(0), seenStamp = new Int32Array(0);
let heapId = new Int32Array(1024), heapF = new Float64Array(1024);
export function findPath(
  grid: Uint8Array,
  width: number,
  start: number,
  goal: number,
  budget = 24000,
  /** Optional per-cell walk-cost class (1..4, see WALK_SLOPE_COST), same size as grid. Absent: every cell costs 1 (historic behaviour). */
  slope?: Uint8Array,
): number[] | null {
  if (start < 0 || goal < 0 || start >= grid.length || goal >= grid.length || !grid[goal])
    return null;
  if (start === goal) return [];
  if (scratchSize !== grid.length) {
    scratchSize = grid.length;
    costBuf = new Float64Array(scratchSize); fromBuf = new Int32Array(scratchSize);
    seenStamp = new Int32Array(scratchSize); stampNow = 0;
  }
  // A positive stamp marks the frontier, its negative marks settled cells.
  if (++stampNow >= 0x7fffffff) { seenStamp.fill(0); stampNow = 1; }
  const stamp = stampNow, cost = costBuf, from = fromBuf, seen = seenStamp, closed = -stamp;
  let heapSize = 0;
  const gx = goal % width,
    gz = Math.floor(goal / width), height = grid.length / width;
  const h = (x: number,z: number) => {
    const dx = Math.abs(x - gx), dz = Math.abs(z - gz);
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
  };
  const push = (id: number, f: number) => {
    if (heapSize === heapId.length) {
      const ids = new Int32Array(heapSize * 2), fs = new Float64Array(heapSize * 2);
      ids.set(heapId); fs.set(heapF); heapId = ids; heapF = fs;
    }
    let i = heapSize++;
    while (i) {
      const p = (i - 1) >> 1;
      if (heapF[p] <= f) break;
      heapId[i] = heapId[p]; heapF[i] = heapF[p];
      i = p;
    }
    heapId[i] = id; heapF[i] = f;
  };
  const pop = () => {
    const topId = heapId[0];
    const lastId = heapId[--heapSize], lastF = heapF[heapSize];
    if (heapSize) {
      let i = 0;
      // Each parent has a left child. If the right child is missing, its
      // slot is the entry just removed (lastF). Choosing it can only stop
      // the sift, exactly as comparing lastF with the lone left child would.
      // Strict comparison still chooses the left child on a tie.
      const parents = heapSize >> 1;
      while (i < parents) {
        const left = 2 * i + 1;
        const j = left + Number(heapF[left + 1] < heapF[left]);
        if (lastF <= heapF[j]) break;
        heapId[i] = heapId[j]; heapF[i] = heapF[j];
        i = j;
      }
      heapId[i] = lastId; heapF[i] = lastF;
    }
    return topId;
  };
  // Relax in the original NW,N,NE,W,E,SW,S,SE order. Reuse the
  // expanded cell's cardinal checks: every diagonal needs exactly those
  // same two gates (walkable, not necessarily unclosed). Passing the known
  // neighbour coordinates also avoids a modulus and division for every
  // heuristic. Heap comparisons, cost arithmetic and budget are unchanged.
  const relax=(id:number,n:number,x:number,z:number,diagonal:boolean,base:number)=>{
    const state=seen[n];
    if(state===closed)return;
    const g=base+(diagonal?Math.SQRT2:1)*(slope?WALK_SLOPE_COST[slope[n]]||1:1);
    if(state!==stamp||g<cost[n]){
      seen[n]=stamp;cost[n]=g;from[n]=id;push(n,g+h(x,z));
    }
  };
  seen[start] = stamp; cost[start] = 0; from[start] = -1;
  push(start, h(start % width,Math.floor(start / width)));
  while (heapSize && budget-- > 0) {
    const id = pop();
    if (seen[id] === closed) continue;
    seen[id] = closed;
    if (id === goal) {
      const path = [];
      for (let n = goal; n !== start; n = from[n]) path.push(n);
      return path.reverse();
    }
    const x=id%width,z=Math.floor(id/width),base=cost[id];
    const left=id-1,right=id+1,up=id-width,down=id+width;
    const canLeft=x>0&&grid[left],canRight=x+1<width&&grid[right];
    const canUp=z>0&&grid[up],canDown=z+1<height&&grid[down];
    if(canUp){
      if(canLeft&&grid[up-1])relax(id,up-1,x-1,z-1,true,base);
      relax(id,up,x,z-1,false,base);
      if(canRight&&grid[up+1])relax(id,up+1,x+1,z-1,true,base);
    }
    if(canLeft)relax(id,left,x-1,z,false,base);
    if(canRight)relax(id,right,x+1,z,false,base);
    if(canDown){
      if(canLeft&&grid[down-1])relax(id,down-1,x-1,z+1,true,base);
      relax(id,down,x,z+1,false,base);
      if(canRight&&grid[down+1])relax(id,down+1,x+1,z+1,true,base);
    }
  }
  return null;
}

/** Share identical A* requests (including exhausted budgets) between residents.
 * The authoritative walk/vehicle grids are revisioned; each distinct terrain,
 * carrier slope grid and search budget keeps its exact original answer. Only
 * Game's actor pass opts in; direct callers may edit arrays without a revision.
 * Derived memory is capped and discarded with its owner/world. */
const SHARED_ROUTE_LIMIT=384,SHARED_ROUTE_CELL_LIMIT=48000;
type SharedRoute={path:readonly number[]|null;cells:number};
type SharedBucket={grid:Uint8Array;slope:Uint8Array|undefined;width:number;routes:Map<string,SharedRoute>};
type SharedRoutes={revision:number;active:boolean;buckets:SharedBucket[];order:Map<SharedRoute,{bucket:SharedBucket;key:string}>;count:number;cells:number;hits:number;searches:number};
const sharedRoutes=new WeakMap<object,SharedRoutes>();
export function beginSharedRoutes(owner:object){const old=sharedRoutes.get(owner);if(old)old.active=true;else sharedRoutes.set(owner,{revision:-1,active:true,buckets:[],order:new Map(),count:0,cells:0,hits:0,searches:0});}
export function endSharedRoutes(owner:object){const old=sharedRoutes.get(owner);if(old)old.active=false;}
export function resetSharedRoutes(owner:object){sharedRoutes.delete(owner);}
export function sharedRouteStats(owner:object){const r=sharedRoutes.get(owner);return{hits:r?.hits??0,searches:r?.searches??0,entries:r?.count??0,cells:r?.cells??0};}
export function findSharedPath(owner:object,revision:number,grid:Uint8Array,width:number,start:number,goal:number,budget=24000,slope?:Uint8Array):number[]|null{
 const r=sharedRoutes.get(owner);if(!r?.active)return findPath(grid,width,start,goal,budget,slope);
 if(r.revision!==revision){r.revision=revision;r.buckets=[];r.order.clear();r.count=r.cells=0;}
 let bucket=r.buckets.find(b=>b.grid===grid&&b.slope===slope&&b.width===width);
 if(!bucket){bucket={grid,slope,width,routes:new Map()};r.buckets.push(bucket);}
 const key=`${start}:${goal}:${budget}`,hit=bucket.routes.get(key);
 if(hit){
  r.hits++;
  const recent=r.order.get(hit)!;r.order.delete(hit);r.order.set(hit,recent);
  return hit.path===null?null:hit.path.slice();
 }
 r.searches++;
 const path=findPath(grid,width,start,goal,budget,slope),cells=path?.length??0;
 if(cells>SHARED_ROUTE_CELL_LIMIT){if(!bucket.routes.size)r.buckets=r.buckets.filter(b=>b!==bucket);return path;}
 // Keep hot supply/commute paths instead of flushing the whole cache when
 // the 385th distinct request arrives. Evict only as much least-recently-used
 // data as is necessary, for both the entry and total waypoint limits.
 while(r.count>=SHARED_ROUTE_LIMIT||r.cells+cells>SHARED_ROUTE_CELL_LIMIT){
  const oldest=r.order.entries().next().value;if(!oldest)break;
  const [entry,location]=oldest;
  r.order.delete(entry);location.bucket.routes.delete(location.key);
  r.count--;r.cells-=entry.cells;
  if(location.bucket!==bucket&&!location.bucket.routes.size)r.buckets=r.buckets.filter(b=>b!==location.bucket);
 }
 const entry={path:path?.slice()??null,cells};bucket.routes.set(key,entry);r.order.set(entry,{bucket,key});r.count++;r.cells+=cells;
 return path;
}
