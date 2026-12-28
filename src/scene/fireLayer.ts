/** Burning buildings, fields and woods: flames, smoke, the glow round them and the black they leave, and a cleared-ground ring for each firebreak.
 *  One instanced mesh for each, capped; places come from the fire state and the clock, nothing is saved. The look is flame.ts, shared by every fire. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {FIRE_RULES} from '../game/forces/fire';
import {STRATEGY_RULES,soakOf} from '../game/forces/fireSoak';
import {kindlings} from '../game/forces/kindling';
import {activeGridFires,cellCentre} from '../game/forces/fireGrid';
import {FORCES} from '../game/forces/rules';
import {cardGeometry,decalGeometry,flameClock,flameMaterial,glowMaterial,scorchMaterial,smokeMaterial} from './flame';
type Quality='low'|'med'|'high';
/** burning squares of ground drawn at once, and patches of burnt earth remembered */
const GROUND=220,MARKS=160,FLAMES=18,PUFFS=4,CAP=FIRE_RULES.maximumBurning,_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_c=new THREE.Color(),_e=new THREE.Euler();
// These translucent effects cast no shadows. Cull the entire animated
// envelope (including drifting smoke), not just its source point.
// Near detail follows quality while far fires still retain a recognizable cue.
function density(q:Quality,d2:number):readonly[number,number]{
 if(q==='high')return d2<90**2?[18,4]:d2<180**2?[10,3]:d2<300**2?[5,2]:[2,1];
 if(q==='med')return d2<90**2?[12,3]:d2<180**2?[7,2]:d2<300**2?[4,2]:[2,1];
 return d2<90**2?[8,2]:d2<180**2?[4,2]:[2,1];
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

 private flames:THREE.InstancedMesh;private smoke:THREE.InstancedMesh;private rings:THREE.InstancedMesh;private glow:THREE.InstancedMesh;private scorch:THREE.InstancedMesh;
 /** what has burnt here since the picture was opened: black for a season, then grown over */private marks=new Map<string,{x:number;y:number;z:number;r:number;at:number}>();private scene:THREE.Scene;
 /** FIRE2: buckets passed along a water chain, a ring on soaked roofs, a ring where the water is drawn */private buckets:THREE.InstancedMesh;private wet:THREE.InstancedMesh;private springs:THREE.InstancedMesh;
 constructor(scene:THREE.Scene){
  this.scene=scene;
  this.flames=new THREE.InstancedMesh(cardGeometry(),flameMaterial(),CAP*FLAMES+GROUND*5);
  this.smoke=new THREE.InstancedMesh(cardGeometry(),smokeMaterial(),CAP*(PUFFS*2+FLAMES+1)+GROUND);
  this.glow=new THREE.InstancedMesh(decalGeometry(),glowMaterial(),CAP+GROUND);
  this.scorch=new THREE.InstancedMesh(decalGeometry(),scorchMaterial(),CAP+GROUND+MARKS);
  // earth first, then light, then smoke, then flame
  this.scorch.renderOrder=1;this.glow.renderOrder=2;this.smoke.renderOrder=11;this.flames.renderOrder=12;
  for(const m of [this.flames,this.smoke,this.glow,this.scorch])m.setColorAt(0,_c.set(1,1,1));
  const ring=new THREE.RingGeometry(.82,1,24);ring.rotateX(-Math.PI/2);
  this.rings=new THREE.InstancedMesh(ring,new THREE.MeshBasicMaterial({color:'#c8b27a',transparent:true,opacity:.55,depthWrite:false,side:THREE.DoubleSide}),FIRE_RULES.maximumBreaks);
  this.buckets=new THREE.InstancedMesh(new THREE.SphereGeometry(.3,6,5),new THREE.MeshBasicMaterial({color:'#5aa9e6',transparent:true,opacity:.9,depthWrite:false}),STRATEGY_RULES.maxChains*STRATEGY_RULES.maxCrew*2);
  const wetRing=new THREE.RingGeometry(.9,1,28);wetRing.rotateX(-Math.PI/2);
  this.wet=new THREE.InstancedMesh(wetRing,new THREE.MeshBasicMaterial({color:'#4aa3df',transparent:true,opacity:.5,depthWrite:false,side:THREE.DoubleSide}),64);
  this.springs=new THREE.InstancedMesh(wetRing,new THREE.MeshBasicMaterial({color:'#8ed0ff',transparent:true,opacity:.7,depthWrite:false,side:THREE.DoubleSide}),STRATEGY_RULES.maxChains);
  for(const [m,n] of [[this.flames,'fire-flames'],[this.smoke,'fire-smoke'],[this.glow,'fire-glow'],[this.scorch,'fire-scorch'],[this.rings,'fire-breaks'],[this.buckets,'fire-buckets'],[this.wet,'fire-soaked'],[this.springs,'fire-water']] as const){m.name=n;m.count=0;m.frustumCulled=false;m.castShadow=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}
 }
 /** `surface` gives places on the drawn building, so flames grow out of its real roof. */
 sync(game:Game,t:number,camera?:THREE.Camera,quality:Quality='high',surface?:(id:number,n:number)=>Float32Array|null){
  flameClock.value=t%4096;const f=game.state.fires,ground=activeGridFires(game),kindled=kindlings(game);if(!f||!kindled.length&&!f.burning.length&&!f.breaks.length&&!f.chains?.length&&!ground.length&&!this.marks.size){this.flames.count=this.smoke.count=this.glow.count=this.scorch.count=this.rings.count=this.buckets.count=this.wet.count=this.springs.count=0;return;}
  this.cameraReady=!!camera;
  if(camera){camera.updateMatrixWorld(true);this.frustum.setFromProjectionMatrix(this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));this.eye.setFromMatrixPosition(camera.matrixWorld);}
  // An idle fire system shouldn't walk every building/worker or upload an empty mesh.
  const fireIds=new Set(f.burning.map(b=>b.bid));
  for(const ch of f.chains??[])fireIds.add(ch.bid);for(const k of kindled)fireIds.add(k.bid);
  const buildings=new Map<number,Game['state']['buildings'][number]>();
  if(fireIds.size)for(const b of game.state.buildings)if(fireIds.has(b.id)){buildings.set(b.id,b);if(buildings.size===fireIds.size)break;}
  let nf=0,ns=0,ng=0,nm=0;const now=game.state.time;
  const flame=(x:number,y:number,z:number,wide:number,tall:number,hot:number,solid:number,lean:number)=>{if(nf>=this.flames.instanceMatrix.count)return;_p.set(x,y,z);_q.setFromEuler(_e.set(Math.sin(lean)*.16,0,Math.cos(lean*1.3)*.16));_s.set(wide,tall,1);_m.compose(_p,_q,_s);this.flames.setMatrixAt(nf,_m);this.flames.setColorAt(nf++,_c.setRGB(hot,solid,0));};
  const puff=(x:number,y:number,z:number,size:number,shade:number,thick:number,shape:number)=>{if(ns>=this.smoke.instanceMatrix.count)return;_p.set(x,y-size*.5,z);_q.identity();_s.set(size,size,1);_m.compose(_p,_q,_s);this.smoke.setMatrixAt(ns,_m);this.smoke.setColorAt(ns++,_c.setRGB(shade,thick,shape));};
  const flat=(m:THREE.InstancedMesh,i:number,x:number,y:number,z:number,r:number,a:number,b:number)=>{_p.set(x,y,z);_q.identity();_s.set(r,1,r);_m.compose(_p,_q,_s);m.setMatrixAt(i,_m);m.setColorAt(i,_c.setRGB(a,b,0));};
  const mark=(key:string,x:number,y:number,z:number,r:number)=>{const old=this.marks.get(key);if(old){old.at=now;old.r=r;return;}if(this.marks.size>=MARKS)this.marks.delete(this.marks.keys().next().value!);this.marks.set(key,{x,y,z,r,at:now});};
  // not yet alight: a flame here and there that grows, and more and more smoke; it smoulders when nobody tends it
  for(const k of kindled){const bld=buildings.get(k.bid);if(!bld||!this.visible(k.x,bld.y+3,k.z,14))continue;const seats=surface?.(k.bid,6),tended=now-k.last<1.5,n=Math.min(6,1+Math.floor(k.at*6)),seed=k.bid*1.7;
   for(let i=0;i<n;i++){const a=seed+i*.7,x=seats&&i*3<seats.length?seats[i*3]:k.x+Math.cos(a)*bld.w*.42,y=seats&&i*3<seats.length?seats[i*3+1]:bld.y+1.7,z=seats&&i*3<seats.length?seats[i*3+2]:k.z+Math.sin(a)*bld.d*.42,tall=(.35+k.at*1.1)*(tended?1:.35);
    flame(x,y-tall*.2,z,tall*.7,tall,.2,.85,t*1.9+i*2.1);for(let j=0;j<2;j++){const q=(t*.22+j/2+i*.31)%1;puff(x+q*q*1.6,y+.3+q*(2.5+k.at*3),z,(.5+q*1.8)*(.6+k.at),.1+q*.2,(1-q)*Math.min(1,q*7)*(.35+k.at*.5),i*.37+j);}}
  }
  for(const b of f.burning.slice(0,CAP)){
   const bld=buildings.get(b.bid),foot=bld?bld.y:game.height(b.x,b.z),wall=!!bld&&['palisade','gate','stonewall'].includes(bld.type),high=wall?1.5:2.3,top=foot+high,seed=b.id*1.7;
   const hw=Math.max(.7,(bld?bld.w:3)/2),hd=Math.max(.7,(bld?bld.d:3)/2),grow=Math.min(1,.25+b.progress*1.4),reach=Math.hypot(hw,hd);
   mark('b'+b.bid,b.x,foot+.07,b.z,reach*1.15);
   if(!this.visible(b.x,top+5,b.z,16+reach))continue;
   const [flameN,puffN]=density(quality,this.distanceSquared(b.x,top,b.z));
   const near=flameN>=8,seats=bld?surface?.(b.bid,flameN)??null:null;
   for(let i=0;i<flameN;i++){
    const a=seed+i*2.399,ph=a*5.3+i*1.9,size=.65+((i*53)%7)/9;let x:number,y:number,z:number;
    if(seats&&i*3<seats.length){x=seats[i*3];y=seats[i*3+1];z=seats[i*3+2];}
    else if(wall){const along=((i+.5)/flameN-.5)*2;x=b.x+along*hw*.9;z=b.z+Math.sin(ph)*.12;y=foot+(i%3?high*.75:.1);}
    else{const r=.12+((i*37)%10)/14;x=b.x+Math.cos(a)*hw*r;z=b.z+Math.sin(a)*hd*r;y=foot+high*(1.08-.62*r);}
    // it takes hold in one place and spreads: the first tongues are up before the last
    const here=Math.max(0,Math.min(1,(grow*1.35-i/flameN*.75)*1.5));if(here<=.05)continue;
    if(near)puff(x,y+.1,z,(wall?1.1:1.9)*(.7+here*.5),.012,.62*here,i*.29+seed);
    const tall=(wall?1.6:2.5)*size*(.45+here*.75);flame(x,y-tall*.2,z,tall*(.62+((i*31)%5)*.08),tall,.15+grow*.4,.6+here*.4,t*1.7+ph);}
   // soot clings to the timbers, smoke rolls off above and thins as it drifts
   puff(b.x,foot+high*.8,b.z,reach*2.1,.03,.18+b.progress*.3,seed);
   for(let i=0;i<puffN*2;i++){const k=(t*.16+i/(puffN*2)+seed)%1;puff(b.x+Math.sin(seed+i*2.1)*hw*.5+k*k*4.5,top+.4+k*8.5,b.z+Math.cos(seed+i*1.7)*hd*.5,(2.2+k*5.5)*(.7+grow*.5),.04+k*.16,Math.pow(1-k,.7)*Math.min(1,k*7)*(.65+grow*.45),i*.37+seed);}
   if(ng<this.glow.instanceMatrix.count)flat(this.glow,ng++,b.x,foot+.12,b.z,reach+1.5+grow*2.5,0,.2*grow);
  }
  // Fields, grass and woods on fire: low flames along the burning squares.
  const cell=FORCES.fireGrid.cell;let shown=0;
  for(const g of ground){
   for(let i=0;i<g.cells.length&&shown<GROUND;i++){
    const id=g.cells[i],c=cellCentre(game,id),y=game.height(c.x,c.z);mark('g'+id,c.x,y+.09,c.z,cell*.72);
    if(!this.visible(c.x,y+2,c.z,cell+5))continue;shown++;
    const n=Math.min(5,density(quality,this.distanceSquared(c.x,y,c.z))[0]);
    for(let k=0;k<n;k++){const a=id*2.399+k*2.399,rr=cell*(.12+.1*k),x=c.x+Math.cos(a)*rr,z=c.z+Math.sin(a)*rr,tall=.75+((id+k*3)%5)*.16;flame(x,game.height(x,z)-.12,z,tall*1.15,tall*1.6,.2,.9,t*1.5+a);}
    const k=(t*.13+id*.37)%1;puff(c.x+k*4,y+.8+k*6,c.z+Math.sin(id)*1.5,1.6+k*4,.16+k*.2,(1-k)*Math.min(1,k*6)*.42,id*.17);
    if(ng<this.glow.instanceMatrix.count)flat(this.glow,ng++,c.x,y+.14,c.z,cell*.8,0,.12);
   }
  }
  const fades=450;for(const [key,k] of this.marks){const old=now-k.at;if(old<0||old>fades){this.marks.delete(key);continue;}if(nm>=this.scorch.instanceMatrix.count||!this.visible(k.x,k.y,k.z,k.r+1))continue;flat(this.scorch,nm++,k.x,k.y,k.z,k.r,Math.max(0,1-old/40),.78*(1-(old/fades)**2));}
  counts(this.flames,nf,true);counts(this.smoke,ns,true);counts(this.glow,ng,true);counts(this.scorch,nm,true);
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
 dispose(){for(const m of [this.flames,this.smoke,this.glow,this.scorch,this.rings,this.buckets,this.wet,this.springs]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();}}
}
