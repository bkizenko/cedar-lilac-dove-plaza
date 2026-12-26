import {canonicalMinimapSource,captureMinimapSource,sameMinimapSource,type StaticMinimapSource} from './minimapTerrainCache';
import type {Game} from '../game/sim';
import {landformsOf} from '../game/eras/solar/ground';
import {provinceAt} from '../game/ecologicalProvinces';
export const MINIMAP_RULES=Object.freeze({pixels:160,terrainRefreshMilliseconds:500,rayStepMeters:2,maximumRaySteps:384,rayBisections:12,maximumFootprintQueries:12000,horizonBisections:8});
export type MapPoint={x:number;z:number};
export type SurfacePoint=MapPoint&{y:number};
export type MinimapViewport=MapPoint&{span:number;zoom:number};
/** The map owns a bounded, north-up viewport, independent of the 3D camera. */
export function minimapViewport(worldSize:number,zoom:number,center:MapPoint={x:0,z:0}):MinimapViewport{
 const bounded=Math.max(1,Math.min(32,zoom)),span=worldSize/bounded,edge=(worldSize-span)/2;
 const clamp=(n:number)=>Math.max(-edge,Math.min(edge,n));
 return{x:clamp(center.x),z:clamp(center.z),span,zoom:bounded};
}
export function worldToMinimapViewport(x:number,z:number,v:MinimapViewport,pixels:number=MINIMAP_RULES.pixels){
 return worldToMinimap(x-v.x,z-v.z,v.span,pixels);
}
export function minimapViewportToWorld(x:number,y:number,v:MinimapViewport,pixels:number=MINIMAP_RULES.pixels):MapPoint{
 const p=minimapToWorld(x,y,v.span,pixels);return{x:p.x+v.x,z:p.z+v.z};
}

export type RGB=readonly[number,number,number];
export function worldToMinimap(x:number,z:number,worldSize:number,pixels:number=MINIMAP_RULES.pixels){return{x:(x/worldSize+.5)*pixels,y:(z/worldSize+.5)*pixels};}
export function minimapToWorld(x:number,y:number,worldSize:number,pixels:number=MINIMAP_RULES.pixels):MapPoint{
 const clamp=(n:number)=>Math.max(0,Math.min(1,n/pixels));return{x:(clamp(x)-.5)*worldSize,z:(clamp(y)-.5)*worldSize};
}
/** Quiet north-up view marker. This is an approximate zoom indicator, not a
 * terrain raycast or the exact rotated camera footprint. No terrain is revealed. */
export function minimapViewRectangle(look:MapPoint,worldSize:number,distance:number,fovDegrees:number,aspect=1,pixels:number=MINIMAP_RULES.pixels,viewport=minimapViewport(worldSize,1)){
 const center=worldToMinimapViewport(look.x,look.z,viewport,pixels),span=2*Math.max(0,distance)*Math.tan(fovDegrees*Math.PI/360)*Math.max(1,aspect);
 const side=Math.max(6,Math.min(pixels*.4,span/viewport.span*pixels)),half=side/2;
 const left=Math.max(0,Math.min(pixels,center.x-half)),top=Math.max(0,Math.min(pixels,center.y-half));
 const right=Math.max(left,Math.min(pixels,center.x+half)),bottom=Math.max(top,Math.min(pixels,center.y+half));
 return{x:left,y:top,width:right-left,height:bottom-top};
}
const BIOMES:Record<string,RGB>={meadow:[108,139,82],'mixed-woodland':[76,111,67],'conifer-forest':[66,104,91],alpine:[143,149,137],wetland:[92,124,101],'dry-scrub':[147,140,94],arid:[183,158,108],'warm-coast':[119,147,92],plains:[108,139,82],forest:[76,111,67],hills:[129,133,106]};
function writeTerrainColor(target:{[index:number]:number},offset:number,height:number,water:number,biome:string,relief=0){
 const above=height-water;
 if(above<0){const depth=Math.min(1,-above/12);target[offset]=57-depth*21;target[offset+1]=113-depth*31;target[offset+2]=137-depth*29;return;}
 const base=BIOMES[biome]??BIOMES.plains,shore=Math.max(0,1-above/1.8),rock=Math.max(0,Math.min(.75,(height-35)/100));
 const light=Math.max(.72,Math.min(1.23,1+relief));
 for(let i=0;i<3;i++){const rockColor=i===0?173:i===1?170:151,shoreColor=i===0?163:i===1?153:113;target[offset+i]=((base[i]*(1-rock)+rockColor*rock)*(1-shore)+shoreColor*shore)*light;}
}
export function minimapTerrainColor(height:number,water:number,biome:string,relief=0):RGB{const color:[number,number,number]=[0,0,0];writeTerrainColor(color,0,height,water,biome,relief);return color;}
export function fogMinimapColor(color:RGB,explored:boolean,visible:boolean):RGB{return!explored?[25,32,35]:visible?color:color.map(v=>v*.65) as unknown as RGB;}
type TerrainSource=Pick<Game,'world'|'height'|'waterAt'|'navigationRevision'>&{state?:Game['state']};
const hex=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export type MinimapTerrain={size:number;viewport?:MinimapViewport;resolution:number;heights:Float32Array;water:Float32Array;colors:Uint8ClampedArray;sampledAtMilliseconds:number};
type TerrainCache={world:Game['world'];banks:Game['world']['bankTerrain'];revision:number;heightSource:Game['world']['heights'];waterY:number;validatedAtMilliseconds:number;staticSource:StaticMinimapSource|null;data:MinimapTerrain};
const terrainCaches=new WeakMap<object,TerrainCache>();
/** Display/fog retain their 2 Hz cadence. Exact known terrain inputs are
 * revalidated at that cadence; unchanged terrain reuses its prepared pixels. */
export function sampleMinimapTerrain(g:TerrainSource,nowMilliseconds:number,resolution:number=MINIMAP_RULES.pixels,viewport=minimapViewport(g.world.size,1)):MinimapTerrain{
 const old=terrainCaches.get(g),revision=g.navigationRevision(),canonical=canonicalMinimapSource(g);
 if(old&&old.world===g.world&&old.banks===g.world.bankTerrain&&old.heightSource===g.world.heights&&old.revision===revision&&old.waterY===g.world.waterY&&old.data.resolution===resolution&&old.data.viewport?.x===viewport.x&&old.data.viewport?.z===viewport.z&&old.data.viewport?.span===viewport.span&&
    (!old.staticSource||(canonical&&old.staticSource.state===g.state))&&nowMilliseconds>=old.validatedAtMilliseconds){
  if(nowMilliseconds-old.validatedAtMilliseconds<MINIMAP_RULES.terrainRefreshMilliseconds)return old.data;
  if(canonical&&old.staticSource&&sameMinimapSource(g,old.staticSource)){old.validatedAtMilliseconds=nowMilliseconds;return old.data;}
 }
 const a=g.state?.away,away=a?.look?{look:a.look,at:a.at,low:hex(a.look.low),high:hex(a.look.high)}:null;
 const size=g.world.size,heights=new Float32Array(resolution*resolution),water=new Float32Array(heights.length),colors=new Uint8ClampedArray(heights.length*3);
 for(let z=0;z<resolution;z++)for(let x=0;x<resolution;x++){const wx=viewport.x+((x+.5)/resolution-.5)*viewport.span,wz=viewport.z+((z+.5)/resolution-.5)*viewport.span,i=z*resolution+x;heights[i]=g.height(wx,wz);water[i]=g.waterAt(wx,wz);}
 for(let z=0;z<resolution;z++)for(let x=0;x<resolution;x++){
  const wx=viewport.x+((x+.5)/resolution-.5)*viewport.span,wz=viewport.z+((z+.5)/resolution-.5)*viewport.span,i=z*resolution+x;
  let biome='plains';if(g.world.ecology)biome=provinceAt(g.world.ecology,wx,wz).kind;
  else{let nearest=Infinity;for(const b of g.world.biomes){const d=(b.x-wx)**2+(b.z-wz)**2;if(d<nearest){nearest=d;biome=b.kind;}}}
  const left=heights[z*resolution+Math.max(0,x-1)],right=heights[z*resolution+Math.min(resolution-1,x+1)],up=heights[Math.max(0,z-1)*resolution+x],down=heights[Math.min(resolution-1,z+1)*resolution+x];
  if(away){const l=Math.max(.6,Math.min(1.4,1+((left-right)*.5+(down-up)*.35)/(viewport.span/resolution)*.3)),deck=away.look.clouds&&away.at?Math.hypot(wx-away.at.x,wz-away.at.z)<84:false,t=away.look.clouds?.5+.4*Math.sin(wz/19+Math.sin(wx/60)*2):Math.max(0,Math.min(1,(heights[i]+4)/44+.12*Math.sin(wx*.09)*Math.cos(wz*.07)));for(let c=0;c<3;c++)colors[i*3+c]=deck?[92,97,106][c]:(away.low[c]+(away.high[c]-away.low[c])*t)*l;continue;}
  writeTerrainColor(colors,i*3,heights[i],water[i],biome,((left-right)*.5+(down-up)*.35)/(viewport.span/resolution)*.18);
 }
 if(away)for(const f of landformsOf(g as Game)){const px=resolution/viewport.span,cx=((f.x-viewport.x)/viewport.span+.5)*resolution,cy=((f.z-viewport.z)/viewport.span+.5)*resolution,r=Math.max(.7,f.r*px);for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(resolution-1,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(resolution-1,cx+r);x++)if(Math.hypot(x+.5-cx,y+.5-cy)<=r+.4)for(let c=0;c<3;c++)colors[(y*resolution+x)*3+c]*=f.kind==='cloud'?1.18:f.kind==='cone'&&c===0?1.5:.68;}
 const data={size,viewport,resolution,heights,water,colors,sampledAtMilliseconds:nowMilliseconds};terrainCaches.set(g,{world:g.world,banks:g.world.bankTerrain,revision,heightSource:g.world.heights,waterY:g.world.waterY,validatedAtMilliseconds:nowMilliseconds,staticSource:canonical?captureMinimapSource(g):null,data});return data;
}
/** Fill a reused canvas buffer without making coordinate/color arrays per pixel. */
export function paintMinimapFog(g:Pick<Game,'exploredAt'|'visibleAt'>,terrain:MinimapTerrain,pixels:Uint8ClampedArray){
 const resolution=terrain.resolution,viewport=terrain.viewport??minimapViewport(terrain.size,1);
 for(let z=0;z<resolution;z++)for(let x=0;x<resolution;x++){
  const wx=viewport.x+((x+.5)/resolution-.5)*viewport.span,wz=viewport.z+((z+.5)/resolution-.5)*viewport.span,n=z*resolution+x,seen=g.exploredAt(wx,wz),visible=seen&&g.visibleAt(wx,wz),i=n*4,shade=visible?1:.65;
  pixels[i]=seen?terrain.colors[n*3]*shade:25;pixels[i+1]=seen?terrain.colors[n*3+1]*shade:32;pixels[i+2]=seen?terrain.colors[n*3+2]*shade:35;pixels[i+3]=255;
 }
}
export type CameraProjection={matrixWorld:{elements:ArrayLike<number>};projectionMatrixInverse:{elements:ArrayLike<number>}};
function transform(m:ArrayLike<number>,x:number,y:number,z:number){const w=m[3]*x+m[7]*y+m[11]*z+m[15];return{x:(m[0]*x+m[4]*y+m[8]*z+m[12])/w,y:(m[1]*x+m[5]*y+m[9]*z+m[13])/w,z:(m[2]*x+m[6]*y+m[10]*z+m[14])/w};}
/** First actual terrain/water intersection inside the world and camera far plane.
 * No mesh raycast, visibility mutation, or assumed y=0 ocean plane is involved. */
export function cameraSurfaceRay(camera:CameraProjection,ndcX:number,ndcY:number,worldSize:number,surfaceAt:(x:number,z:number)=>number):SurfacePoint|null{
 const m=camera.matrixWorld.elements,origin={x:m[12],y:m[13],z:m[14]},clip=transform(camera.projectionMatrixInverse.elements,ndcX,ndcY,1),far=transform(m,clip.x,clip.y,clip.z);
 const length=Math.hypot(far.x-origin.x,far.y-origin.y,far.z-origin.z);if(!Number.isFinite(length)||length<=0)return null;
 const direction={x:(far.x-origin.x)/length,y:(far.y-origin.y)/length,z:(far.z-origin.z)/length};let enter=0,exit=length;
 for(const key of['x','z'] as const){const d=direction[key],p=origin[key],half=worldSize/2;if(Math.abs(d)<1e-10){if(Math.abs(p)>half)return null;continue;}const a=(-half-p)/d,b=(half-p)/d;enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));}
 if(exit<enter)return null;
 const at=(t:number)=>({x:origin.x+direction.x*t,y:origin.y+direction.y*t,z:origin.z+direction.z*t});
 const gap=(t:number)=>{const p=at(t);return p.y-surfaceAt(p.x,p.z);};
 let before=enter,previous=gap(enter);if(!Number.isFinite(previous))return null;if(previous<=0){const p=at(enter);return{...p,y:surfaceAt(p.x,p.z)};}
 const steps=Math.min(MINIMAP_RULES.maximumRaySteps,Math.max(1,Math.ceil((exit-enter)/MINIMAP_RULES.rayStepMeters)));
 for(let i=1;i<=steps;i++){const t=enter+(exit-enter)*i/steps,current=gap(t);if(!Number.isFinite(current))return null;
  if(current<=0){let lo=before,hi=t;for(let k=0;k<MINIMAP_RULES.rayBisections;k++){const mid=(lo+hi)*.5;if(gap(mid)>0)lo=mid;else hi=mid;}const p=at((lo+hi)*.5);return{...p,y:surfaceAt(p.x,p.z)};}
  before=t;
 }
 return null;
}
export function cameraSurfaceFootprint(camera:CameraProjection,worldSize:number,surfaceAt:(x:number,z:number)=>number){
 let queries=0,truncated=false;const sample=(x:number,z:number)=>{if(queries>=MINIMAP_RULES.maximumFootprintQueries){truncated=true;return NaN;}queries++;return surfaceAt(x,z);};
 const rays=new Map<string,SurfacePoint|null>(),horizons=new Map<number,{y:number;point:SurfacePoint}>(),points:SurfacePoint[]=[];
 const cast=(x:number,y:number)=>{const key=`${x}:${y}`;if(rays.has(key))return rays.get(key)!;const point=cameraSurfaceRay(camera,x,y,worldSize,sample);rays.set(key,point);return point;};
 for(const [x,y]of[[-1,-1],[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1]]){
  let hit=cast(x,y);
  // Sky corners share one horizon per screen column. Reusing the bottom ray
  // and the horizon avoids repeatedly marching the same empty sky to far clip.
  if(!hit&&y>-1&&!truncated){const known=horizons.get(x);
   if(known&&y>=known.y)hit=known.point;
   else{const bottom=cast(x,-1);if(bottom){let lo=-1,hi=y;hit=bottom;
    for(let b=0;b<MINIMAP_RULES.horizonBisections&&!truncated;b++){const mid=(lo+hi)*.5,next=cast(x,mid);if(next){lo=mid;hit=next;}else hi=mid;}
    horizons.set(x,{y:lo,point:hit});
   }}
  }
  if(hit&&!points.some(p=>Math.hypot(p.x-hit!.x,p.z-hit!.z)<.1))points.push(hit);
 }
 return{points,queries,truncated};
}
