/** Lorries and whoever drives them. One follows its driver while he goes; when he gets down to work it rolls back a little and waits where it stopped. Reads what the game says; decides nothing. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {Unit} from '../game/types';
import {TEAM_STYLE} from '../game/constants';
import {LORRY,lorryKind,lorryShapes,lorryWheel,type LorryShape} from './lorryModels';
const M=new THREE.Matrix4(),W=new THREE.Matrix4(),L=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),P=new THREE.Vector3(),S=new THREE.Vector3(1,1,1),C=new THREE.Color();
const BACK=3.2,/** between the middles of two that wait, m */ROOM=3;
type Stand={x:number;z:number;yaw:number;/** 0 parked behind him, 1 he is in it */in:number;roll:number;seen:number;stopped:number};
const stands=new WeakMap<Unit,Stand>();
/** Is he at the wheel, and how high he sits? Null when he is on foot. */
export function atWheel(u:Unit,age:number):{y:number}|null{if(u.motor===undefined||u.haulage!=='cart')return null;const s=stands.get(u);if(!s||s.in<.7)return null;return{y:LORRY[lorryKind(age)].seat-.36};}
const turn=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export class LorryLayer{
 private scene:THREE.Scene;private meshes=new Map<LorryShape,THREE.InstancedMesh>();private n=new Map<LorryShape,number>();private mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.2,flatShading:true});
 constructor(scene:THREE.Scene){this.scene=scene;}
 private put(k:LorryShape,m:THREE.Matrix4,color='#ffffff'){
  const i=this.n.get(k)??0;let q=this.meshes.get(k);
  if(!q||q.instanceMatrix.count<=i){const f=new THREE.InstancedMesh(q?.geometry??lorryShapes[k](),this.mat,q?q.instanceMatrix.count*2:16);for(let j=0;j<i;j++){q!.getMatrixAt(j,L);f.setMatrixAt(j,L);q!.getColorAt(j,C);f.setColorAt(j,C);}
   f.instanceMatrix.setUsage(THREE.DynamicDrawUsage);f.frustumCulled=false;f.castShadow=f.receiveShadow=true;f.raycast=()=>{};f.name='lorry-'+k;if(q){this.scene.remove(q);q.dispose();}this.scene.add(f);this.meshes.set(k,f);q=f;}
  q.setMatrixAt(i,m);q.setColorAt(i,C.set(color));this.n.set(k,i+1);
 }
 private here:Stand[]=[];
 begin(){this.n.clear();this.here.length=0;}
 /** Draws his lorry and says where it is, for what lies on it. */
 draw(g:Game,u:Unit,dt:number):{m:THREE.Matrix4;bed:(typeof LORRY)['lorry']['bed']}{
  const age=g.tribe(u.team)?.age??7,kind=lorryKind(age),d=LORRY[kind],now=g.state.time;let s=stands.get(u);
  if(!s||Math.hypot(s.x-u.x,s.z-u.z)>9||now<s.seen)stands.set(u,s={x:u.x,z:u.z,yaw:u.facing,in:0,roll:0,seen:now,stopped:-9});
  const goes=Math.hypot(u.vx,u.vz)>.25;s.seen=now;if(goes)s.stopped=now;const riding=goes||now-s.stopped<.35&&s.in>.5;
  const ease=Math.min(1,Math.max(0,dt)*2.6);s.in+=((riding?1:0)-s.in)*ease;if(riding&&s.in>.97)s.in=1;
  const px=s.x,pz=s.z;
  if(riding){s.yaw+=Math.max(-3.4*dt,Math.min(3.4*dt,turn(s.yaw,u.facing)));const b=BACK*(1-s.in),x=u.x-Math.sin(s.yaw)*b,z=u.z-Math.cos(s.yaw)*b;s.x=x;s.z=z;}
  else{const b=BACK*(1-s.in);const x=u.x-Math.sin(s.yaw)*b,z=u.z-Math.cos(s.yaw)*b;if(s.in>.03||Math.hypot(x-s.x,z-s.z)>4){s.x=x;s.z=z;}}
  // one that waits makes room for those that stand there before it
  if(!riding&&s.in<=.03)for(const o of this.here){let dx=s.x-o.x,dz=s.z-o.z,r=Math.hypot(dx,dz);if(r>=ROOM)continue;if(r<.05){dx=Math.cos(o.yaw);dz=-Math.sin(o.yaw);r=1;}const k=Math.min(ROOM-r,1.4*Math.max(0,dt))/r,x=s.x+dx*k,z=s.z+dz*k;if(Math.abs(g.height(x,z)-g.height(s.x,s.z))<.4&&Math.hypot(x-u.x,z-u.z)<8.5){s.x=x;s.z=z;}}
  this.here.push(s);
  const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw),ahead=(s.x-px)*fx+(s.z-pz)*fz;if(d.r&&Math.abs(ahead)<4)s.roll+=ahead/d.r;
  const h=(a:number,r=0)=>g.travelHeight(s.x+fx*a+fz*r,s.z+fz*a-fx*r),front=h(1.2),rear=h(-2.4),side=h(-.6,.8)-h(-.6,-.8),lift=kind==='hover'?.1+Math.sin(now*2+u.id)*.03:0;
  M.compose(P.set(s.x,rear+(front-rear)*(2.4/3.6)+.03+lift,s.z),Q.setFromEuler(E.set(-Math.max(-.4,Math.min(.4,Math.atan2(front-rear,3.6))),s.yaw,-Math.max(-.3,Math.min(.3,Math.atan2(side,1.6))),'YXZ')),S);
  const m=M.clone(),team=(g.tribe(u.team) as {color?:string}|undefined)?.color??TEAM_STYLE[u.team]?.unit??'#7a4a3a';this.put(kind,m);this.put(`${kind}Paint`,m,'#'+C.set(team).lerp(new THREE.Color('#8a8578'),.25).getHexString());
  const w=lorryWheel(kind);for(const z of d.at)for(const x of [-d.x,d.x]){W.compose(P.set(x,d.r,z),Q.setFromEuler(E.set(s.roll,0,0)),S).premultiply(m);this.put(w,W);}
  return{m,bed:d.bed};
 }
 end(){for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;if(m.count){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}}
 dispose(){for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}this.meshes.clear();this.mat.dispose();}
}
