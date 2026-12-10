/** D2 fire cue: a flame and rising smoke on every burning building, and a cleared-ground ring for each firebreak (state.fires only).
 *  Two small instanced meshes (flames, smoke puffs), capped; positions derive from fire state and the clock, nothing is saved. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {FIRE_RULES} from '../game/forces/fire';
import {STRATEGY_RULES,soakOf} from '../game/forces/fireSoak';
const FLAMES=9,PUFFS=4,CAP=FIRE_RULES.maximumBurning,_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color(),_e=new THREE.Euler();
export class FireLayer{
 private flames:THREE.InstancedMesh;private smoke:THREE.InstancedMesh;private rings:THREE.InstancedMesh;private scene:THREE.Scene;
 /** FIRE2: buckets passed along a water chain, a ring on soaked roofs, a ring where the water is drawn */private buckets:THREE.InstancedMesh;private wet:THREE.InstancedMesh;private springs:THREE.InstancedMesh;
 constructor(scene:THREE.Scene){
  this.scene=scene;
  this.flames=new THREE.InstancedMesh(new THREE.ConeGeometry(.32,1.8,5,1,true),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.8,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),CAP*FLAMES);
  this.smoke=new THREE.InstancedMesh(new THREE.SphereGeometry(.7,6,5),new THREE.MeshBasicMaterial({color:'#4a4640',transparent:true,opacity:.45,depthWrite:false}),CAP*PUFFS);
  const ring=new THREE.RingGeometry(.82,1,24);ring.rotateX(-Math.PI/2);
  this.rings=new THREE.InstancedMesh(ring,new THREE.MeshBasicMaterial({color:'#c8b27a',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide}),FIRE_RULES.maximumBreaks);
  this.buckets=new THREE.InstancedMesh(new THREE.SphereGeometry(.3,6,5),new THREE.MeshBasicMaterial({color:'#5aa9e6',transparent:true,opacity:.9,depthWrite:false}),STRATEGY_RULES.maxChains*STRATEGY_RULES.maxCrew*2);
  const wetRing=new THREE.RingGeometry(.9,1,28);wetRing.rotateX(-Math.PI/2);
  this.wet=new THREE.InstancedMesh(wetRing,new THREE.MeshBasicMaterial({color:'#4aa3df',transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}),64);
  this.springs=new THREE.InstancedMesh(wetRing,new THREE.MeshBasicMaterial({color:'#8ed0ff',transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}),STRATEGY_RULES.maxChains);
  for(const [m,n] of [[this.flames,'fire-flames'],[this.smoke,'fire-smoke'],[this.rings,'fire-breaks'],[this.buckets,'fire-buckets'],[this.wet,'fire-soaked'],[this.springs,'fire-water']] as const){m.name=n;m.count=0;m.frustumCulled=false;m.castShadow=false;scene.add(m);}
 }
 sync(game:Game,t:number){
  const f=game.state.fires;if(!f){this.flames.count=this.smoke.count=this.rings.count=this.buckets.count=this.wet.count=this.springs.count=0;return;}
  let nf=0,ns=0;
  for(const b of f.burning.slice(0,CAP)){
   const bld=game.state.buildings.find(x=>x.id===b.bid),top=(bld?bld.y:game.height(b.x,b.z))+2.5,size=.7+b.progress*1.6,seed=b.id*1.7;
   const hw=Math.max(1,(bld?bld.w:3)/2.6),hd=Math.max(1,(bld?bld.d:3)/2.6),grow=Math.min(1,.25+b.progress*1.4);
   for(let i=0;i<FLAMES;i++){
    const a=seed+i*2.399,r=.35+((i*37)%10)/14,ph=a*5.3+i*1.9;
    // each tongue flickers on its own rhythm, leans and sways, and dies back and re-leaps; low tongues are red, tall ones yellow-white
    const f1=.55+.45*Math.sin(t*(7+i%4*1.7)+ph),f2=.8+.2*Math.sin(t*13+ph*2.1),h=grow*(.7+.9*((i*53)%7)/7)*f1*f2*1.6+.25;
    _p.set(b.x+Math.cos(a)*hw*r,top-1.1+((i*29)%5)*.12,b.z+Math.sin(a)*hd*r);
    _q.setFromEuler(_e.set(Math.sin(t*2.3+ph)*.22,0,Math.cos(t*1.9+ph)*.22));
    _p.y+=h*.9;_s.set(.55*grow+.25,h,.55*grow+.25);_m.compose(_p,_q,_s);this.flames.setMatrixAt(nf,_m);
    _c.set(h>1.6?'#ffe9a0':h>1.1?'#ffb030':h>.6?'#ff6a1a':'#c82a10');this.flames.setColorAt(nf,_c);nf++;}
   for(let i=0;i<PUFFS;i++){const k=((t*.35+i/PUFFS+seed)%1),rise=k*9,sc=(.8+k*2.4)*(.6+b.progress);_p.set(b.x+Math.sin(seed+i)*.8+k*2.2,top+rise,b.z+Math.cos(seed+i)*.8);_s.set(sc,sc,sc);_m.compose(_p,_q,_s);this.smoke.setMatrixAt(ns,_m);ns++;}
  }
  this.flames.count=nf;this.smoke.count=ns;this.flames.instanceMatrix.needsUpdate=true;this.smoke.instanceMatrix.needsUpdate=true;if(this.flames.instanceColor)this.flames.instanceColor.needsUpdate=true;
  let nr=0;for(const k of f.breaks.slice(0,FIRE_RULES.maximumBreaks)){_p.set(k.x,game.height(k.x,k.z)+.15,k.z);_s.set(k.r,1,k.r);_q.identity();_m.compose(_p,_q,_s);this.rings.setMatrixAt(nr++,_m);}
  this.rings.count=nr;this.rings.instanceMatrix.needsUpdate=true;
  this.syncStrategy(game,f,t);
 }
 /** FIRE2: the bucket brigade between the water and the building (buckets hop from hand to hand), the water-source ring, and a blue ring on every soaked roof. Nothing without state.fires.strategy. */
 private syncStrategy(game:Game,f:NonNullable<Game['state']['fires']>,t:number){
  let nb=0,nw=0,ns=0;
  if(f.strategy===1){
   for(const ch of (f.chains??[]).slice(0,STRATEGY_RULES.maxChains)){
    const b=game.state.buildings.find(x=>x.id===ch.bid);if(!b)continue;
    _p.set(ch.src.x,game.height(ch.src.x,ch.src.z)+.2,ch.src.z);_s.set(1.8,1,1.8);_q.identity();_m.compose(_p,_q,_s);this.springs.setMatrixAt(ns++,_m);
    for(const id of ch.loaded??[]){if(nb>=this.buckets.instanceMatrix.count)break;
     const u=game.state.units.find(x=>x.id===id);if(!u||u.hp<=0)continue;
     _p.set(u.x,game.height(u.x,u.z)+1,u.z);_s.set(1,1,1);_q.identity();_m.compose(_p,_q,_s);this.buckets.setMatrixAt(nb++,_m);}
   }
   for(const b of game.state.buildings){if(nw>=64)break;const s=soakOf(f,b.id);if(s<.1||b.hp<=0||!(f.burning.some(x=>x.bid===b.id)||f.chains?.some(c=>c.bid===b.id)))continue;
    const r=(b.w+b.d)/4+1.2;_p.set(b.x,game.height(b.x,b.z)+.2,b.z);_s.set(r,1,r);_q.identity();_m.compose(_p,_q,_s);this.wet.setMatrixAt(nw++,_m);}
  }
  this.buckets.count=nb;this.buckets.instanceMatrix.needsUpdate=true;this.wet.count=nw;this.wet.instanceMatrix.needsUpdate=true;this.springs.count=ns;this.springs.instanceMatrix.needsUpdate=true;
 }
 dispose(){for(const m of [this.flames,this.smoke,this.rings,this.buckets,this.wet,this.springs]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}
