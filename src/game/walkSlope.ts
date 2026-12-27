import {onBridge} from './transport';
import type {Game} from './sim';
import {walkSlopeClass,climbPace,climbFatigueRate,loadedClimb,onPath,onCut,CLIMB_RULES} from './slopeTiers';
import {GATHER} from './constants';
import {trailWearAt} from './trails';
import {routeSurfaceAt,routeRevision,routeCorridors,roadSurfaced} from './routeWear';
import type {Unit} from './types';
import {carrierOf} from './forces/pace';
import {gradeTerm} from './forces/load';
import {wheelGradeLimit} from './forces/slope';
import {FORCES} from './forces/rules';
/** Per-cell walking-cost class (1..4) for the shared walk grid, derived from terrain only (no save state).
 * Built lazily on first routing request and cached per world/terrain; routing (navigation.ts, flowFields.ts) weights steps by WALK_SLOPE_COST. */
const cache=new WeakMap<Game,{world:Game['world'];heights:unknown;height:unknown;rev:number;size:number;bridges:string;grid:Uint8Array;/** |grade| (rise/run) per cell, for F4 wheel limits */tan:Float32Array}>();
/** Finished bridges change the walkable surface (travelHeight), so a deck must not keep the river bed's steep-slope cost. */
const bridgeSignature=(g:Game)=>g.state.buildings.filter(b=>b.type==='bridge'&&b.bridge&&g.finished(b)).map(b=>`${b.bridge!.ax},${b.bridge!.az},${b.bridge!.bx},${b.bridge!.bz}`).join(';');
export function walkSlopeGrid(g:Game,width:number):Uint8Array{return withRoads(g,groundSlopeGrid(g,width),width);}
/** Where a road is cut into the slope the way up costs a class or two less, so people and carts go by it. A new grid only when a road is finished or taken up. */
const cuts=new WeakMap<Game,{base:Uint8Array;rev:number;ids:string;grid:Uint8Array}>();
function withRoads(g:Game,base:Uint8Array,width:number):Uint8Array{
 const rev=routeRevision(g),old=cuts.get(g);if(old&&old.base===base&&old.rev===rev)return old.grid;
 const roads=routeCorridors(g).filter(roadSurfaced),ids=roads.map(c=>c.id).join();if(old&&old.base===base&&old.ids===ids){old.rev=rev;return old.grid;}
 let grid=base;if(roads.length){const cell=g.world.size/width,half=g.world.size/2;for(let i=0;i<base.length;i++)if(base[i]>1&&routeSurfaceAt(g,-half+(i%width+.5)*cell,-half+(Math.floor(i/width)+.5)*cell).paved){if(grid===base)grid=base.slice();grid[i]=base[i]>=3?2:1;}}
 cuts.set(g,{base,rev,ids,grid});return grid;
}
function groundSlopeGrid(g:Game,width:number):Uint8Array{
 const rev=(g as Game&{terrainRevision?:()=>number}).terrainRevision?.()??0,old=cache.get(g),bridges=bridgeSignature(g);
 if(old&&old.world===g.world&&old.heights===g.world.heights&&old.height===g.height&&old.rev===rev&&old.size===width&&old.bridges===bridges)return old.grid;
 const cell=g.world.size/width,half=g.world.size/2,grid=new Uint8Array(width*width).fill(1),tan=new Float32Array(width*width);
 const h=new Float32Array((width+2)*(width+2));
 for(let iz=-1;iz<=width;iz++)for(let ix=-1;ix<=width;ix++)h[(iz+1)*(width+2)+ix+1]=g.travelHeight(-half+(ix+.5)*cell,-half+(iz+.5)*cell);
 const at=(ix:number,iz:number)=>h[(iz+1)*(width+2)+ix+1];
 for(let iz=0;iz<width;iz++)for(let ix=0;ix<width;ix++){
  const gx=(at(ix+1,iz)-at(ix-1,iz))/(2*cell),gz=(at(ix,iz+1)-at(ix,iz-1))/(2*cell);
  const t=Math.hypot(gx,gz);tan[iz*width+ix]=t;
  grid[iz*width+ix]=walkSlopeClass(Math.atan(t)*180/Math.PI);
  // through the water only where the dry way round is long
  if(g.wades){const y=at(ix,iz),x=-half+(ix+.5)*cell,z=-half+(iz+.5)*cell;if(y<g.world.baseWaterY+40&&y<g.waterAt(x,z)+.05&&grid[iz*width+ix]<3)grid[iz*width+ix]=3;}
 }
 // A central difference across a narrow deck samples the riverbed and can
 // mark a level crossing as impassably steep for wheels. Use only deck grade.
 if(bridges)for(const b of g.state.buildings){
  const s=b.bridge;if(!s||b.type!=='bridge'||!g.finished(b))continue;
  const length=Math.hypot(s.bx-s.ax,s.bz-s.az);if(!length)continue;
  const grade=Math.abs(g.travelHeight(s.bx,s.bz)-g.travelHeight(s.ax,s.az))/length;
  const index=(v:number)=>Math.min(width-1,Math.max(0,Math.floor((v+half)/cell)));
  for(let z=index(Math.min(s.az,s.bz)-10);z<=index(Math.max(s.az,s.bz)+10);z++)
   for(let x=index(Math.min(s.ax,s.bx)-10);x<=index(Math.max(s.ax,s.bx)+10);x++){
    if(!onBridge(s,(x+.5)*cell-half,(z+.5)*cell-half))continue;
    tan[z*width+x]=grade;grid[z*width+x]=walkSlopeClass(Math.atan(grade)*180/Math.PI);
   }
 }
 cache.set(g,{world:g.world,heights:g.world.heights,height:g.height,rev,size:width,bridges,grid,tan});return grid;
}
/** F4: routing cost grid for a wheeled carrier: the walk-slope classes with every cell steeper than the carrier's wheel grade
 *  limit raised to the top class (WALK_SLOPE_COST 9), so the search contours round the hill instead of climbing it. A detour
 *  cost, not a wall: a cart with no other way still gets a route. Cached per walk-slope grid and limit; no per-step work. */
const wheelCache=new WeakMap<Uint8Array,Map<number,Uint8Array>>();
export function wheelSlopeGrid(g:Game,width:number,limit:number):Uint8Array{
 const base=walkSlopeGrid(g,width);if(!Number.isFinite(limit))return base;
 let m=wheelCache.get(base);if(!m){m=new Map();wheelCache.set(base,m);}
 const hit=m.get(limit);if(hit)return hit;
 const tan=cache.get(g)!.tan,out=base.slice();const ground=groundSlopeGrid(g,width);for(let i=0;i<out.length;i++)if(tan[i]>limit&&base[i]===ground[i])out[i]=4; // a road cut into the slope takes wheels
 m.set(limit,out);return out;
}
/** F4 seam for route planning: the slope-cost grid for this traveller. Forces layer off, or a walker/sled/pack: the shared grid. */
export function carrierSlopeGrid(g:Game,u:Unit,width:number):Uint8Array{
 if(!g.state.forces)return walkSlopeGrid(g,width);
 const c=carrierOf(u);return c?wheelSlopeGrid(g,width,wheelGradeLimit(c)):walkSlopeGrid(g,width);
}
/** Signed grade (rise over run, uphill positive) of the step u -> (nx,nz). */
export function stepGrade(g:Game,x:number,z:number,nx:number,nz:number){const run=Math.hypot(nx-x,nz-z);return run>1e-6?(g.travelHeight(nx,nz)-g.travelHeight(x,z))/run:0;}
/** Pace multiplier for a walking step (climbPace, slopeTiers.ts): uphill is slower, more so with a load; a gentle descent is quicker, a steep one careful. Level = 1.
 *  F4: with the forces layer on and a unit given, a sled, pack animal or cart uses its carryPace grade term (forces/load gradeTerm);
 *  above a wheel grade limit the cart crawls at FORCES.minimumPace (routing already steers it round; it never stalls). */
/** Slower with every hand of water round the legs. */
const wadePace=(g:Game,x:number,z:number)=>{if(!g.wades)return 1;const d=g.waterAt(x,z)-g.height(x,z);return d<=.05?1:Math.max(.4,1-d);};
export function stepPace(g:Game,x:number,z:number,tx:number,tz:number,u?:Unit){return g.onFinishedBridge(x,z)?1:dryPace(g,x,z,tx,tz,u)*wadePace(g,x,z);}
function dryPace(g:Game,x:number,z:number,tx:number,tz:number,u?:Unit){const d=Math.hypot(tx-x,tz-z);if(d<1e-6)return 1;const k=1.5/d,gr=stepGrade(g,x,z,x+(tx-x)*k,z+(tz-z)*k);
 const c=u&&g.state.forces?carrierOf(u):null;const cut=Math.abs(gr)>.04&&routeSurfaceAt(g,x,z).paved;if(c&&c!=='person'){const w=Math.max(FORCES.minimumPace,gradeTerm(c,gr));return cut?onCut(w):w;}const p=u&&u.carry>0&&u.carryType&&gr>0?Math.max(CLIMB_RULES.minimumPace,climbPace(gr)*loadedClimb(gr,u.carry/GATHER[u.carryType].carry)):climbPace(gr);
 return cut?onCut(p):p<1?onPath(p,trailWearAt(g,x,z)):p;}
/** How steep a line lies: extra digging for a road there (1 on the level), and the seconds a walker saves on each metre once it is cut, up and down averaged. */
export function slopeOfLine(g:Game,line:readonly number[]):{digging:number;saved:number}{
 let m=0,dig=0,saved=0;for(let i=0;i+3<line.length;i+=2){const d=Math.hypot(line[i+2]-line[i],line[i+3]-line[i+1]);if(d<.5)continue;const n=Math.max(1,Math.round(d/3));for(let k=0;k<n;k++){const a=k/n,b=(k+1)/n,p=(f:number)=>[line[i]+(line[i+2]-line[i])*f,line[i+1]+(line[i+3]-line[i+1])*f],[ax,az]=p(a),[bx,bz]=p(b),s=d/n,gr=Math.min(1,Math.abs(stepGrade(g,ax,az,bx,bz)));m+=s;dig+=s*(walkSlopeClass(Math.atan(gr)*180/Math.PI)-1);for(const up of [gr,-gr]){const pace=onPath(climbPace(up),1);saved+=s*Math.max(0,1/pace-1/onCut(climbPace(up)))/2;}}}
 return m?{digging:1+dig/m*.6,saved:saved/m}:{digging:1,saved:0};
}
/** Climbing tires people: fatigue accrues only on steep uphill ground. */
export function climbTire(g:Game,u:{fatigue?:number},x:number,z:number,tx:number,tz:number,dt:number){
 const d=Math.hypot(tx-x,tz-z);if(d<1e-6)return;const k=1.5/d,r=climbFatigueRate(stepGrade(g,x,z,x+(tx-x)*k,z+(tz-z)*k));
 if(r>0)u.fatigue=Math.min(1,(u.fatigue||0)+r*dt);
}
