/** Free triangle meshes for hand-built looking buildings (pure: no three.js).
 *  A `Shell` collects triangles in metres with smooth normals, metric UVs (u along the grain or the eave, v up) and a baked shade per vertex.
 *  A `Build` owns one shell per material and hands them out as `mesh` parts of the building spec. A generator runs once per level of detail
 *  (b.q: 0 near, 1 mid, 2 far) and takes every random number from a named stream, so all three levels show the same building. */
import {hashSeed,seededRandom,type LodTier,type MeshData,type Part} from '../buildingParts';

export type V3=[number,number,number];
export type P2=[number,number];
export const sub=(a:V3,b:V3):V3=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const add=(a:V3,b:V3,k=1):V3=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const norm=(a:V3):V3=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export const mix3=(a:V3,b:V3,t:number):V3=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
export const clamp=(v:number,lo=0,hi=1)=>v<lo?lo:v>hi?hi:v;
/** Slow smooth wobble in -1..1, for hand-made surfaces. */
export const wob=(a:number,b:number,s:number)=>.5*Math.sin(a*1.73+s*6.1+Math.sin(b*1.31+s*2.7)*1.2)+.3*Math.sin(b*2.41+a*.83+s*9.7)+.2*Math.sin(a*3.9-b*1.7+s*4.3);

export class Shell{
 p:number[]=[];n:number[]=[];uv:number[]=[];t:number[]=[];
 private ox=0;private oy=0;private oz=0;private c=1;private s=0;
 /** Draw inside a frame at (x,y,z) turned by yaw: local +Z points to (sin yaw, cos yaw). */
 at(x:number,y:number,z:number,yaw:number,fn:()=>void){
  const o=[this.ox,this.oy,this.oz,this.c,this.s];const [wx,wy,wz]=this.world([x,y,z]);
  this.ox=wx;this.oy=wy;this.oz=wz;const c=Math.cos(yaw),s=Math.sin(yaw);[this.c,this.s]=[o[3]*c-o[4]*s,o[4]*c+o[3]*s];
  fn();[this.ox,this.oy,this.oz,this.c,this.s]=o;
 }
 /** Where a later `at` starts from: the frame of the building part being drawn (Build.frame). */
 origin(id:number,x:number,z:number,yaw:number){if(id===this.fid)return;this.fid=id;this.ox=x;this.oy=0;this.oz=z;this.c=Math.cos(yaw);this.s=Math.sin(yaw);}
 private fid=0;
 private world(v:V3):V3{return [this.ox+v[0]*this.c+v[2]*this.s,this.oy+v[1],this.oz-v[0]*this.s+v[2]*this.c];}
 private turn(v:V3):V3{return [v[0]*this.c+v[2]*this.s,v[1],-v[0]*this.s+v[2]*this.c];}
 /** One triangle. The winding follows the normals, so callers may give the corners in any order. */
 tri(a:V3,b:V3,c:V3,na:V3,nb:V3,nc:V3,ua:P2,ub:P2,uc:P2,ta=1,tb=ta,tc=ta){
  const g=cross(sub(b,a),sub(c,a));if(dot(g,g)<1e-12)return;
  if(dot(g,[na[0]+nb[0]+nc[0],na[1]+nb[1]+nc[1],na[2]+nb[2]+nc[2]])<0){[b,c]=[c,b];[nb,nc]=[nc,nb];[ub,uc]=[uc,ub];[tb,tc]=[tc,tb];}
  for(const [v,m,u,t] of [[a,na,ua,ta],[b,nb,ub,tb],[c,nc,uc,tc]] as [V3,V3,P2,number][]){this.p.push(...this.world(v));this.n.push(...this.turn(norm(m)));this.uv.push(u[0],u[1]);this.t.push(t);}
 }
 /** Flat four-corner face (a,b,c,d in ring order) facing `out`; u runs a to b, v runs a to d. */
 quad(a:V3,b:V3,c:V3,d:V3,out:V3,tone:number|[number,number,number,number]=1,uv0:P2=[0,0],turn=false){
  let n=cross(sub(b,a),sub(d,a));if(dot(n,n)<1e-12)n=cross(sub(c,a),sub(d,a));if(dot(n,n)<1e-12)n=cross(sub(c,b),sub(a,b));if(dot(n,out)<0)n=[-n[0],-n[1],-n[2]];
  const w=Math.max(Math.hypot(...sub(b,a)),Math.hypot(...sub(c,d))),h=Math.max(Math.hypot(...sub(d,a)),Math.hypot(...sub(c,b))),t=typeof tone==='number'?[tone,tone,tone,tone]:tone;
  const f=(u:number,v:number):P2=>turn?[uv0[0]+v,uv0[1]+u]:[uv0[0]+u,uv0[1]+v];
  this.tri(a,b,c,n,n,n,f(0,0),f(w,0),f(w,h),t[0],t[1],t[2]);this.tri(a,c,d,n,n,n,f(0,0),f(w,h),f(0,h),t[0],t[2],t[3]);
 }
 /** A sheet of quads: rows[j][i]. Smooth sheets share averaged normals; `side` gives the way it faces. */
 sheet(rows:V3[][],o:{side:(i:number,j:number)=>V3;smooth?:boolean;closed?:boolean;uv?:(i:number,j:number)=>P2;tone?:(i:number,j:number)=>number;skip?:(i:number,j:number)=>boolean}){
  const nj=rows.length,ni=rows[0].length,cell=o.closed?ni:ni-1,uv=o.uv??((i,j)=>[i,j] as P2),tone=o.tone??(()=>1),P=(i:number,j:number)=>rows[j][i%ni];
  const face=(i:number,j:number):V3=>{const a=P(i,j),b=P(i+1,j),c=P(i+1,j+1),d=P(i,j+1);let n=cross(sub(c,a),sub(d,b));if(dot(n,n)<1e-14)return [0,0,0];n=norm(n);return dot(n,o.side(i,j))<0?[-n[0],-n[1],-n[2]]:n;};
  const F:V3[][]=[];for(let j=0;j<nj-1;j++){F.push([]);for(let i=0;i<cell;i++)F[j].push(face(i,j));}
  const V=(i:number,j:number):V3=>{let s:V3=[0,0,0];for(const dj of [-1,0])for(const di of [-1,0]){let a=i+di;const b=j+dj;if(b<0||b>=nj-1)continue;if(o.closed)a=(a+cell)%cell;else if(a<0||a>=cell)continue;s=add(s,F[b][a]);}return dot(s,s)<1e-9?[0,1,0]:norm(s);};
  for(let j=0;j<nj-1;j++)for(let i=0;i<cell;i++){if(o.skip?.(i,j))continue;const f=F[j][i];if(!f[0]&&!f[1]&&!f[2])continue;
   const q:[number,number][]=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],[a,b,c,d]=q.map(([x,y])=>P(x,y)),[na,nb,nc,nd]=q.map(([x,y])=>o.smooth?V(o.closed?x%ni:x,y):f),[ua,ub,uc,ud]=q.map(([x,y])=>uv(x,y)),[ta,tb,tc,td]=q.map(([x,y])=>tone(o.closed?x%ni:x,y));
   this.tri(a,b,c,na,nb,nc,ua,ub,uc,ta,tb,tc);this.tri(a,c,d,na,nc,nd,ua,uc,ud,ta,tc,td);}
 }
 /** Round or squared timber from a to b. u runs along the grain. */
 log(a:V3,b:V3,r0:number,r1=r0,sides=5,o:{cap?:boolean;tone?:number;capTone?:number;from?:number;to?:number}={}){
  const ax=norm(sub(b,a)),L=Math.hypot(...sub(b,a)),e=Math.abs(ax[1])>.9?[1,0,0] as V3:[0,1,0] as V3,x=norm(cross(ax,e)),y=cross(ax,x),t=o.tone??1,f0=o.from??0,f1=o.to??1,full=f1-f0>=.999;
  const ring=(i:number):V3=>{const w=(f0+(f1-f0)*i/sides+(sides===4?.125:0))*Math.PI*2;return [x[0]*Math.cos(w)+y[0]*Math.sin(w),x[1]*Math.cos(w)+y[1]*Math.sin(w),x[2]*Math.cos(w)+y[2]*Math.sin(w)];};
  const sm=sides>4;
  for(let i=0;i<sides;i++){const m0=ring(i),m1=ring(i+1),f=norm(add(m0,m1)),n0=sm?m0:f,n1=sm?m1:f,a0=add(a,m0,r0),a1=add(a,m1,r0),b0=add(b,m0,r1),b1=add(b,m1,r1),w=r0*6.28/sides;
   this.tri(a0,a1,b1,n0,n1,n1,[0,i*w],[0,i*w+w],[L,i*w+w],t);this.tri(a0,b1,b0,n0,n1,n0,[0,i*w],[L,i*w+w],[L,i*w],t);}
  if(o.cap!==false)for(const [q,r,d] of [[a,r0,-1],[b,r1,1]] as [V3,number,number][]){if(r<.02||Math.abs(ax[1])>.9&&d*ax[1]<0)continue;const n:V3=[ax[0]*d,ax[1]*d,ax[2]*d],ct=o.capTone??1.12;for(let i=1;i<(full?sides-1:sides);i++)this.tri(add(q,ring(0),r),add(q,ring(i),r),add(q,ring(i+1),r),n,n,n,[0,0],[r,0],[r,r],ct*t);}
 }
 /** Upright box standing on (x,y,z), optionally turned and narrower at the top. Bottom face left out when it stands on the ground. */
 box(x:number,y:number,z:number,w:number,h:number,d:number,o:{yaw?:number;taper?:number;tone?:number;bottom?:boolean;top?:boolean}={}){
  const go=()=>{const k=o.taper??1,t=o.tone??1,q=(sx:number,sy:number,sz:number):V3=>[sx*w/2*(sy?k:1),sy*h,sz*d/2*(sy?k:1)],flat=w>h&&d>h;
   if(o.top!==false)this.quad(q(-1,1,1),q(1,1,1),q(1,1,-1),q(-1,1,-1),[0,1,0],t,[0,0],d>w);if(o.bottom)this.quad(q(-1,0,1),q(1,0,1),q(1,0,-1),q(-1,0,-1),[0,-1,0],t*.6);
   for(const [a,b] of [[[-1,1],[1,1]],[[1,1],[1,-1]],[[1,-1],[-1,-1]],[[-1,-1],[-1,1]]] as [P2,P2][])this.quad(q(a[0],0,a[1]),q(b[0],0,b[1]),q(b[0],1,b[1]),q(a[0],1,a[1]),[a[0]+b[0],0,a[1]+b[1]],flat?t*.92:t,[0,0],h>1.4*Math.max(w,d));};
  if(x||y||z||o.yaw)this.at(x,y,z,o.yaw??0,go);else go();
 }
 /** A bar of w x h between two points (h measured upward). */
 bar(a:V3,b:V3,w:number,h:number,tone=1){
  const ax=norm(sub(b,a)),side=norm(Math.abs(ax[1])>.95?[1,0,0]:cross(ax,[0,1,0])),up=norm(cross(side,ax)),c=(q:V3,s:number,u:number)=>add(add(q,side,s*w/2),up,u*h);
  for(const [s,u,s2,u2,n] of [[-1,1,1,1,up],[-1,0,1,0,[-up[0],-up[1],-up[2]]],[1,0,1,1,side],[-1,0,-1,1,[-side[0],-side[1],-side[2]]]] as [number,number,number,number,V3][])this.quad(c(a,s,u),c(b,s,u),c(b,s2,u2),c(a,s2,u2),n,n===up?tone:n[1]<-.5?tone*.6:tone*.94);
  this.quad(c(a,-1,0),c(a,1,0),c(a,1,1),c(a,-1,1),[-ax[0],-ax[1],-ax[2]],tone);this.quad(c(b,-1,0),c(b,1,0),c(b,1,1),c(b,-1,1),ax,tone);
 }
 /** Turned shape about the vertical through (x,z): profile of [radius, height] from bottom to top. */
 lathe(x:number,y:number,z:number,prof:P2[],sides=8,o:{tone?:number;smooth?:boolean;squash?:number;from?:number;to?:number}={}){
  const f0=(o.from??0)*Math.PI*2,f1=(o.to??1)*Math.PI*2,closed=f1-f0>6.28,ni=closed?sides:sides+1,k=o.squash??1;let v=0;const vs=prof.map((q,i)=>{if(i)v+=Math.hypot(q[0]-prof[i-1][0],q[1]-prof[i-1][1]);return v;});
  const rows=prof.map(([r,h])=>Array.from({length:ni},(_,i)=>{const w=f0+(f1-f0)*i/sides;return [x+Math.cos(w)*r,y+h,z+Math.sin(w)*r*k] as V3;})),rm=Math.max(...prof.map(q=>q[0]));
  const slope=(j:number):number=>{const a=prof[j],b=prof[j+1];return a[0]-b[0];},rise=(j:number)=>prof[j+1][1]-prof[j][1];
  this.sheet(rows,{closed,smooth:o.smooth!==false,side:(i,j)=>{const w=f0+(f1-f0)*(i+.5)/sides,dr=slope(j),dh=rise(j);return [Math.cos(w)*dh,dr,Math.sin(w)*dh*k||0];},uv:(i,j)=>[i/sides*rm*(f1-f0),vs[j]],tone:()=>o.tone??1});
 }
 data(){return {p:this.p,n:this.n,uv:this.uv,t:this.t};}
}

export type BuildStage=number;
export class Build{
 parts:Part[]=[];private shells=new Map<string,Shell>();private stage=0;private until=99;
 /** Outline of what stands on the ground, for footings and steps. */
 ground:{polys:{x:number;z:number}[][];piers:{x:number;z:number;r:number}[];raised:boolean;round:boolean}={polys:[],piers:[],raised:false,round:false};
 entry?:{x:number;z:number;width:number};
 readonly seed:number;readonly q:LodTier;/** 0 new .. 1 falling apart */readonly wear:number;/** share of the building work done; over 1 is finished */readonly progress:number;
 constructor(seed:number,q:LodTier,wear=0,progress=9){this.seed=seed;this.q=q;this.wear=wear;this.progress=progress;}
 r(name:string){return seededRandom(hashSeed(this.seed,name));}
 one(name:string,lo=0,hi=1){return lo+(hi-lo)*this.r(name)();}
 pick<T>(name:string,items:readonly T[]):T{return items[Math.min(items.length-1,Math.floor(this.one(name)*items.length))];}
 /** by weight */
 choose<T>(name:string,items:readonly (readonly [T,number])[]):T{const sum=items.reduce((n,i)=>n+i[1],0);let u=this.one(name)*sum;for(const [v,w] of items)if((u-=w)<0)return v;return items[items.length-1][0];}
 yes(name:string,p:number){return this.one(name)<p;}
 get near(){return this.q===0;}get far(){return this.q===2;}
 /** n at the near level, fewer further away */
 n(near:number,mid=Math.ceil(near*.6),far=Math.ceil(near*.35)){return this.q===0?near:this.q===1?mid:far;}
 /** Everything drawn in fn belongs to a step of the building work: it appears at `from` (0..1 of the work) and goes again at `until`. */
 step(from:number,fn:()=>void,until=99){const a=this.stage,b=this.until;this.stage=from;this.until=until;fn();this.stage=a;this.until=b;}
 get now(){return this.progress>=this.stage&&this.progress<this.until;}
 private fr={id:0,x:0,z:0,yaw:0};private frames=0;
 /** Draw a whole part of the building (a wing, a bay, a second house) in its own frame. Footings move with it; the door stays the caller's to set. */
 frame(x:number,z:number,yaw:number,fn:()=>void){const o=this.fr,c=Math.cos(o.yaw),s=Math.sin(o.yaw),np=this.ground.polys.length,ni=this.ground.piers.length;this.fr={id:++this.frames,x:o.x+x*c+z*s,z:o.z-x*s+z*c,yaw:o.yaw+yaw};fn();const a=Math.cos(yaw),b=Math.sin(yaw),mv=(p:{x:number;z:number})=>({x:x+p.x*a+p.z*b,z:z-p.x*b+p.z*a});this.ground.polys=this.ground.polys.map((q,i)=>i<np?q:q.map(mv));this.ground.piers=this.ground.piers.map((q,i)=>i<ni?q:{...mv(q),r:q.r});this.fr=o;}
 private void_=new Shell();
 /** The shell that takes triangles of one material. Work that has not been reached yet is thrown away. */
 m(mat:string):Shell{if(!this.now)return this.void_=new Shell();let s=this.shells.get(mat);if(!s)this.shells.set(mat,s=new Shell());s.origin(this.fr.id,this.fr.x,this.fr.z,this.fr.yaw);return s;}
 /** Near and mid distance only / near only. */
 get small(){return this.q<2;}
 finish(fit?:{w:number;d:number;margin?:number}){
  let k=1;const mg=fit?.margin??.06;
  if(fit){let mx=1e-6,mz=1e-6;for(const s of this.shells.values())for(let i=0;i<s.p.length;i+=3){mx=Math.max(mx,Math.abs(s.p[i]));mz=Math.max(mz,Math.abs(s.p[i+2]));}k=Math.min(1,(fit.w/2-mg)/mx,(fit.d/2-mg)/mz);}
  for(const [mat,s] of this.shells){if(!s.p.length)continue;this.parts.push(meshPart(mat,s,this.q,k));}
  return k;
 }
}
export function meshPart(mat:string,s:Shell,q:LodTier,k=1):Part{
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;const p=new Float32Array(s.p);
 for(let i=0;i<p.length;i+=3){p[i]*=k;p[i+2]*=k;if(p[i+1]<0)p[i+1]=0;x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i]);y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1]);z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2]);}
 const cx=(x0+x1)/2,cz=(z0+z1)/2;for(let i=0;i<p.length;i+=3){p[i]-=cx;p[i+1]-=y0;p[i+2]-=cz;}
 const mesh:MeshData={p,n:new Float32Array(s.n),uv:new Float32Array(s.uv),t:new Float32Array(s.t)};
 return {shape:'mesh',mat:mat as Part['mat'],size:[x1-x0,y1-y0,z1-z0],pos:[cx,y0,cz],lod:q,onlyFrom:q,mesh};
}
