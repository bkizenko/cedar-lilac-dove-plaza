import {drainSteps,type Steps} from '@/game/steps';
import * as THREE from 'three';
/** Baked terrain light field for the painterly map look. One RGBA8 texture covers the whole map:
 *  R = ambient occlusion (valleys, gullies, river cuts)   G = sun visibility (soft hill horizon shadow, re-baked in slices as the sun moves)
 *  B = distance to water / 16 m (shore wetness, foam hints)   A = convexity (ridge and bank highlights, 0.5 neutral).
 * Pure CPU over the existing heightfield: it never changes a height, a collision or a save. */
export const TERRAIN_LIGHT_RULES={maxResolution:512,metresPerTexel:3,waterDistanceMetres:16,sliceRows:40,resunAngleRadians:.02,
 aoRadiiMetres:[5,14,34],sunMarchMetres:[3,6,10,16,24,36,52,75,105,150,210],ringDirections:8} as const;
export type LightmapGround={size:number;height:(x:number,z:number)=>number;waterAt:(x:number,z:number)=>number};
const clamp01=(v:number)=>v<0?0:v>1?1:v;
const smooth=(a:number,b:number,x:number)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};
/** Pure: fraction of the sun left after the horizon of a height grid. dir is horizontal unit (toward the sun) and tanElev the sun slope. */
export function horizonVisibility(sample:(x:number,z:number)=>number,x:number,z:number,dirX:number,dirZ:number,tanElev:number,marches:readonly number[]=TERRAIN_LIGHT_RULES.sunMarchMetres){
 const h0=sample(x,z)+.9;let occl=0;
 for(const d of marches){const rise=sample(x+dirX*d,z+dirZ*d)-(h0+d*tanElev);if(rise>0){const o=rise/(d*.22+2.5);if(o>occl)occl=o;}}
 return 1-smooth(0,1.1,occl);
}
export class TerrainLightmap{
 readonly texture:THREE.DataTexture;readonly res:number;readonly size:number;
 private data:Uint8Array;private heights:Float32Array;private ground:LightmapGround;private sunKey='';private sunDir=new THREE.Vector3();/** next texel of the running bake */private nextRow=0;private baking=false;private dirX=0;private dirZ=0;private tanElev=1;
 constructor(ground:LightmapGround,deferred=false){
  this.ground=ground;this.size=ground.size;this.res=Math.max(32,Math.min(TERRAIN_LIGHT_RULES.maxResolution,Math.ceil(ground.size/TERRAIN_LIGHT_RULES.metresPerTexel)));
  const n=this.res;this.data=new Uint8Array(n*n*4);this.heights=new Float32Array(n*n);
  for(let i=0;i<n*n;i++){this.data[i*4]=255;this.data[i*4+1]=255;this.data[i*4+2]=255;this.data[i*4+3]=128;}
  this.texture=new THREE.DataTexture(this.data,n,n,THREE.RGBAFormat,THREE.UnsignedByteType);
  this.texture.minFilter=this.texture.magFilter=THREE.LinearFilter;this.texture.generateMipmaps=false;this.texture.wrapS=this.texture.wrapT=THREE.ClampToEdgeWrapping;this.texture.needsUpdate=true;
 if(!deferred)this.bakeStatic();
 }
 /** Build with the bake in slices (yields a 0..1 fraction per few rows); the same lightmap the constructor makes. */
 static *build(ground:LightmapGround):Steps<TerrainLightmap>{const l=new TerrainLightmap(ground,true);yield* l.bakeStaticSteps();return l;}
 private cellX(i:number){return (i+.5)/this.res*this.size-this.size/2;}
 /** Bilinear read of the sampled height grid (metres). */
 private h(x:number,z:number){
  const n=this.res,gx=Math.max(0,Math.min(n-1.001,(x/this.size+.5)*n-.5)),gz=Math.max(0,Math.min(n-1.001,(z/this.size+.5)*n-.5)),ix=Math.floor(gx),iz=Math.floor(gz),fx=gx-ix,fz=gz-iz,H=this.heights;
  return (H[iz*n+ix]*(1-fx)+H[iz*n+ix+1]*fx)*(1-fz)+(H[(iz+1)*n+ix]*(1-fx)+H[(iz+1)*n+ix+1]*fx)*fz;
 }
 /** Static channels: AO, convexity, water distance. */
 bakeStatic(){drainSteps(this.bakeStaticSteps());}
 *bakeStaticSteps():Steps<void>{
  const n=this.res,{ground}=this,D=this.data,H=this.heights,texel=this.size/n,water=new Uint8Array(n*n);
  for(let j=0;j<n;j++){if((j&7)===7)yield .3*j/n;const z=this.cellX(j);for(let i=0;i<n;i++){const x=this.cellX(i),h=ground.height(x,z);H[j*n+i]=h;if(h<ground.waterAt(x,z)-.03)water[j*n+i]=1;}}
  // Chamfer distance to the nearest water cell, in metres (clamped to 16).
  const far=TERRAIN_LIGHT_RULES.waterDistanceMetres,dist=new Float32Array(n*n);
  for(let k=0;k<n*n;k++)dist[k]=water[k]?0:far;
  const a=texel,b=texel*1.4142;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i;let d=dist[k];
   if(i>0)d=Math.min(d,dist[k-1]+a);if(j>0){d=Math.min(d,dist[k-n]+a);if(i>0)d=Math.min(d,dist[k-n-1]+b);if(i<n-1)d=Math.min(d,dist[k-n+1]+b);}dist[k]=d;}
  for(let j=n-1;j>=0;j--)for(let i=n-1;i>=0;i--){const k=j*n+i;let d=dist[k];
   if(i<n-1)d=Math.min(d,dist[k+1]+a);if(j<n-1){d=Math.min(d,dist[k+n]+a);if(i<n-1)d=Math.min(d,dist[k+n+1]+b);if(i>0)d=Math.min(d,dist[k+n-1]+b);}dist[k]=d;}
  const radii=TERRAIN_LIGHT_RULES.aoRadiiMetres,dirs=TERRAIN_LIGHT_RULES.ringDirections,ring:number[][]=[];
  for(let d=0;d<dirs;d++){const a0=d/dirs*Math.PI*2+.3;ring.push([Math.cos(a0),Math.sin(a0)]);}
  yield .3;
  for(let j=0;j<n;j++){if((j&7)===7)yield .4+.6*j/n;const z=this.cellX(j);for(let i=0;i<n;i++){
   const x=this.cellX(i),h0=H[j*n+i];let occl=0,convex=0,wsum=0;
   for(let r=0;r<radii.length;r++){const R=radii[r];let up=0,down=0;
    for(const [cx,cz] of ring){const dh=this.h(x+cx*R,z+cz*R)-h0;if(dh>0)up+=Math.min(1.6,dh/R);else down+=Math.min(1.6,-dh/R);}
    const w=1/(1+r*.6);occl+=w*up/dirs;convex+=w*down/dirs;wsum+=w;}
   occl/=wsum;convex/=wsum;
   const o=((j*n+i)*4);
   D[o]=Math.round(255*(1-clamp01(occl*1.35)*.72));
   D[o+2]=Math.round(255*clamp01(dist[j*n+i]/far));
   D[o+3]=Math.round(255*clamp01(.5+(convex-occl)*.9));
  }}
  this.texture.needsUpdate=true;
 }
 /** Call with the world-space direction TOWARD the sun (any length). Starts an incremental re-bake when it moved enough. */
 setSun(dir:THREE.Vector3){
  const d=dir.clone().normalize(),moved=d.angleTo(this.sunDir)>TERRAIN_LIGHT_RULES.resunAngleRadians;
  if(!moved&&this.sunKey)return;
  this.sunDir.copy(d);this.sunKey='set';
  const horiz=Math.hypot(d.x,d.z)||1e-4;this.dirX=d.x/horiz;this.dirZ=d.z/horiz;this.tanElev=Math.max(.02,d.y/horiz);
  this.nextRow=0;this.baking=true;
 }
 private known:Uint32Array|null=null;private isKnown:Uint8Array|null=null;
 /** Only texels with a set mark (res x res) get the moving sun from now on: nobody sees hill shadows under the mist. New ones get today's sun at once. Null: the whole map. */
 setKnown(mask:Uint8Array|null){
  if(!mask){this.known=this.isKnown=null;return;}
  const old=this.isKnown,texels:number[]=[];let fresh=false;
  for(let k=0;k<mask.length;k++)if(mask[k]){texels.push(k);if(!old?.[k]){fresh=true;if(this.sunKey)this.shade(k);}}
  this.isKnown=mask;this.known=Uint32Array.from(texels);if(this.nextRow)this.nextRow=0;if(fresh)this.texture.needsUpdate=true;
 }
 private readonly sample=(x:number,z:number)=>this.h(x,z);
 private shade(k:number){const i=k%this.res;this.data[k*4+1]=Math.round(255*horizonVisibility(this.sample,this.cellX(i),this.cellX((k-i)/this.res),this.dirX,this.dirZ,this.tanElev));}
 /** Bake a slice of sun visibility, as many calls to the end as `rows` rows of the whole map would take; returns true while more remain. The finished light is sent once. */
 step(rows:number=TERRAIN_LIGHT_RULES.sliceRows){
  if(!this.baking)return false;
  const all=this.known?this.known.length:this.res*this.res,end=Math.min(all,this.nextRow+Math.ceil(all*Math.min(1,rows/this.res)));
  for(let k=this.nextRow;k<end;k++)this.shade(this.known?this.known[k]:k);
  this.nextRow=end;
  if(end>=all){this.baking=false;this.texture.needsUpdate=true;return false;}
  return true;
 }
 bakeSunNow(dir:THREE.Vector3){this.sunKey='';this.setSun(dir);while(this.step(this.res));}
 dispose(){this.texture.dispose();}
}
