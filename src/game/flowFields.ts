import {WALK_SLOPE_COST} from './slopeTiers';
/** Shared flow fields for busy destinations (Claude request 3, Grok W-World).
 * One reverse Dijkstra field per hot goal cell replaces many per-resident A* searches
 * when enough different residents need that destination.
 * Move rules are identical to `findPath`: 8 directions, no corner cutting, cost 1 / √2,
 * so every extracted path has the same optimal cost as A* (ties may pick a different
 * but equally short cell sequence). Fields are keyed by (grid object, goal cell) and are
 * discarded whenever the navigation revision changes (any walk-grid rebuild). */
// A field costs about as much as 5–8 A* calls, so it is built only once a goal has drawn enough
// requests in one navigation revision to pay for itself (measured: 120 routes 316 ms A* vs 24 ms field).
export const FLOW_FIELD_RULES={version:1,hotRequests:8,maxFields:8,maxExpansions:140000,memoBytes:32*1024*1024,memoEntries:24} as const;
type Search={dist:Float32Array;frontier?:Frontier};
type Frontier={ids:Int32Array;costs:Float64Array;size:number;remaining:number};
type Field={goal:number;search:Search;used:number};
type FieldMemo={grid:Uint8Array;width:number;goal:number;walk:Uint8Array;slope?:Uint8Array;search:Search;bytes:number};
// A retry is still one traveller. Retain at most hotRequests - 1 ids per
// cold destination and release them as soon as the field qualifies.
type Demand={requests:number;actors?:number[]};
type OwnerState={memo:FieldMemo[];memoBytes:number;revision:number;grids:Map<Uint8Array,{counts:Map<number,Demand>;fields:Map<number,Field>}>;tick:number;stats:FlowFieldStats};
export type FlowFieldStats={built:number;hits:number;misses:number;evicted:number;buildMs:number;reused:number};
const owners=new WeakMap<object,OwnerState>();
/** Integration switch (completion plan: new behaviour behind a switch). Off by default:
 * `flowPath` then always returns null and routing is exactly the historic A*. Codex
 * enables it per game (e.g. from a game option) after its Phase-1 performance run. */
const enabled=new WeakMap<object,boolean>();
export function setFlowFieldsEnabled(owner:object,on:boolean){enabled.set(owner,on);if(!on)owners.delete(owner);}
export function flowFieldsEnabled(owner:object){return enabled.get(owner)===true;}

export function flowFieldStats(owner:object):FlowFieldStats{return owners.get(owner)?.stats??{built:0,hits:0,misses:0,evicted:0,buildMs:0,reused:0};}
export function resetFlowFields(owner:object){owners.delete(owner);}

/** A path in `findPath`'s form (cells after `start`, ending at `goal`), or null so the
 * caller falls back to `findPath` (goal not hot yet, start outside the field, or blocked). */
export function flowPath(owner:object,grid:Uint8Array,width:number,start:number,goal:number,revision:number,slope?:Uint8Array,actorId?:number):number[]|null{
 if(!flowFieldsEnabled(owner))return null;
 if(start<0||goal<0||start>=grid.length||goal>=grid.length||!grid[goal])return null;
 if(start===goal)return [];
 let st=owners.get(owner);if(!st){st={revision,memo:[],memoBytes:0,grids:new Map(),tick:0,stats:{built:0,hits:0,misses:0,evicted:0,buildMs:0,reused:0}};owners.set(owner,st);}
 if(st.revision!==revision){st.revision=revision;st.grids.clear();st.memo=[];st.memoBytes=0;}
 let g=st.grids.get(grid);if(!g){g={counts:new Map(),fields:new Map()};st.grids.set(grid,g);}
 let field=g.fields.get(goal);
 if(!field){
  let demand=g.counts.get(goal);
  if(!demand){demand={requests:0};g.counts.set(goal,demand);}
  if(demand.requests<FLOW_FIELD_RULES.hotRequests){
   // Low-level callers without a resident id still count individual requests.
   if(actorId===undefined)demand.requests++;
   else if(!demand.actors?.includes(actorId)){
    (demand.actors??=[]).push(actorId);
    demand.requests++;
   }
   if(demand.requests<FLOW_FIELD_RULES.hotRequests){st.stats.misses++;return null;}
   delete demand.actors;
  }
  const t=performance.now();field={goal,search:memoField(st,grid,width,goal,slope),used:0};st.stats.buildMs+=performance.now()-t;st.stats.built++;
  let total=0;for(const f of st.grids.values())total+=f.fields.size;
  if(total>=FLOW_FIELD_RULES.maxFields){let oldG:typeof g|null=null,oldK=-1,oldU=Infinity;for(const f of st.grids.values())for(const [k,v] of f.fields)if(v.used<oldU){oldU=v.used;oldK=k;oldG=f;}if(oldG){oldG.fields.delete(oldK);st.stats.evicted++;}}
  g.fields.set(goal,field);}
 field.used=++st.tick;
 const {search}=field;
 if(search.frontier&&search.dist[start]===Infinity){
  const t=performance.now();
  advance(search,grid,width,start,slope);
  st.stats.buildMs+=performance.now()-t;
 }
 const path=extract(grid,width,search.dist,start,goal,slope);if(path)st.stats.hits++;else st.stats.misses++;return path;
}

// Preserve the eight-live-field LRU and hot-request thresholds exactly. On a
// logical rebuild, a small second-tier cache can resume the same search
// of an evicted field. The actual grid and slope bytes must agree with the
// original build, even for callers that accidentally mutate a grid in place.
// No extra resident paths, infinite cache, cross-save data or revision staleness.
function sameBytes(a:Uint8Array,b:Uint8Array){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
function memoField(st:OwnerState,grid:Uint8Array,width:number,goal:number,slope?:Uint8Array){
 const at=st.memo.findIndex(m=>m.grid===grid&&m.width===width&&m.goal===goal);
 if(at!==-1){
  const m=st.memo[at];
  if((slope===undefined)===(m.slope===undefined)&&sameBytes(grid,m.walk)&&(!slope||sameBytes(slope,m.slope!))){
   st.memo.splice(at,1);st.memo.push(m);st.stats.reused++;return m.search;
  }
  st.memo.splice(at,1);st.memoBytes-=m.bytes;
 }
 const ids=new Int32Array(128),costs=new Float64Array(128);
 ids[0]=goal;
 const search:Search={dist:new Float32Array(grid.length).fill(Infinity),
  frontier:{ids,costs,size:1,remaining:FLOW_FIELD_RULES.maxExpansions}};
 // Charge the maximum retained queue even while it is small.
 const bytes=search.dist.byteLength+grid.byteLength+(slope?.byteLength??0)+MAX_QUEUE*12;
 if(bytes<=FLOW_FIELD_RULES.memoBytes){
  while(st.memo.length&&(st.memo.length>=FLOW_FIELD_RULES.memoEntries||st.memoBytes+bytes>FLOW_FIELD_RULES.memoBytes)){st.memoBytes-=st.memo.shift()!.bytes;}
  st.memo.push({grid,width,goal,walk:grid.slice(),slope:slope?.slice(),search,bytes});st.memoBytes+=bytes;
 }
 return search;
}

// Only cells still on the heap need tentative costs. Reconstruct them from
// the saved priorities into one synchronous scratch buffer shared by all goals.
// Final distances stay Float32, heap priorities stay Float64 as in the full run.
const MAX_QUEUE=4096;
let tentative=new Float64Array(0);
function advance(search:Search,grid:Uint8Array,width:number,start:number,slope?:Uint8Array){
 const queue=search.frontier!;
 const {dist}=search,height=grid.length/width;
 if(tentative.length<grid.length)tentative=new Float64Array(grid.length).fill(Infinity);
 let {ids,costs,size,remaining}=queue;
 for(let i=0;i<size;i++){
  const id=ids[i];
  if(dist[id]===Infinity&&costs[i]<tentative[id])tentative[id]=costs[i];
 }
 const push=(id:number,f:number)=>{
  if(size===ids.length){
   const a=new Int32Array(size*2),b=new Float64Array(size*2);
   a.set(ids);b.set(costs);ids=a;costs=b;
  }
  let i=size++;
  while(i){
   const p=(i-1)>>1;
   if(costs[p]<=f)break;
   ids[i]=ids[p];costs[i]=costs[p];i=p;
  }
  ids[i]=id;costs[i]=f;
 };
 const pop=()=>{
  const top=ids[0],lastId=ids[--size],lastF=costs[size];
  let i=0;
  for(;;){
   let j=i*2+1;
   if(j>=size)break;
   if(j+1<size&&costs[j+1]<costs[j])j++;
   if(lastF<=costs[j])break;
   ids[i]=ids[j];costs[i]=costs[j];i=j;
  }
  ids[i]=lastId;costs[i]=lastF;return top;
 };
 while(size&&remaining>0){
  remaining--;
  const id=pop();
  if(dist[id]!==Infinity)continue;
  const cost=tentative[id];
  tentative[id]=Infinity;
  dist[id]=cost;
  const x=id%width,z=(id/width)|0,weight=slope?WALK_SLOPE_COST[slope[id]]||1:1;
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   if((!dx&&!dz)||x+dx<0||x+dx>=width||z+dz<0||z+dz>=height)continue;
   const n=id+dz*width+dx;
   if(!grid[n]||dist[n]!==Infinity||(dx&&dz&&(!grid[id+dx]||!grid[id+dz*width])))continue;
   const next=cost+(dx&&dz?Math.SQRT2:1)*weight;
   if(next<tentative[n]){tentative[n]=next;push(n,next);}
  }
  // Positive costs guarantee all downhill choices are final when the start
  // settles. Expand its neighbours first so a later request resumes exactly.
  // A blocked start or oversized queue uses the original full search.
  if(id===start&&ids.length<=MAX_QUEUE)break;
 }
 for(let i=0;i<size;i++)tentative[ids[i]]=Infinity;
 search.frontier=size&&remaining?{ids,costs,size,remaining}:undefined;
}

function extract(grid:Uint8Array,width:number,dist:Float32Array,start:number,goal:number,slope?:Uint8Array){
 const height=grid.length/width,path:number[]=[];let c=start,guard=grid.length;
 while(c!==goal&&guard-->0){const x=c%width,z=(c/width)|0;let best=-1,bestV=Infinity;
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if((!dx&&!dz)||x+dx<0||x+dx>=width||z+dz<0||z+dz>=height)continue;const n=c+dz*width+dx;
   if(!grid[n]||(dx&&dz&&(!grid[c+dx]||!grid[c+dz*width])))continue;const v=dist[n]+(dx&&dz?Math.SQRT2:1)*(slope?WALK_SLOPE_COST[slope[n]]||1:1);if(v<bestV-1e-9){bestV=v;best=n;}}
  if(best<0||!Number.isFinite(bestV))return null;
  if(grid[c]&&Number.isFinite(dist[c])&&bestV>dist[c]+1e-3)return null; // float drift guard: never climb the field
  path.push(best);c=best;}
 return c===goal?path:null;
}
