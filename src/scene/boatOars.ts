import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import type {Riverboat} from '../game/boats';
import type {SceneResidency} from './sceneResidency';
import {boatClass} from '../game/boatClasses';
import {driveOf} from '../game/boats';
import {sailInSight} from '../game/sea/sight';
import {shipDesign} from '../game/navalClasses';
import {sailingWind} from '../game/boatSailing';
import {planTemplate} from '../game/ships/sections';
import {DECKS} from '../game/ships/decks';
import {HULL_OAR_PAIRS} from './shipHulls';
import {smoothTime} from './seaClock';
import {BOAT_MOTION,oarLayout,oarPose,rowerLean,sailTrim,strokePhase,bob} from './boatMotion';

/**
 * E2 animated oars and rowers. Two shared instanced meshes for every hull in view (live boats and abstract trade ships):
 * per-instance matrices only, no per-boat mesh, no texture. Oars of one hull share one stroke phase; rowers lean with it.
 */
export const BOAT_ANIM_ART={maximumOars:768,maximumRowers:256,droop:.38}as const;
function oarGeometry(){const shaft=new THREE.BoxGeometry(1,.05,.05).translate(.5,0,0),blade=new THREE.BoxGeometry(.28,.03,.13).translate(.88,0,0),g=mergeGeometries([shaft,blade])!;shaft.dispose();blade.dispose();return g;}
function rowerGeometry(){const body=new THREE.BoxGeometry(.34,.5,.26).translate(0,.25,0),head=new THREE.BoxGeometry(.2,.2,.2).translate(0,.62,0),g=mergeGeometries([body,head])!;body.dispose();head.dispose();return g;}
const _m=new THREE.Matrix4(),_l=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(0,0,0,'YXZ'),_p=new THREE.Vector3(),_s=new THREE.Vector3();
/** World matrix of a hull: position, facing, heel (roll about the keel) and a small pitch. */
export function hullMatrix(out:THREE.Matrix4,x:number,y:number,z:number,facing:number,heel=0,pitch=0){_e.set(pitch,facing,heel,'YXZ');_q.setFromEuler(_e);_p.set(x,y,z);_s.set(1,1,1);return out.compose(_p,_q,_s);}
/** Live boat pose for art: heel and yard trim from the real wind and its raised, drawing sail; bob from time. */
export function liveBoatPose(g:Game,b:Riverboat){const rig=b.sailRig,raised=!!rig?.raised&&rig.condition>0,time=smoothTime(g);if(!raised){const o=bob(time,b.id);return{heel:0,yaw:0,draws:false,y:o.y,pitch:o.pitch};}const w=sailingWind(g,b),t=sailTrim(b.facing,{toward:w.directionRadians,strength:w.strength,season:0,gale:w.gale},true),o=bob(time,b.id,w.strength);return{heel:t.heel,yaw:t.yaw,draws:t.draws,y:o.y,pitch:o.pitch};}
/** World matrix of a live hull with heel, bob and pitch: shared by the hull, rig and oar layers so they move together. */
export function liveHullMatrix(g:Game,b:Riverboat,out:THREE.Matrix4,lift=-.12){const p=liveBoatPose(g,b);return hullMatrix(out,b.x,g.waterAt(b.x,b.z)+lift+p.y,b.z,b.facing,p.heel+leanOf(b),p.pitch);}
/** A ship with water in her leans. */
export const leanOf=(b:Riverboat)=>b.leak?(b.id%2?1:-1)*.1*(1-b.hp/boatClass(b).maxHp):0;
/** Hull envelope used to lay out oars: a commissioned design's length and beam, else the base class. */
export function hullEnvelope(g:Game,b:Riverboat){const v=(g.state as {naval?:{vessels?:{boatId:number;design:string}[]}}).naval?.vessels?.find(x=>x.boatId===b.id),d=v&&shipDesign(v.design);if(d)return{length:d.length,beam:d.beam,pairs:HULL_OAR_PAIRS[d.id]};const c=boatClass(b);return{length:c.length*.85,beam:c.beam*.8,pairs:driveOf(b.planId)?.oars===false?0:undefined as number|undefined};}/* a ship built without benches shows no oars */

/** All vessel layers consume the same sight check. A remembered inlet cannot
 * reveal a live foreign crew through its hull, oars, sail or shadow. */
export function visibleBoats(g:Game,out:Riverboat[]=[],view?:SceneResidency) {
  out.length=0;
  for(const b of g.state.boats??[]){
    if(b.hp<=0||(b.team!==0&&!sailInSight(g,b)))continue;
    if(view&&!view.effect(b.x,g.waterAt(b.x,b.z),b.z))continue;
    out.push(b);
  }
  return out;
}

/** height over the water and distance from the middle where the oar rests, in metres of the recipe */
const ROWLOCK:Readonly<Record<string,readonly [number,number]>>={warCanoe:[.42,.74],longship:[.62,.95],galley:[.63,.9],greatGalley:[.75,1.3]};
/** Where in the stroke each hull's crew is: the people at the oars follow it (peopleAdapter.ts). */
export const strokes=new Map<number,number>();
const blend=(phase:number,k:number)=>{const a=oarPose(phase,true),b=oarPose(phase,false);return{sweep:b.sweep+(a.sweep-b.sweep)*k,lift:b.lift+(a.lift-b.lift)*k};};
export class BoatOars{
 readonly oars:THREE.InstancedMesh;readonly rowers:THREE.InstancedMesh;private scene:THREE.Scene;private nOars=0;private nRowers=0;
 private last=new Map<number,{x:number;z:number;t:number;pace:number;phase:number;out:number}>();
 constructor(scene:THREE.Scene,timber:THREE.Material,cloth?:THREE.Material){this.scene=scene;
  this.oars=new THREE.InstancedMesh(oarGeometry(),timber,BOAT_ANIM_ART.maximumOars);this.rowers=new THREE.InstancedMesh(rowerGeometry(),cloth??timber,BOAT_ANIM_ART.maximumRowers);
  for(const m of[this.oars,this.rowers]){m.count=0;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}this.oars.name='boat-oars';this.rowers.name='boat-rowers';}
 begin(){this.nOars=0;this.nRowers=0;}
 /** Oars for one hull at matrix `hull`; `deckY` is the rowlock height above the hull origin. */
 addOars(hull:THREE.Matrix4,length:number,beam:number,phase:number,moving:boolean,deckY=.5,pairs?:number,oarLength?:number,out=moving?1:0){
  const L=oarLayout(length,beam),n=pairs??L.pairs,len=oarLength??L.length,pose=blend(phase,out);
  for(let i=0;i<n;i++){const z=n===1?0:L.span*(.5-i/(n-1));
   for(const side of[1,-1]){if(this.nOars>=BOAT_ANIM_ART.maximumOars)return;
    _e.set(0,side>0?pose.sweep:Math.PI-pose.sweep,-(BOAT_ANIM_ART.droop-pose.lift),'YXZ');_q.setFromEuler(_e);_p.set(side*L.half*.92,deckY,z);_s.set(len,1,1);_l.compose(_p,_q,_s);
    _m.multiplyMatrices(hull,_l);this.oars.setMatrixAt(this.nOars++,_m);}}
 }
 /** Oars of a ship with benches: each goes from its rower's hands over the rail, or through its port, down to the water. */
 addRowed(hull:THREE.Matrix4,art:string,k:number,seats:readonly [number,number,number,number],phase:number,moving:boolean,run=moving?1:0){const [z0,z1,x,n]=seats,[y,out]=ROWLOCK[art]??[.55,.9],pose=blend(phase,run),len=(y*k+.35)/Math.sin(BOAT_ANIM_ART.droop)+.2;
  for(let i=0;i<n;i++){const z=(n>1?z1+(z0-z1)*i/(n-1):z0)*k-.35;for(const side of[1,-1]){if(this.nOars>=BOAT_ANIM_ART.maximumOars)return;_e.set(0,side>0?pose.sweep:Math.PI-pose.sweep,-(BOAT_ANIM_ART.droop-pose.lift),'YXZ');_q.setFromEuler(_e);_s.set(len,1,1);const back=(out-x)*k*.8;_p.set(side*(out*k-back*Math.cos(pose.sweep)),y*k+back*Math.sin(BOAT_ANIM_ART.droop-pose.lift),z+back*Math.sin(pose.sweep)*side);_s.x=len+back;_l.compose(_p,_q,_s);_m.multiplyMatrices(hull,_l);this.oars.setMatrixAt(this.nOars++,_m);}}
 }
 /** One seated figure at a hull-local seat, leaning fore-aft with the stroke. */
 addRower(hull:THREE.Matrix4,x:number,y:number,z:number,lean:number,facingAft=true){if(this.nRowers>=BOAT_ANIM_ART.maximumRowers)return;_e.set(-lean,facingAft?Math.PI:0,0,'YXZ');_q.setFromEuler(_e);_p.set(x,y,z);_s.set(1,1,1);_l.compose(_p,_q,_s);_m.multiplyMatrices(hull,_l);this.rowers.setMatrixAt(this.nRowers++,_m);}
 /** Live boats: oars out and pulling while the hull moves without a drawing sail; shipped (blades up) when it lies still. */
 private hm=new THREE.Matrix4();
 /** Oars are run out and taken in, not switched: 0 shipped, 1 pulling. */
 private ship(id:number,moving:boolean,dt:number){const l=this.last.get(id);if(!l)return moving?1:0;l.out+=((moving?1:0)-l.out)*(1-Math.exp(-Math.max(0,dt)*3));return l.out;}
 syncLive(g:Game,matrixOf:(b:Riverboat)=>THREE.Matrix4|null=b=>liveHullMatrix(g,b,this.hm),boats:readonly Riverboat[]=visibleBoats(g)){const t=smoothTime(g),seen=new Set<number>();
  for(const b of boats){const hull=matrixOf(b);if(!hull)continue;seen.add(b.id);
   const prev=this.last.get(b.id),dt=prev?t-prev.t:0,now=prev&&dt>1e-3?Math.min(1,Math.hypot(b.x-prev.x,b.z-prev.z)/dt/3):prev?.pace??0,/* the beat follows her pace slowly, and runs on from where it was: counted from the clock it leapt with every change of pace */ease=1-Math.exp(-Math.max(0,dt)*1.6),pace=prev?prev.pace+(now-prev.pace)*ease:now,beat=BOAT_MOTION.strokeFast+(BOAT_MOTION.strokeSlow-BOAT_MOTION.strokeFast)*(1-pace);
   let phase=prev?prev.phase+Math.max(0,Math.min(.5,dt))/beat:strokePhase(t,b.id,pace);phase-=Math.floor(phase);const out=prev?.out??(pace>.05?1:0);if(!prev||dt>1e-3)this.last.set(b.id,{x:b.x,z:b.z,t,pace,phase,out});strokes.set(b.id,phase);
   const crewed=b.captain!==undefined,pose=liveBoatPose(g,b),moving=crewed&&pace>.05&&!pose.draws,env=hullEnvelope(g,b);
   const pl=planTemplate(b.planId??''),seats=pl?.art?DECKS[pl.art]?.row:undefined;if(seats){if(driveOf(b.planId)?.oars!==false)this.addRowed(hull,pl!.art!,pl!.scale??1,seats,phase,moving,this.ship(b.id,moving,dt));continue;}if(pl?.art&&!driveOf(b.planId)?.oars)continue;
   if(env.pairs!==0)this.addOars(hull,env.length,env.beam,phase,moving,.45,env.pairs,undefined,this.ship(b.id,moving,dt));}
  for(const id of this.last.keys())if(!seen.has(id))this.last.delete(id);}
 end(shadows=false){this.oars.count=this.nOars;this.rowers.count=this.nRowers;for(const m of[this.oars,this.rowers]){m.castShadow=shadows;m.instanceMatrix.needsUpdate=true;m.visible=m.count>0;}}
 dispose(){for(const m of[this.oars,this.rowers]){this.scene.remove(m);m.geometry.dispose();m.dispose();}this.last.clear();}
}
export {rowerLean};
