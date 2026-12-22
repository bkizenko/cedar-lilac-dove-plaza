/**
 * F4 (claude/DESIGN-forces-layer.md section 4): carry pace wiring. Which carrier a unit is, what surface lies under a point,
 * and a coarse trip-time estimate for the transport assigner. The multiplier itself is forces/load.ts carryPace.
 * Every reader here is reached only when state.forces exists; default games never call it.
 * Cost: surfaceAt is cached per 4 m cell and refreshed at most every FORCES.surface.cacheSeconds; tripSeconds samples a line
 * at a fixed 8 points and is called only by shareLocalTransport (an occasional pass), never per step.
 */
import type {Game} from '../sim';
import type {Unit} from '../types';
import {routeSurfaceAt,routeRevision} from '../routeWear';
import {trailWearAt} from '../trails';
import {FORCES,type Carrier,type Surface} from './rules';
import {carryPace} from './load';
import {wetness} from './ground';
import {RAIL_RULES} from '../ladder/rail';
/** LATE2: finished rail speeds wheeled carriers (ladder E worlds only: no other game has a rail cell). */
const railGain=(g:Game,carrier:Carrier,x:number,z:number)=>(carrier==='handcart'||carrier==='draftCart')&&g.state.ladderE===1&&routeSurfaceAt(g,x,z).rail?RAIL_RULES.paceGain:1;

/** One real transport belongs to one civilian (moved here from haulage.ts so the forces layer reads the same rule). */
export function usesTransport(u:Pick<Unit,'type'|'militia'|'caravanArmed'>){return (u.type==='worker'&&!u.militia)||!!u.caravanArmed;}

/** The ground carrier a unit moves as, or null for boats and canoes (water pace is not part of carryPace). */
export function carrierOf(u:Unit):Carrier|null{
 if(u.haulage==='canoe'||u.boat?.phase==='aboard')return null;
 if(!usesTransport(u))return'person';
 if(u.draftCart?.version===1)return'draftCart';
 if(u.haulage==='cart')return'handcart';
 if(u.haulage==='sled')return'sled';
 if(u.haulage==='pack')return'pack';
 return'person';
}

const CELL=4,SURF:readonly Surface[]=['offTrail','trail','beaten','surfaced','snow'];
const surfaceCache=new WeakMap<Game,{bucket:number;rev:number;n:number;size:number;snow:boolean;cells:Uint8Array}>();
/** Uncached classification: paved road > snow > beaten corridor > trail (corridor or legacy trail cell) > off-trail. */
export function classifySurface(g:Game,x:number,z:number,snow:boolean):Surface{
 const S=FORCES.surface,r=routeSurfaceAt(g,x,z);
 if(r.paved)return'surfaced';if(snow)return'snow';
 if(r.wear>=S.beatenWear)return'beaten';
 if(r.wear>=S.trailRouteWear||trailWearAt(g,x,z)>S.trailCellWear)return'trail';
 return'offTrail';
}
/** Surface under a point, cached per 4 m cell. The cache drops when routes change or every cacheSeconds of sim time. */
export function surfaceAt(g:Game,x:number,z:number):Surface{
 const size=g.world.size,n=Math.ceil(size/CELL),bucket=Math.floor(g.state.time/FORCES.surface.cacheSeconds),rev=routeRevision(g);
 let c=surfaceCache.get(g);
 if(!c||c.n!==n||c.size!==size){c={bucket,rev,n,size,snow:false,cells:new Uint8Array(n*n).fill(255)};c.snow=g.seasonMix().snow>FORCES.surface.snowFrom;surfaceCache.set(g,c);}
 else if(c.bucket!==bucket||c.rev!==rev){c.bucket=bucket;c.rev=rev;c.cells.fill(255);c.snow=g.seasonMix().snow>FORCES.surface.snowFrom;}
 const ix=Math.floor((x+size/2)/CELL),iz=Math.floor((z+size/2)/CELL);
 if(ix<0||iz<0||ix>=n||iz>=n)return c.snow?'snow':'offTrail';
 const o=iz*n+ix,v=c.cells[o];if(v!==255)return SURF[v];
 const s=classifySurface(g,x,z,c.snow);c.cells[o]=SURF.indexOf(s);return s;
}

/** Load and surface part of carryPace for a unit standing here (grade is applied per step by walkSlope.stepPace). */
export function unitCarryPace(g:Game,u:Unit,carrier:Carrier,loadFraction:number){
 return carryPace(loadFraction,0,g.onFinishedBridge(u.x,u.z)?'surfaced':surfaceAt(g,u.x,u.z),g.onFinishedBridge(u.x,u.z)?0:wetness(g,u.x,u.z),carrier)*railGain(g,carrier,u.x,u.z);
}

const TRIP_SAMPLES=8;
/** Seconds per metre-of-base-speed for a straight a->b leg: sum over 8 samples of length / carryPace (grade from terrain,
 *  surface from the cache). Infinity when a wheeled carrier meets a grade above its limit (it would have to detour). */
export function tripSeconds(g:Game,carrier:Carrier,ax:number,az:number,bx:number,bz:number,loadFraction:number):number{
 const d=Math.hypot(bx-ax,bz-az);if(d<1e-6)return 0;
 const seg=d/TRIP_SAMPLES;let t=0,px=ax,pz=az,ph=g.height(ax,az);
 for(let i=1;i<=TRIP_SAMPLES;i++){
  const x=ax+(bx-ax)*i/TRIP_SAMPLES,z=az+(bz-az)*i/TRIP_SAMPLES,h=g.height(x,z);
  const mx=(px+x)/2,mz=(pz+z)/2,p=carryPace(loadFraction,(h-ph)/seg,surfaceAt(g,mx,mz),wetness(g,mx,mz),carrier)*railGain(g,carrier,mx,mz);
  if(p<=0)return Infinity;t+=seg/p;px=x;pz=z;ph=h;
 }
 return t;
}
