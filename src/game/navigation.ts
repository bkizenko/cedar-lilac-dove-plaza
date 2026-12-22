import {WALK_SLOPE_COST} from './slopeTiers';
/** Bounded A*, 1=walkable, eight directions with no corner cutting. */
// PERF2: the search used to allocate three grid-sized arrays and an object per heap entry on every call. The scratch arrays below are reused (a cell's cost/parent/closed state is
// valid only when its stamp is this call's), and the heap keeps the same sift order on parallel arrays, so the expanded cells and the returned path are exactly as before.
let scratchSize = 0, stampNow = 0;
let costBuf = new Float64Array(0), fromBuf = new Int32Array(0), seenStamp = new Uint32Array(0), closedStamp = new Uint32Array(0);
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
    seenStamp = new Uint32Array(scratchSize); closedStamp = new Uint32Array(scratchSize); stampNow = 0;
  }
  if (++stampNow >= 0xfffffff0) { seenStamp.fill(0); closedStamp.fill(0); stampNow = 1; }
  const stamp = stampNow, cost = costBuf, from = fromBuf, seen = seenStamp, closed = closedStamp;
  let heapSize = 0;
  const gx = goal % width,
    gz = Math.floor(goal / width);
  const h = (id: number) => {
    const x = Math.abs((id % width) - gx),
      z = Math.abs(Math.floor(id / width) - gz);
    return Math.max(x, z) + (Math.SQRT2 - 1) * Math.min(x, z);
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
      while (true) {
        let j = i * 2 + 1;
        if (j >= heapSize) break;
        if (j + 1 < heapSize && heapF[j + 1] < heapF[j]) j++;
        if (lastF <= heapF[j]) break;
        heapId[i] = heapId[j]; heapF[i] = heapF[j];
        i = j;
      }
      heapId[i] = lastId; heapF[i] = lastF;
    }
    return topId;
  };
  seen[start] = stamp; cost[start] = 0; from[start] = -1;
  push(start, h(start));
  while (heapSize && budget-- > 0) {
    const id = pop();
    if (closed[id] === stamp) continue;
    closed[id] = stamp;
    if (id === goal) {
      const path = [];
      for (let n = goal; n !== start; n = from[n]) path.push(n);
      return path.reverse();
    }
    const x = id % width,
      z = Math.floor(id / width);
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        if (
          (!dx && !dz) ||
          x + dx < 0 ||
          x + dx >= width ||
          z + dz < 0 ||
          z + dz >= grid.length / width
        )
          continue;
        const n = id + dz * width + dx;
        if (!grid[n] || closed[n] === stamp || (dx && dz && (!grid[id + dx] || !grid[id + dz * width])))
          continue;
        const g = cost[id] + (dx && dz ? Math.SQRT2 : 1) * (slope ? WALK_SLOPE_COST[slope[n]] || 1 : 1);
        if (seen[n] !== stamp || g < cost[n]) {
          seen[n] = stamp;
          cost[n] = g;
          from[n] = id;
          push(n, g + h(n));
        }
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
type SharedRoutes={revision:number;active:boolean;buckets:SharedBucket[];count:number;cells:number;hits:number;searches:number};
const sharedRoutes=new WeakMap<object,SharedRoutes>();
export function beginSharedRoutes(owner:object){const old=sharedRoutes.get(owner);if(old)old.active=true;else sharedRoutes.set(owner,{revision:-1,active:true,buckets:[],count:0,cells:0,hits:0,searches:0});}
export function endSharedRoutes(owner:object){const old=sharedRoutes.get(owner);if(old)old.active=false;}
export function resetSharedRoutes(owner:object){sharedRoutes.delete(owner);}
export function sharedRouteStats(owner:object){const r=sharedRoutes.get(owner);return{hits:r?.hits??0,searches:r?.searches??0,entries:r?.count??0,cells:r?.cells??0};}
export function findSharedPath(owner:object,revision:number,grid:Uint8Array,width:number,start:number,goal:number,budget=24000,slope?:Uint8Array):number[]|null{
 const r=sharedRoutes.get(owner);if(!r?.active)return findPath(grid,width,start,goal,budget,slope);
 if(r.revision!==revision){r.revision=revision;r.buckets=[];r.count=r.cells=0;}
 let bucket=r.buckets.find(b=>b.grid===grid&&b.slope===slope&&b.width===width);
 if(!bucket){bucket={grid,slope,width,routes:new Map()};r.buckets.push(bucket);}
 const key=`${start}:${goal}:${budget}`,hit=bucket.routes.get(key);
 if(hit){r.hits++;return hit.path===null?null:hit.path.slice();}
 r.searches++;
 const path=findPath(grid,width,start,goal,budget,slope),cells=path?.length??0;
 if(cells>SHARED_ROUTE_CELL_LIMIT)return path;
 if(r.count>=SHARED_ROUTE_LIMIT||r.cells+cells>SHARED_ROUTE_CELL_LIMIT){r.buckets=[bucket];bucket.routes.clear();r.count=r.cells=0;}
 bucket.routes.set(key,{path:path?.slice()??null,cells});r.count++;r.cells+=cells;
 return path;
}
