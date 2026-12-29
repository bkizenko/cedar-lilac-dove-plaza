import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Game} from '../game/sim';
import {siegeworks} from './siegeworks';
import {SIEGE_RULES,type DeviceKind} from '../game/siege/rules';
/** Every siege engine as a plain shape that can be told from above: one small mesh a kind, drawn in one batch each. Also the ramps, ladders and banks of earth at a wall.
 *  Front is +z. Metres. The fine item models (itemSiege.ts) are for close views; these are for the field. */
export const WOOD='#8d6a43',DARK='#5f4630',HIDE='#a88a63',ROPE='#cfb889',IRON='#4b4f55',EARTH='#7b6143',WICKER='#b1935a',STONE='#8f8b82';
export class Shape{
 parts:T.BufferGeometry[]=[];
 private add(g:T.BufferGeometry,color:string,x:number,y:number,z:number){g.translate(x,y,z);const c=new T.Color(color),n=g.attributes.position.count,v=new Float32Array(n*3);for(let i=0;i<v.length;i+=3){v[i]=c.r;v[i+1]=c.g;v[i+2]=c.b;}g.setAttribute('color',new T.BufferAttribute(v,3));g.deleteAttribute('uv');const p=g.index?g.toNonIndexed():g;if(p!==g)g.dispose();this.parts.push(p);return this;}
 box(color:string,w:number,h:number,d:number,x=0,y=0,z=0,rx=0,rz=0){const g=new T.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);return this.add(g,color,x,y,z);}
 /** a rod or barrel along z, tipped up by rx */
 rod(color:string,r0:number,r1:number,l:number,x=0,y=0,z=0,rx=0,n=8){const g=new T.CylinderGeometry(r1,r0,l,n);g.rotateX(Math.PI/2-rx);return this.add(g,color,x,y,z);}
 wheel(color:string,r:number,x:number,z:number,w=.14){const g=new T.CylinderGeometry(r,r,w,10);g.rotateZ(Math.PI/2);return this.add(g,color,x,r,z);}
 wheels(r:number,x:number,zs:readonly number[],color=DARK){for(const z of zs)this.wheel(color,r,x,z).wheel(color,r,-x,z);return this;}
 /** a wheel with an iron tyre, a felloe, spokes and a nave */
 spoked(r:number,x:number,z:number,color=WOOD,n=10){const ring=(c:string,q:number,t:number)=>{const g=new T.TorusGeometry(q,t,4,18);g.rotateY(Math.PI/2);this.add(g,c,x,r,z);};ring(IRON,r-.03,.035);ring(color,r-.1,.055);for(let i=0;i<n;i++){const a=i/n*Math.PI*2,l=r-.13;this.box(color,.055,l,.06,x,r+Math.cos(a)*l/2,z+Math.sin(a)*l/2,a);}const h=new T.CylinderGeometry(.11,.13,.26,8);h.rotateZ(Math.PI/2);return this.add(h,DARK,x,r,z);}
 /** a rod across, along x */
 axle(color:string,q:number,l:number,y:number,z:number,x=0){const g=new T.CylinderGeometry(q,q,l,7);g.rotateZ(Math.PI/2);return this.add(g,color,x,y,z);}
 solid(g:T.BufferGeometry,color:string,x:number,y:number,z:number){return this.add(g,color,x,y,z);}
 ball(color:string,r:number,x:number,y:number,z:number){return this.add(new T.IcosahedronGeometry(r,0),color,x,y,z);}
 done(){const g=mergeGeometries(this.parts)!;for(const p of this.parts)p.dispose();g.computeBoundingSphere();return g;}
}
const ladder=(s:Shape,x:number,lean:number)=>{const l=5;for(const e of [-.3,.3])s.rod(WOOD,.06,.06,l,x+e,Math.sin(lean)*l/2,-1+Math.cos(lean)*l/2,lean,5);for(let i=1;i<9;i++){const t=i/9*l;s.box(ROPE,.6,.06,.06,x,Math.sin(lean)*t,-1+Math.cos(lean)*t);}return s;};
export const SHAPES:Partial<Record<DeviceKind,(s:Shape)=>Shape>>={
 ladder:s=>ladder(ladder(s,-.6,.5),.6,.62),
 mantlet:s=>{for(const x of [-1.6,0,1.6])s.box(WICKER,1.45,1.7,.12,x,.95,.2,-.18).box(DARK,.1,1.5,.1,x,.6,-.45,.75);return s;},
 pavise:s=>{for(const x of [-1.7,-.6,.6,1.7])s.box(x*x>1?'#9c3b2e':'#c9b06b',.95,1.75,.1,x,.9,.2,-.12).box(DARK,.12,1.75,.14,x,.9,.24,-.12);return s;},
 ramp:s=>s.box(EARTH,4,.9,5,0,.2,-1.2,.32).box(WOOD,4.2,.22,.22,0,.7,-.4).box(WOOD,4.2,.22,.22,0,1.1,.7).ball(EARTH,.7,-2.4,.3,-3).ball(EARTH,.6,2.3,.3,-2.6),
 mine:s=>s.box('#241d16',1.5,1.1,.5,0,.45,1).box(WOOD,.2,1.4,.24,-.85,.65,1.1).box(WOOD,.2,1.4,.24,.85,.65,1.1).box(WOOD,2.1,.22,.3,0,1.4,1.1).ball(EARTH,1.1,-2,.3,-.6).ball(EARTH,.9,2,.25,-.9).ball(EARTH,.7,.6,.15,-2).box(WICKER,2.6,.1,1.8,0,1.9,.3,-.2),
 siegeGun:s=>s.wheels(.72,.8,[.4]).box(WOOD,.24,.26,2.8,-.3,.6,-.7,.13).box(WOOD,.24,.26,2.8,.3,.6,-.7,.13).rod('#8a6b35',.24,.16,3,0,1.05,.8,.06,10).ball(IRON,.16,1.1,.16,-1).ball(IRON,.16,1.35,.16,-.8).ball(IRON,.16,1.1,.16,-.6),
};
const MOVING=new Set<DeviceKind>(['ladder']);
export class SiegeEngineLayer{
 private meshes=new Map<string,T.InstancedMesh>();private mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.95});private glow=new T.MeshBasicMaterial({color:'#ff9a3c'});private m=new T.Matrix4();private p=new T.Vector3();private q=new T.Quaternion();private s=new T.Vector3();private f=new T.Frustum();private vp=new T.Matrix4();private ball=new T.Sphere(new T.Vector3(),9);private yaw=new Map<number,number>();private n=new Map<string,number>();private dead=false;
 private scene:T.Scene;
 constructor(scene:T.Scene){this.scene=scene;}
 private mesh(key:string,make:()=>T.BufferGeometry,cap:number,mat:T.Material=this.mat){let m=this.meshes.get(key);if(!m){m=new T.InstancedMesh(make(),mat,cap);m.name='siege-'+key;m.count=0;m.frustumCulled=false;m.receiveShadow=true;this.meshes.set(key,m);this.scene.add(m);}return m;}
 private put(key:string,mesh:T.InstancedMesh,x:number,y:number,z:number,yaw:number,sx=1,sy=1,sz=1){const i=this.n.get(key)??0;if(i>=mesh.instanceMatrix.count)return;this.n.set(key,i+1);this.p.set(x,y,z);this.q.setFromAxisAngle(T.Object3D.DEFAULT_UP,yaw);this.s.set(sx,sy,sz);mesh.setMatrixAt(i,this.m.compose(this.p,this.q,this.s));}
 sync(g:Game,camera:T.Camera,quality:'low'|'med'|'high',shadows=false){
  if(this.dead)return;const st=g.state.siege,walls=g.state.siege?g.state.buildings:[];this.n.clear();
  if(st?.devices.length||this.meshes.size){camera.updateMatrixWorld();this.f.setFromProjectionMatrix(this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
  const seen=(x:number,y:number,z:number)=>{this.ball.center.set(x,y+2,z);return this.f.intersectsSphere(this.ball);};
  for(const d of st?.devices??[]){
   if(d.phase==='broken'&&d.hp<=0&&g.state.time-d.createdAt>1200||d.team!==0&&!g.visibleAt(d.x,d.z))continue;const y=g.height(d.x,d.z);if(!seen(d.x,y,d.z))continue;
   const b=d.target===undefined?undefined:g.state.buildings.find(b=>b.id===d.target),to=b??d.approach;let yaw=this.yaw.get(d.id)??0;if(to&&Math.hypot(to.x-d.x,to.z-d.z)>.3){yaw=Math.atan2(to.x-d.x,to.z-d.z);this.yaw.set(d.id,yaw);}
   const built=d.phase==='building'?.3+.7*Math.min(1,d.progress/Math.max(1,d.total)):1,up=d.phase==='broken'?.22:built*(MOVING.has(d.kind)&&d.phase==='moving'?.35:1);
   const jolt=d.phase==='engaged'&&d.kind==='ram'?Math.max(0,1-d.charge*2.5)*.5:0;this.put(d.kind,this.mesh(d.kind,()=>engineShape(d.kind),SIEGE_RULES.maxDevices),d.x+Math.sin(yaw)*jolt,y,d.z+Math.cos(yaw)*jolt,yaw,1,up,1);
   if(d.fire)this.put('fire',this.mesh('fire',()=>new T.ConeGeometry(.7,2.2,6),SIEGE_RULES.maxDevices,this.glow),d.x,y+2+.2*Math.sin(g.state.time*9+d.id),d.z,g.state.time*3);
  }
  for(const b of walls){if(!b.crossing&&!b.banked||b.hp<=0||b.team!==0&&!g.exploredAt(b.x,b.z)||!seen(b.x,b.y,b.z))continue;const y=g.height(b.x,b.z);
   if(b.banked)this.put('bank',this.mesh('bank',()=>new Shape().box(EARTH,4.2,2.2,2,0,.3,1.5,-.75).box(EARTH,4.2,2.2,2,0,.3,-1.5,.75).box(EARTH,2,2.2,4.2,1.5,.3,0,0,.75).box(EARTH,2,2.2,4.2,-1.5,.3,0,0,-.75).done(),600),b.x,y,b.z,0,1,.25+.75*b.banked,1);
   if(b.crossing==='ramp'){const c=g.state.buildings.find(o=>o.team===b.team&&o.type==='townhall'&&o.hp>0),yaw=c?Math.atan2(c.x-b.x,c.z-b.z):0;this.put('way',this.mesh('way',()=>new Shape().box(EARTH,4,1.2,8.6,0,1.15,-4,.36).box(WOOD,3.6,.14,.3,0,2.1,-3).box(WOOD,3.6,.14,.3,0,1.2,-5.4).box(EARTH,3.8,1.4,4,0,1.4,2,-.6).done(),32),b.x,y,b.z,yaw);}}
  for(const [k,m] of this.meshes){m.count=this.n.get(k)??0;m.visible=m.count>0;m.castShadow=shadows&&quality!=='low'&&k!=='fire';if(m.count)m.instanceMatrix.needsUpdate=true;}
 }
 dispose(){if(this.dead)return;this.dead=true;for(const m of this.meshes.values()){this.scene.remove(m);m.geometry.dispose();m.dispose();}this.mat.dispose();this.glow.dispose();}
}
export const engineShape=(k:DeviceKind)=>siegeworks[k]?.()??SHAPES[k]!(new Shape()).done();
