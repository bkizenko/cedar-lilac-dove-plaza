import {raisedBy} from '../game/raisedBy';
import * as THREE from 'three';
import {BUILDINGS,TEAM_STYLE} from '../game/constants';
/** Soft contact shadows where walls meet the ground (painterly look). One low-resolution coverage map of building footprints, read by the
 * terrain shader as extra ambient occlusion, so the shadow hugs the real terrain on slopes and never adds geometry or draw calls.
 * Render-only: it never touches heights, footprints or collision. Hearths, fields, pens, fences and other ground work are skipped. */
export const CONTACT_RULES={metresPerTexel:1,fadeMetres:1.5,strength:.62} as const;
const SKIP=new Set(['farm','pen','dock','bridge','grove','cairn','cornerstone','palisade','gate','stonewall','trench','moat','hearth','threshingFloor','trainingGround','lumber','quarry']);
export type ContactBuilding={id?:number;type:string;x:number;z:number;w:number;d:number;hp:number;build:number;team:number};
export class ContactShadowMap{
 readonly texture:THREE.DataTexture;readonly res:number;readonly size:number;private data:Uint8Array;private key=NaN;
 constructor(size:number){
  this.size=size;this.res=Math.max(16,Math.min(2048,Math.ceil(size/CONTACT_RULES.metresPerTexel)));
  this.data=new Uint8Array(this.res*this.res);
  this.texture=new THREE.DataTexture(this.data,this.res,this.res,THREE.RedFormat,THREE.UnsignedByteType);
  this.texture.minFilter=this.texture.magFilter=THREE.LinearFilter;this.texture.generateMipmaps=false;this.texture.needsUpdate=true;
 }
 /** Cheap order-independent signature of everything that changes the map. */
 static signature(list:readonly ContactBuilding[]){let h=0;for(const b of list){if(b.hp<=0||b.build<.15||SKIP.has(b.type))continue;h=(h*31+Math.round(b.x*4)*7+Math.round(b.z*4)*13+Math.round(b.w*4)*3+Math.round(b.d*4)*5+b.team+1)%1000000007;}return h;}
 /** Re-rasterise only when the building set moved. Returns true when the texture changed. */
 update(list:readonly ContactBuilding[]){
  const key=ContactShadowMap.signature(list);if(key===this.key)return false;this.key=key;
  const {res,size,data}=this,texel=size/res,fade=CONTACT_RULES.fadeMetres;data.fill(0);
  for(const b of list){
   if(b.hp<=0||b.build<.15||SKIP.has(b.type))continue;
   const st=TEAM_STYLE[raisedBy(b)]||TEAM_STYLE[0],warehouse=b.type==='warehouse';
   // Warehouses are multiple independently roofed bays, not a solid rectangular slab.
   // Only shade under each module, with short falloff, to avoid a huge dark halo
   // enveloping the gaps and paths when a storehouse is expanded.
   const nx=warehouse?Math.min(3,Math.max(1,Math.ceil(b.w/BUILDINGS.warehouse.w-1e-6))):1,nz=warehouse?Math.min(3,Math.max(1,Math.ceil(b.d/BUILDINGS.warehouse.d-1e-6))):1;
   const mw=b.w/nx,md=b.d/nz,localFade=warehouse?.9:b.type==='hut'?1.1:fade;
   for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
    const bx=b.x-b.w/2+mw*(ix+.5),bz=b.z-b.d/2+md*(iz+.5);
    const hut=b.type==='hut',hx=mw*.5*(warehouse?.72:hut?.7:st.sx*.86),hz=md*.5*(warehouse?.64:hut?.7:st.sz*.86),/* a hut is round, and no house has a shadow with sharp corners */round=hut?Math.min(hx,hz):Math.min(hx,hz)*.35,co=warehouse?1:Math.cos(st.yaw),si=warehouse?0:Math.sin(st.yaw),reach=Math.hypot(hx,hz)+localFade;
    const i0=Math.max(0,Math.floor((bx-reach+size/2)/texel)),i1=Math.min(res-1,Math.ceil((bx+reach+size/2)/texel)),j0=Math.max(0,Math.floor((bz-reach+size/2)/texel)),j1=Math.min(res-1,Math.ceil((bz+reach+size/2)/texel));
    for(let j=j0;j<=j1;j++){const z=(j+.5)*texel-size/2-bz;for(let i=i0;i<=i1;i++){const x=(i+.5)*texel-size/2-bx,lx=co*x-si*z,lz=si*x+co*z;
     const qx=Math.abs(lx)-hx+round,qz=Math.abs(lz)-hz+round,sd=Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-round;
     const t=Math.max(0,Math.min(1,1-sd/localFade)),v=t*t*(3-2*t),o=j*res+i,q=Math.round(v*255);if(q>data[o])data[o]=q;}
    }
   }
  }
  this.texture.needsUpdate=true;return true;
 }
 dispose(){this.texture.dispose();}
}
