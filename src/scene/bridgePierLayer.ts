import * as THREE from "three";
import type {Game} from "../game/sim";
import {BRIDGE_WIDTH,bridgeDeckTop,type BridgeSpan} from "../game/transport";
import {bridgeKindOf} from "../game/bridgeSpans";
/** Piers under trestle and stone-arch bridges (B3). The deck stays a stretched box at deck-top height; this layer adds
 * instanced timber legs (trestle), stone pier blocks and arch voussoirs (arch) that run down to the riverbed.
 * Rebuilt only when the set of bridges, their progress or the water level changes. */
export const BRIDGE_PIER_ART={capacity:2048,deckThickness:.5,legSize:.38,arcSegments:9,maxRise:4.2} as const;
const _m=new THREE.Matrix4(),_p=new THREE.Vector3(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_e=new THREE.Euler(),_c=new THREE.Color();
export class BridgePierLayer{
 private scene:THREE.Scene;private timber:THREE.InstancedMesh;private stone:THREE.InstancedMesh;private key='';
 constructor(scene:THREE.Scene){
  this.scene=scene;
  const mk=(color:number,name:string)=>{
   const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color,roughness:1}),BRIDGE_PIER_ART.capacity);
   mesh.count=0;mesh.name=name;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;mesh.raycast=()=>{};scene.add(mesh);return mesh;};
  this.timber=mk(0x7a5a3c,"bridge-trestle-legs");this.stone=mk(0x9a978e,"bridge-stone-piers");
 }
 sync(g:Game){
  let key=`${g.state.buildings.length}|${g.world.waterY}|${g.world.seaTideY??0}`;
  for(const b of g.state.buildings)if(b.bridge&&b.hp>0&&(b.bridge as BridgeSpan).piers?.length)key+=`|${b.id}:${Math.round(Math.max(0,Math.min(1,b.build))*10)}:${g.exploredAt(b.x,b.z)||b.team===0?1:0}`;
  if(key===this.key)return;this.key=key;
  let nt=0,ns=0;
  const put=(mesh:THREE.InstancedMesh,i:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,yaw:number,pitch:number,shade:number)=>{
   _p.set(x,y,z);_e.set(pitch,yaw,0,"YXZ");_q.setFromEuler(_e);_s.set(sx,sy,sz);_m.compose(_p,_q,_s);mesh.setMatrixAt(i,_m);
   if(!mesh.instanceColor)mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(BRIDGE_PIER_ART.capacity*3).fill(1),3);
   _c.setScalar(shade);mesh.setColorAt(i,_c);};
  for(const b of g.state.buildings){
   const span=b.bridge as BridgeSpan|undefined;if(!span||b.hp<=0||!span.piers?.length)continue;
   if(b.team!==0&&!g.exploredAt(b.x,b.z))continue;
   const kind=bridgeKindOf(span);if(kind==='beam')continue;
   const build=Math.max(0,Math.min(1,b.build));if(build<=0)continue;
   const dx=span.bx-span.ax,dz=span.bz-span.az,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L,yaw=Math.atan2(ux,uz);
   const top=bridgeDeckTop(g,span),under=top-BRIDGE_PIER_ART.deckThickness;
   const at=(t:number)=>({x:span.ax+ux*t,z:span.az+uz*t});
   const bed=(t:number,side:number)=>{const x=span.ax+ux*t+uz*side,z=span.az+uz*t-ux*side;return g.height(x,z);};
   const stations=[0,...span.piers,L];
   if(kind==='trestle'){
    for(const t of span.piers){
     for(const side of [-BRIDGE_WIDTH/2+.45,BRIDGE_WIDTH/2-.45]){
      if(nt>=BRIDGE_PIER_ART.capacity-2)break;
      const lo=bed(t,side),hh=Math.max(.2,under-lo)*build;
      for(const along of [-.55,.55]){const a=at(t+along);put(this.timber,nt++,a.x+uz*side,lo+hh/2-.1,a.z-ux*side,BRIDGE_PIER_ART.legSize,hh+.2,BRIDGE_PIER_ART.legSize,yaw,0,.85+((nt*37)%10)/80);}
     }
     // cap beam tying the legs across the deck
     if(nt<BRIDGE_PIER_ART.capacity){const a=at(t);put(this.timber,nt++,a.x,under-.15,a.z,BRIDGE_WIDTH,.3,.5,yaw,0,.95);}
    }
    continue;
   }
   // stone arch: cutwater pier blocks, voussoir rings in every bay (including the shore bays)
   for(const t of span.piers){
    const a=at(t),lo=Math.min(bed(t,-BRIDGE_WIDTH/2),bed(t,0),bed(t,BRIDGE_WIDTH/2));
    const hh=Math.max(.3,under-lo+.1)*build;
    if(ns<BRIDGE_PIER_ART.capacity)put(this.stone,ns++,a.x,lo-.1+hh/2,a.z,BRIDGE_WIDTH-.4,hh,1.8,yaw,0,.92+((ns*29)%10)/100);
   }
   if(build<1||kind!=='arch')continue; // a truss needs its piers, not a ring of stone (its frame: build3d/late/ways.ts)
   for(let i=0;i<stations.length-1;i++){
    const t0=stations[i]+(i>0?.9:0),t1=stations[i+1]-(i<stations.length-2?.9:0),w=t1-t0;if(w<3)continue;
    const rise=Math.min(BRIDGE_PIER_ART.maxRise,w*.3),mid=(t0+t1)/2,crown=under;
    const R=(w*w/4+rise*rise)/(2*rise),cy=crown-R,N=BRIDGE_PIER_ART.arcSegments,half=Math.asin(Math.min(1,w/2/R));
    for(let k=0;k<N;k++){
     if(ns>=BRIDGE_PIER_ART.capacity)break;
     const ang=-half+(k+.5)*2*half/N,off=Math.sin(ang)*R,y=cy+Math.cos(ang)*R,a=at(mid+off);
     put(this.stone,ns++,a.x,y-.3,a.z,BRIDGE_WIDTH-.2,.6,2*R*Math.sin(half/N)+.12,yaw,ang,.88+((k*13)%7)/60);
    }
   }
  }
  this.timber.count=nt;this.stone.count=ns;this.timber.instanceMatrix.needsUpdate=true;this.stone.instanceMatrix.needsUpdate=true;
  if(this.timber.instanceColor)this.timber.instanceColor.needsUpdate=true;if(this.stone.instanceColor)this.stone.instanceColor.needsUpdate=true;
 }
 dispose(){for(const m of [this.timber,this.stone]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}}
}
