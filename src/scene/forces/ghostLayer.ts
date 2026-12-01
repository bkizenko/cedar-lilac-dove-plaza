import * as THREE from "three";
import type {Game} from "../../game/sim";
import {bridgeDeckTop,BRIDGE_WIDTH} from "../../game/transport";
import {FORCES_VIS,ghostPlan,type GhostInput,type GhostPlan} from "./forcesVisuals";
/** Placement ghost overlays (F8): bridge piers (the pier standing deepest in a flood is red), the flood line (a translucent plane at flood
 *  height that only shows where the ground lies below it), a wind arrow at exposed sites, and diagonal hatch on soft or wet ground.
 *  One instanced mesh each for piers and hatch, one plane, one arrow (two meshes): at most 5 draw calls, fixed capacity, never raycast.
 *  The plan is recomputed only when the placement key changes (position to the half metre, size, weather, wet level). */
export const GHOST_CAPS=Object.freeze({piers:FORCES_VIS.maxPiers,hatch:FORCES_VIS.maxHatch});
const _m=new THREE.Matrix4(),_p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_e=new THREE.Euler(),_c=new THREE.Color();
const KIND_COLOUR:Record<string,number>={trestle:0x9a7048,arch:0xaaa69a,truss:0x9a7048,suspension:0x9a7048,beam:0x9a7048};
export class GhostOverlayLayer{
 private piers:THREE.InstancedMesh;private hatch:THREE.InstancedMesh;private flood:THREE.Mesh;private shaft:THREE.Mesh;private head:THREE.Mesh;private key='';plan:GhostPlan|null=null;
 private scene:THREE.Scene;
 constructor(scene:THREE.Scene){this.scene=scene;
  const unit=new THREE.BoxGeometry(1,1,1).translate(0,.5,0);
  const inst=(cap:number,name:string,opacity:number)=>{const m=new THREE.InstancedMesh(unit,new THREE.MeshBasicMaterial({transparent:true,opacity,depthWrite:false}),cap);
   m.count=0;m.name=name;m.frustumCulled=false;m.raycast=()=>{};m.renderOrder=3;m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3).fill(1),3);scene.add(m);return m;};
  this.piers=inst(GHOST_CAPS.piers,'forces-ghost-piers',.55);this.hatch=inst(GHOST_CAPS.hatch,'forces-ghost-hatch',.7);
  this.flood=new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x3a8fd0,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}));
  this.flood.name='forces-ghost-flood';this.flood.visible=false;this.flood.raycast=()=>{};this.flood.renderOrder=2;
  const am=new THREE.MeshBasicMaterial({color:0xe8c05a,transparent:true,opacity:.85,depthWrite:false});
  this.shaft=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,1).translate(0,0,.5),am);this.head=new THREE.Mesh(new THREE.ConeGeometry(.55,1.2,8).rotateX(Math.PI/2).translate(0,0,.6),am);
  for(const m of [this.shaft,this.head]){m.visible=false;m.raycast=()=>{};m.renderOrder=3;m.name='forces-ghost-wind';}
  scene.add(this.flood,this.shaft,this.head);
 }
 /** Show the overlays for a placement, or clear them (input null). Returns the plan (null when nothing is drawn). */
 set(g:Game,input:GhostInput|null):GhostPlan|null{
  if(!input){this.clear();return null;}
  const key=`${input.type}|${Math.round(input.x*2)},${Math.round(input.z*2)}|${input.w}x${input.d}|${input.bridge?`${Math.round(input.bridge.ax)},${Math.round(input.bridge.az)}>${Math.round(input.bridge.bx)},${Math.round(input.bridge.bz)}`:''}|${g.state.weather}|${Math.round((g.state.forces?.wet??0)*10)}|${g.state.forces?1:0}`;
  if(key===this.key)return this.plan;this.key=key;
  const plan=ghostPlan(g,input);this.plan=plan;if(!plan){this.clear(false);return null;}
  // piers: from the bed to the deck
  let n=0;const span=input.bridge;
  for(const p of plan.piers){if(n>=GHOST_CAPS.piers)break;
   const lo=g.height(p.x,p.z),top=span?bridgeDeckTop(g,span):lo+3,h=Math.max(.5,top-lo);
   _p.set(p.x,lo,p.z);_e.set(0,span?Math.atan2(span.bx-span.ax,span.bz-span.az):0,0);_q.setFromEuler(_e);_s.set(p.kind==='arch'?BRIDGE_WIDTH-.4:.7,h,p.kind==='arch'?1.8:.7);_m.compose(_p,_q,_s);this.piers.setMatrixAt(n,_m);
   _c.set(p.weakest?0xd0402f:KIND_COLOUR[p.kind]??0x9a7048);this.piers.setColorAt(n,_c);n++;}
  this.piers.count=n;this.piers.instanceMatrix.needsUpdate=true;if(this.piers.instanceColor)this.piers.instanceColor.needsUpdate=true;
  // flood line
  const f=plan.flood;this.flood.visible=!!f;
  if(f){this.flood.position.set(f.cx,f.y,f.cz);this.flood.rotation.y=f.yaw;this.flood.scale.set(f.sx,1,f.sz);(this.flood.material as THREE.MeshBasicMaterial).color.set(f.reaches?0xd05a3a:0x3a8fd0);}
  // wind arrow
  const w=plan.wind;this.shaft.visible=this.head.visible=!!w;
  if(w){const len=2.5+2.5*Math.min(2,w.strength),y=g.height(w.x,w.z)+5;
   this.shaft.position.set(w.x,y,w.z);this.shaft.rotation.set(0,w.toward,0);this.shaft.scale.set(1,1,len);
   this.head.position.set(w.x+Math.sin(w.toward)*len,y,w.z+Math.cos(w.toward)*len);this.head.rotation.set(0,w.toward,0);
   (this.shaft.material as THREE.MeshBasicMaterial).color.set(w.gale?0xd0402f:0xe8c05a);}
  // soft-ground hatch
  let h=0;const hp=plan.hatch;
  if(hp){const col=hp.bearing==='wet'?0x4a8aa8:0xc89a3a;
   for(const s of hp.stripes){if(h>=GHOST_CAPS.hatch)break;
    _p.set(input.x+s.x,g.height(input.x+s.x,input.z)+.12,input.z+s.z);_e.set(0,s.yaw,0);_q.setFromEuler(_e);_s.set(.16,.05,s.len);_m.compose(_p,_q,_s);this.hatch.setMatrixAt(h,_m);_c.set(col);this.hatch.setColorAt(h,_c);h++;}}
  this.hatch.count=h;this.hatch.instanceMatrix.needsUpdate=true;if(this.hatch.instanceColor)this.hatch.instanceColor.needsUpdate=true;
  return plan;
 }
 clear(resetKey=true){if(resetKey){this.key='';this.plan=null;}this.piers.count=0;this.hatch.count=0;this.flood.visible=this.shaft.visible=this.head.visible=false;}
 drawCalls(){return(this.piers.count>0?1:0)+(this.hatch.count>0?1:0)+(this.flood.visible?1:0)+(this.shaft.visible?2:0);}
 dispose(){for(const m of [this.piers,this.hatch,this.flood,this.shaft,this.head] as THREE.Mesh[]){this.scene.remove(m);m.geometry.dispose();}for(const m of [this.piers,this.hatch,this.flood,this.shaft] as THREE.Mesh[])(m.material as THREE.Material).dispose();this.piers.dispose();this.hatch.dispose();}
}
