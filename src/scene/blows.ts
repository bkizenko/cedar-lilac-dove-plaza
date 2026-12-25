/** WHAT A FIGHT SHOWS. The simulation says who was struck, by what and from where (fightCues.ts); here it is kept for a moment for whoever draws it:
 *  the body that gives way, the arrow that stays, the dust, chips and sparks. Nothing here decides anything. */
import * as THREE from 'three';
import type {FightDetail} from '../game/fightCues';

export type Blow={n:number;/** real seconds */real:number;/** where it came from, seen by the one struck: 0 ahead, 90 their left; undefined when unknown */dir?:{x:number;z:number};kind:'hit'|'block'|'arrow'|'fall'|'hurt';weapon:string;target:string;heavy:boolean;metal:boolean};
type Seen=Blow&{id:number;x:number;z:number};
let count=0;const last=new Map<number,Blow>(),queue:Seen[]=[];
/** counts up with every blow anywhere: bodies stay while a fight goes on */
export const fight={blows:0};
export function seeFight(name:string,at?:{x:number;z:number},d?:FightDetail){
 if(!at||!name.startsWith('fight:')||d?.id===undefined)return;const kind=name.slice(6) as Blow['kind'];if(kind!=='hit'&&kind!=='block'&&kind!=='arrow'&&kind!=='fall'&&kind!=='hurt')return;
 const dx=(d.from?.x??at.x)-at.x,dz=(d.from?.z??at.z)-at.z,l=Math.hypot(dx,dz),old=last.get(d.id),down=kind==='fall'||kind==='hurt',dir=l>.01?{x:dx/l,z:dz/l}:down?old?.dir:undefined;
 const b:Seen={n:++count,real:performance.now()/1000,id:d.id,x:at.x,z:at.z,kind,dir,weapon:d.weapon??'',target:d.target??'',heavy:!!d.heavy,metal:!!d.metal};
 fight.blows++;last.set(d.id,b);if(queue.length<160)queue.push(b);if(last.size>1500)for(const k of last.keys()){last.delete(k);if(last.size<=1000)break;}
}
export const blowOn=(id:number)=>last.get(id);
/** Side the blow came from, for someone who faces `facing`. */
export function sideOf(b:Blow|undefined,facing:number):'front'|'back'|'left'|'right'{
 if(!b?.dir)return 'front';const f=Math.sin(facing)*b.dir.x+Math.cos(facing)*b.dir.z,l=Math.cos(facing)*b.dir.x-Math.sin(facing)*b.dir.z;return Math.abs(f)>=Math.abs(l)*.9?f>=0?'front':'back':l>0?'left':'right';
}
/** Which way a body goes down under it. */
export const fallOf=(b:Blow,facing:number)=>({front:'fallBack',back:'fallForward',left:'fallRight',right:'fallLeft'} as const)[sideOf(b,facing)];

type Bit={x:number;y:number;z:number;vx:number;vy:number;vz:number;age:number;life:number;size:number;grow:number;fall:number;r:number;g:number;b:number;spin:number};
const DUST=[.62,.53,.4],WOOD=[.55,.4,.24],SPARK=[1,.78,.35],BLOOD=[.3,.03,.03],LEATHER=[.36,.25,.16];
export const BITS={max:420} as const;
/** All loose bits of a fight, in one draw. */
export class BlowLayer{
 readonly mesh:THREE.InstancedMesh;private bits:Bit[]=[];private m=new THREE.Matrix4();private q=new THREE.Quaternion();private e=new THREE.Euler();private p=new THREE.Vector3();private s=new THREE.Vector3();private c=new THREE.Color();
 constructor(scene:THREE.Scene){
  this.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:0xffffff}),BITS.max);this.mesh.name='blows';this.mesh.frustumCulled=false;this.mesh.count=0;this.mesh.visible=false;
  this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(BITS.max*3),3);scene.add(this.mesh);
 }
 private add(n:number,x:number,y:number,z:number,dx:number,dz:number,speed:number,up:number,size:number,life:number,c:readonly number[],grow=0,fall=9){
  for(let i=0;i<n&&this.bits.length<BITS.max;i++){const a=Math.random()*6.283,w=speed*(.3+Math.random()*.7),k=.85+Math.random()*.3;this.bits.push({x:x+(Math.random()-.5)*.25,y,z:z+(Math.random()-.5)*.25,vx:dx*w+Math.cos(a)*w*.5,vy:up*(.4+Math.random()*.8),vz:dz*w+Math.sin(a)*w*.5,age:0,life:life*(.7+Math.random()*.6),size:size*(.7+Math.random()*.6),grow,fall,r:c[0]*k,g:c[1]*k,b:c[2]*k,spin:a});}
 }
 frame(dt:number,look:{x:number;z:number},dist:number,ground:(x:number,z:number)=>number,wet:(x:number,z:number)=>boolean){
  for(const b of queue){
   if(Math.hypot(b.x-look.x,b.z-look.z)>Math.max(45,dist*1.6)||dist>110)continue;const y=ground(b.x,b.z),dx=b.dir?.x??0,dz=b.dir?.z??0,X=b.x+dx*.45,Z=b.z+dz*.45,dry=!wet(b.x,b.z);
   if(b.kind==='fall'||b.kind==='hurt'){if(dry)this.add(8,b.x,y+.08,b.z,-dx,-dz,1.5,.7,.22,.8,DUST,1.4,.6);continue;}
   if(b.kind==='block')this.add(b.heavy?6:4,X,y+1.35,Z,dx,dz,1.7,1.8,.055,.5,WOOD);
   if(b.metal&&b.weapon!=='fist'&&b.weapon!=='club'&&(b.kind==='hit'||b.kind==='block'))this.add(5,X,y+1.45,Z,dx,dz,3,2.2,.035,.26,SPARK,0,6);
   else if(b.kind==='arrow'&&b.target==='shield')this.add(3,X,y+1.4,Z,dx,dz,1.3,1.4,.045,.4,WOOD);
   if((b.kind==='hit'||b.kind==='arrow')&&b.target!=='shield'&&b.weapon!=='fist')this.add(b.target==='hide'?2:3,X,y+1.3,Z,-dx*.4,-dz*.4,1.1,.9,.045,.4,b.target==='hide'?LEATHER:BLOOD);
   if(dry&&b.kind!=='arrow')this.add(b.heavy?7:2,b.x,y+.06,b.z,-dx,-dz,b.heavy?1.9:.9,.5,.16,.6,DUST,1.2,.5);
  }
  queue.length=0;const n=this.bits.length;if(!n){if(this.mesh.visible){this.mesh.visible=false;this.mesh.count=0;}return;}
  let k=0;for(const b of this.bits){
   b.age+=dt;if(b.age>=b.life)continue;b.vy-=b.fall*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;const low=ground(b.x,b.z)+.02;if(b.y<low){b.y=low;b.vx=b.vz=0;b.vy=0;}else if(b.fall<1){b.vx*=1-2*dt;b.vz*=1-2*dt;}
   this.bits[k]=b;const t=b.age/b.life,s=b.size*(1+b.grow*t)*Math.min(1,(1-t)*2.2);this.e.set(b.spin,b.spin*2+(b.fall>1?b.age*9:0),0);this.m.compose(this.p.set(b.x,b.y,b.z),this.q.setFromEuler(this.e),this.s.set(s,s,s));this.mesh.setMatrixAt(k,this.m);this.mesh.setColorAt(k,this.c.setRGB(b.r,b.g,b.b,THREE.SRGBColorSpace));k++;
  }
  this.bits.length=k;this.mesh.count=k;this.mesh.visible=k>0;if(k){this.mesh.instanceMatrix.clearUpdateRanges();this.mesh.instanceMatrix.addUpdateRange(0,k*16);this.mesh.instanceMatrix.needsUpdate=true;const c=this.mesh.instanceColor!;c.clearUpdateRanges();c.addUpdateRange(0,k*3);c.needsUpdate=true;}
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
