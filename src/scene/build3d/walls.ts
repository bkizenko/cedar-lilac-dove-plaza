/** Walls on any outline, with real openings: round huts, sagging mud houses, stone, turf, logs, staves and framed panels. */
import {Build,Shell,add,clamp,mix,norm,wob,type P2,type V3} from './shell';

/** A closed line on the ground, front (+Z) included, running so that the outside is on the left hand of (dx,dz)=(+x at the front). */
export type Outline={pts:P2[];len:number;s:number[];smooth:boolean;/** position, outward direction and corner stretch at distance s */at:(s:number)=>{x:number;z:number;nx:number;nz:number};
 /** distance along the line of the front point at x */front:(x:number)=>number;/** of the point in direction (dx,dz) from the middle */toward:(dx:number,dz:number)=>number;out:P2[]};
export function outline(pts:P2[],smooth=false):Outline{
 // make the outside consistent: positive area in (x,-z)
 let a=0;for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[(i+1)%pts.length];a+=p[0]*q[1]-q[0]*p[1];}
 if(a>0)pts=pts.slice().reverse();
 const n=pts.length,edge=pts.map((p,i)=>{const q=pts[(i+1)%n],dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz)||1e-6;return {l,nx:-dz/l,nz:dx/l};}),s=[0];
 for(let i=0;i<n;i++)s.push(s[i]+edge[i].l);
 const out=pts.map((_,i):P2=>{const e=edge[(i+n-1)%n],f=edge[i],k=1+e.nx*f.nx+e.nz*f.nz;return [(e.nx+f.nx)/Math.max(.35,k),(e.nz+f.nz)/Math.max(.35,k)];});
 const len=s[n],find=(v:number)=>{v=((v%len)+len)%len;let i=0;while(i<n-1&&s[i+1]<=v)i++;return [i,(v-s[i])/edge[i].l] as const;};
 const at=(v:number)=>{const [i,t]=find(v),p=pts[i],q=pts[(i+1)%n];if(smooth){const u=norm([mix(out[i][0],out[(i+1)%n][0],t),0,mix(out[i][1],out[(i+1)%n][1],t)]);return {x:mix(p[0],q[0],t),z:mix(p[1],q[1],t),nx:u[0],nz:u[2]};}return {x:mix(p[0],q[0],t),z:mix(p[1],q[1],t),nx:edge[i].nx,nz:edge[i].nz};};
 const front=(x:number)=>{let best=0,bz=-1e9;for(let i=0;i<n;i++){const p=pts[i],q=pts[(i+1)%n];if(edge[i].nz<.05||Math.abs(q[0]-p[0])<1e-6)continue;const t=(x-p[0])/(q[0]-p[0]);if(t<-.001||t>1.001)continue;const z=mix(p[1],q[1],t);if(z>bz){bz=z;best=s[i]+t*edge[i].l;}}return best;};
 const toward=(dx:number,dz:number)=>{let best=0,bv=-1e9;const m=48;for(let i=0;i<n;i++)for(let j=0;j<m/8;j++){const v=s[i]+edge[i].l*(j+.5)/(m/8),q=at(v),l=Math.hypot(q.x,q.z)||1,d=(q.x*dx+q.z*dz)/l;if(d>bv){bv=d;best=v;}}return best;};
 return {pts,len,s,smooth,at,front,toward,out};
}
export const rect=(w:number,d:number,cx=0,cz=0):Outline=>outline([[cx-w/2,cz+d/2],[cx+w/2,cz+d/2],[cx+w/2,cz-d/2],[cx-w/2,cz-d/2]]);
/** Rectangle with rounded corners (cut into `k` pieces each), as mud and turf walls have. */
export function softRect(w:number,d:number,r:number,k=3,cx=0,cz=0):Outline{
 const pts:P2[]=[];for(const [sx,sz,a0] of [[1,1,0],[1,-1,-Math.PI/2],[-1,-1,-Math.PI],[-1,1,-1.5*Math.PI]] as [number,number,number][])for(let i=0;i<=k;i++){const a=Math.PI/2+a0-i/k*Math.PI/2;pts.push([cx+sx*(w/2-r)+Math.cos(a)*r,cz+sz*(d/2-r)+Math.sin(a)*r]);}
 return outline(pts,true);
}
export const round=(rx:number,rz:number,n:number,cx=0,cz=0):Outline=>outline(Array.from({length:n},(_,i):P2=>{const a=Math.PI/2-(i+.5)/n*Math.PI*2;return [cx+Math.cos(a)*rx,cz+Math.sin(a)*rz];}),true);
/** Long house plan with round ends (stadium), long side along x. `one` rounds only the -x end (an apse). */
export function stadium(w:number,d:number,k:number,one=false,cx=0,cz=0):Outline{
 const r=d/2,pts:P2[]=[];const arc=(x:number,a0:number)=>{for(let i=0;i<=k;i++){const a=a0-i/k*Math.PI;pts.push([cx+x+Math.cos(a)*r,cz+Math.sin(a)*r]);}};
 if(one)pts.push([cx+w/2,cz+d/2],[cx+w/2,cz-d/2]);else arc(w/2-r,Math.PI/2);
 const at=-(w/2-r);for(let i=0;i<=k;i++){const a=-Math.PI/2-i/k*Math.PI;pts.push([cx+at+Math.cos(a)*r,cz+Math.sin(a)*r]);}
 return outline(pts,true);
}
export type Opening={/** middle, as distance along the outline */s:number;w:number;/** sill and head above the wall foot */y0:number;y1:number;/** depth of the reveal */deep?:number;/** narrower at the top (0..1) */taper?:number;/** seen as a shut dark hole (default) or left open */open?:boolean};
/** One band of the wall from the foot up. */
export type Band={to:number;mat:string;/** stands proud of the wall by this much */out?:number;tone?:number};
export type WallOpts={y0?:number;h:number;mat:string;/** leans in by this much per metre of height */batter?:number;/** bumps of a hand-made surface, metres */rough?:number;seed?:number;bands?:Band[];openings?:Opening[];
 /** wall top seen from above: thickness, and depth of the roof surface behind a parapet */thick?:number;parapet?:number;capMat?:string;topAt?:(s:number)=>number;under?:number;/** no wall here */gap?:[number,number][]};
export type WallAt=(s:number,y:number,out?:number)=>V3;
/** Draws the wall and returns a function giving any point of its face, so frames, bands and props sit on the real surface. */
export function wall(b:Build,o:Outline,w:WallOpts):WallAt{
 const y0=w.y0??0,H=w.h,seed=w.seed??0,rough=b.far?0:w.rough??0,bat=w.batter??0,n=o.pts.length,bands=w.bands??[],shade=w.under??.28;
 const dir=(s:number):P2=>{s=((s%o.len)+o.len)%o.len;let i=0;while(i<n-1&&o.s[i+1]<=s)i++;const t=(s-o.s[i])/(o.s[i+1]-o.s[i]||1),a=o.out[i],c=o.out[(i+1)%n];return [mix(a[0],c[0],t),mix(a[1],c[1],t)];};
 const topOf=(s:number)=>H+(w.topAt?.(((s%o.len)+o.len)%o.len)??0);
 const face:WallAt=(s,y,out=0)=>{const q=o.at(s),d=dir(s),k=out-bat*y+(rough?rough*wob(s*1.1,y*1.3,seed)*clamp(y*3):0);return [q.x+d[0]*k,y0+y,q.z+d[1]*k];};
 const ops=(w.openings??[]).map(p=>({...p,s:((p.s%o.len)+o.len)%o.len}));
 const inside=(s:number)=>{for(const p of ops){let e=s-p.s;if(e>o.len/2)e-=o.len;if(e<-o.len/2)e+=o.len;if(Math.abs(e)<p.w/2-1e-4)return p;}return null;};
 const gap=(s:number)=>w.gap?.some(([a,c])=>{const m=((s-a)%o.len+o.len)%o.len;return m<((c-a)%o.len+o.len)%o.len;});
 // columns: outline corners, opening jambs, and extra cuts so a rough wall can bend
 const cuts=new Set<number>();for(let i=0;i<n;i++)cuts.add(o.s[i]);
 for(const p of ops)for(const e of [-1,1])cuts.add((((p.s+e*p.w/2)%o.len)+o.len)%o.len);
 for(const g of w.gap??[])for(const e of g)cuts.add(((e%o.len)+o.len)%o.len);
 if(rough&&b.near)for(let i=0;i<n;i++){const L=o.s[i+1]-o.s[i],k=Math.floor(L/1.15);for(let j=1;j<k;j++)cuts.add(o.s[i]+L*j/k);}
 let S=[...cuts].sort((a,c)=>a-c).filter((v,i,a)=>!i||v-a[i-1]>.004);S.push(S[0]+o.len);
 const rowsFor=(p:Opening|null)=>{const v=new Set([0,H]);for(const d of bands)if(d.to<H)v.add(d.to);if(p){v.add(clamp(p.y0,0,H));v.add(clamp(p.y1,0,H));}
  if(b.small)v.add(Math.max(.2,H-.4));if(rough&&b.near)v.add(H*.5);return [...v].sort((a,c)=>a-c).filter((x,i,a)=>!i||x-a[i-1]>.02);};
 for(let i=0;i<S.length-1;i++){
  const s0=S[i],s1=S[i+1],mid=(s0+s1)/2;if(gap(mid))continue;const p=inside(mid),Y=rowsFor(p),na=o.smooth?o.at(s0+.0001):o.at(mid),nb=o.smooth?o.at(s1-.0001):o.at(mid),Na:V3=[na.nx,0,na.nz],Nb:V3=[nb.nx,0,nb.nz],e=.0005;
  const top0=topOf(s0+e),top1=topOf(s1-e);
  for(let j=0;j<Y.length-1;j++){const ya=Y[j],yb=Y[j+1];if(p&&(ya+yb)/2>p.y0&&(ya+yb)/2<p.y1)continue;
   const band=bands.find(d=>(ya+yb)/2<d.to),mat=band?.mat??w.mat,out=band?.out??0,last=j===Y.length-2,tn=(band?.tone??1);
   const A=face(s0+e,ya,out),B=face(s1-e,ya,out),C=face(s1-e,last?top1:yb,out),D=face(s0+e,last?top0:yb,out),ty=(y:number)=>tn*(1-shade*clamp((y-(H-.4))/.4));
   const sh=b.m(mat);sh.tri(A,B,C,Na,Nb,Nb,[s0,ya],[s1,ya],[s1,last?top1:yb],ty(ya),ty(ya),ty(yb));sh.tri(A,C,D,Na,Nb,Na,[s0,ya],[s1,last?top1:yb],[s0,last?top0:yb],ty(ya),ty(yb),ty(yb));
   if(out>.02&&b.small){const u:V3=[0,1,0];b.m(mat).quad(face(s0+e,yb,0),face(s1-e,yb,0),face(s1-e,yb,out),face(s0+e,yb,out),u,1.05);}
  }
  if(w.thick&&b.small){const t=w.thick,cap=b.m(w.capMat??w.mat),a=face(s0+e,top0),c=face(s1-e,top1),d=face(s1-e,top1,-t),f=face(s0+e,top0,-t);cap.quad(a,c,d,f,[0,1,0],1.06);
   if(w.parapet)b.m(w.mat).quad(d,f,add(f,[0,-w.parapet-(top0-H),0]),add(d,[0,-w.parapet-(top1-H),0]),[-Na[0],0,-Na[2]],.82);}
 }
 for(const p of ops)if(!p.open)pocket(b,face,o,p,w,bands);
 return face;
}
/** The reveal of a door or window and the dark room behind it. */
function pocket(b:Build,face:WallAt,o:Outline,p:Opening,w:WallOpts,bands:Band[]){
 const q=o.at(p.s),N:V3=[q.nx,0,q.nz],side:V3=[q.nz,0,-q.nx],deep=b.far?.12:p.deep??.3,k=p.taper??1,c=(s:number,y:number,d:number)=>add(face(p.s+s*p.w/2,y),N,-d),top=(s:number,d:number)=>c(s*k,p.y1,d);
 const low=bands.find(x=>p.y0+.3<x.to)?.mat??w.mat,sh=b.m(low),dk=b.m('recess');
 dk.quad(c(-1,p.y0,deep),c(1,p.y0,deep),top(1,deep),top(-1,deep),N,.7);
 if(b.far)return;
 for(const s of [-1,1])sh.quad(c(s,p.y0,0),c(s,p.y0,deep),top(s,deep),top(s,0),[-s*side[0],0,-s*side[2]],[.8,.3,.3,.8]);
 sh.quad(top(-1,0),top(1,0),top(1,deep),top(-1,deep),[0,-1,0],[.6,.6,.25,.25]);sh.quad(c(-1,p.y0,0),c(1,p.y0,0),c(1,p.y0,deep),c(-1,p.y0,deep),[0,1,0],[1,1,.4,.4]);
 if(k<1)for(const s of [-1,1])b.m(low).quad(c(s,p.y0,-.001),c(s*k,p.y0,-.001),top(s,-.001),top(s,-.002),N,1);
}
/** Work in the frame of the wall face at s: x along the wall (right hand when looking at it from outside), y up from the wall foot, z outward. */
export function onWall(sh:Shell,face:WallAt,o:Outline,s:number,y:number,fn:()=>void){const q=o.at(s),p=face(s,y);sh.at(p[0],p[1],p[2],Math.atan2(q.nx,q.nz),fn);}

/** Triangle of wall under a gable roof: foot line at height y, half span hs, rise. Faces along dir (+1 or -1 on the ridge axis). `axis` is the ridge direction. */
export function gableEnd(b:Build,mat:string,axis:'x'|'z',at:number,y:number,hs:number,rise:number,dir:number,o:{c?:number;prof?:(t:number)=>number;tone?:number;hole?:boolean}={}){
 const P=(t:number,h:number):V3=>axis==='z'?[(o.c??0)+t*hs,y+h,at]:[at,y+h,(o.c??0)+t*hs],N:V3=axis==='z'?[0,0,dir]:[dir,0,0],prof=o.prof??((t:number)=>rise*(1-Math.abs(t))),k=b.n(6,4,2),sh=b.m(mat);
 for(let i=0;i<k;i++){const t0=-1+2*i/k,t1=-1+2*(i+1)/k,h0=prof(t0),h1=prof(t1),tn=(h:number)=>(o.tone??1)*(1-.3*clamp(h/rise));
  sh.tri(P(t0,0),P(t1,0),P(t1,h1),N,N,N,[t0*hs,0],[t1*hs,0],[t1*hs,h1],tn(0),tn(0),tn(h1));if(h0>0||h1>0)sh.tri(P(t0,0),P(t1,h1),P(t0,h0),N,N,N,[t0*hs,0],[t1*hs,h1],[t0*hs,h0],tn(0),tn(h1),tn(h0));}
 if(o.hole&&b.small){const r=Math.min(.28,rise*.18),h=rise*.55,q=(x:number,v:number):V3=>axis==='z'?[(o.c??0)+x,y+h+v,at+dir*.015]:[at+dir*.015,y+h+v,(o.c??0)+x];b.m('recess').tri(q(-r,-r*.5),q(r,-r*.5),q(0,r),N,N,N,[0,0],[1,0],[0,1],.8);}
}
/** Horizontal logs with crossing ends on a rectangle. The flat wall behind must be drawn by the caller for mid and far distance. */
export function logWall(b:Build,mat:string,w:number,d:number,h:number,y0:number,cx:number,cz:number,openings:{side:'front'|'back'|'left'|'right';x:number;w:number;y0:number;y1:number}[],seed=1){
 const large=w>6,r=large?.165:.125,course=large?.34:.257,k=Math.max(3,Math.round(h/course)),ch=h/k,sh=b.m(mat),end=.24;
 for(let i=0;i<k;i++)for(const side of ['front','back','left','right'] as const){
  const alongX=side==='front'||side==='back',half=(alongX?w:d)/2,off=alongX?0:ch*.5,y=y0+i*ch+ch*.5+off*.98;if(!alongX&&i===k-1)continue;const rr=r*(1+.12*wob(i,alongX?1:2,seed)),L=half+end+.05*wob(i*2.3,3,seed);
  let segs:[number,number][]=[[-L,L]];for(const o of openings)if(o.side===side&&y-r*.6<y0+o.y1&&y+r*.6>y0+o.y0)segs=segs.flatMap(([a,c]):[number,number][]=>o.x-o.w/2>a&&o.x+o.w/2<c?[[a,o.x-o.w/2],[o.x+o.w/2,c]]:[[a,c]]);
  for(const [a,c] of segs){const z=(side==='front'||side==='right'?1:-1),P=(t:number):V3=>alongX?[cx+t,y,cz+z*d/2]:[cx+z*w/2,y,cz+t];sh.log(P(a),P(c),rr,rr*.94,b.near?5:4,{tone:.94+.1*wob(i,side.length,seed),capTone:1.25});}
 }
}
/** Upright posts along a line of points. */
export function posts(b:Build,mat:string,at:P2[],h:number|((i:number)=>number),r=.08,y0=0){if(!b.small&&r<.07)return;const sh=b.m(mat);at.forEach((p,i)=>{const H=typeof h==='number'?h:h(i);sh.log([p[0],y0,p[1]],[p[0]+(b.near?wob(i,1,7)*.03:0),y0+H,p[1]],r,r*.86,b.n(6,4,4),{cap:b.near});});}
