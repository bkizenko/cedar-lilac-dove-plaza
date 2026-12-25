import * as THREE from 'three';
import type {Game} from '../game/sim';
import {cloudsOf} from '../game/arms/gunfire';
import {windNow} from '../game/wind';

/** What powder leaves in the air: a flash at the muzzle for a blink, then a cloud in a few plain lumps that swells, drifts with the wind and thins. */
const LUMPS=4,MOST=520,FLASHES=48;
const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3();
export class GunSmokeLayer{
 private smoke:THREE.InstancedMesh;private flash:THREE.InstancedMesh;private scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;
  this.smoke=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial({color:'#e4e0d6',transparent:true,opacity:.42,depthWrite:false,flatShading:true}),MOST);
  this.flash=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0),new THREE.MeshBasicMaterial({color:'#ffd27a'}),FLASHES);
  for(const l of [this.smoke,this.flash]){l.count=0;l.frustumCulled=false;l.castShadow=l.receiveShadow=false;l.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(l);}
  this.smoke.renderOrder=3;
 }
 sync(g:Game,look:{x:number;z:number}){
  const list=cloudsOf(g),now=g.state.time;let n=0,f=0;if(!list.length){if(this.smoke.count||this.flash.count)this.smoke.count=this.flash.count=0;return;}
  const wind=windNow(g.state),wx=Math.sin(wind.toward)*wind.strength,wz=Math.cos(wind.toward)*wind.strength;
  for(let i=list.length-1;i>=0;i--){
   const c=list[i],age=now-c.at;if(age<0||age>c.lasts||Math.hypot(c.x-look.x,c.z-look.z)>130||!g.visibleAt(c.x,c.z))continue;
   if(c.flash&&age<.14&&f<FLASHES){const k=.24+.22*Math.min(1.5,c.size);m.compose(p.set(c.x,c.y,c.z),q.setFromEuler(e.set(0,Math.atan2(c.dx,c.dz),0)),s.set(k*.6,k*.6,k*1.7));this.flash.setMatrixAt(f++,m);}
   // Swells fast, then slowly shrinks away; no lump ever pops.
   const t=age/c.lasts,big=c.size*(.55+.6*Math.min(1,age/.6))*(1-t*t*t);
   for(let k=0;k<(c.size<.3?1:LUMPS)&&n<MOST;k++){
    const a=k*2.4+i*.7,out=.35+age*.09,run=Math.min(1.7,.5+age*3)*(k*.35+.3)*Math.min(1,c.size);
    p.set(c.x+c.dx*run+Math.cos(a)*out*.5+wx*age*.35,c.y+Math.sin(a*1.7)*.22+age*.1,c.z+c.dz*run+Math.sin(a)*out*.5+wz*age*.35);
    m.compose(p,q.setFromEuler(e.set(a,a*1.3,age*.12)),s.setScalar(Math.max(.01,big*(.42+(k%3)*.1))));this.smoke.setMatrixAt(n++,m);
   }
  }
  this.smoke.count=n;this.flash.count=f;this.smoke.instanceMatrix.needsUpdate=true;this.flash.instanceMatrix.needsUpdate=true;
 }
 dispose(){for(const l of [this.smoke,this.flash]){this.scene.remove(l);l.geometry.dispose();(l.material as THREE.Material).dispose();l.dispose();}}
}
