import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import type {Building} from '../game/types';
import {navalState,portRecord} from '../game/navalPorts';
/** The parts of a harbour as plain timber and stone, so that a port is seen to grow. One mesh for each dock, rebuilt only when a part is added. */
const WOOD=0x7a5a3a,DARK=0x4a3524,STONE=0x8d8a80,PALE=0xa8a496,ROOF=0x6f5a3c;
function box(w:number,h:number,d:number,x:number,y:number,z:number,color:number,rz=0){const g=new THREE.BoxGeometry(w,h,d).toNonIndexed();if(rz)g.rotateZ(rz);g.translate(x,y,z);g.deleteAttribute('uv');const c=new THREE.Color(color),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3){a[i]=c.r;a[i+1]=c.g;a[i+2]=c.b;}g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
/** The way out to open water from here. */
export function seaward(g:Game,b:{x:number;z:number}):number{let best=0,score=-1;for(let i=0;i<24;i++){const a=i*Math.PI/12;let n=0;for(let r=4;r<=36;r+=4){const x=b.x+Math.sin(a)*r,z=b.z+Math.cos(a)*r,d=g.waterAt(x,z)-g.height(x,z);if(d>.1)n+=Math.min(2,d);else if(r>10)break;}if(n>score){score=n;best=a;}}return best;}
/** Local space: +z runs out to sea, y=0 is the water. */
export function harbourGeometry(works:Partial<Record<string,{n?:number}>>,shoreY:number):THREE.BufferGeometry|null{
 const p:THREE.BufferGeometry[]=[],deck=.75,long=works.deepQuay?27:17,stone=!!works.deepQuay;
 if(works.jetty){p.push(box(stone?4.2:2.4,stone?.9:.16,long,0,stone?deck-.45:deck,long/2+2,stone?PALE:WOOD));for(let z=4;z<long+2;z+=3.2)for(const x of stone?[-2.15,2.15]:[-1.1,1.1])p.push(box(.2,2.6,.2,x,deck-1.1,z,DARK));}
 const n=works.berths?.n??(works.berths?1:0);for(let i=0;i<Math.min(6,n);i++){const side=i%2?1:-1,z=7+Math.floor(i/2)*6.2;p.push(box(7,.14,1.5,side*4.6,deck,z,WOOD));for(const x of [2.6,5,7.6])p.push(box(.18,2.4,.18,side*x,deck-1,z,DARK));}
 if(works.crane){const z=long-2;p.push(box(1.5,.35,1.5,0,deck+.25,z,DARK),box(.32,4.4,.32,0,deck+2.4,z,WOOD),box(4.6,.24,.24,1.5,deck+4.7,z,WOOD,.35),box(.05,2.6,.05,3.4,deck+4.2,z,DARK),box(.7,.6,.7,3.4,deck+2.7,z,0x9a7440));}
 if(works.warehouse){const y=Math.max(deck,shoreY)+.1,x=-5.4;p.push(box(5.2,2.6,6.4,x,y+1.3,-2.4,WOOD),box(3.3,.18,7,x-1.45,y+3.2,-2.4,ROOF,.5),box(3.3,.18,7,x+1.45,y+3.2,-2.4,ROOF,-.5),box(.1,1.8,1.7,x+2.65,y+.9,-2.4,DARK));}
 if(works.breakwater)for(let i=0;i<13;i++){const t=i/12,a=-.95+t*1.35,r=long+9,x=Math.sin(a)*r,z=Math.cos(a)*r*.92+2;p.push(box(3.1,1.9+((i*7)%3)*.22,2.7,x,.1,z,i%2?STONE:PALE,((i*5)%4-1.5)*.05));}
 if(works.lighthouse){const a=-.95,r=long+9;p.push(box(2.2,6.4,2.2,Math.sin(a)*r,3.6,Math.cos(a)*r*.92+2,PALE),box(2.7,.3,2.7,Math.sin(a)*r,6.9,Math.cos(a)*r*.92+2,STONE),box(1,.9,1,Math.sin(a)*r,7.5,Math.cos(a)*r*.92+2,0xffb04a));}
 if(works.slipway){for(const x of [5,7.4])p.push(box(.3,.25,9,x,.35,2,DARK));for(let z=-1.5;z<6;z+=1.6)p.push(box(3.2,.14,.3,6.2,.5,z,WOOD));}
 if(works.drydock)for(const x of [10.5,15.5])p.push(box(.8,1.6,11,x,.4,4,STONE));
 if(works.navalStores)p.push(box(3.4,2.2,3.6,6.8,Math.max(deck,shoreY)+1.1,-5,STONE),box(3.8,.3,4,6.8,Math.max(deck,shoreY)+2.35,-5,ROOF));
 if(!p.length)return null;const m=mergeGeometries(p);for(const q of p)q.dispose();m?.computeVertexNormals();return m;
}
export class HarbourParts{
 private root=new THREE.Group();private mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0});private live=new Map<number,{key:string;mesh:THREE.Mesh}>();private at=-1;private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;this.root.name='harbour-parts';scene.add(this.root);}
 sync(g:Game,shadows=false){
  const now=Math.floor((globalThis.performance?.now?.()??0)/500);if(now===this.at)return;this.at=now;const seen=new Set<number>();
  if(navalState(g)?.ports.length)for(const b of g.state.buildings){if(b.type!=='dock'||b.hp<=0||b.team!==0&&!g.exploredAt(b.x,b.z))continue;const w=portRecord(g,b.id)?.works;if(!w)continue;seen.add(b.id);
   const key=Object.entries(w).filter(([k])=>k!=='dredge').map(([k,v])=>k+(v?.n??'')).join()+`@${b.x},${b.z}`;let row=this.live.get(b.id);
   if(row?.key!==key){if(row){this.root.remove(row.mesh);row.mesh.geometry.dispose();this.live.delete(b.id);}const geo=harbourGeometry(w,this.shore(g,b));if(!geo)continue;const mesh=new THREE.Mesh(geo,this.mat);mesh.rotation.y=seaward(g,b);this.root.add(mesh);this.live.set(b.id,row={key,mesh});}
   row!.mesh.position.set(b.x,g.waterAt(b.x+Math.sin(row!.mesh.rotation.y)*14,b.z+Math.cos(row!.mesh.rotation.y)*14),b.z);row!.mesh.castShadow=row!.mesh.receiveShadow=shadows;}
  for(const [id,row] of this.live)if(!seen.has(id)){this.root.remove(row.mesh);row.mesh.geometry.dispose();this.live.delete(id);}
 }
 private shore(g:Game,b:Building){return Math.max(0,g.height(b.x,b.z)-g.waterAt(b.x,b.z));}
 dispose(){for(const r of this.live.values())r.mesh.geometry.dispose();this.live.clear();this.mat.dispose();this.scene.remove(this.root);}
}
