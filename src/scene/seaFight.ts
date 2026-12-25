import * as THREE from 'three';
import type {Game} from '../game/sim';
import type {Riverboat} from '../game/boats';
import {boatClass} from '../game/boatClasses';
import {navalState} from '../game/navalPorts';
import {holdsFast} from '../game/navalFleet';
import {shotsAtSea} from '../game/sea/gunnery';
import {planTemplate} from '../game/ships/sections';
/** What is seen of a fight between ships: planks from rail to rail while a crew goes across, the bridge standing at the bow of a ship that carries one,
 *  the catapult on the deck, flames on a hull that burns. Plain shapes, two draws; nothing is saved. */
export const SEA_FIGHT_ART={planks:160,flames:120}as const;
const A=SEA_FIGHT_ART,WOOD=new THREE.Color(0x8a6a44),DARK=new THREE.Color(0x4a3524),IRON=new THREE.Color(0x2b2d30),STEEL=new THREE.Color(0x5d656c);
export class SeaFight{
 private box:THREE.InstancedMesh;private fire:THREE.InstancedMesh;private scene:THREE.Scene;private n=0;private f=0;
 private m=new THREE.Matrix4();private p=new THREE.Vector3();private q=new THREE.Quaternion();private e=new THREE.Euler(0,0,0,'YXZ');private s=new THREE.Vector3();
 constructor(scene:THREE.Scene){this.scene=scene;
  this.box=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.95}),A.planks);
  this.fire=new THREE.InstancedMesh(new THREE.ConeGeometry(.45,1.9,5,1,true).translate(0,.95,0),new THREE.MeshBasicMaterial({color:0xff9a3a,transparent:true,opacity:.85,depthWrite:false,side:THREE.DoubleSide}),A.flames);
  this.box.setColorAt(0,WOOD);for(const mesh of [this.box,this.fire]){mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);}this.box.name='sea-fight-planks';this.fire.name='sea-fight-flames';}
 private put(x:number,y:number,z:number,yaw:number,pitch:number,w:number,h:number,d:number,c=WOOD){if(this.n>=A.planks)return;this.m.compose(this.p.set(x,y,z),this.q.setFromEuler(this.e.set(pitch,yaw,0)),this.s.set(w,h,d));this.box.setMatrixAt(this.n,this.m);this.box.setColorAt(this.n++,c);}
 /** A plank from one point to another. */
 private lay(x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,wide:number){const dx=x2-x1,dy=y2-y1,dz=z2-z1,flat=Math.hypot(dx,dz);this.put((x1+x2)/2,(y1+y2)/2,(z1+z2)/2,Math.atan2(dx,dz),-Math.atan2(dy,flat),wide,.1,Math.hypot(flat,dy));}
 sync(g:Game,boats:readonly Riverboat[],shadows=false){
  this.n=0;this.f=0;const now=g.state.time,seen=new Map(boats.map(b=>[b.id,b])),busy=new Set<number>();
  for(const x of navalState(g)?.boardings??[]){const a=seen.get(x.attackerBoat),t=seen.get(x.targetBoat);if(!a||!t)continue;busy.add(a.id);
   const d=Math.max(.1,Math.hypot(t.x-a.x,t.z-a.z)),ux=(t.x-a.x)/d,uz=(t.z-a.z)/d,rail=.95,bridge=planTemplate(a.planId??'')?.sections.includes('fighting.plank'),drop=Math.min(1,x.seconds/1.2),from=boatClass(a).beam*.4,reach=Math.max(1.4,d-from-boatClass(t).beam*.3);
   // each comes down from upright onto the other's rail
   for(const k of bridge?[0]:[-1.6,1.6]){const sx=a.x+ux*from-uz*k,sz=a.z+uz*from+ux*k,flat=reach*Math.sin(drop*Math.PI/2);this.lay(sx,a.y+rail,sz,sx+ux*flat,a.y+rail+reach*Math.cos(drop*Math.PI/2),sz+uz*flat,bridge?1.25:.45);}}
  for(const q of shotsAtSea(g)){if(!q.fired||now>=q.lands)continue;const k=(now-q.at)/(q.lands-q.at),d=Math.hypot(q.tx-q.x,q.tz-q.z),r=q.kind==='stone'?.34:q.kind==='shell'?.26:.24;this.put(q.x+(q.tx-q.x)*k,q.y+(q.ty-q.y)*k+Math.sin(k*Math.PI)*d*(q.kind==='stone'?.2:.05),q.z+(q.tz-q.z)*k,now*9,now*7,r,r,r,IRON);}
  for(const b of boats){const parts=planTemplate(b.planId??'')?.sections;if(b.hp<=0)continue;const l=boatClass(b).length,s=Math.sin(b.facing),c=Math.cos(b.facing);
   if(parts&&holdsFast(b)){
    if(parts.includes('fighting.plank')){const x=b.x+s*l*.32,z=b.z+c*l*.32;this.put(x,b.y+2.6,z,b.facing,0,.24,4.4,.24,DARK);if(!busy.has(b.id))this.put(x-s*.35,b.y+3,z-c*.35,b.facing,.12,1.15,3.9,.1);}
    else{const x=b.x+s*l*.3,z=b.z+c*l*.3;this.put(x,b.y+1.25,z,b.facing,0,1,.45,1.5,DARK);this.put(x+s*.4,b.y+1.6,z+c*.4,b.facing,0,2.2,.16,.2);this.put(x,b.y+1.6,z,b.facing,.15,.22,.18,2);}}
   if(parts?.includes('fighting.castles'))for(const k of [-.36,.36]){const x=b.x+s*l*k,z=b.z+c*l*k,w=boatClass(b).beam*.6;this.put(x,b.y+2.7,z,b.facing,0,w,.18,2.6);for(const side of [-1,1])this.put(x+c*side*w*.5,b.y+3.05,z-s*side*w*.5,b.facing,0,.12,.7,2.6,DARK);this.put(x,b.y+1.9,z,b.facing,0,w*.8,1.5,2.1,DARK);}
   if(parts?.includes('fighting.turrets')||parts?.includes('fighting.deckGun')){ // turrets turn to the enemy
    const big=parts.includes('fighting.turrets'),t=b.war?.target===undefined?undefined:g.state.boats?.find(x=>x.id===b.war!.target&&x.hp>0),yaw=t?Math.atan2(t.x-b.x,t.z-b.z):b.facing,w=big?2.6:1.1,y=b.y+(big?2.5:1.7);
    for(const k of big?[-.3,.27]:[.27]){const x=b.x+s*l*k,z=b.z+c*l*k;this.put(x,y,z,yaw,0,w,big?1.1:.8,w*1.15,STEEL);for(const side of big?[-1,1]:[0])this.put(x+Math.sin(yaw)*w*1.15+Math.cos(yaw)*side*.55,y+.2,z+Math.cos(yaw)*w*1.15-Math.sin(yaw)*side*.55,yaw,-.08,big?.34:.2,big?.34:.2,w*1.5,IRON);}}
   if(b.burning)for(let i=0,n=2+Math.round(b.burning*3);i<n&&this.f<A.flames;i++){const k=(i/(n-1)-.5)*l*.7,w=.8+.35*Math.sin(now*9+i*2.1+b.id);this.m.compose(this.p.set(b.x+s*k+c*((i%2)-.5)*.8,b.y+.7,b.z+c*k-s*((i%2)-.5)*.8),this.q.identity(),this.s.set(w,w*(.8+.4*b.burning),w));this.fire.setMatrixAt(this.f++,this.m);}
  }
  this.box.count=this.n;this.fire.count=this.f;this.box.castShadow=shadows;this.box.instanceMatrix.needsUpdate=true;if(this.box.instanceColor)this.box.instanceColor.needsUpdate=true;this.fire.instanceMatrix.needsUpdate=true;
 }
 dispose(){for(const m of [this.box,this.fire]){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}}
}
