import * as THREE from "three";
import type {Game} from "../../game/sim";
import {FORCES_VIS,STATE_COLOUR,stressVisuals,ruinVisuals,crackPieces,propPieces,aislePostVisuals,debrisPieces,collapseAnim,type StressVisual,type RuinVisual} from "./forcesVisuals";
/** Stress states on buildings (F8): a translucent tint shell (amber Strained, red Failing) that leans with the building, dark crack
 *  decals and leaning timber props on a Failing one, and a heap of debris with a dust puff for a collapsed one (the collapse animation
 *  plays for collapseSeconds after the stress record's `since`, then the heap rests). The real building lean is applied by the
 *  building renderers (forcesVisuals.buildingLean); this layer only adds what sits around the model.
 *  Capacity is fixed at construction; instances beyond it are dropped (worst first, so the worst are always kept). */
export const STRESS_CAPS=Object.freeze({shells:FORCES_VIS.maxStressed,cracks:FORCES_VIS.maxStressed*FORCES_VIS.cracksPerFailing,props:FORCES_VIS.maxStressed*FORCES_VIS.propsPerFailing,debris:FORCES_VIS.maxRuins*FORCES_VIS.debrisPerRuin,dust:FORCES_VIS.maxRuins});
const _m=new THREE.Matrix4(),_p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_e=new THREE.Euler(),_c=new THREE.Color();
export class StressLayer{
 private shells:THREE.InstancedMesh;private cracks:THREE.InstancedMesh;private props:THREE.InstancedMesh;private debris:THREE.InstancedMesh;private dust:THREE.InstancedMesh;private posts:THREE.InstancedMesh;private postKey='';
 private meshes:THREE.InstancedMesh[];private key='';private stress:StressVisual[]=[];private ruins:RuinVisual[]=[];private lastScan=-1e9;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;
  const unit=new THREE.BoxGeometry(1,1,1).translate(0,.5,0),mk=(g:THREE.BufferGeometry,m:THREE.Material,cap:number,name:string,shadow=false)=>{
   const mesh=new THREE.InstancedMesh(g,m,cap);mesh.count=0;mesh.name=name;mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=shadow;mesh.raycast=()=>{};
   mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);scene.add(mesh);return mesh;};
  this.shells=mk(unit,new THREE.MeshBasicMaterial({transparent:true,opacity:.2,depthWrite:false}),STRESS_CAPS.shells,'forces-stress-shell');
  this.cracks=mk(unit,new THREE.MeshBasicMaterial({color:0x1b1510}),STRESS_CAPS.cracks,'forces-cracks');
  this.props=mk(unit,new THREE.MeshStandardMaterial({color:0x7a5a3c,roughness:1}),STRESS_CAPS.props,'forces-props',true);
  this.debris=mk(unit,new THREE.MeshStandardMaterial({color:0x8a7c68,roughness:1}),STRESS_CAPS.debris,'forces-debris',true);
  this.dust=mk(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:0xb8aa96,transparent:true,opacity:.32,depthWrite:false}),STRESS_CAPS.dust,'forces-dust');
  this.posts=mk(unit,new THREE.MeshStandardMaterial({color:0x6e5238,roughness:1}),FORCES_VIS.maxAislePosts,'forces-aisle-posts',true);
  this.meshes=[this.shells,this.cracks,this.props,this.debris,this.dust,this.posts];
 }
 private put(mesh:THREE.InstancedMesh,i:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,pitch:number,yaw:number,roll:number,colour:number|null,shade=1){
  _p.set(x,y,z);_e.set(pitch,yaw,roll,"YXZ");_q.setFromEuler(_e);_s.set(sx,sy,sz);_m.compose(_p,_q,_s);mesh.setMatrixAt(i,_m);
  if(colour!==null){_c.set(colour).multiplyScalar(shade);mesh.setColorAt(i,_c);}
 }
 private done(){for(const m of this.meshes){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}}
 /** `nowMs` is real time (scan throttle); game time drives the collapse animation. Cheap when nothing is stressed. */
 sync(g:Game,nowMs:number){
  const animating=this.ruins.some(r=>g.state.time-r.since<FORCES_VIS.collapseSeconds&&!g.state.paused);
  if(nowMs-this.lastScan>=FORCES_VIS.scanSeconds*1000){
   this.lastScan=nowMs;this.stress=stressVisuals(g);this.ruins=ruinVisuals(g);
   const ap=aislePostVisuals(g),pk=ap.length+':'+(ap[0]?.x??0)+':'+(ap[ap.length-1]?.z??0);
   if(pk!==this.postKey){this.postKey=pk;let i=0;for(const a of ap)this.put(this.posts,i++,a.x,a.y,a.z,.28,a.h,.28,0,a.yaw,0,null);this.posts.count=ap.length;this.done();}
   const key=this.stress.map(s=>`${s.id}${s.state[0]}`).join(',')+'|'+this.ruins.map(r=>`${r.id}@${r.since}`).join(',');
   if(key!==this.key){this.key=key;this.buildStatic();this.buildRuins(g);return;}
  }
  if(animating||this.ruins.some(r=>g.state.time-r.since<FORCES_VIS.collapseSeconds+.5))this.buildRuins(g);
 }
 private buildStatic(){
  let ns=0,nc=0,np=0;
  for(const s of this.stress){
   if(ns<STRESS_CAPS.shells)this.put(this.shells,ns++,s.x,s.y,s.z,s.w*1.04,s.h,s.d*1.04,s.lean.pitch,0,s.lean.roll,STATE_COLOUR[s.state]);
   if(s.cracks)for(const c of crackPieces(s.seed,s.w,s.d,s.h,s.cracks)){if(nc>=STRESS_CAPS.cracks)break;this.put(this.cracks,nc++,s.x+c.x,s.y+c.y,s.z+c.z,.07,c.len,.07,0,c.yaw,c.roll,null);}
   if(s.props)for(const p of propPieces(s.seed,s.w,s.d,s.h,s.props)){if(np>=STRESS_CAPS.props)break;this.put(this.props,np++,s.x+p.x,s.y,s.z+p.z,.2,p.len,.2,p.tilt,p.yaw,0,null);}
  }
  this.shells.count=ns;this.cracks.count=nc;this.props.count=np;
  this.done();
 }
 private buildRuins(g:Game){
  let nd=0,nu=0;
  for(const r of this.ruins){
   const a=collapseAnim(g.state.time-r.since);
   for(const p of debrisPieces(r.seed,r.w,r.d,r.h)){
    if(nd>=STRESS_CAPS.debris)break;
    this.put(this.debris,nd++,r.x+p.x,r.y+(a.done?0:(1-a.fall)*p.drop),r.z+p.z,p.sx,p.sy+p.rest,p.sz,p.tilt,p.yaw,p.tilt*.5,0x8a7c68,.8+.4*((nd*37)%10)/10);
   }
   if(a.dust>.02&&nu<STRESS_CAPS.dust){const k=Math.max(r.w,r.d)*.45*(.5+a.dust*.7);this.put(this.dust,nu++,r.x,r.y+r.h*.25+a.dust*r.h*.2,r.z,k,k*.8,k,0,0,0,null);}
  }
  this.debris.count=nd;this.dust.count=nu;this.done();
 }
 clear(){this.key='';this.postKey='';this.stress=[];this.ruins=[];for(const m of this.meshes)m.count=0;}
 /** Counts for tests and the performance readout. */
 stats(){return{shells:this.shells.count,cracks:this.cracks.count,props:this.props.count,debris:this.debris.count,dust:this.dust.count,posts:this.posts.count,drawCalls:this.meshes.filter(m=>m.count>0).length};}
 dispose(){for(const m of this.meshes){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}}
}
