/** D2 fire cue: a flame and rising smoke on every burning building, and a cleared-ground ring for each firebreak (state.fires only).
 *  Two small instanced meshes (flames, smoke puffs), capped; positions derive from fire state and the clock, nothing is saved. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {FIRE_RULES} from '../game/forces/fire';
const FLAMES=3,PUFFS=4,CAP=FIRE_RULES.maximumBurning,_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color();
export class FireLayer{
 private flames:THREE.InstancedMesh;private smoke:THREE.InstancedMesh;private rings:THREE.InstancedMesh;private scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;
  this.flames=new THREE.InstancedMesh(new THREE.ConeGeometry(.5,1.6,6),new THREE.MeshBasicMaterial({color:'#ff8a2a',transparent:true,opacity:.85,depthWrite:false}),CAP*FLAMES);
  this.smoke=new THREE.InstancedMesh(new THREE.SphereGeometry(.7,6,5),new THREE.MeshBasicMaterial({color:'#4a4640',transparent:true,opacity:.45,depthWrite:false}),CAP*PUFFS);
  const ring=new THREE.RingGeometry(.82,1,24);ring.rotateX(-Math.PI/2);
  this.rings=new THREE.InstancedMesh(ring,new THREE.MeshBasicMaterial({color:'#c8b27a',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide}),FIRE_RULES.maximumBreaks);
  for(const [m,n] of [[this.flames,'fire-flames'],[this.smoke,'fire-smoke'],[this.rings,'fire-breaks']] as const){m.name=n;m.count=0;m.frustumCulled=false;m.castShadow=false;scene.add(m);}
 }
 sync(game:Game,t:number){
  const f=game.state.fires;if(!f){this.flames.count=this.smoke.count=this.rings.count=0;return;}
  let nf=0,ns=0;
  for(const b of f.burning.slice(0,CAP)){
   const bld=game.state.buildings.find(x=>x.id===b.bid),top=(bld?bld.y:game.height(b.x,b.z))+2.5,size=.7+b.progress*1.6,seed=b.id*1.7;
   for(let i=0;i<FLAMES;i++){const a=seed+i*2.1,flick=.75+.25*Math.sin(t*9+a*3);_p.set(b.x+Math.cos(a)*size*.5,top-1+i*.15,b.z+Math.sin(a)*size*.5);_s.set(size*.7,size*flick,size*.7);_q.identity();_m.compose(_p,_q,_s);this.flames.setMatrixAt(nf,_m);_c.set(i===0?'#ffd24a':i===1?'#ff8a2a':'#e0461e');this.flames.setColorAt(nf,_c);nf++;}
   for(let i=0;i<PUFFS;i++){const k=((t*.35+i/PUFFS+seed)%1),rise=k*9,sc=(.8+k*2.4)*(.6+b.progress);_p.set(b.x+Math.sin(seed+i)*.8+k*2.2,top+rise,b.z+Math.cos(seed+i)*.8);_s.set(sc,sc,sc);_m.compose(_p,_q,_s);this.smoke.setMatrixAt(ns,_m);ns++;}
  }
  this.flames.count=nf;this.smoke.count=ns;this.flames.instanceMatrix.needsUpdate=true;this.smoke.instanceMatrix.needsUpdate=true;if(this.flames.instanceColor)this.flames.instanceColor.needsUpdate=true;
  let nr=0;for(const k of f.breaks.slice(0,FIRE_RULES.maximumBreaks)){_p.set(k.x,game.height(k.x,k.z)+.15,k.z);_s.set(k.r,1,k.r);_q.identity();_m.compose(_p,_q,_s);this.rings.setMatrixAt(nr++,_m);}
  this.rings.count=nr;this.rings.instanceMatrix.needsUpdate=true;
 }
 dispose(){for(const m of [this.flames,this.smoke,this.rings]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}
