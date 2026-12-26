/** WORK CUE LAYER: chimney smoke and window/furnace glow on buildings where someone is really working (game/workCues.ts decides which).
 *  Two fixed-size InstancedMeshes (smoke puffs, glow lamps) allocated once; per frame only the live count and matrices change. Capped per graphics tier. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {workCueSources,capCueSources,WORK_CUE_CAPS} from '../game/workCues';
import type {GraphicsQuality} from '../game/graphics';

const MAX_SRC=WORK_CUE_CAPS.high.sources,MAX_PUFF=WORK_CUE_CAPS.high.puffsPerSource;
export class WorkCueLayer{
 private smoke:THREE.InstancedMesh;private glow:THREE.InstancedMesh;private root=new THREE.Group();
 private m=new THREE.Matrix4();private p=new THREE.Vector3();private q=new THREE.Quaternion();private s=new THREE.Vector3();private c=new THREE.Color();
 private acc=0;private sources:ReturnType<typeof workCueSources>=[];
 stats={sources:0,puffs:0,glows:0};
 constructor(scene:THREE.Scene){
  this.root.name='work-cues';
  this.smoke=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.5,0),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.42,depthWrite:false}),MAX_SRC*MAX_PUFF);
  this.glow=new THREE.InstancedMesh(new THREE.SphereGeometry(.5,6,4),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false}),MAX_SRC);
  for(const m of [this.smoke,this.glow]){m.frustumCulled=false;m.count=0;m.castShadow=false;m.receiveShadow=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.root.add(m);}
  this.glow.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAX_SRC*3),3);
  this.smoke.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(MAX_SRC*MAX_PUFF*3),3);
  this.smoke.name='work-cue-smoke';this.glow.name='work-cue-glow';scene.add(this.root);
 }
 /** Call once per frame. The source scan (all units) runs ~4 times a second; the animation runs every frame. */
 sync(g:Game,dt:number,cam:THREE.Vector3,quality:GraphicsQuality,/** real chimney mouths of a drawn building, in the world */vents:(id:number)=>{x:number;y:number;z:number;k:number;steam?:boolean}[]|null=()=>null){
  this.acc+=dt;if(this.acc>=.25||this.stats.sources===0&&this.acc>=.1){this.acc=0;this.sources=capCueSources(workCueSources(g,(x,z)=>g.visibleAt(x,z),id=>!!vents(id),g.isNight()||g.seasonMix().snow>.02),quality,cam.x,cam.z);}
  const t=g.state.time,puffs=WORK_CUE_CAPS[quality].puffsPerSource;let ns=0,ng=0;
  for(const b of this.sources){
   const top=b.y+(b.type==='kiln'||b.type==='forge'?2.4:3.6),flick=.85+.15*Math.sin(t*9+b.id)*Math.sin(t*5.3+b.id*2);
   const mouths=b.cue==='smoke'?vents(b.id):null;
   if(mouths){// one plume to each stack, as thick as the stack; the total stays under the same cap
    const each=b.home?Math.min(3,puffs):puffs,list=mouths.slice(0,b.home?1:3);
    for(let j=0;j<list.length;j++){const v=list[j],big=Math.min(2.2,.55+v.k*.75);
     for(let i=0;i<each&&ns<MAX_SRC*MAX_PUFF;i++){const ph=((t*(b.home?.2:.26)+i/each+b.id*.37+j*.29)%1+1)%1,sc=(.22+ph*.75)*big*(ph<.12?ph/.12:1)*(1-ph*.4);
      this.p.set(v.x+(Math.sin(t*.7+i*2.1+b.id)*.22+ph*.8)*ph*big,v.y+ph*(b.home?2.2:3.4)*big,v.z+Math.cos(t*.6+i*1.7)*.2*ph*big);this.s.set(sc,sc,sc);this.m.compose(this.p,this.q,this.s);
      this.smoke.setMatrixAt(ns,this.m);const g0=v.steam?.86:b.home?.42:.2+.16*ph;this.smoke.setColorAt(ns++,this.c.setRGB(g0,g0*.98,g0*.95));}}
   }else if(b.cue==='smoke'){
    for(let i=0;i<puffs&&ns<MAX_SRC*MAX_PUFF;i++){
     const ph=((t*.3+i/puffs+b.id*.37)%1+1)%1,r=.25+ph*.7;
     this.p.set(b.x+b.w*.18+Math.sin(t*.7+i*2.1+b.id)*.25*ph,top+ph*3.2,b.z-b.d*.12+Math.cos(t*.6+i*1.7)*.2*ph);
     const sc=r*(ph<.15?ph/.15:1)*(1-ph*.35);this.s.set(sc,sc,sc);this.m.compose(this.p,this.q,this.s);this.smoke.setColorAt(ns,this.c.setHex(0x9a9690));this.smoke.setMatrixAt(ns++,this.m);
    }
   }else{
    // glow: a warm lamp in front of the building at window height (furnace mouth for forge/kiln), flickering
    this.p.set(b.x,b.y+1.3,b.z+b.d*.5+.05);const sc=(b.type==='forge'?1.0:.8)*flick;this.s.set(sc,sc*.9,.3);this.m.compose(this.p,this.q,this.s);
    this.glow.setMatrixAt(ng,this.m);this.c.setRGB(1,.55+.2*flick,.18);this.glow.setColorAt(ng,this.c);ng++;
   }
  }
  this.smoke.count=ns;this.glow.count=ng;this.smoke.instanceMatrix.needsUpdate=true;this.glow.instanceMatrix.needsUpdate=true;if(this.smoke.instanceColor)this.smoke.instanceColor.needsUpdate=true;if(this.glow.instanceColor)this.glow.instanceColor.needsUpdate=true;
  this.stats={sources:this.sources.length,puffs:ns,glows:ng};
 }
 dispose(){this.root.removeFromParent();for(const m of [this.smoke,this.glow]){m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}}
}
