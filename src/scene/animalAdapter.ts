import type {WalkerContacts} from './walkerContacts';
/** Bridges the game's Critter / Livestock / fishing-ground state to the instanced animal rig layer. Reads real state only; draws, never mutates.
 * `?animals=legacy` (or localStorage hearthwild.animals=legacy) keeps the old merged low-poly meshes. */
import * as THREE from 'three';
import {AnimalRigLayer,tierForDistance} from './animalRigLayer';
import {entryFor,hasEntry} from './animalCatalog';
import {lookFor,MotionTracker,type Look} from './animalLife';
import {shoalFor,type FishKind} from './fishShoal';
import {BIRDS} from './animalFlyers';
import {QUADS,type QuadId} from './animalSpecs';
import {hashSeed} from './buildingParts';
import type {Gait} from './animalPose';
import {advancePhase,turnToward,slopePitch,easeTo,turnLean,angleDiff,shouldSnapPresentation} from './animalMotion';

import {BeastStage} from './beast/stage';
import {beastStride,gaitAt,type BeastGait} from './beast/move';
import {anatomy} from './beast/frame';
import type {HaulLayer} from './haul/haulLayer';
import {seatOf,type Gear} from './haul/models';
export type AnimalSet='beast'|'rig'|'legacy';
export function readAnimalSet():AnimalSet{
 try{const q=typeof location!=='undefined'?new URLSearchParams(location.search).get('animals'):null;if(q==='legacy'||q==='rig'||q==='beast')return q;}catch{/* fall through */}
 try{const s=typeof localStorage!=='undefined'?localStorage.getItem('hearthwild.animals'):null;if(s==='legacy'||s==='rig'||s==='beast')return s;}catch{/* fall through */}
 return 'beast';
}
/** Models face +X; the sim's facing is atan2(vx,vz) (forward = +Z at facing 0). */
/** Surface ripple rings around fish read as stray circles; off. */
const RIPPLES_ON=false;
export const FACING_OFFSET=-Math.PI/2;
export type AnimalRow={c:{id:number;species:string;x:number;y:number;z:number;facing:number;scale:number;hp:number;fly:number;beh?:{st:string};vx?:number;vz?:number;adultScale?:number;sex?:'female'|'male'};domestic:boolean;
 /** 0 spring .. 3 winter and progress within it */season:number;within:number;shore:boolean;/** a working animal: what it wears, and who rides it (it then stands exactly where the rider's unit stands) */gear?:Gear;rider?:number;plough?:boolean};
/** Max heading change rate (rad/s) at walk/trot/gallop. */
const TURN_RATE=[2.4,3.2,2.2] as const;
const bucket=(n:number)=>Math.round(n*4)/4;
/** Kept animals show what wild ones do not: patches and odd colours. */
function patchOf(k:QuadId,id:number):[string,number]|null{const h=hashSeed(id,'patch')%100,a=.36+(hashSeed(id,'much')%100)*.0032;switch(k){case 'cattle':return h<48?['#e6dcc6',a]:h<60?['#2a211b',a+.25]:null;case 'goat':return h<34?['#e8dfcd',a]:h<56?['#a8703f',a]:h<68?['#ded4c0',.95]:null;case 'boar':return h<40?['#3a2c24',a]:null;case 'horse':return h<14?['#e8e0d0',a]:h<30?['#9a938a',.95]:h<44?['#3a261a',.95]:null;case 'sheep':return h<12?['#4a3a2e',.95]:null;default:return null;}}
export class AnimalAdapter{
 readonly layer:AnimalRigLayer;readonly motion=new MotionTracker();private smooth=new Map<number,{x:number;y:number;z:number;f:number;phase:number;pitch:number;roll:number}>();private wallT=0;private looks=new Map<string,Look|null>();stats={animals:0};
 /** jointed bodies with one smooth skin; birds stay with the first rig */
 readonly beasts:BeastStage|null;haul:HaulLayer|null=null;/** where riders sit, by unit */readonly seats=new Map<number,{y:number;z:number;phase:number}>();private _m=new THREE.Matrix4();private posed=new Map<number,number>();
 constructor(scene:THREE.Scene,set:AnimalSet='beast'){this.layer=new AnimalRigLayer(scene);this.beasts=set==='beast'?new BeastStage():null;if(this.beasts)scene.add(this.beasts.root);}
 private look(r:AnimalRow){
  const k=r.c.id+':'+r.c.species+':'+(r.domestic?1:0)+':'+r.season+':'+bucket(r.within)+':'+r.c.scale.toFixed(2);
  let l=this.looks.get(k);if(l===undefined){l=lookFor({id:r.c.id,species:r.c.species,scale:r.c.scale,...(r.c.adultScale?{adultScale:r.c.adultScale}:{}),...(r.c.sex?{sex:r.c.sex}:{})},r.domestic,r.season,bucket(r.within));if(this.looks.size>4000)this.looks.clear();this.looks.set(k,l);}
  return l;
 }
 frame(rows:readonly AnimalRow[],camera:THREE.Vector3,now:number,wall:number=now,contacts?:WalkerContacts|null){
  const L=this.layer;L.beginFrame();this.beasts?.begin();this.seats.clear();let near=0;this.stats.animals=rows.length;
  // Presentation smoothing: sim positions arrive in discrete steps, so ease the drawn position/heading toward them every frame (snap on teleports).
  const dtw=this.wallT?Math.min(.1,Math.max(0,wall-this.wallT)):0;this.wallT=wall;
  const ease=1-Math.exp(-dtw*14),kf=1-Math.exp(-dtw*9),seenIds=new Set<number>();
  for(const r of rows){
   const c=r.c,look=this.look(r);if(!look||!hasEntry(look.species))continue;
   const e=entryFor(look.species),dist=Math.hypot(c.x-camera.x,c.z-camera.z),tier=tierForDistance(dist),corpse=c.hp<=0;
   const bird=c.species==='bird',flying=bird&&c.y-0>0&&c.fly>0;
   const mot=this.motion.step(c.id,c.x,c.z,now,e.gait,e.herbivore,r.shore,look.seed,c.beh?.st,Math.hypot(c.vx??0,c.vz??0));
   let gait:Gait|'fly'|'swim'|'glide'=corpse?'dead':mot.gait==='idle'?mot.idle:mot.gait,phase=mot.phase;
   if(bird&&!corpse){const sp=BIRDS[look.species as 'duck'];gait=flying?(look.species==='raptor'?'glide':'fly'):mot.gait==='idle'?'idle':'walk';phase=(now*sp.hz*(flying?1:.3)+look.seed%10/10)%1000;}
   let sm=this.smooth.get(c.id);seenIds.add(c.id);const kp=r.rider===undefined?ease:1;
   if(!sm||shouldSnapPresentation(Math.hypot(c.x-sm.x,c.z-sm.z),Math.hypot(c.vx??0,c.vz??0))){sm={x:c.x,y:c.y,z:c.z,f:c.facing,phase:phase,pitch:0,roll:0};this.smooth.set(c.id,sm);}
   else{
    const px=sm.x,pz=sm.z;sm.x+=(c.x-sm.x)*kp;sm.z+=(c.z-sm.z)*kp;sm.y+=(c.y-sm.y)*kp;
    const pf=sm.f,py=sm.y;if(Math.hypot(c.vx??0,c.vz??0)>.05||Math.abs(Math.atan2(Math.sin(c.facing-sm.f),Math.cos(c.facing-sm.f)))>1.2)sm.f=turnToward(sm.f,c.facing,dtw,TURN_RATE[mot.gait==='trot'?1:mot.gait==='gallop'?2:0],9);void kf;if(r.rider!==undefined)sm.f=c.facing;
    if(!bird&&!corpse&&mot.gait!=='idle'){const st=this.beasts&&QUADS[look.species as QuadId]?beastStride(anatomy(QUADS[look.species as QuadId]),mot.gait as BeastGait,mot.speed/look.size)*look.size:e.gait.stride[mot.gait==='walk'?0:mot.gait==='trot'?1:2];const dd=Math.hypot(sm.x-px,sm.z-pz);sm.phase=advancePhase(sm.phase,Math.min(dd,st*.17),st); // never more than a sixth of a stride a picture: at fast speeds the legs would seem to stand still
    if(dtw>0){sm.pitch=easeTo(sm.pitch,slopePitch(sm.y-py,dd),dtw,5);const tr=angleDiff(sm.f,pf)/dtw;sm.roll=easeTo(sm.roll,turnLean(tr,dd/dtw),dtw,6);}}else if(!bird&&!corpse){sm.pitch=easeTo(sm.pitch,0,dtw,5);sm.roll=easeTo(sm.roll,0,dtw,6);}
    if(!bird&&!corpse)phase=sm.phase;
   }
   const size=look.size;
   if(contacts&&!bird&&!corpse&&!flying){
    const spec=QUADS[look.species as QuadId];
    if(spec)contacts.write(sm.x,sm.y,sm.z,Math.min(1.85,(spec.real.trunk*.45+.38)*size),true);
   }
   const age=look.age;
   if(this.beasts&&QUADS[look.species as QuadId]){
    const kind=look.species as QuadId,A=anatomy(QUADS[kind]);let g:BeastGait=corpse?'dead':mot.gait==='idle'?mot.idle as BeastGait:gaitAt(A,Math.max(.08,mot.speed/size)),q:0|1|2|3=dist<75?2:3,close=dist<28&&near++<60; // one plain cut for near and middle distance: animals of the same make as the block people
    // calm beasts lie down for a while and chew
    const rests=c.beh?.st==='rest'||c.beh?.st==='sleep'||c.beh?.st==='ruminate';if(!corpse&&mot.gait==='idle'&&(rests||(g==='idle'||g==='graze')&&e.herbivore&&!c.beh&&hashSeed(c.id,Math.floor(now/45+c.id*.37),'lie')%100<26))g='lie';
    if((r.rider!==undefined||r.gear?.ride||r.gear?.yoke)&&(g==='graze'||g==='lie'||g==='drink'))g='idle'; // under a rider the head stays up
    const last=this.posed.get(c.id)??-9,hz=close?0:q===2?1/24:1/10,hold=wall-last<hz;if(!hold)this.posed.set(c.id,wall);
    const row=this.beasts.beast({id:c.id,species:kind,sex:look.sex,horns:look.horns,x:sm.x,y:sm.y,z:sm.z,yaw:sm.f,size,age,q,gait:g,phase,speed:mot.speed/size,t:now,seed:look.seed%1000,tint:look.coat.tint,winter:look.coat.winter,spots:look.coat.spots,patch:r.domestic?patchOf(kind,c.id):null,pitch:corpse?0:sm.pitch,roll:corpse?0:sm.roll,hold},Math.max(dtw,last>0?Math.min(.2,wall-last):0));
    if(r.gear&&this.haul){const at=this.beasts.crowd.skinAt(row),P=this.beasts.crowd.poseArray;this.haul.tack(c.id,kind,r.gear,P,at,sm.x,sm.y,sm.z,sm.f,size);if(r.plough)this.haul.plough(c.id,this._m.makeRotationY(sm.f).setPosition(sm.x,sm.y,sm.z));
     if(r.rider!==undefined){const s=seatOf(kind),o=at+12;this.seats.set(r.rider,{y:(P[o+5]*s.y+P[o+6]*s.z+P[o+7])*size,z:(P[o+9]*s.y+P[o+10]*s.z+P[o+11])*size,phase:phase-Math.floor(phase)});}}
    continue;
   }
   const posed=tier===2?null:e.pose(look.sex,look.seed,{gait,phase,t:now,seed:c.id,age});
   const lift=posed?posed.lift:(e.pose(look.sex,look.seed,{gait:'idle',phase:0,t:0,seed:c.id,age:1}).lift);
   const corpseShift=corpse?(QUADS[look.species as QuadId]?.T?.[3]?.[3]??.15)*.95:0;
   L.add({model:e.rig(look.sex,look.seed),x:sm.x,y:corpse?sm.y+corpseShift*size:sm.y,z:sm.z,facing:sm.f+FACING_OFFSET,size,mats:posed?.mats,lift:corpse?0:lift,tier,fly:flying,
    coat:{spots:look.coat.spots,winter:look.coat.winter,seed:look.coat.seed,tint:look.coat.tint,scale:look.coat.scale},rx:corpse?Math.PI/2:tier===2?0:sm.roll,rz:corpse||bird?0:tier===2?0:sm.pitch,
    hidden:look.horns?undefined:['hornL','hornR']});
  }
  this.motion.prune();for(const id of this.smooth.keys())if(!seenIds.has(id))this.smooth.delete(id);if(this.posed.size>2000)this.posed.clear();L.endFrame();this.beasts?.end(false);
 }
 dispose(){this.layer.dispose();this.beasts?.dispose();}
}
type Water={groundAt?:(x:number,z:number)=>number;waterAt(x:number,z:number):number};
/** Fish in the fishing grounds, replacing the grey marker wedge. */
export class FishAdapter{
 readonly layer:AnimalRigLayer;private ripples:THREE.InstancedMesh;private cap=320;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){
  this.scene=scene;this.layer=new AnimalRigLayer(scene,false,{opacity:.72,renderOrder:3});
  const g=new THREE.RingGeometry(.82,1,20);g.rotateX(-Math.PI/2);
  this.ripples=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}),this.cap);
  this.ripples.frustumCulled=false;this.ripples.renderOrder=4;this.ripples.count=0;this.ripples.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(this.cap*3),3);scene.add(this.ripples);
 }
 private wakes:{x:number;y:number;z:number;facing:number}[]=[];
 /** A moving boat leaves a short wake: three expanding rings behind the stern (drawn on the next frame). */
 wake(x:number,y:number,z:number,facing:number){if(this.wakes.length<48)this.wakes.push({x,y,z,facing});}
 private m=new THREE.Matrix4();private q=new THREE.Quaternion();private e=new THREE.Euler();private p=new THREE.Vector3();private s=new THREE.Vector3();private col=new THREE.Color();
 frame(nodes:readonly {id:number;x:number;z:number;amount:number;maxAmt?:number;scale?:number}[],water:Water,camera:THREE.Vector3,now:number,visible:(x:number,z:number)=>boolean,maxPerNode=Infinity,limit=nodes.length){
  const L=this.layer;L.beginFrame();let ri=0;
  for(let ni=0;ni<limit&&ni<nodes.length;ni++){const n=nodes[ni];
   if(!(n.amount>=1)||!visible(n.x,n.z))continue;
   const dist=Math.hypot(n.x-camera.x,n.z-camera.z);if(dist>45)continue;
   const {fish,ripples}=shoalFor(n,now),tier=tierForDistance(dist),surf=water.waterAt(n.x,n.z);
   for(let fi=0;fi<fish.length&&fi<maxPerNode;fi++){const f=fish[fi];
    // nobody swims up the bank: a fish whose ring leads over it turns in towards the middle
    if(water.groundAt){let k=1;const ox=f.x-n.x,oz=f.z-n.z;while(k>.05&&water.groundAt(n.x+ox*k,n.z+oz*k)>water.waterAt(n.x+ox*k,n.z+oz*k)-.5)k-=.24;if(k<=.05)k=0;f.x=n.x+ox*k;f.z=n.z+oz*k;if(!k&&fi>0)continue;}
    const e=entryFor(f.kind),rig=e.rig('f',1),posed=tier===2?null:e.pose('f',1,{gait:f.leaping?'swim':'swim',phase:f.phase,t:now,seed:n.id,age:1});
    const sizeK=f.size,y=surf-f.depth;
    L.add({model:rig,x:f.x,y,z:f.z,facing:f.facing,size:sizeK,mats:posed?.mats,lift:0,tier,rz:f.pitch,coat:{spots:0,winter:0,seed:(n.id%97)/97,tint:f.leaping?[1,1,1]:[.5,.66,.68],scale:1.4}});
   }
   for(const r of (RIPPLES_ON?(maxPerNode<fish.length?ripples.slice(0,maxPerNode):ripples):[])){if(ri>=this.cap)break;const k=r.age/r.life,rad=r.radius+r.age*.5;
    this.p.set(r.x,surf+.03,r.z);this.s.set(rad,1,rad);this.q.identity();this.m.compose(this.p,this.q,this.s);this.ripples.setMatrixAt(ri,this.m);
    const a=Math.max(0,1-k)*.9;this.col.setRGB(a,a,a);this.ripples.setColorAt(ri,this.col);ri++;}
  }
  for(const w of this.wakes)for(let k=0;k<3&&ri<this.cap;k++){
   const back=1.7+k*.8,fx=Math.sin(w.facing),fz=Math.cos(w.facing),rad=.5+k*.4+.15*Math.sin(now*3+k);
   this.p.set(w.x-fx*back,w.y+.03,w.z-fz*back);this.s.set(rad,1,rad*.8);this.q.setFromAxisAngle(new THREE.Vector3(0,1,0),w.facing);this.m.compose(this.p,this.q,this.s);this.ripples.setMatrixAt(ri,this.m);
   const a=(1-k/3)*.6;this.col.setRGB(a,a,a);this.ripples.setColorAt(ri,this.col);ri++;}
  this.wakes.length=0;
  L.endFrame();this.ripples.count=ri;this.ripples.visible=ri>0;this.ripples.instanceMatrix.needsUpdate=true;if(this.ripples.instanceColor)this.ripples.instanceColor.needsUpdate=true;
 }
 dispose(){this.layer.dispose();this.scene.remove(this.ripples);this.ripples.geometry.dispose();(this.ripples.material as THREE.Material).dispose();}
}
void hashSeed;void (null as unknown as FishKind);
