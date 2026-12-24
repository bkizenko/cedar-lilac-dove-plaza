import {exactWaterMemoAt} from './exactWaterMemo';
import {ownedWaterIndexValue,prepareOwnedWaterWorld} from './indexedLocalWater';
export type LocalWaterBody={kind:'lake';id:string;x:number;z:number;rx:number;rz:number;surfaceY:number;shoreline?:{x:number;z:number}[]}|{kind:'river';id:string;pts:{x:number;z:number;y:number;w?:number}[];width:number;surfaceVersion?:2;startCap?:'round'|'butt';endCap?:'round'|'butt'};
export type Waterfall={x:number;z:number;upperY:number;lowerY:number;width:number;dx:number;dz:number};
export type LakeBody=Extract<LocalWaterBody,{kind:'lake'}>;
/** Frozen V17 shorelines never change. A small strip index returns only edges
 * intersecting the query's horizontal band. Ray casting retains the original
 * exact crossing test; arbitrary mutable/test polygons retain the old scan. */
const LAKE_BANDS=32;
type LakeEdge={ax:number;az:number;dx:number;dz:number;bz:number};
type LakeBands={minZ:number;maxZ:number;minX:number;maxX:number;bands:LakeEdge[][]};
const lakeBands=new WeakMap<LakeBody,LakeBands>();
function frozenLakeBands(body:LakeBody,path:NonNullable<LakeBody['shoreline']>){
 let index=lakeBands.get(body);if(index)return index;
 let minZ=Infinity,maxZ=-Infinity,minX=Infinity,maxX=-Infinity;
 for(const p of path){minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);}
 const bands:LakeEdge[][]=Array.from({length:LAKE_BANDS},()=>[]);
 if(maxZ>minZ)for(let i=0,j=path.length-1;i<path.length;j=i++){
  const a=path[i],b=path[j];if(a.z===b.z)continue;
  const edge={ax:a.x,az:a.z,dx:b.x-a.x,dz:b.z-a.z,bz:b.z};
  const band=(z:number)=>Math.max(0,Math.min(LAKE_BANDS-1,Math.floor((z-minZ)/(maxZ-minZ)*LAKE_BANDS)));
  for(let k=band(Math.min(a.z,b.z));k<=band(Math.max(a.z,b.z));k++)bands[k].push(edge);
 }
 index={minZ,maxZ,minX,maxX,bands};lakeBands.set(body,index);return index;
}
export function lakeContains(body:LakeBody,x:number,z:number){
 const path=body.shoreline;if(!path)return ((x-body.x)/body.rx)**2+((z-body.z)/body.rz)**2<=1;
 if(path.length>=16&&Object.isFrozen(body)&&Object.isFrozen(path)&&Number.isFinite(x)&&Number.isFinite(z)){
  const existing=lakeBands.get(body);
  // Only deeply immutable coordinates permit a persistent derived index.
  if(existing||path.every(Object.isFrozen)){const index=existing??frozenLakeBands(body,path);if(z<index.minZ||z>=index.maxZ||x<index.minX-1e-9||x>index.maxX+1e-9)return false;
  const band=Math.max(0,Math.min(LAKE_BANDS-1,Math.floor((z-index.minZ)/(index.maxZ-index.minZ)*LAKE_BANDS)));
  let inside=false;for(const e of index.bands[band])if((e.az>z)!==(e.bz>z)&&x<e.dx*(z-e.az)/e.dz+e.ax)inside=!inside;
  return inside;}
 }
 let inside=false;for(let i=0,j=path.length-1;i<path.length;j=i++){
  const a=path[i],b=path[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
 }return inside;
}
/** Signed distance to the same shoreline polygon rendered and used for wet cells. */
export function lakeBoundaryDistance(body:LakeBody,x:number,z:number){
 const path=body.shoreline;
 if(!path)return (Math.hypot((x-body.x)/body.rx,(z-body.z)/body.rz)-1)*Math.min(body.rx,body.rz);
 if(Math.abs(x-body.x)>body.rx*2||Math.abs(z-body.z)>body.rz*2)return Math.hypot(x-body.x,z-body.z)-Math.max(body.rx,body.rz);
 let distance=Infinity;for(let i=0;i<path.length;i++){
  const a=path[i],b=path[(i+1)%path.length],dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  distance=Math.min(distance,Math.hypot(x-a.x-t*dx,z-a.z-t*dz));
 }return lakeContains(body,x,z)?-distance:distance;
}
/** Historical rounded centerline footprint. V17 gameplay uses the indexed
 * published triangle surface instead; this function preserves older terrain. */
export function localWaterAt(bodies:LocalWaterBody[],x:number,z:number):number|null{
 let surface:number|null=null;
 for(const body of bodies){
  if(body.kind==='lake'){
   if(lakeContains(body,x,z))surface=Math.max(surface??-Infinity,body.surfaceY);
  }else for(let i=1;i<body.pts.length;i++){
   const a=body.pts[i-1],b=body.pts[i],dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
   if(len<.0001)continue;const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/len));
   const width=(a.w??body.width)+((b.w??body.width)-(a.w??body.width))*t;
   if(Math.hypot(x-a.x-t*dx,z-a.z-t*dz)<=width*.5){const y=a.y+(b.y-a.y)*t;surface=Math.max(surface??-Infinity,y);}
  }
 }
 return surface;
}
/** The background sea's surface: the weather level plus the sea-only tide
 * (tides v2, runtime-only `seaTideY`). Inland water never carries the tide. */
export function seaSurfaceY(world:{waterY:number;seaTideY?:number}){return world.waterY+(world.seaTideY??0);}
/** Apply the live sea tide and weather after resolving the exact local water level. */
export function waterLevelY(world:{waterY:number;seaTideY?:number;baseWaterY?:number},surface:number|null){
 return Math.max(seaSurfaceY(world),surface===null?-Infinity:surface+world.waterY-(world.baseWaterY??world.waterY));
}
export function waterSurfaceAt(world:{waterY:number;seaTideY?:number;baseWaterY?:number;size?:number;waterBodies?:LocalWaterBody[];waterfalls?:Waterfall[];waterHeights?:Float32Array;localWaterVersion?:number},x:number,z:number){
 if(world.localWaterVersion===17&&world.size){
  prepareOwnedWaterWorld(world);
  const index=ownedWaterIndexValue(world.waterBodies||[],world.size,world.waterfalls);
  return waterLevelY(world,exactWaterMemoAt(world,index,x,z,lakeContains));
 }
 const grid=world.waterHeights,size=world.size;
 if(grid&&size){
  const segs=Math.round(Math.sqrt(grid.length))-1,n=segs+1,gx=(x/size+.5)*segs,gz=(z/size+.5)*segs;
  const ix=Math.max(0,Math.min(segs-1,Math.floor(gx))),iz=Math.max(0,Math.min(segs-1,Math.floor(gz)));
  const fx=Math.max(0,Math.min(1,gx-ix)),fz=Math.max(0,Math.min(1,gz-iz));
  const y=grid[iz*n+ix]*(1-fx)*(1-fz)+grid[iz*n+ix+1]*fx*(1-fz)+grid[(iz+1)*n+ix]*(1-fx)*fz+grid[(iz+1)*n+ix+1]*fx*fz;
  return Math.max(seaSurfaceY(world),y+world.waterY-(world.baseWaterY??world.waterY));
 }
 return Math.max(seaSurfaceY(world),localWaterAt(world.waterBodies??[],x,z)??-Infinity);
}
