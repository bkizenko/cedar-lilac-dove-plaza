/** Bridges coming down. The deck cracks where it was hit and lets go outward from there, plank by plank: timber drops, throws up water, floats off and goes under;
 * stone goes straight to the bottom. The last lengths at both banks hang down from their ends and stay. Pieces are boxes in one instanced mesh. */
import * as THREE from 'three';
import type {Game} from '../game/sim';
import {BRIDGE_WIDTH} from '../game/transport';
import {bridgeFalls,type BridgeFall} from '../game/bridgeFall';
export const BRIDGE_FALL_ART={pieces:1400,drops:260,/** seconds the wreck is kept */lasts:150,floats:26,stub:2.6,/** seconds from the first crack to the last plank */spread:1.25}as const;
type Piece={x:number;y:number;z:number;vx:number;vy:number;vz:number;q:THREE.Quaternion;ax:THREE.Vector3;w:number;sx:number;sy:number;sz:number;go:number;kind:'wood'|'stone'|'iron';state:0|1|2|3;/** when it reached water or ground */since:number;shade:number;/** stays hanging from the bank */hinge?:{x:number;y:number;z:number;dx:number;dy:number;dz:number;turn:number};lie:number;q0?:THREE.Quaternion};
type Drop={x:number;y:number;z:number;vx:number;vy:number;vz:number;at:number;life:number;size:number;dust:boolean};
const A=BRIDGE_FALL_ART,m4=new THREE.Matrix4(),v3=new THREE.Vector3(),s3=new THREE.Vector3(),dq=new THREE.Quaternion(),flat=new THREE.Quaternion(),e3=new THREE.Euler(),col=new THREE.Color(),UP=new THREE.Vector3(0,1,0);
const TONE={wood:['#9a7c55','#87693f','#a98a60'],stone:['#a19d92','#8d897f','#b1ada2'],iron:['#5d646a','#4b5157','#6c7379']} as const;
export class BridgeFallLayer{
 private scene:THREE.Scene;private mesh:THREE.InstancedMesh|null=null;private spray:THREE.InstancedMesh|null=null;private live=new Map<string,{f:BridgeFall;pieces:Piece[]}>();private drops:Drop[]=[];private last=-1;private state:object|null=null;
 constructor(scene:THREE.Scene){this.scene=scene;}
 private build(g:Game,f:BridgeFall):Piece[]{
  const {span:s}=f,dx=s.bx-s.ax,dz=s.bz-s.az,L=Math.hypot(dx,dz),ux=dx/L,uz=dz/L,yaw=Math.atan2(ux,uz),out:Piece[]=[];let n=f.seed%2147483646+1;const rnd=()=>(n=n*16807%2147483647)/2147483647;
  const stone=f.kind==='arch',iron=f.kind==='truss';const base=new THREE.Quaternion().setFromEuler(e3.set(-Math.atan2(f.yb-f.ya,L),yaw,0,'YXZ'));
  const add=(t:number,side:number,up:number,sx:number,sy:number,sz:number,kind:Piece['kind'],o:{late?:number;stay?:boolean;roll?:number}={})=>{if(out.length>=460)return;
   const x=s.ax+ux*t+uz*side,z=s.az+uz*t-ux*side,y=f.ya+(f.yb-f.ya)*t/L+up,toward=Math.sign(f.breaks-t)||1,q=base.clone();if(o.roll)q.multiply(dq.setFromEuler(e3.set(0,0,o.roll)));
   const p:Piece={x,y,z,vx:(rnd()-.5)*1.1+ux*toward*.5,vy:rnd()*.5,vz:(rnd()-.5)*1.1+uz*toward*.5,q,ax:new THREE.Vector3(uz+(rnd()-.5)*.7,(rnd()-.5)*.6,-ux+(rnd()-.5)*.7).normalize(),w:toward*(.6+rnd()*1.7),sx,sy,sz,go:f.at+Math.abs(t-f.breaks)/L*A.spread+rnd()*.22+(o.late??0),kind,state:0,since:0,shade:.82+rnd()*.3,lie:rnd()*6.28};
   const end=t<A.stub?0:t>L-A.stub?L:-1;if(end>=0&&o.stay!==false){const hy=end?f.yb:f.ya;p.hinge={x:s.ax+ux*end,y:hy-.2,z:s.az+uz*end,dx:x-(s.ax+ux*end),dy:y-hy+.2,dz:z-(s.az+uz*end),turn:(end?-1:1)*(.62+.12*(f.seed%5)/5)};p.go=f.at+Math.max(0,Math.abs(t-f.breaks)/L*A.spread*.7);}
   out.push(p);};
  const W=BRIDGE_WIDTH;
  if(stone){for(let t=.7;t<L;t+=1.32)for(let i=0;i<4;i++)add(t,(i-1.5)*W/4,-.24,W/4-.04,.5,1.26,'stone');for(let t=.8;t<L;t+=1.6)for(const q of[-1,1])add(t,q*(W/2-.18),.4,.34,.8,1.5,'stone');for(const t of s.piers??[])for(let i=0;i<4;i++)add(t,(i%2?1:-1)*W*.22,-1.3-Math.floor(i/2)*1.1,W*.42,1,1.5,'stone',{late:.5,stay:false});}
  else{for(let t=.28;t<L;t+=.56){if(rnd()<.45){const c=(rnd()-.5)*W*.5;add(t,(c-W/2)/2,0,c+W/2,.12,.5,'wood');add(t,(c+W/2)/2,0,W/2-c,.12,.5,'wood');}else add(t,0,0,W,.12,.5,'wood');}
   const k=iron?'iron':'wood',seg=iron?5.2:3.4,m=Math.max(1,Math.round(L/seg));for(const q of[-1,0,1])for(let i=0;i<m;i++)add((i+.5)*L/m,q*W*.38,-.28,.26,.34,L/m-.05,k,{late:.05});
   for(let i=0,c=Math.round(L/2.9);i<=c;i++)for(const q of[-1,1]){const t=Math.min(L-.1,Math.max(.1,i*L/c));add(t,q*(W/2-.1),.6,.17,1.15,.17,k);if(i<c)for(const y of[.62,1.08])add(t+L/c/2,q*(W/2-.1),y,.1,.12,L/c-.1,k);if(iron&&i<c)add(t+L/c/2,q*(W/2-.1),1.5,.16,.16,L/c*1.1,k,{roll:0});}
   for(const t of s.piers??[])for(const q of[-1,1]){const x=s.ax+ux*t+uz*q*(W/2-.45),z=s.az+uz*t-ux*q*(W/2-.45),top=f.ya+(f.yb-f.ya)*t/L-.5,lo=g.height(x,z),h=Math.max(.6,top-lo);/* the legs break above the water: the heads fall, the stumps stand */const cut=Math.max(.5,Math.min(h-.3,h*.45+rnd()*h*.2));for(const a of[-.55,.55]){add(t+a,q*(W/2-.45),-.5-(h-cut)/2,.36,h-cut,.36,k,{late:.35,stay:false});
     const st:Piece={x:x+ux*a,y:lo+cut/2,z:z+uz*a,vx:0,vy:0,vz:0,q:new THREE.Quaternion().setFromEuler(e3.set((rnd()-.5)*.3,yaw,(rnd()-.5)*.3)),ax:UP,w:0,sx:.36,sy:cut+.3,sz:.36,go:Infinity,kind:k,state:0,since:0,shade:.8,lie:0};out.push(st);}}}
  for(let i=0;i<34;i++){const a=rnd()*6.28,r=rnd()*2.4,c=Math.max(.5,Math.min(L-.5,f.breaks+(rnd()-.5)*4));this.drops.push({x:s.ax+ux*c+Math.cos(a)*r,y:f.ya+.2,z:s.az+uz*c+Math.sin(a)*r,vx:Math.cos(a)*(1+rnd()*2.2),vy:1+rnd()*3,vz:Math.sin(a)*(1+rnd()*2.2),at:f.at+rnd()*.15,life:.8+rnd()*.7,size:.07+rnd()*.15,dust:true});}
  return out;
 }
 private splash(x:number,y:number,z:number,k:number,now:number){for(let i=0;i<5&&this.drops.length<A.drops;i++){const a=i*1.256+x;this.drops.push({x,y,z,vx:Math.cos(a)*1.3*k,vy:(2.6+i%3)*k,vz:Math.sin(a)*1.3*k,at:now,life:.75+i*.06,size:.1+.13*k,dust:false});}}
 sync(g:Game,shadows=false){
  const falls=bridgeFalls(g),now=g.state.time;if(this.state!==g.state){this.state=g.state;this.live.clear();this.drops=[];this.last=now;}
  if(!falls.length&&!this.live.size){if(this.mesh)this.mesh.count=0;if(this.spray)this.spray.count=0;this.last=now;return;}
  for(const f of falls){const key=f.id+'|'+f.at;if(!this.live.has(key)&&now-f.at<2&&g.visibleAt((f.span.ax+f.span.bx)/2,(f.span.az+f.span.bz)/2))this.live.set(key,{f,pieces:this.build(g,f)});}
  if(!this.mesh){this.mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:1,flatShading:true}),A.pieces);this.mesh.name='bridge-wreck';this.spray=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:1,flatShading:true,transparent:true,opacity:.85}),A.drops);this.spray.name='bridge-spray';for(const m of[this.mesh,this.spray]){m.frustumCulled=false;m.raycast=()=>{};m.setColorAt(0,col.set('#fff'));this.scene.add(m);}}
  const dt=Math.max(0,Math.min(.25,now-this.last)),steps=Math.max(1,Math.ceil(dt/.034)),h=dt/steps;this.last=now;this.mesh.castShadow=shadows;let n=0;
  for(const [key,w] of this.live){const age=now-w.f.at,again=g.state.buildings.some(b=>b.bridge&&b.hp>0&&Math.hypot(b.x-(w.f.span.ax+w.f.span.bx)/2,b.z-(w.f.span.az+w.f.span.bz)/2)<4);if(age>A.lasts||again){this.live.delete(key);continue;}
   const s=w.f.span;this.flow=Math.atan2(s.bx-s.ax,s.bz-s.az)+(w.f.seed%2?1:-1)*Math.PI/2;
   for(const p of w.pieces){for(let i=0;i<steps;i++)this.move(g,p,now-dt+h*(i+1),h);if(p.state===3||n>=A.pieces)continue;const going=Math.max(0,(age-A.lasts+12)/12);
    s3.set(p.sx,p.sy,p.sz);v3.set(p.x,p.y-going*3,p.z);m4.compose(v3,p.q,s3);this.mesh.setMatrixAt(n,m4);this.mesh.setColorAt(n,col.set(TONE[p.kind][Math.floor(p.shade*50)%3]).multiplyScalar(p.shade*(p.state?.82:1)));n++;}}
  this.mesh.count=n;this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;
  let k=0;this.drops=this.drops.filter(d=>now-d.at<d.life);for(const d of this.drops){const t=now-d.at;if(t<0)continue;const q=1-t/d.life,s=d.size*(d.dust?1+t*1.5:.5+q*.6)*(d.dust?Math.min(1,q*2):1);m4.makeScale(s,s,s).setPosition(d.x+d.vx*t,d.y+d.vy*t-(d.dust?.9:4.9)*t*t,d.z+d.vz*t);this.spray!.setMatrixAt(k,m4);this.spray!.setColorAt(k,col.set(d.dust?'#a8977b':'#e8f6fb'));k++;if(k>=A.drops)break;}
  this.spray!.count=k;this.spray!.instanceMatrix.needsUpdate=true;if(this.spray!.instanceColor)this.spray!.instanceColor.needsUpdate=true;
 }
 private move(g:Game,p:Piece,now:number,h:number){
  if(p.state===3||now<p.go)return;
  if(p.hinge){// swings down from the bank and comes to rest, with a last small bounce
   const t=now-p.go,a=p.hinge.turn*Math.min(1,t*t*1.9)*(t>.72&&t<1.7?1-.13*Math.sin((t-.72)*3.2)*(1.7-t):1),c=p.hinge,q0=p.q0??=p.q.clone();
   dq.setFromAxisAngle(s3.set(1,0,0).applyQuaternion(q0),a);v3.set(c.dx,c.dy,c.dz).applyQuaternion(dq);p.x=c.x+v3.x;p.y=c.y+v3.y;p.z=c.z+v3.z;p.q.multiplyQuaternions(dq,q0);return;}
  if(p.state===0){p.vy-=9.8*h;p.x+=p.vx*h;p.y+=p.vy*h;p.z+=p.vz*h;p.q.premultiply(dq.setFromAxisAngle(p.ax,p.w*h));const ground=g.height(p.x,p.z),water=g.waterAt(p.x,p.z);
   if(p.y<=water&&water>ground+.1){p.state=1;p.since=now;this.splash(p.x,water+.05,p.z,Math.min(1.5,.35+p.sx*p.sy*p.sz*1.2),now);p.vy*=.25;p.vx*=.5;p.vz*=.5;}else if(p.y<=ground+p.sy/2){p.y=ground+Math.min(p.sy,.5)/2;p.state=2;p.since=now;}return;}
  if(p.state===1){const water=g.waterAt(p.x,p.z),t=now-p.since,ground=g.height(p.x,p.z);
   if(p.kind!=='wood'){p.vy=Math.max(-1.6,p.vy-2.4*h);p.y+=p.vy*h;p.x+=p.vx*h*.4;p.z+=p.vz*h*.4;if(p.y<ground+p.sy*.3){p.y=ground+p.sy*.3;p.state=2;}return;}
   const long=p.sy>p.sz?1:0;flat.setFromEuler(e3.set(long?Math.PI/2:0,p.lie+t*.05,Math.sin(t*1.3+p.lie)*.07,'YXZ'));p.q.slerp(flat,Math.min(1,h*1.6));const sink=A.floats*(.5+p.shade*.5),rest=water+.02+Math.sin(t*1.7+p.lie)*.05-(t>sink?(t-sink)*.16:0);p.y+=(rest-p.y)*Math.min(1,h*2.6);
   const run=Math.min(1,t/3)*.55,dx=Math.sin(this.flow)*run+p.vx*Math.max(0,1-t),dz=Math.cos(this.flow)*run+p.vz*Math.max(0,1-t),nx=p.x+dx*h,nz=p.z+dz*h;if(g.height(nx,nz)<water-.25){p.x=nx;p.z=nz;}if(p.y<water-1.6)p.state=3;}
 }
 private flow=0;
 dispose(){for(const m of[this.mesh,this.spray])if(m){this.scene.remove(m);m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}this.mesh=this.spray=null;this.live.clear();}
}
