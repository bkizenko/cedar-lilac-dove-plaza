import {WALK_BASE_CELLS} from './gridScale';
import {WALK_SLOPE_COST} from './slopeTiers';
/** Bounded A*, 1=walkable, eight directions with no corner cutting. */
// PERF2: the search used to allocate three grid-sized arrays and an object per heap entry on every call. The scratch arrays below are reused (a cell's cost/parent/closed state is
// valid only when its stamp is this call's), and the heap keeps the same sift order on parallel arrays, so the expanded cells and the returned path are exactly as before.
function scratch(size=0){
  return {cost:new Float64Array(size),from:new Int32Array(size),seen:new Int32Array(size),
    ids:new Int32Array(1024),scores:new Float64Array(1024),stamp:0,remaining:0};
}
type Scratch=ReturnType<typeof scratch>;
const primary=scratch(),plainRetry=scratch();
// Identity cannot repeat on a grid resize, stamp wrap or interleaved game.
let frontierToken:object|undefined;

/** Optional slope classes 1..4 use WALK_SLOPE_COST. A direct call always
 * starts afresh, including when a caller edits either array in place. */
export function findPath(
  grid:Uint8Array,width:number,start:number,goal:number,budget=24000,slope?:Uint8Array,
):number[]|null{
  return search(primary,grid,width,start,goal,budget,slope,false);
}

function search(
  work:Scratch,grid:Uint8Array,width:number,start:number,goal:number,budget:number,
  slope:Uint8Array|undefined,resume:boolean,
):number[]|null{
  if(work===primary)frontierToken=undefined;
  let heapSize=resume?work.remaining:0;
  work.remaining=0;
  if (start < 0 || goal < 0 || start >= grid.length || goal >= grid.length || !grid[goal])
    return null;
  if (start === goal) return [];
  if(work.cost.length!==grid.length){
    Object.assign(work,scratch(grid.length));
    resume=false;heapSize=0;
  }
  // A positive stamp marks the frontier, its negative marks settled cells.
  if(!resume&&++work.stamp>=0x7fffffff){work.seen.fill(0);work.stamp=1;}
  const {stamp,cost,from,seen}=work,closed=-stamp;
  let heapId=work.ids,heapF=work.scores;
  const gx = goal % width,
    gz = Math.floor(goal / width), height = grid.length / width;
  const h = (x: number,z: number) => {
    const dx = Math.abs(x - gx), dz = Math.abs(z - gz);
    return Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz);
  };
  const push = (id: number, f: number) => {
    if (heapSize === heapId.length) {
      const ids = new Int32Array(heapSize * 2), fs = new Float64Array(heapSize * 2);
      ids.set(heapId); fs.set(heapF); heapId = work.ids = ids; heapF = work.scores = fs;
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
    // A slope can only add to the flat step. If even that step cannot
    // improve a frontier cell, skip its slope lookup and keep the first tie.
    if(state===stamp&&cost[n]<=base+(diagonal?Math.SQRT2:1))return;
    const g=base+(diagonal?Math.SQRT2:1)*(slope?WALK_SLOPE_COST[slope[n]]||1:1);
    if(state!==stamp||g<cost[n]){
      seen[n]=stamp;cost[n]=g;from[n]=id;push(n,g+h(x,z));
    }
  };
  if(!resume){
    seen[start] = stamp; cost[start] = 0; from[start] = -1;
    push(start, h(start % width,Math.floor(start / width)));
  }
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
    // On open ground all eight moves are legal. A shared set bit proves
    // every neighbour is nonzero, including both gates of each diagonal.
    // Mixed nonzero flags can miss this shortcut and use the ordinary checks.
    // The current cell may itself be blocked when a route starts.
    if(x>0&&x+1<width&&z>0&&z+1<height&&
        (grid[left]&grid[right]&grid[up]&grid[down]&grid[up-1]&grid[up+1]&grid[down-1]&grid[down+1])){
      relax(id,up-1,x-1,z-1,true,base);
      relax(id,up,x,z-1,false,base);
      relax(id,up+1,x+1,z-1,true,base);
      relax(id,left,x-1,z,false,base);
      relax(id,right,x+1,z,false,base);
      relax(id,down-1,x-1,z+1,true,base);
      relax(id,down,x,z+1,false,base);
      relax(id,down+1,x+1,z+1,true,base);
      continue;
    }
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
  work.remaining=heapSize;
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
// A weighted search often runs out, then steering tries the same trip
// without slope costs before authorising a larger weighted search. Keep
// only the last frontier and charge every previously popped entry again
// against the new limit. The plain retry has separate, bounded scratch.
type Frontier={bucket:SharedBucket;start:number;goal:number;budget:number;token:object};
type SharedRoutes={pending?:Frontier;resumes:number;revision:number;active:boolean;buckets:SharedBucket[];order:Map<SharedRoute,{bucket:SharedBucket;key:string}>;count:number;cells:number;hits:number;searches:number};
const sharedRoutes=new WeakMap<object,SharedRoutes>();
export function beginSharedRoutes(owner:object){const old=sharedRoutes.get(owner);if(old)old.active=true;else sharedRoutes.set(owner,{resumes:0,revision:-1,active:true,buckets:[],order:new Map(),count:0,cells:0,hits:0,searches:0});}
export function endSharedRoutes(owner:object){const old=sharedRoutes.get(owner);if(old){old.active=false;old.pending=undefined;}}
export function resetSharedRoutes(owner:object){sharedRoutes.delete(owner);}
export function sharedRouteStats(owner:object){const r=sharedRoutes.get(owner);return{hits:r?.hits??0,resumes:r?.resumes??0,searches:r?.searches??0,entries:r?.count??0,cells:r?.cells??0};}
export function findSharedPath(owner:object,revision:number,grid:Uint8Array,width:number,start:number,goal:number,budget=24000,slope?:Uint8Array):number[]|null{
 const r=sharedRoutes.get(owner);if(!r?.active)return findPath(grid,width,start,goal,budget,slope);
 if(r.revision!==revision){r.revision=revision;r.pending=undefined;r.buckets=[];r.order.clear();r.count=r.cells=0;}
 let bucket=r.buckets.find(b=>b.grid===grid&&b.slope===slope&&b.width===width);
 if(!bucket){bucket={grid,slope,width,routes:new Map()};r.buckets.push(bucket);}
 const key=`${start}:${goal}:${budget}`,hit=bucket.routes.get(key);
 if(hit){
  r.hits++;
  const recent=r.order.get(hit)!;r.order.delete(hit);r.order.set(hit,recent);
  return hit.path===null?null:hit.path.slice();
 }
 r.searches++;
 const previous=r.pending;
 const sameTrip=previous&&previous.bucket.grid===grid&&previous.bucket.width===width&&
   previous.start===start&&previous.goal===goal&&previous.token===frontierToken&&primary.remaining>0;
 const plain=!!sameTrip&&!slope;
 const resume=sameTrip&&previous.bucket===bucket&&budget>previous.budget;
 if(resume)r.resumes++;
 const work=plain?plainRetry:primary;
 const path=search(work,grid,width,start,goal,resume?budget-previous.budget:budget,slope,!!resume);
 if(!plain){
  r.pending=undefined;
  // Never double the full-size search buffers on bigger maps.
  if(slope&&work.remaining&&Number.isSafeInteger(budget)&&budget>0&&grid.length<=WALK_BASE_CELLS**2){
   frontierToken={};
   r.pending={bucket,start,goal,budget,token:frontierToken};
  }
 }
 const cells=path?.length??0;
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
