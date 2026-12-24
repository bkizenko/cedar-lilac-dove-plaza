/** Planes, rockets and tanks as plain solid shapes (a few boxes and cones, no new art). Nothing is built until the first one exists, and everything is drawn in at most four calls. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {flightAt} from '../game/eras/flights';
const MAX=96;
const box=(w:number,h:number,d:number,x=0,y=0,z=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.translate(x,y,z);return g.toNonIndexed();};
function join(parts:THREE.BufferGeometry[]):THREE.BufferGeometry{
 const out=new THREE.BufferGeometry();for(const k of ['position','normal'] as const){const n=parts.reduce((s,p)=>s+p.getAttribute(k).array.length,0),a=new Float32Array(n);let i=0;for(const p of parts){a.set(p.getAttribute(k).array as Float32Array,i);i+=p.getAttribute(k).array.length;}out.setAttribute(k,new THREE.BufferAttribute(a,3));}
 for(const p of parts)p.dispose();return out;
}
const nose=(r:number,h:number,z:number)=>{const g=new THREE.ConeGeometry(r,h,8);g.rotateX(Math.PI/2);g.translate(0,0,z);return g.toNonIndexed();};
export const engineShapes={
 plane:()=>join([box(.8,.8,5.4),nose(.42,1,3.2),box(8,.16,1.3,0,.1,.7),box(2.8,.12,.8,0,.2,-2.4),box(.12,1.1,.9,0,.7,-2.4)]),
 rocket:()=>join([box(1,1,6),nose(.62,1.6,3.8),box(2.4,.1,1,0,0,-2.6),box(.1,2.4,1,0,0,-2.6)]),
 tank:()=>join([box(2.2,.8,3.6,0,.75,0),box(.5,.7,3.9,-1.15,.4,0),box(.5,.7,3.9,1.15,.4,0),box(1.4,.6,1.5,0,1.45,-.2),box(.18,.18,2.4,0,1.5,1.6)]),
};
const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),c=new THREE.Color();
export class EngineLayer{
 private meshes:Partial<Record<keyof typeof engineShapes,THREE.InstancedMesh>>={};
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private mesh(k:keyof typeof engineShapes){let i=this.meshes[k];if(!i){i=new THREE.InstancedMesh(engineShapes[k](),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.7,metalness:.25}),MAX);i.frustumCulled=false;i.castShadow=true;i.count=0;this.scene.add(i);this.meshes[k]=i;}return i;}
 private put(k:keyof typeof engineShapes,n:number,x:number,y:number,z:number,yaw:number,pitch:number,color:string){if(n>=MAX)return;const i=this.mesh(k);m.compose(p.set(x,y,z),q.setFromEuler(e.set(pitch,yaw,0,'YXZ')),one);i.setMatrixAt(n,m);i.setColorAt(n,c.set(color));i.count=n+1;}
 sync(game:Game,seen:(x:number,z:number)=>boolean){
  for(const i of Object.values(this.meshes))i!.count=0;let planes=0,rockets=0,tanks=0;const now=game.state.time;
  for(const f of game.state.future?.flights??[]){const at=flightAt(f,now);if(f.team!==0&&!seen(at.x,at.z))continue;const s=at.home?-1:1,yaw=Math.atan2((f.tx-f.x)*s,(f.tz-f.z)*s),k=Math.max(0,Math.min(1,(now-f.at)/Math.max(.01,f.hit-f.at))),ground=game.height(at.x,at.z),color=game.tribe(f.team)?.color??'#888888';
   if(f.kind==='rocket')this.put('rocket',rockets++,at.x,ground+4+90*Math.sin(Math.PI*k),at.z,yaw,-Math.atan(1.2*Math.cos(Math.PI*k)),color);
   else for(let i=0;i<Math.min(6,f.n);i++){const side=(i%2?1:-1)*Math.ceil(i/2)*7,back=Math.ceil(i/2)*6;this.put('plane',planes++,at.x+Math.cos(yaw)*side-Math.sin(yaw)*back,ground+26,at.z-Math.sin(yaw)*side-Math.cos(yaw)*back,yaw,0,color);}}
  for(const u of game.state.units)if(u.type==='tank'&&u.hp>0&&(u.team===0||seen(u.x,u.z)))this.put('tank',tanks++,u.x,game.height(u.x,u.z),u.z,u.facing??0,0,game.tribe(u.team)?.color??'#6a6a52');
  for(const i of Object.values(this.meshes)){i!.instanceMatrix.needsUpdate=true;if(i!.instanceColor)i!.instanceColor.needsUpdate=true;}
 }
 dispose(){for(const i of Object.values(this.meshes)){this.scene.remove(i!);i!.geometry.dispose();(i!.material as THREE.Material).dispose();}this.meshes={};}
}
/** Is there anything of the kind to draw? */
export const enginesAbout=(g:Game)=>!!g.state.future?.flights.length||g.state.ladderG===1&&g.state.units.some(u=>u.type==='tank'&&u.hp>0);
