import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Pile} from '../game/arms/piles';
/** Jars of arrows and kegs of powder standing behind a line: as many as are left. */
const paint=(g:THREE.BufferGeometry,hex:number)=>{const n=g.index?g.toNonIndexed():g,c=new THREE.Color(hex),a=new Float32Array(n.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(a,3));n.deleteAttribute('uv');return n;};
function jar(){
 const v=(x:number,y:number)=>new THREE.Vector2(x,y),out=[paint(new THREE.LatheGeometry([v(0,0),v(.13,0),v(.24,.2),v(.25,.38),v(.17,.56),v(.19,.62),v(.15,.62),v(.13,.5),v(0,.46)],9),0xa8653c)];
 for(let i=0;i<9;i++){const a=i*2.4,r=i?.05+i*.008:0,lean=.12+i*.012,shaft=new THREE.CylinderGeometry(.011,.011,.62,3);shaft.translate(0,.31,0);const fl=new THREE.BoxGeometry(.055,.13,.012);fl.translate(0,.55,0);const f2=new THREE.BoxGeometry(.012,.13,.055);f2.translate(0,.55,0);
  for(const [g,c] of [[shaft,0xc9a56b],[fl,0xe6ddca],[f2,0xb8a88c]] as const){g.rotateZ(-Math.cos(a)*lean);g.rotateX(Math.sin(a)*lean);g.translate(Math.cos(a)*r,.42,Math.sin(a)*r);out.push(paint(g,c));}}
 return mergeGeometries(out)!;
}
function keg(){const v=(x:number,y:number)=>new THREE.Vector2(x,y),out=[paint(new THREE.LatheGeometry([v(0,0),v(.19,0),v(.25,.3),v(.19,.6),v(0,.58)],10),0x7a5434)];for(const y of [.1,.5]){const h=new THREE.CylinderGeometry(.225,.225,.05,10,1,true);h.translate(0,y,0);out.push(paint(h,0x3b3a3c));}return mergeGeometries(out)!;}
export class JarLayer{
 private jars:THREE.InstancedMesh;private kegs:THREE.InstancedMesh;private m=new THREE.Matrix4();
 constructor(scene:THREE.Scene){const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}),mk=(g:THREE.BufferGeometry,name:string)=>{const m=new THREE.InstancedMesh(g,mat,192);m.name=name;m.count=0;m.visible=false;m.frustumCulled=false;m.castShadow=m.receiveShadow=true;m.raycast=()=>{};scene.add(m);return m;};this.jars=mk(jar(),'arrow-jars');this.kegs=mk(keg(),'powder-kegs');}
 sync(piles:readonly Pile[],height:(x:number,z:number)=>number,seen:(p:Pile)=>boolean){
  if(!piles.length&&!this.jars.count&&!this.kegs.count)return;let a=0,b=0;
  for(const p of piles){if(p.cart||!seen(p))continue;const n=Math.min(8,Math.ceil(p.arrows/24)),k=Math.min(6,Math.ceil(p.shots/36));
   for(let i=0;i<n+k;i++){const mesh=i<n?this.jars:this.kegs,at=i<n?a:b;if(at>=192)break;const x=p.x+(i%4-1.5)*.62+Math.sin(i*7+p.x)*.08,z=p.z+Math.floor(i/4)*.64;this.m.makeRotationY(i*1.7+p.z);this.m.setPosition(x,height(x,z),z);mesh.setMatrixAt(at,this.m);if(i<n)a++;else b++;}}
  for(const [mesh,n] of [[this.jars,a],[this.kegs,b]] as const){mesh.count=n;mesh.visible=n>0;if(n)mesh.instanceMatrix.needsUpdate=true;}
 }
 dispose(){for(const m of [this.jars,this.kegs]){m.removeFromParent();m.geometry.dispose();m.dispose();}(this.jars.material as THREE.Material).dispose();}
}
