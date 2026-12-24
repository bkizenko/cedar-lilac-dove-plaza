/** D2 fire cue: a flame and rising smoke on every burning building, and a cleared-ground ring for each firebreak (state.fires only).
 *  Two small instanced meshes (flames, smoke puffs), capped; positions derive from fire state and the clock, nothing is saved. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {FIRE_RULES} from '../game/forces/fire';
import {STRATEGY_RULES,soakOf} from '../game/forces/fireSoak';
type Quality='low'|'med'|'high';
const FLAMES=9,PUFFS=4,CAP=FIRE_RULES.maximumBurning,_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color(),_e=new THREE.Euler();
// These translucent effects cast no shadows. Cull the entire animated
// envelope (including drifting smoke), not just its source point.
// Near detail follows quality while far fires still retain a recognizable cue.
function density(q:Quality,d2:number):readonly[number,number]{
 if(q==='high')return d2<140**2?[9,4]:d2<280**2?[5,2]:[2,1];
 if(q==='med')return d2<140**2?[6,3]:d2<280**2?[3,2]:[2,1];
 return d2<140**2?[4,2]:[2,1];
}
const counts=(m:THREE.InstancedMesh,n:number,color=false)=>{
 m.count=n;if(!n)return;
 m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,n*16);m.instanceMatrix.needsUpdate=true;
 if(color&&m.instanceColor){m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,n*3);m.instanceColor.needsUpdate=true;}
};
export class FireLayer{
 private readonly frustum=new THREE.Frustum();private readonly projection=new THREE.Matrix4();private readonly envelope=new THREE.Sphere();private readonly eye=new THREE.Vector3();private cameraReady=false;
 private visible(x:number,y:number,z:number,r:number){if(!this.cameraReady)return true;this.envelope.center.set(x,y,z);this.envelope.radius=r;return this.frustum.intersectsSphere(this.envelope);}
 private distanceSquared(x:number,y:number,z:number){return this.cameraReady?this.eye.distanceToSquared(this.envelope.center.set(x,y,z)):0;}

 private flames:THREE.InstancedMesh;private smoke:THREE.InstancedMesh;private rings:THREE.InstancedMesh;private scene:THREE.Scene;
 /** FIRE2: buckets passed along a water chain, a ring on soaked roofs, a ring where the water is drawn */private buckets:THREE.InstancedMesh;private wet:THREE.InstancedMesh;private springs:THREE.InstancedMesh;
 constructor(scene:THREE.Scene){
  this.scene=scene;
  this.flames=new THREE.InstancedMesh(new THREE.ConeGeometry(.32,1.8,5,1,true),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,forceSinglePass:true}),CAP*FLAMES);
  this.smoke=new THREE.InstancedMesh(new THREE.SphereGeometry(.7,6,5),new THREE.MeshBasicMaterial({color:'#4a4640',transparent:true,opacity:.45,depthWrite:false}),CAP*PUFFS);
  const ring=new THREE.RingGeometry(.82,1,24);ring.rotateX(-Math.PI/2);
  this.rings=new THREE.InstancedMesh(ring,new THREE.MeshBasicMaterial({color:'#c8b27a',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide}),FIRE_RULES.maximumBreaks);
  this.buckets=new THREE.InstancedMesh(new THREE.SphereGeometry(.3,6,5),new THREE.MeshBasicMaterial({color:'#5aa9e6',transparent:true,opacity:.9,depthWrite:false}),STRATEGY_RULES.maxChains*STRATEGY_RULES.maxCrew*2);
  const wetRing=new THREE.RingGeometry(.9,1,28);wetRing.rotateX(-Math.PI/2);
  this.wet=new THREE.InstancedMesh(wetRing,new THREE.MeshBasicMaterial({color:'#4aa3df',transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}),64);
  this.springs=new THREE.InstancedMesh(wetRing,new THREE.MeshBasicMaterial({color:'#8ed0ff',transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}),STRATEGY_RULES.maxChains);
  for(const [m,n] of [[this.flames,'fire-flames'],[this.smoke,'fire-smoke'],[this.rings,'fire-breaks'],[this.buckets,'fire-buckets'],[this.wet,'fire-soaked'],[this.springs,'fire-water']] as const){m.name=n;m.count=0;m.frustumCulled=false;m.castShadow=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}
 }
 sync(game:Game,t:number,camera?:THREE.Camera,quality:Quality='high'){
  const f=game.state.fires;if(!f||!f.burning.length&&!f.breaks.length&&!f.chains?.length){this.flames.count=this.smoke.count=this.rings.count=this.buckets.count=this.wet.count=this.springs.count=0;return;}
  this.cameraReady=!!camera;
  if(camera){camera.updateMatrixWorld(true);this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));this.eye.setFromMatrixPosition(camera.matrixWorld);}
  // An idle fire system shouldn't walk every building/worker or upload an empty mesh.
  const fireIds=new Set(f.burning.map(b=>b.bid));
  for(const ch of f.chains??[])fireIds.add(ch.bid);
  const buildings=new Map<number,Game['state']['buildings'][number]>();
  if(fireIds.size)for(const b of game.state.buildings)if(fireIds.has(b.id)){buildings.set(b.id,b);if(buildings.size===fireIds.size)break;}
  let nf=0,ns=0;
  for(const b of f.burning.slice(0,CAP)){
   const bld=buildings.get(b.bid),top=(bld?bld.y:game.height(b.x,b.z))+2.5,seed=b.id*1.7;
   const hw=Math.max(1,(bld?bld.w:3)/2.6),hd=Math.max(1,(bld?bld.d:3)/2.6),grow=Math.min(1,.25+b.progress*1.4);
   if(!this.visible(b.x,top+5,b.z,16+Math.hypot(hw,hd)))continue;
   const [flameN,puffN]=density(quality,this.distanceSquared(b.x,top,b.z));
   for(let i=0;i<flameN;i++){
    const a=seed+i*2.399,r=.35+((i*37)%10)/14,ph=a*5.3+i*1.9;
    // each tongue flickers on its own rhythm, leans and sways, and dies back and re-leaps; low tongues are red, tall ones yellow-white
    const f1=.55+.45*Math.sin(t*(7+i%4*1.7)+ph),f2=.8+.2*Math.sin(t*13+ph*2.1),h=grow*(.7+.9*((i*53)%7)/7)*f1*f2*1.6+.25;
    _p.set(b.x+Math.cos(a)*hw*r,top-1.1+((i*29)%5)*.12,b.z+Math.sin(a)*hd*r);
    _q.setFromEuler(_e.set(Math.sin(t*2.3+ph)*.22,0,Math.cos(t*1.9+ph)*.22));
    _p.y+=h*.9;_s.set(.55*grow+.25,h,.55*grow+.25);_m.compose(_p,_q,_s);this.flames.setMatrixAt(nf,_m);
    _c.set(h>1.6?'#ffe9a0':h>1.1?'#ffb030':h>.6?'#ff6a1a':'#c82a10');this.flames.setColorAt(nf,_c);nf++;}
   for(let i=0;i<puffN;i++){const k=((t*.35+i/puffN+seed)%1),rise=k*9,sc=(.8+k*2.4)*(.6+b.progress);_p.set(b.x+Math.sin(seed+i)*.8+k*2.2,top+rise,b.z+Math.cos(seed+i)*.8);_s.set(sc,sc,sc);_m.compose(_p,_q,_s);this.smoke.setMatrixAt(ns,_m);ns++;}
  }
  counts(this.flames,nf,true);counts(this.smoke,ns);
  let nr=0;for(const k of f.breaks.slice(0,FIRE_RULES.maximumBreaks)){const y=game.height(k.x,k.z)+.15;if(!this.visible(k.x,y,k.z,k.r+2))continue;_p.set(k.x,y,k.z);_s.set(k.r,1,k.r);_q.identity();_m.compose(_p,_q,_s);this.rings.setMatrixAt(nr++,_m);}
  counts(this.rings,nr);
  this.syncStrategy(game,f,buildings);
 }
 /** FIRE2: the bucket brigade between the water and the building (buckets hop from hand to hand), the water-source ring, and a blue ring on every soaked roof. Nothing without state.fires.strategy. */
 private syncStrategy(game:Game,f:NonNullable<Game['state']['fires']>,buildings:ReadonlyMap<number,Game['state']['buildings'][number]>){
  let nb=0,nw=0,ns=0;
  if(f.strategy===1&&buildings.size){
   const unitIds=new Set((f.chains??[]).flatMap(ch=>ch.loaded??[])),units=new Map<number,Game['state']['units'][number]>();
   if(unitIds.size)for(const u of game.state.units)if(unitIds.has(u.id)){units.set(u.id,u);if(units.size===unitIds.size)break;}
   for(const ch of (f.chains??[]).slice(0,STRATEGY_RULES.maxChains)){
    const b=buildings.get(ch.bid);if(!b)continue;
    const y=game.height(ch.src.x,ch.src.z)+.2;if(this.visible(ch.src.x,y,ch.src.z,4)){_p.set(ch.src.x,y,ch.src.z);_s.set(1.8,1,1.8);_q.identity();_m.compose(_p,_q,_s);this.springs.setMatrixAt(ns++,_m);}
    for(const id of ch.loaded??[]){if(nb>=this.buckets.instanceMatrix.count)break;
     const u=units.get(id);if(!u||u.hp<=0||!this.visible(u.x,u.y+1,u.z,3))continue;
     _p.set(u.x,game.height(u.x,u.z)+1,u.z);_s.set(1,1,1);_q.identity();_m.compose(_p,_q,_s);this.buckets.setMatrixAt(nb++,_m);}
   }
   for(const b of buildings.values()){if(nw>=64)break;const s=soakOf(f,b.id);if(s<.1||b.hp<=0)continue;
    const r=(b.w+b.d)/4+1.2;if(!this.visible(b.x,b.y,b.z,r+2))continue;_p.set(b.x,game.height(b.x,b.z)+.2,b.z);_s.set(r,1,r);_q.identity();_m.compose(_p,_q,_s);this.wet.setMatrixAt(nw++,_m);}
  }
  counts(this.buckets,nb);counts(this.wet,nw);counts(this.springs,ns);
 }
 dispose(){for(const m of [this.flames,this.smoke,this.rings,this.buckets,this.wet,this.springs]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}
