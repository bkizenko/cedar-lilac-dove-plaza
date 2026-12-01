import * as THREE from "three";
import type {Game} from "../../game/sim";
import {FORCES_VIS,GRADE_COLOUR,STATE_COLOUR,routeSegments,stressPins} from "./forcesVisuals";
const _m=new THREE.Matrix4(),_p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_e=new THREE.Euler(),_c=new THREE.Color();
/** Route overlay (F8): every worn corridor cut into short segments, coloured by wheel grade (green easy, amber steep, red where a handcart refuses).
 *  One instanced mesh, at most FORCES_VIS.maxRouteSegments instances, rebuilt about once a second while on. Off by default. */
export class RouteGradeLayer{
 private mesh:THREE.InstancedMesh;private key='';private last=-1e9;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;
  const unit=new THREE.BoxGeometry(1,1,1);
  this.mesh=new THREE.InstancedMesh(unit,new THREE.MeshBasicMaterial({transparent:true,opacity:.8,depthWrite:false}),FORCES_VIS.maxRouteSegments);
  this.mesh.count=0;this.mesh.name='forces-route-grade';this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};this.mesh.renderOrder=3;
  this.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(FORCES_VIS.maxRouteSegments*3).fill(1),3);scene.add(this.mesh);
 }
 sync(g:Game,on:boolean,nowMs:number){
  if(!on){this.mesh.count=0;this.key='';return;}
  if(nowMs-this.last<1000)return;this.last=nowMs;
  const segs=routeSegments(g),key=`${segs.length}|${segs.length?segs[0].x.toFixed(1):''}|${segs.reduce((a,s)=>a+s.band.length,0)}|${g.state.forces?.wet??0}`;
  if(key===this.key)return;this.key=key;
  segs.forEach((s,i)=>{_p.set(s.x,s.y+.18,s.z);_e.set(0,s.yaw,0);_q.setFromEuler(_e);_s.set(.7,.08,s.len);_m.compose(_p,_q,_s);this.mesh.setMatrixAt(i,_m);_c.set(GRADE_COLOUR[s.band]);this.mesh.setColorAt(i,_c);});
  this.mesh.count=segs.length;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
 }
 count(){return this.mesh.count;}
 clear(){this.mesh.count=0;this.key='';}
 dispose(){this.scene.remove(this.mesh);this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
/** Stress map overlay (F8, optional): a pin over every Strained, Failing or Collapsed building and damaged bridge, worst first, drawn through terrain.
 *  One instanced cone mesh, at most FORCES_VIS.stressMapCap pins, rebuilt about once a second while on. Off by default. */
export class StressMapLayer{
 private mesh:THREE.InstancedMesh;private key='';private last=-1e9;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;
  this.mesh=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,10).rotateX(Math.PI).translate(0,.5,0),new THREE.MeshBasicMaterial({transparent:true,opacity:.85,depthTest:false,depthWrite:false}),FORCES_VIS.stressMapCap);
  this.mesh.count=0;this.mesh.name='forces-stress-map';this.mesh.frustumCulled=false;this.mesh.raycast=()=>{};this.mesh.renderOrder=10;
  this.mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(FORCES_VIS.stressMapCap*3).fill(1),3);scene.add(this.mesh);
 }
 sync(g:Game,on:boolean,nowMs:number){
  if(!on){this.mesh.count=0;this.key='';return;}
  if(nowMs-this.last<1000)return;this.last=nowMs;
  const pins=stressPins(g),key=pins.map(p=>`${p.id}${p.state[0]}`).join(',');if(key===this.key)return;this.key=key;
  pins.forEach((p,i)=>{const k=p.state==='collapsed'?1.1:p.state==='failing'?1:.8;_p.set(p.x,p.y+8,p.z);_q.identity();_s.set(1.6*k,6*k,1.6*k);_m.compose(_p,_q,_s);this.mesh.setMatrixAt(i,_m);_c.set(STATE_COLOUR[p.state]);this.mesh.setColorAt(i,_c);});
  this.mesh.count=pins.length;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
 }
 count(){return this.mesh.count;}
 clear(){this.mesh.count=0;this.key='';}
 dispose(){this.scene.remove(this.mesh);this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
