import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import type {GraphicsQuality} from '../game/graphics';
import {VillageActivityRead,admitVillageActivity,VILLAGE_ACTIVITY_CAPS} from './villageActivity';

/** A single batched, non-pickable ground layer. Halls have a modest front
 * threshold marker; real advancing work has a progress strip or two teal
 * strokes. No scene objects are spawned per resident or project. */
const MAX_VERTS=VILLAGE_ACTIVITY_CAPS.high*24;
export class VillageActivityLayer{
 private reader=new VillageActivityRead();
 private positions=new Float32Array(MAX_VERTS*3);
 private colors=new Float32Array(MAX_VERTS*3);
 private mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>;
 private color=new THREE.Color();
 constructor(scene:THREE.Scene){
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color',new THREE.BufferAttribute(this.colors,3).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0,0);
  this.mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.88,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
  this.mesh.name='Village occupation and real work';this.mesh.renderOrder=5;this.mesh.frustumCulled=false;this.mesh.visible=false;this.mesh.raycast=()=>{};
  scene.add(this.mesh);
 }
 sync(g:Game,cam:{x:number;z:number},quality:GraphicsQuality,admit:(b:Building)=>boolean){
  const list=admitVillageActivity(this.reader.read(g),quality,cam.x,cam.z,b=>admit(b)&&Math.hypot(b.x-cam.x,b.z-cam.z)<280);
  let n=0;
  const strip=(x0:number,x1:number,z:number,width:number,color:number)=>{
   if(x1<=x0||n+6>MAX_VERTS)return;
   const a=z-width/2,b=z+width/2;
   this.color.setHex(color);
   const point=(x:number,z:number)=>{const j=n++*3;this.positions[j]=x;this.positions[j+1]=g.height(x,z)+.18;this.positions[j+2]=z;this.colors[j]=this.color.r;this.colors[j+1]=this.color.g;this.colors[j+2]=this.color.b;};
   point(x0,a);point(x1,a);point(x1,b);point(x0,a);point(x1,b);point(x0,b);
  };
  for(const {building:b,kind,progress} of list){
   const half=Math.min(4.5,Math.max(1.5,b.w*.3)),x=b.x-half,end=b.x+half,z=b.z+b.d*.5+.9;
   if(kind==='occupied'){
    strip(x,end,z,.42,0x403221);strip(x+.18,end-.18,z,.24,0xffd88a);
   }else if(kind==='empty'){
    strip(x,x+half*.4,z,.36,0x96958c);strip(end-half*.4,end,z,.36,0x96958c);
   }else if(kind==='settling'){
    for(let i=0;i<3;i++){const start=x+i*(2*half/3);strip(start,start+half*.43,z,.34,0xe8b366);}
   }else if(kind==='building'||kind==='construction'){
    strip(x,end,z,.46,0x625446);strip(x,x+(end-x)*progress,z,.32,0xf1bb69);
   }else{
    // Two equally spaced strokes denote actually advancing production, not
    // a job queue or an unused workplace. Existing chimney/craft art remains.
    strip(x,b.x-.25,z+.6,.27,0x7ed4ba);strip(b.x+.25,end,z+.6,.27,0x7ed4ba);
   }
  }
  const geo=this.mesh.geometry;geo.setDrawRange(0,n);this.mesh.visible=n>0;
  if(n){for(const key of ['position','color']){const attr=geo.getAttribute(key) as THREE.BufferAttribute;attr.clearUpdateRanges();attr.addUpdateRange(0,n*3);attr.needsUpdate=true;}}
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
