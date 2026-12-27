import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {Riverboat} from '../game/boats';
import {hullEnvelope,liveHullMatrix} from './boatOars';
/** Empty hulls near land are tied up: a post on the bank and a slack rope from the bow. Read from where the boat lies; nothing is saved. */
export const MOORING={most:96,links:7,reach:11,step:1.2,sag:.35} as const;
type Tie={x:number;z:number;px:number;py:number;pz:number;ok:boolean;at:number};
/** The nearest dry spot to tie to, close by, or null. */
export function mooringPost(g:Pick<Game,'height'|'waterAt'>,x:number,z:number):{x:number;y:number;z:number}|null{
 for(let r=MOORING.step;r<=MOORING.reach;r+=MOORING.step)for(let i=0;i<16;i++){const a=i/16*Math.PI*2,px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r,h=g.height(px,pz);if(h>g.waterAt(px,pz)+.12)return{x:px+Math.cos(a)*.5,y:g.height(px+Math.cos(a)*.5,pz+Math.sin(a)*.5),z:pz+Math.sin(a)*.5};}
 return null;
}
export class MooringLayer{
 private posts:THREE.InstancedMesh;private rope:THREE.InstancedMesh;private ties=new Map<number,Tie>();private moved=new Map<number,{x:number;z:number;t:number}>();
 private readonly scene:THREE.Scene;
 private m=new THREE.Matrix4();private hull=new THREE.Matrix4();private a=new THREE.Vector3();private b=new THREE.Vector3();private p=new THREE.Vector3();private s=new THREE.Vector3();private q=new THREE.Quaternion();private up=new THREE.Vector3(0,1,0);private d=new THREE.Vector3();
 constructor(scene:THREE.Scene,timber:THREE.Material){this.scene=scene;
  this.posts=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.09,1,6).translate(0,.25,0),timber,MOORING.most);
  this.rope=new THREE.InstancedMesh(new THREE.CylinderGeometry(.022,.022,1,4),new THREE.MeshStandardMaterial({color:'#b79f72',roughness:1}),MOORING.most*MOORING.links);
  for(const k of [this.posts,this.rope]){k.count=0;k.frustumCulled=false;k.raycast=()=>{};scene.add(k);}this.posts.name='mooring-posts';this.rope.name='mooring-ropes';}
 sync(g:Game,boats:readonly Riverboat[],shadows:boolean){
  let n=0,l=0;const t=g.state.time;
  for(const b of boats){if(n>=MOORING.most)break;
   const was=this.moved.get(b.id);if(!was||Math.hypot(b.x-was.x,b.z-was.z)>.15)this.moved.set(b.id,{x:b.x,z:b.z,t:was?t:t-9});
   if(b.captain!==undefined||t-(this.moved.get(b.id)?.t??t)<2)continue;
   let tie=this.ties.get(b.id);if(!tie||Math.hypot(tie.x-b.x,tie.z-b.z)>.4){const e=mooringPost(g,b.x,b.z);this.ties.set(b.id,tie={x:b.x,z:b.z,px:e?.x??0,py:e?.y??0,pz:e?.z??0,ok:!!e,at:t});}
   if(!tie.ok)continue;
   this.m.makeTranslation(tie.px,tie.py,tie.pz);this.posts.setMatrixAt(n++,this.m);
   const len=hullEnvelope(g,b).length*.46;liveHullMatrix(g,b,this.hull);
   // whichever end lies nearer the post is the one that is tied
   this.a.set(0,.55,len).applyMatrix4(this.hull);this.b.set(0,.55,-len).applyMatrix4(this.hull);this.p.set(tie.px,tie.py+.6,tie.pz);
   if(this.b.distanceToSquared(this.p)<this.a.distanceToSquared(this.p))this.a.copy(this.b);
   const sag=MOORING.sag*Math.min(1,this.a.distanceTo(this.p)/5),at=(k:number,o:THREE.Vector3)=>{o.lerpVectors(this.a,this.p,k);o.y-=sag*4*k*(1-k);return o;};
   for(let i=0;i<MOORING.links;i++){const f=at(i/MOORING.links,this.b.clone()),e=at((i+1)/MOORING.links,this.d);const long=f.distanceTo(e);if(long<.001)continue;this.s.set(1,long*1.04,1);const mid=f.clone().add(e).multiplyScalar(.5);this.q.setFromUnitVectors(this.up,e.sub(f).normalize());this.m.compose(mid,this.q,this.s);this.rope.setMatrixAt(l++,this.m);}
  }
  if(this.ties.size>boats.length+32){const live=new Set(g.state.boats?.map(b=>b.id));for(const id of this.ties.keys())if(!live.has(id)){this.ties.delete(id);this.moved.delete(id);}}
  this.posts.count=n;this.rope.count=l;for(const k of [this.posts,this.rope]){k.visible=k.count>0;k.castShadow=shadows;k.instanceMatrix.needsUpdate=true;}
 }
 dispose(){for(const k of [this.posts,this.rope]){this.scene.remove(k);k.geometry.dispose();k.dispose();}(this.rope.material as THREE.Material).dispose();}
}
