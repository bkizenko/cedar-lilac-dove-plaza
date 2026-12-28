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
 tank:()=>tankShape(0),tank2:()=>tankShape(1),tank3:()=>tankShape(2),
};
type Shade=[THREE.BufferGeometry,number,number,number];
/** Parts with a stuff of their own under the colour of the people: steel, rubber, light. */
function shaded(parts:Shade[]):THREE.BufferGeometry{
 const counts=parts.map(p=>p[0].getAttribute('position').count),g=join(parts.map(p=>p[0])),a=new Float32Array(counts.reduce((n,c)=>n+c,0)*3);let i=0;parts.forEach(([,r,gr,b],k)=>{for(let v=0;v<counts[k];v++){a[i++]=r;a[i++]=gr;a[i++]=b;}});g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;
}
const bar=(r0:number,r1:number,l:number,x:number,y:number,z:number,along:'x'|'y'|'z',n=12)=>{const g=new THREE.CylinderGeometry(r1,r0,l,n);if(along==='x')g.rotateZ(Math.PI/2);else if(along==='z')g.rotateX(Math.PI/2);g.translate(x,y,z);return g.toNonIndexed();};
/** A slab whose top is smaller than its foot: sloped armour. */
const slope=(w:number,h:number,d:number,x:number,y:number,z:number,tw:number,front:number,back:number)=>{const g=new THREE.BoxGeometry(w,h,d),q=g.getAttribute('position');for(let i=0;i<q.count;i++)if(q.getY(i)>0){q.setX(i,q.getX(i)*tw);q.setZ(i,q.getZ(i)>0?q.getZ(i)-front:q.getZ(i)+back);}const o=g.toNonIndexed();o.computeVertexNormals();o.translate(x,y,z);return o;};
/** 0: riveted, high and slow; 1: low and sloped; 2: no tracks, borne on light. */
function tankShape(kind:0|1|2):THREE.BufferGeometry{
 const D:[number,number,number]=[.26,.25,.24],S:[number,number,number]=[.55,.56,.58],B:[number,number,number]=[1,1,1],L:[number,number,number]=[1.6,2.6,3],P:Shade[]=[];const add=(g:THREE.BufferGeometry,c:[number,number,number])=>P.push([g,...c]);
 if(kind<2){const len=kind?4.4:4,wheels=kind?6:7,r=kind?.33:.24;for(const x of [-1.15,1.15]){
   add(slope(.52,.42,len*.94,x,.82,0,1,-.1,-.1),D);add(box(.52,.1,len*.72,x,.06,0),D);for(const z of [-1,1])add(bar(.36,.36,.52,x,.44,z*len*.43,'x',14),D);
   for(let i=0;i<wheels;i++)add(bar(r,r,.56,x,.1+r,(i-(wheels-1)/2)*len*.72/wheels*1.05,'x',12),S);for(let i=0;i<14;i++)add(box(.56,.05,.1,x,1.05,(i-6.5)*len*.066),D);add(box(.62,.05,len*.96,x,1.1,0),B);}}
 else{add(slope(2.7,.35,4.6,0,.55,0,.86,.3,.1),S);for(const x of [-1,1])for(const z of [-1.4,0,1.4])add(bar(.34,.42,.14,x,.34,z,'y',14),L);add(box(.06,.05,3.9,-1.34,.62,0),L);add(box(.06,.05,3.9,1.34,.62,0),L);}
 if(kind===0){add(box(1.8,.75,3.5,0,.95,0),B);add(slope(1.8,.5,1.7,0,1.55,.1,.92,.1,.1),B);for(let i=0;i<7;i++)for(const x of [-.91,.91])add(box(.04,.05,.05,x,1.22,(i-3)*.5),S);
  add(bar(.72,.66,.6,0,2.05,.05,'y',14),B);add(bar(.3,.28,.18,.1,2.44,-.1,'y',10),S);add(bar(.11,.09,1.7,0,2.05,1.45,'z',10),S);add(bar(.05,.05,.7,-.55,1.6,1.15,'z',8),D);add(box(.5,.3,.5,0,1.1,-1.9),S);for(const x of [-.5,.5])add(bar(.09,.09,1.1,x,1.38,-1.5,'z',8),D);}
 else if(kind===1){add(slope(2.0,.62,4.5,0,.95,0,.94,1.25,.25),B);add(slope(2.1,.58,2.5,0,1.55,-.15,.72,.75,.2),B);add(box(.9,.3,.5,0,1.52,1.05),S);add(bar(.12,.1,3.4,0,1.55,2.7,'z',12),S);add(bar(.17,.17,.5,0,1.55,2.6,'z',12),S);add(bar(.15,.15,.24,0,1.55,4.35,'z',12),D);
  add(bar(.27,.27,.12,.38,1.88,-.35,'y',12),S);add(bar(.045,.045,.9,.38,2.05,.05,'z',8),D);add(box(.24,.2,.24,-.42,1.93,-.1),D);add(box(1.7,.34,.5,0,1.55,-1.55),S);add(bar(.012,.012,1.5,-.7,2.55,-1.1,'y',5),D);for(let i=0;i<5;i++)add(box(1.5,.03,.08,0,1.27,-1.55-i*.13),D);for(const x of [-.75,.75])for(let i=0;i<3;i++)add(bar(.06,.06,.26,x+Math.sign(x)*i*.09,1.72,.35-i*.12,'z',7),D);}
 else{add(slope(2.3,.55,4.3,0,.98,0,.7,1.5,.5),B);add(slope(1.5,.42,2,0,1.42,-.3,.6,.8,.3),B);add(box(.24,.2,2.8,0,1.4,1.75),S);for(const x of [-.17,.17])add(box(.06,.1,2.9,x,1.4,1.8),D);add(box(.1,.06,2.5,0,1.52,1.7),L);add(box(.7,.05,.06,0,1.5,.55),L);for(const x of [-.6,.6])add(box(.4,.03,1.1,x,1.24,-1.2),D);}
 return shaded(P);
}
const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),one=new THREE.Vector3(1,1,1),c=new THREE.Color();
import {burnHere,WRECK_FIRES} from './wreckFires';
/** Field paint: the people's colour, worn down by mud and olive. */
const paints=new Map<string,string>();const paint=(team:string)=>{let p0=paints.get(team);if(!p0)paints.set(team,p0='#'+new THREE.Color(team).lerp(new THREE.Color('#6b6a4c'),.6).getHexString());return p0;};
export class EngineLayer{
 private meshes:Partial<Record<keyof typeof engineShapes,THREE.InstancedMesh>>={};
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private mesh(k:keyof typeof engineShapes){let i=this.meshes[k];if(!i){i=new THREE.InstancedMesh(engineShapes[k](),new THREE.MeshStandardMaterial({color:'#ffffff',roughness:.7,metalness:.25,vertexColors:k.startsWith('tank')}),MAX);i.frustumCulled=false;i.castShadow=true;i.count=0;this.scene.add(i);this.meshes[k]=i;}return i;}
 private put(k:keyof typeof engineShapes,n:number,x:number,y:number,z:number,yaw:number,pitch:number,color:string){if(n>=MAX)return;const i=this.mesh(k);m.compose(p.set(x,y,z),q.setFromEuler(e.set(pitch,yaw,0,'YXZ')),one);i.setMatrixAt(n,m);i.setColorAt(n,c.set(color));i.count=n+1;}
 private alive=new Map<number,{x:number;z:number;facing:number;age:number}>();private hulks:{x:number;z:number;facing:number;age:number;at:number}[]=[];private last:Game|null=null;
 /** A tank that is knocked out stands there black and burning for a while. */
 private lost(g:Game,tanks:[number,number,number]){const now=g.state.time;if(this.last!==g){this.last=g;this.alive.clear();this.hulks=[];}
  if(this.alive.size){const here=new Set<number>();for(const u of g.state.units)if(u.type==='tank'&&u.hp>0)here.add(u.id);for(const [id,w] of this.alive)if(!here.has(id)){this.alive.delete(id);this.hulks.push({...w,at:now});if(this.hulks.length>30)this.hulks.shift();burnHere(g,w.x,g.height(w.x,w.z)+1.1,w.z,WRECK_FIRES.tank,1.1);}}
  this.hulks=this.hulks.filter(w=>now>=w.at&&now-w.at<WRECK_FIRES.tank*1.6);
  for(const w of this.hulks){const k=w.age>=10?2:w.age>=8?1:0;this.put((['tank','tank2','tank3'] as const)[k],tanks[k]++,w.x,g.height(w.x,w.z)-.12,w.z,w.facing,.05,'#2b2825');}
 }
 private puffed=-1;
 /** Something of its own left to draw? */
 get busy(){return this.hulks.length>0||this.alive.size>0;}
 sync(game:Game,seen:(x:number,z:number)=>boolean){
  for(const i of Object.values(this.meshes))i!.count=0;let planes=0,rockets=0;const tanks:[number,number,number]=[0,0,0];const now=game.state.time;
  for(const f of game.state.future?.flights??[]){const at=flightAt(f,now);if(f.team!==0&&!seen(at.x,at.z))continue;const s=at.home?-1:1,yaw=Math.atan2((f.tx-f.x)*s,(f.tz-f.z)*s),k=Math.max(0,Math.min(1,(now-f.at)/Math.max(.01,f.hit-f.at))),ground=game.height(at.x,at.z),color=game.tribe(f.team)?.color??'#888888';
   if(f.kind==='rocket')this.put('rocket',rockets++,at.x,ground+4+90*Math.sin(Math.PI*k),at.z,yaw,-Math.atan(1.2*Math.cos(Math.PI*k)),color);
   else for(let i=0;i<Math.min(6,f.n);i++){const side=(i%2?1:-1)*Math.ceil(i/2)*7,back=Math.ceil(i/2)*6;this.put('plane',planes++,at.x+Math.cos(yaw)*side-Math.sin(yaw)*back,ground+26,at.z-Math.sin(yaw)*side-Math.cos(yaw)*back,yaw,0,color);}}
  // Leaving this world: straight up from the pad, slowly at first.
  for(const v of game.state.future?.voyages??[]){const t=now-v.at;if(v.home||t<0||t>LIFT_SECONDS)continue;const pad=game.state.buildings.find(b=>b.team===v.team&&b.type==='spaceport'&&b.hp>0);if(!pad||v.team!==0&&!seen(pad.x,pad.z))continue;const y=pad.y+5+t*2+t*t*1.6;this.put('rocket',rockets++,pad.x,y,pad.z,0,-Math.PI/2,game.tribe(v.team)?.color??'#888888');if(Math.abs(now-this.puffed)>.25){this.puffed=now;burnHere(game,pad.x,y-4,pad.z,.6,1.6);}}
  this.lost(game,tanks);
  for(const u of game.state.units)if(u.type==='tank'&&u.hp>0&&(u.team===0||seen(u.x,u.z))){this.alive.set(u.id,{x:u.x,z:u.z,facing:u.facing??0,age:game.tribe(u.team)?.age??7});const age=game.tribe(u.team)?.age??7,k=age>=10?2:age>=8?1:0,s=Math.sin(u.facing??0),c=Math.cos(u.facing??0),y=game.height(u.x,u.z);this.put((['tank','tank2','tank3'] as const)[k],tanks[k]++,u.x,y+(k===2?.35+.05*Math.sin(now*2+u.id):0),u.z,u.facing??0,-Math.atan((game.height(u.x+s*1.8,u.z+c*1.8)-game.height(u.x-s*1.8,u.z-c*1.8))/3.6),paint(game.tribe(u.team)?.color??'#6a6a52'));}
  for(const i of Object.values(this.meshes)){i!.instanceMatrix.needsUpdate=true;if(i!.instanceColor)i!.instanceColor.needsUpdate=true;}
 }
 dispose(){for(const i of Object.values(this.meshes)){this.scene.remove(i!);i!.geometry.dispose();(i!.material as THREE.Material).dispose();}this.meshes={};}
}
/** Is there anything of the kind to draw? */
const LIFT_SECONDS=11;
export const enginesAbout=(g:Game)=>!!g.state.future?.flights.length||!!g.state.future?.voyages.some(v=>!v.home&&g.state.time-v.at<LIFT_SECONDS)||g.state.units.some(u=>u.type==='tank'&&u.hp>0);
