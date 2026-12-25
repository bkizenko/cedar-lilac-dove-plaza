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

/** Vertices and triangles of one material. Corners are shared where the surface is smooth, so little is stored and nothing has to be merged later. */
export class Shell{
 private cap=96;private ci=192;
 p=new Float32Array(288);n=new Float32Array(288);uv=new Float32Array(192);t=new Float32Array(96);i=new Uint32Array(192);
 /** vertices, indices */
 nv=0;ni=0;
 private ox=0;private oy=0;private oz=0;private c=1;private s=0;
 private fid=0;
 private grow(){this.cap*=2;const f=(a:Float32Array,k:number)=>{const b=new Float32Array(this.cap*k);b.set(a);return b;};this.p=f(this.p,3);this.n=f(this.n,3);this.uv=f(this.uv,2);this.t=f(this.t,1);}
 /** Where a later `at` starts from: the frame of the building part being drawn (Build.frame, Build.local). */
 origin(id:number,x:number,z:number,yaw:number,y=0){if(id===this.fid)return;this.fid=id;this.ox=x;this.oy=y;this.oz=z;this.c=Math.cos(yaw);this.s=Math.sin(yaw);}
 /** Draw inside a frame at (x,y,z) turned by yaw: local +Z points to (sin yaw, cos yaw). */
 at(x:number,y:number,z:number,yaw:number,fn:()=>void){
  const {ox,oy,oz,c,s}=this;this.ox=ox+x*c+z*s;this.oy=oy+y;this.oz=oz-x*s+z*c;const k=Math.cos(yaw),q=Math.sin(yaw);this.c=c*k-s*q;this.s=s*k+c*q;
  fn();this.ox=ox;this.oy=oy;this.oz=oz;this.c=c;this.s=s;
 }
 /** Add a corner; returns its number. The normal need not have length 1. */
 v(x:number,y:number,z:number,nx:number,ny:number,nz:number,u:number,w:number,t:number){
  const k=this.nv++;if(k>=this.cap)this.grow();const {p,n,c,s}=this,j=k*3,l=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
  p[j]=this.ox+x*c+z*s;p[j+1]=this.oy+y;p[j+2]=this.oz-x*s+z*c;n[j]=(nx*c+nz*s)*l;n[j+1]=ny*l;n[j+2]=(nz*c-nx*s)*l;this.uv[k*2]=u;this.uv[k*2+1]=w;this.t[k]=t;return k;
 }
 /** Triangle of three corners already added; turned round if it faces against their normals, dropped if it has no area. */
 face(a:number,b:number,c:number){
  const {p,n}=this,A=a*3,B=b*3,C=c*3,ux=p[B]-p[A],uy=p[B+1]-p[A+1],uz=p[B+2]-p[A+2],vx=p[C]-p[A],vy=p[C+1]-p[A+1],vz=p[C+2]-p[A+2],gx=uy*vz-uz*vy,gy=uz*vx-ux*vz,gz=ux*vy-uy*vx;
  if(gx*gx+gy*gy+gz*gz<1e-11)return;if(this.ni+3>this.ci){this.ci*=2;const q=new Uint32Array(this.ci);q.set(this.i);this.i=q;}
  const f=gx*(n[A]+n[B]+n[C])+gy*(n[A+1]+n[B+1]+n[C+1])+gz*(n[A+2]+n[B+2]+n[C+2])<0;this.i[this.ni]=a;this.i[this.ni+1]=f?c:b;this.i[this.ni+2]=f?b:c;this.ni+=3;
 }
 /** One triangle. The winding follows the normals, so callers may give the corners in any order. */
 tri(a:V3,b:V3,c:V3,na:V3,nb:V3,nc:V3,ua:P2,ub:P2,uc:P2,ta=1,tb=ta,tc=ta){
  this.face(this.v(a[0],a[1],a[2],na[0],na[1],na[2],ua[0],ua[1],ta),this.v(b[0],b[1],b[2],nb[0],nb[1],nb[2],ub[0],ub[1],tb),this.v(c[0],c[1],c[2],nc[0],nc[1],nc[2],uc[0],uc[1],tc));
 }
 /** Flat four-corner face (a,b,c,d in ring order) facing `out`; u runs a to b, v runs a to d. */
 quad(a:V3,b:V3,c:V3,d:V3,out:V3,tone:number|[number,number,number,number]=1,uv0:P2=[0,0],turn=false){
  let nx=(c[1]-a[1])*(d[2]-b[2])-(c[2]-a[2])*(d[1]-b[1]),ny=(c[2]-a[2])*(d[0]-b[0])-(c[0]-a[0])*(d[2]-b[2]),nz=(c[0]-a[0])*(d[1]-b[1])-(c[1]-a[1])*(d[0]-b[0]);if(nx*nx+ny*ny+nz*nz<1e-14)return;if(nx*out[0]+ny*out[1]+nz*out[2]<0){nx=-nx;ny=-ny;nz=-nz;}
  const w=Math.max(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),Math.hypot(c[0]-d[0],c[1]-d[1],c[2]-d[2])),h=Math.max(Math.hypot(d[0]-a[0],d[1]-a[1],d[2]-a[2]),Math.hypot(c[0]-b[0],c[1]-b[1],c[2]-b[2])),m=typeof tone==='number',t0=m?tone as number:(tone as number[])[0],t1=m?t0:(tone as number[])[1],t2=m?t0:(tone as number[])[2],t3=m?t0:(tone as number[])[3],U=uv0[0],V=uv0[1],W=turn?0:w,X=turn?w:0,H=turn?h:0,I=turn?0:h;
  const A=this.v(a[0],a[1],a[2],nx,ny,nz,U,V,t0),B=this.v(b[0],b[1],b[2],nx,ny,nz,U+W,V+X,t1),C=this.v(c[0],c[1],c[2],nx,ny,nz,U+W+H,V+X+I,t2),D=this.v(d[0],d[1],d[2],nx,ny,nz,U+H,V+I,t3);
  this.face(A,B,C);this.face(A,C,D);
 }
 /** A sheet of quads: rows[j][i]. Smooth sheets share averaged normals; `side` gives the way it faces. */
 sheet(rows:V3[][],o:{side:(i:number,j:number)=>V3;smooth?:boolean;closed?:boolean;uv?:(i:number,j:number)=>P2;tone?:(i:number,j:number)=>number;skip?:(i:number,j:number)=>boolean}){
  const nj=rows.length,ni=rows[0].length,cell=o.closed?ni:ni-1,uv=o.uv,tone=o.tone,F=new Float64Array((nj-1)*cell*3);
  for(let j=0;j<nj-1;j++)for(let i=0;i<cell;i++){const a=rows[j][i],b=rows[j][(i+1)%ni],c=rows[j+1][(i+1)%ni],d=rows[j+1][i];let x=(c[1]-a[1])*(d[2]-b[2])-(c[2]-a[2])*(d[1]-b[1]),y=(c[2]-a[2])*(d[0]-b[0])-(c[0]-a[0])*(d[2]-b[2]),z=(c[0]-a[0])*(d[1]-b[1])-(c[1]-a[1])*(d[0]-b[0]);const l=Math.sqrt(x*x+y*y+z*z);if(l<1e-7)continue;const s=o.side(i,j),k=(x*s[0]+y*s[1]+z*s[2]<0?-1:1)/l,q=(j*cell+i)*3;F[q]=x*k;F[q+1]=y*k;F[q+2]=z*k;}
  const put=(i:number,j:number,nx:number,ny:number,nz:number)=>{const q=rows[j][i%ni],u=uv?uv(i,j):null;return this.v(q[0],q[1],q[2],nx,ny,nz,u?u[0]:i,u?u[1]:j,tone?tone(o.closed?i%ni:i,j):1);};
  if(o.smooth){const w=cell+1,id=new Int32Array(nj*w);for(let j=0;j<nj;j++)for(let i=0;i<w;i++){let x=0,y=0,z=0;for(let b=j-1;b<=j;b++){if(b<0||b>=nj-1)continue;for(let a=i-1;a<=i;a++){let e=a;if(o.closed)e=(a+cell)%cell;else if(a<0||a>=cell)continue;const q=(b*cell+e)*3;x+=F[q];y+=F[q+1];z+=F[q+2];}}if(x*x+y*y+z*z<1e-9)y=1;id[j*w+i]=put(i,j,x,y,z);}
   for(let j=0;j<nj-1;j++)for(let i=0;i<cell;i++){const q=(j*cell+i)*3;if(!F[q]&&!F[q+1]&&!F[q+2]||o.skip?.(i,j))continue;const a=id[j*w+i],b=id[j*w+i+1],c=id[(j+1)*w+i+1],d=id[(j+1)*w+i];this.face(a,b,c);this.face(a,c,d);}return;}
  for(let j=0;j<nj-1;j++)for(let i=0;i<cell;i++){const q=(j*cell+i)*3,x=F[q],y=F[q+1],z=F[q+2];if(!x&&!y&&!z||o.skip?.(i,j))continue;const a=put(i,j,x,y,z),b=put(i+1,j,x,y,z),c=put(i+1,j+1,x,y,z),d=put(i,j+1,x,y,z);this.face(a,b,c);this.face(a,c,d);}
 }
 /** Round or squared timber from a to b. u runs along the grain. */
 log(a:V3,b:V3,r0:number,r1=r0,sides=5,o:{cap?:boolean|'end';tone?:number;capTone?:number;from?:number;to?:number}={}){
  let dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];const L=Math.sqrt(dx*dx+dy*dy+dz*dz);if(L<1e-6)return;dx/=L;dy/=L;dz/=L;const e=Math.abs(dy)>.9;let xx=e?0:-dz,xy=e?dz:0,xz=e?-dy:dx;const xl=Math.sqrt(xx*xx+xy*xy+xz*xz);xx/=xl;xy/=xl;xz/=xl;
  const yx=dy*xz-dz*xy,yy=dz*xx-dx*xz,yz=dx*xy-dy*xx,t=o.tone??1,f0=o.from??0,f1=o.to??1,full=f1-f0>=.999,sm=sides>4,w=r0*6.28/sides,ang=(i:number)=>(f0+(f1-f0)*i/sides+(sides===4?.125:0))*Math.PI*2;let pa=0,pb=0;
  for(let i=0;i<=sides;i++){const g=ang(i),c=Math.cos(g),s=Math.sin(g),x=xx*c+yx*s,y=xy*c+yy*s,z=xz*c+yz*s;
   if(sm){const A=this.v(a[0]+x*r0,a[1]+y*r0,a[2]+z*r0,x,y,z,0,i*w,t),B=this.v(b[0]+x*r1,b[1]+y*r1,b[2]+z*r1,x,y,z,L,i*w,t);if(i){this.face(pa,A,B);this.face(pa,B,pb);}pa=A;pb=B;}
   else if(i<sides){const h=ang(i+1),c2=Math.cos(h),s2=Math.sin(h),X=xx*c2+yx*s2,Y=xy*c2+yy*s2,Z=xz*c2+yz*s2,nx=x+X,ny=y+Y,nz=z+Z,A=this.v(a[0]+x*r0,a[1]+y*r0,a[2]+z*r0,nx,ny,nz,0,i*w,t),B=this.v(a[0]+X*r0,a[1]+Y*r0,a[2]+Z*r0,nx,ny,nz,0,i*w+w,t),C=this.v(b[0]+X*r1,b[1]+Y*r1,b[2]+Z*r1,nx,ny,nz,L,i*w+w,t),D=this.v(b[0]+x*r1,b[1]+y*r1,b[2]+z*r1,nx,ny,nz,L,i*w,t);this.face(A,B,C);this.face(A,C,D);}}
  if(o.cap!==false)for(let k=o.cap==='end'?1:0;k<2;k++){const q=k?b:a,r=k?r1:r0,d=k?1:-1;if(r<.02||Math.abs(dy)>.9&&d*dy<0)continue;const ct=(o.capTone??1.12)*t,n=full?sides:sides+1,first=this.nv;for(let i=0;i<n;i++){const g=ang(i),c=Math.cos(g),s=Math.sin(g);this.v(q[0]+(xx*c+yx*s)*r,q[1]+(xy*c+yy*s)*r,q[2]+(xz*c+yz*s)*r,dx*d,dy*d,dz*d,c*r,s*r,ct);}for(let i=1;i<n-1;i++)this.face(first,first+i,first+i+1);}
 }
 /** Upright box standing on (x,y,z), optionally turned and narrower at the top. Bottom face left out when it stands on the ground. */
 box(x:number,y:number,z:number,w:number,h:number,d:number,o:{yaw?:number;taper?:number;tone?:number;bottom?:boolean;top?:boolean}={}){
  const go=()=>{const k=o.taper??1,t=o.tone??1,W=w/2,D=d/2,q=(sx:number,sy:number,sz:number):V3=>sy?[sx*W*k,h,sz*D*k]:[sx*W,0,sz*D],flat=w>h&&d>h,s=flat?t*.92:t,turn=h>1.4*Math.max(w,d);
   if(o.top!==false)this.quad(q(-1,1,1),q(1,1,1),q(1,1,-1),q(-1,1,-1),[0,1,0],t,[0,0],d>w);if(o.bottom)this.quad(q(-1,0,1),q(1,0,1),q(1,0,-1),q(-1,0,-1),[0,-1,0],t*.6);
   this.quad(q(-1,0,1),q(1,0,1),q(1,1,1),q(-1,1,1),[0,0,1],s,[0,0],turn);this.quad(q(1,0,1),q(1,0,-1),q(1,1,-1),q(1,1,1),[1,0,0],s,[0,0],turn);this.quad(q(1,0,-1),q(-1,0,-1),q(-1,1,-1),q(1,1,-1),[0,0,-1],s,[0,0],turn);this.quad(q(-1,0,-1),q(-1,0,1),q(-1,1,1),q(-1,1,-1),[-1,0,0],s,[0,0],turn);};
  if(x||y||z||o.yaw)this.at(x,y,z,o.yaw??0,go);else go();
 }
 /** A bar of w x h between two points (h measured upward). */
 bar(a:V3,b:V3,w:number,h:number,tone=1){
  const ax=norm(sub(b,a)),side=norm(Math.abs(ax[1])>.95?[1,0,0]:cross(ax,[0,1,0])),up=norm(cross(side,ax)),c=(q:V3,s:number,u:number):V3=>[q[0]+side[0]*s*w/2+up[0]*u*h,q[1]+side[1]*s*w/2+up[1]*u*h,q[2]+side[2]*s*w/2+up[2]*u*h];
  this.quad(c(a,-1,1),c(b,-1,1),c(b,1,1),c(a,1,1),up,tone);this.quad(c(a,-1,0),c(b,-1,0),c(b,1,0),c(a,1,0),[-up[0],-up[1],-up[2]],tone*.6);
  this.quad(c(a,1,0),c(b,1,0),c(b,1,1),c(a,1,1),side,tone*(side[1]<-.5?.6:.94));this.quad(c(a,-1,0),c(b,-1,0),c(b,-1,1),c(a,-1,1),[-side[0],-side[1],-side[2]],tone*(side[1]>.5?.6:.94));
  this.quad(c(a,-1,0),c(a,1,0),c(a,1,1),c(a,-1,1),[-ax[0],-ax[1],-ax[2]],tone);this.quad(c(b,-1,0),c(b,1,0),c(b,1,1),c(b,-1,1),ax,tone);
 }
 /** Turned shape about the vertical through (x,z): profile of [radius, height] from bottom to top. */
 lathe(x:number,y:number,z:number,prof:P2[],sides=8,o:{tone?:number;smooth?:boolean;squash?:number;from?:number;to?:number;/** flat faces only: the grain runs up, as in a stake */grain?:boolean}={}){
  const f0=(o.from??0)*Math.PI*2,f1=(o.to??1)*Math.PI*2,closed=f1-f0>6.28,k=o.squash??1,m=prof.length,tone=o.tone??1,sm=o.smooth!==false;let rm=0;for(const q of prof)rm=Math.max(rm,q[0]);
  const C=new Float64Array(sides+1),S=new Float64Array(sides+1);for(let i=0;i<=sides;i++){const w=f0+(f1-f0)*i/sides;C[i]=Math.cos(w);S[i]=Math.sin(w);}
  // slope normals of the profile, averaged where it is smooth
  const sr:number[]=[],sy:number[]=[],vs:number[]=[0];for(let j=0;j<m-1;j++){const dr=prof[j][0]-prof[j+1][0],dh=prof[j+1][1]-prof[j][1],l=Math.hypot(dr,dh)||1;sr.push(dh/l);sy.push(dr/l);vs.push(vs[j]+l);}
  const per=rm*(f1-f0);
  if(sm){const w=sides+1,first=this.nv;for(let j=0;j<m;j++){const a=Math.max(0,j-1),b=Math.min(m-2,j),nr=sr[a]+sr[b],ny=sy[a]+sy[b];for(let i=0;i<w;i++)this.v(x+C[i]*prof[j][0],y+prof[j][1],z+S[i]*prof[j][0]*k,C[i]*nr*k,ny,S[i]*nr,i/sides*per,vs[j],tone);}for(let j=0;j<m-1;j++)for(let i=0;i<sides;i++){const a=first+j*w+i;this.face(a,a+1,a+w+1);this.face(a,a+w+1,a+w);}}
  else for(let j=0;j<m-1;j++)for(let i=0;i<sides;i++){const w=f0+(f1-f0)*(i+.5)/sides,nx=Math.cos(w)*sr[j]*k,nz=Math.sin(w)*sr[j],ny=sy[j],q=(a:number,b:number)=>this.v(x+C[a]*prof[b][0],y+prof[b][1],z+S[a]*prof[b][0]*k,nx,ny,nz,o.grain?vs[b]:a/sides*per,o.grain?a/sides*per:vs[b],tone),a=q(i,j),b=q(i+1,j),c=q(i+1,j+1),d=q(i,j+1);this.face(a,b,c);this.face(a,c,d);}
  void closed;
 }
}

export type BuildStage=number;
export class Build{
 parts:Part[]=[];private shells=new Map<string,Shell>();private stage=0;private until=99;
 /** Outline of what stands on the ground, for footings and steps. */
 ground:{polys:{x:number;z:number}[][];piers:{x:number;z:number;r:number}[];raised:boolean;round:boolean}={polys:[],piers:[],raised:false,round:false};
 entry?:{x:number;z:number;width:number};
 /** Signs of the village: finial, rim pattern and banner cut (villageIdentity.ts), and whether its cloth is dyed. */
 marks:{shape:number;trim:number;banner:number}|null=null;dyed=true;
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
 step(from:number,fn:()=>void,until=99){if(this.progress>=until)return;const a=this.stage,b=this.until;this.stage=from;this.until=until;fn();this.stage=a;this.until=b;}
 get now(){return this.progress>=this.stage&&this.progress<this.until;}
 private fr={id:0,x:0,y:0,z:0,yaw:0};private frames=0;
 /** Draw in a frame of its own (a prop, a door): b.m(...) inside fn works in local metres. */
 local(x:number,y:number,z:number,yaw:number,fn:()=>void){
  const o=this.fr,c=Math.cos(o.yaw),s=Math.sin(o.yaw),f=this.fr={id:++this.frames,x:o.x+x*c+z*s,y:o.y+y,z:o.z-x*s+z*c,yaw:o.yaw+yaw};fn();this.fr=o;
  void f;for(const q of this.shells.values())q.origin(o.id,o.x,o.z,o.yaw,o.y); // a shell already held by the caller goes on in the caller's frame
 }
 /** Draw a whole part of the building (a wing, a bay, a second house) in its own frame. Footings move with it; the door stays the caller's to set. */
 frame(x:number,z:number,yaw:number,fn:()=>void){const np=this.ground.polys.length,ni=this.ground.piers.length;this.local(x,0,z,yaw,fn);const a=Math.cos(yaw),b=Math.sin(yaw),mv=(p:{x:number;z:number})=>({x:x+p.x*a+p.z*b,z:z-p.x*b+p.z*a});this.ground.polys=this.ground.polys.map((q,i)=>i<np?q:q.map(mv));this.ground.piers=this.ground.piers.map((q,i)=>i<ni?q:{...mv(q),r:q.r});}
 private void_=new Shell();
 /** The shell that takes triangles of one material. Work that has not been reached yet is thrown away. */
 m(mat:string):Shell{if(!this.now){this.void_.nv=this.void_.ni=0;return this.void_;}let s=this.shells.get(mat);if(!s)this.shells.set(mat,s=new Shell());s.origin(this.fr.id,this.fr.x,this.fr.z,this.fr.yaw,this.fr.y);return s;}
 /** Near and mid distance only / near only. */
 get small(){return this.q<2;}
 finish(fit?:{w:number;d:number;margin?:number}){
  let k=1;const mg=fit?.margin??.06;
  if(fit){let mx=1e-6,mz=1e-6;for(const s of this.shells.values())for(let i=0;i<s.nv*3;i+=3){mx=Math.max(mx,Math.abs(s.p[i]));mz=Math.max(mz,Math.abs(s.p[i+2]));}k=Math.min(1,(fit.w/2-mg)/mx,(fit.d/2-mg)/mz);}
  for(const [mat,s] of this.shells){if(!s.ni)continue;this.parts.push(meshPart(mat,s,this.q,k));}
  return k;
 }
}
export function meshPart(mat:string,s:Shell,q:LodTier,k=1):Part{
 let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;const n=s.nv*3,p=s.p.slice(0,n);
 for(let i=0;i<n;i+=3){const x=p[i]*=k,z=p[i+2]*=k;if(p[i+1]<0)p[i+1]=0;const y=p[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}
 const cx=(x0+x1)/2,cz=(z0+z1)/2;for(let i=0;i<n;i+=3){p[i]-=cx;p[i+1]-=y0;p[i+2]-=cz;}
 const mesh:MeshData={p,n:s.n.slice(0,n),uv:s.uv.slice(0,s.nv*2),t:s.t.slice(0,s.nv),i:s.i.slice(0,s.ni)};
 return {shape:'mesh',mat:mat as Part['mat'],size:[x1-x0,y1-y0,z1-z0],pos:[cx,y0,cz],lod:q,onlyFrom:q,mesh};
}
