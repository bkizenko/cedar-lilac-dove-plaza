/** SMOOTH SKINNED SURFACES (people v3): rings lofted into closed, smoothly shaded skins with bone weights. Pure data and maths, no three.js.
 *  Every vertex knows its joints, its colour slot (looked up per person, so one mesh dresses everybody), its surface (skin, weave, wool, hide...), a baked
 *  shade for folds and creases, and how far it moves on a woman's body. */
import {J,type V3} from './skeleton';

/** Colour slots of one person (palette columns). */
export const SLOT={skin:0,hair:1,cloth:2,cloth2:3,under:4,trim:5,accent:6,leather:7,metal:8,fur:9,legs:10,sleeve:11,wood:12,apron:13,eye:14,flag:15} as const;
export type Slot=typeof SLOT[keyof typeof SLOT];
/** Surfaces the shader draws. */
export const PAT={skin:0,weave:1,wool:2,hide:3,fur:4,motif:5,hair:6,metal:7,wood:8,quilt:9,scale:10,mail:11,wicker:12,feather:13,pleat:14,eye:15,stripe:16,check:17,plain:18,face:19} as const;
export type Pat=typeof PAT[keyof typeof PAT];
/** Detail: 0 at arm's length, 1 village view, 2 mid distance, 3 far. */
export type Q=0|1|2|3;
export type W=readonly number[]; // joint, weight, joint, weight...
export type Ring={c:V3;/** half width */x:number;/** half depth ahead, behind */f:number;b?:number;w:W|((a:number)=>W);/** 2 round, higher squarer */sq?:number;shade?:number|((a:number)=>number);slot?:Slot;pat?:Pat;
 /** tilt about x and z, radians */tilt?:readonly [number,number];/** radius factor by angle (0 ahead, + to the left) */k?:(a:number)=>number;/** move by angle */d?:(a:number)=>V3;/** the same ring on a woman: added centre, width, front, back */fem?:{c?:V3;x?:number;f?:number;b?:number;k?:(a:number)=>number};
 /** coarsest detail that still has this ring (default 3) */q?:Q;v?:number};
export type MeshData={pos:Float32Array;nor:Float32Array;fem:Float32Array;bones:Uint8Array;weights:Uint8Array;surf:Uint8Array;uv:Float32Array;index:Uint16Array|Uint32Array;triangles:number;vertices:number};
type Vert={p:V3;m:V3;w:W;slot:number;pat:number;shade:number;u:number;v:number;n:V3};
const TAU=Math.PI*2;
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const clamp01=(x:number)=>x<0?0:x>1?1:x;
export const smooth=(a:number,b:number,x:number)=>{const t=clamp01((x-a)/(b-a));return t*t*(3-2*t);};
export const bump=(x:number,c:number,s:number)=>{const d=(x-c)/s;return Math.exp(-d*d);};

export class Surface{
 verts:Vert[]=[];tris:number[]=[];
 readonly q:Q;/** how far out this piece is worn: 0 skin, 1 cloth, 2 over it, 3 belts and aprons, 4 mantles */layer=0;
 constructor(q:Q){this.q=q;}
 /** sides for this detail from a list of four */
 n(l:readonly [number,number,number,number]){return l[this.q];}
 /** A skin through rings. `arc` leaves it open (radians from, to); `caps` close the ends. `both` also draws the inside. */
 loft(rings:readonly Ring[],o:{n:number;slot:Slot;pat?:Pat;capA?:boolean;capB?:boolean;arc?:readonly [number,number];both?:boolean;flip?:boolean;join?:string}){
  const R=rings.filter(r=>(r.q??3)>=this.q);if(R.length<2)return this;const open=!!o.arc,n=Math.max(open?1:3,o.n),a0=o.arc?.[0]??0,a1=o.arc?.[1]??TAU,base=this.verts.length,t0=this.tris.length;
  let len=0;const cen:V3[]=[],per=R.reduce((n,r)=>n+TAU*Math.sqrt((r.x*r.x+((r.f+(r.b??r.f))/2)**2)/2),0)/R.length;
  R.forEach((r,i)=>{
   if(i){const q=R[i-1];len+=Math.hypot(r.c[0]-q.c[0],r.c[1]-q.c[1],r.c[2]-q.c[2])||.004;}
   cen.push(r.c);
   for(let s=0;s<=n;s++){
    const a=a0+(a1-a0)*s/n,p=this.at(r,a,false),m=r.fem?this.at(r,a,true):p,w=typeof r.w==='function'?r.w(a):r.w;
    this.verts.push({p,m:[m[0]-p[0],m[1]-p[1],m[2]-p[2]],w,slot:r.slot??o.slot,pat:r.pat??o.pat??PAT.plain,shade:typeof r.shade==='function'?r.shade(a):r.shade??1,u:per*(a-a0)/TAU,v:r.v??len,n:[0,0,0]});
   }
  });
  const row=n+1;
  for(let i=0;i<R.length-1;i++)for(let s=0;s<n;s++){const a=base+i*row+s,b=a+1,c=a+row,d=c+1;this.tris.push(a,b,c,b,d,c);}
  const cap=(i:number,up:boolean)=>{const r=R[i],c=this.verts.length;let x=0,y=0,z=0,mx=0,my=0,mz=0;for(let s=0;s<n;s++){const v=this.verts[base+i*row+s];x+=v.p[0];y+=v.p[1];z+=v.p[2];mx+=v.m[0];my+=v.m[1];mz+=v.m[2];}const v0=this.verts[base+i*row];
   this.verts.push({...v0,p:[x/n,y/n,z/n],m:[mx/n,my/n,mz/n],w:typeof r.w==='function'?r.w(0):r.w,n:[0,0,0]});for(let s=0;s<n;s++){const a=base+i*row+s;if(up)this.tris.push(a,a+1,c);else this.tris.push(a+1,a,c);}};
  if(o.capA)cap(0,false);if(o.capB)cap(R.length-1,true);
  // point the skin outwards whichever way the rings run
  let out=0;for(let t=t0;t<this.tris.length;t+=3){const A=this.verts[this.tris[t]],B=this.verts[this.tris[t+1]],C=this.verts[this.tris[t+2]],i=Math.min(R.length-1,Math.floor((this.tris[t]-base)/row)),k=cen[i]??cen[0],nn=cross(A.p,B.p,C.p);out+=nn[0]*(A.p[0]-k[0])+nn[1]*(A.p[1]-k[1])*.2+nn[2]*(A.p[2]-k[2]);}
  if((out<0)!==!!o.flip)for(let t=t0;t<this.tris.length;t+=3){const x=this.tris[t+1];this.tris[t+1]=this.tris[t+2];this.tris[t+2]=x;}
  this.normals(base,t0);
  if(o.both){const e=this.verts.length,te=this.tris.length,off=e-base;for(let i=base;i<e;i++){const v=this.verts[i];this.verts.push({...v,p:v.p,shade:v.shade*.62,n:[-v.n[0],-v.n[1],-v.n[2]]});}for(let t=t0;t<te;t+=3)this.tris.push(this.tris[t]+off,this.tris[t+2]+off,this.tris[t+1]+off);}
  return this;
 }
 private at(r:Ring,a:number,fem:boolean):V3{
  const F=fem?r.fem:undefined,s=Math.sin(a),c=Math.cos(a),e=2/(r.sq??2),sx=Math.sign(s)*Math.abs(s)**e,cz=Math.sign(c)*Math.abs(c)**e,k=(r.k?.(a)??1)*(F?.k?.(a)??1),hx=r.x+(F?.x??0),hz=c>=0?r.f+(F?.f??0):(r.b??r.f)+(F?.b??0);
  let x=sx*hx*k,y=0,z=cz*hz*k;
  if(r.tilt){const [tx,tz]=r.tilt;let q=Math.cos(tx),w=Math.sin(tx);[y,z]=[y*q-z*w,y*w+z*q];q=Math.cos(tz);w=Math.sin(tz);[x,y]=[x*q-y*w,x*w+y*q];}
  const d=r.d?.(a);return [r.c[0]+(F?.c?.[0]??0)+x+(d?.[0]??0),r.c[1]+(F?.c?.[1]??0)+y+(d?.[1]??0),r.c[2]+(F?.c?.[2]??0)+z+(d?.[2]??0)];
 }
 /** Any grid of points as a skin (head, hair, wrapped cloth). `row` columns wide. */
 grid(rows:readonly (readonly {p:V3;m?:V3;w:W;slot:Slot;pat:Pat;shade?:number;u?:number;v?:number}[])[],o:{closed?:boolean;both?:boolean;flip?:boolean}={}){
  const base=this.verts.length,t0=this.tris.length,n=rows[0].length;rows.forEach((r,j)=>r.forEach((c,i)=>this.verts.push({p:c.p,m:c.m??[0,0,0],w:c.w,slot:c.slot,pat:c.pat,shade:c.shade??1,u:c.u??i*.02,v:c.v??j*.02,n:[0,0,0]})));
  for(let j=0;j<rows.length-1;j++)for(let i=0;i<n-1;i++){const a=base+j*n+i,b=a+1,c=a+n,d=c+1;if(o.flip)this.tris.push(a,c,b,b,c,d);else this.tris.push(a,b,c,b,d,c);}
  this.normals(base,t0);
  if(o.both){const e=this.verts.length,te=this.tris.length,off=e-base;for(let i=base;i<e;i++){const v=this.verts[i];this.verts.push({...v,shade:v.shade*.62,n:[-v.n[0],-v.n[1],-v.n[2]]});}for(let t=t0;t<te;t+=3)this.tris.push(this.tris[t]+off,this.tris[t+2]+off,this.tris[t+1]+off);}
  return this;
 }
 /** A tube along points: braids, straps, cords, fingers. */
 tube(pts:readonly V3[],r:number|readonly number[],w:W|((i:number)=>W),o:{n:number;slot:Slot;pat?:Pat;shade?:number;flat?:number;caps?:boolean}){
  const rows:{p:V3;w:W;slot:Slot;pat:Pat;shade:number;u:number;v:number}[][]=[],n=Math.max(3,o.n);let len=0,px=1,py=0,pz=0;
  pts.forEach((p,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];let d:V3=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];const l=Math.hypot(...d)||1;d=[d[0]/l,d[1]/l,d[2]/l];if(i)len+=Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1],p[2]-pts[i-1][2]);
   // carry the side vector along so that the tube does not twist
   const k=px*d[0]+py*d[1]+pz*d[2];let s:V3=[px-k*d[0],py-k*d[1],pz-k*d[2]],sl=Math.hypot(...s);if(sl<.05){s=Math.abs(d[1])<.9?[d[2],0,-d[0]]:[1,0,0];sl=Math.hypot(...s)||1;}s=[s[0]/sl,s[1]/sl,s[2]/sl];[px,py,pz]=s;const t:V3=[d[1]*s[2]-d[2]*s[1],d[2]*s[0]-d[0]*s[2],d[0]*s[1]-d[1]*s[0]],R=typeof r==='number'?r:r[i],F=R*(o.flat??1),ww=typeof w==='function'?w(i):w;
   rows.push(Array.from({length:n+1},(_,j)=>{const an=j/n*TAU,c=Math.cos(an)*R,q=Math.sin(an)*F;return {p:[p[0]+s[0]*c+t[0]*q,p[1]+s[1]*c+t[1]*q,p[2]+s[2]*c+t[2]*q] as V3,w:ww,slot:o.slot,pat:o.pat??PAT.plain,shade:o.shade??1,u:an*R,v:len};}));});
  if(o.caps!==false){const c=(i:number)=>rows[i].map(v=>({...v,p:pts[i]})),A=c(0),Z=c(rows.length-1);rows.unshift(A);rows.push(Z);}
  return this.grid(rows);
 }
 /** A block with hard edges, base centre at `c`, turned about x, y, z. `top` narrows its upper face. */
 box(c:V3,size:V3,w:W,o:{slot:Slot;pat?:Pat;rot?:readonly [number,number,number];top?:readonly [number,number];shade?:number}){
  const [X,Y,Z]=[size[0]/2,size[1],size[2]/2],[tx,tz]=o.top??[1,1],[rx,ry,rz]=o.rot??[0,0,0],turn=(p:V3):V3=>{let [x,y,z]=p,a=Math.cos(rz),b=Math.sin(rz);[x,y]=[x*a-y*b,x*b+y*a];a=Math.cos(rx);b=Math.sin(rx);[y,z]=[y*a-z*b,y*b+z*a];a=Math.cos(ry);b=Math.sin(ry);[x,z]=[x*a+z*b,-x*b+z*a];return [x+c[0],y+c[1],z+c[2]];};
  const f=(a:V3,b:V3,d:V3,e:V3,u:number,v:number,k=1)=>this.grid([[a,b],[d,e]].map((r,j)=>r.map((p,i)=>({p:turn(p),w,slot:o.slot,pat:o.pat??PAT.plain,shade:(o.shade??1)*k,u:i*u,v:j*v}))));
  const b=(sx:number,sz:number):V3=>[sx*X,0,sz*Z],t=(sx:number,sz:number):V3=>[sx*X*tx,Y,sz*Z*tz];
  f(b(-1,1),b(1,1),t(-1,1),t(1,1),X*2,Y);f(b(1,-1),b(-1,-1),t(1,-1),t(-1,-1),X*2,Y);f(b(1,1),b(1,-1),t(1,1),t(1,-1),Z*2,Y);f(b(-1,-1),b(-1,1),t(-1,-1),t(-1,1),Z*2,Y);f(t(-1,1),t(1,1),t(-1,-1),t(1,-1),X*2,Z*2);if(this.q<2)f(b(-1,-1),b(1,-1),b(-1,1),b(1,1),X*2,Z*2,.8);return this;
 }
 /** A ball or egg. */
 ball(c:V3,r:V3,w:W,o:{n:number;m?:number;slot:Slot;pat?:Pat;shade?:number}){
  const m=o.m??Math.max(3,Math.round(o.n*.6)),rows=Array.from({length:m+1},(_,j)=>{const t=j/m*Math.PI,s=Math.sin(t),y=-Math.cos(t);return Array.from({length:o.n+1},(_,i)=>{const a=i/o.n*TAU;return {p:[c[0]+Math.sin(a)*s*r[0],c[1]+y*r[1],c[2]+Math.cos(a)*s*r[2]] as V3,w,slot:o.slot,pat:o.pat??PAT.plain,shade:o.shade??1,u:i/o.n,v:j/m};});});return this.grid(rows);
 }
 /** Smooth normals over one skin; points at the same place share theirs, so seams and closed ends do not show. */
 private normals(from:number,t0:number){
  const at=new Map<string,number>(),id=(i:number)=>{const p=this.verts[i].p,k=Math.round(p[0]*2e4)+','+Math.round(p[1]*2e4)+','+Math.round(p[2]*2e4);const h=at.get(k);if(h!==undefined)return h;at.set(k,i);return i;},rep:number[]=[];
  for(let i=from;i<this.verts.length;i++)rep.push(id(i));
  for(let t=t0;t<this.tris.length;t+=3){const a=this.tris[t],b=this.tris[t+1],c=this.tris[t+2],n=cross(this.verts[a].p,this.verts[b].p,this.verts[c].p);for(const i of [a,b,c]){const v=this.verts[rep[i-from]].n;v[0]+=n[0];v[1]+=n[1];v[2]+=n[2];}}
  for(let i=from;i<this.verts.length;i++){const r=rep[i-from];if(r===i){const v=this.verts[i].n,l=Math.hypot(...v)||1;v[0]/=l;v[1]/=l;v[2]/=l;}}
  for(let i=from;i<this.verts.length;i++){const r=rep[i-from];if(r!==i)this.verts[i].n=[...this.verts[r].n];}
 }
 build():MeshData{
  // drop empty triangles (closed ends)
  const idx:number[]=[];for(let t=0;t<this.tris.length;t+=3){const n=cross(this.verts[this.tris[t]].p,this.verts[this.tris[t+1]].p,this.verts[this.tris[t+2]].p);if(Math.hypot(...n)>1e-10)idx.push(this.tris[t],this.tris[t+1],this.tris[t+2]);}
  const n=this.verts.length,pos=new Float32Array(n*3),nor=new Float32Array(n*3),fem=new Float32Array(n*3),bones=new Uint8Array(n*4),weights=new Uint8Array(n*4),surf=new Uint8Array(n*4),uv=new Float32Array(n*2);
  this.verts.forEach((v,i)=>{pos.set(v.p,i*3);nor.set(v.n,i*3);fem.set(v.m,i*3);uv[i*2]=v.u;uv[i*2+1]=v.v;surf[i*4]=v.slot;surf[i*4+1]=v.pat;surf[i*4+2]=Math.round(clamp01(v.shade/1.25)*255);surf[i*4+3]=this.layer;
   const l:[number,number][]=[];for(let k=0;k<v.w.length;k+=2)if(v.w[k+1]>.004)l.push([v.w[k],v.w[k+1]]);l.sort((a,b)=>b[1]-a[1]);l.length=Math.min(this.q>=2?2:4,l.length);const s=l.reduce((a,b)=>a+b[1],0)||1;let left=255;l.forEach(([j,w],k)=>{const x=k===l.length-1?left:Math.min(left,Math.round(w/s*255));bones[i*4+k]=j;weights[i*4+k]=x;left-=x;});});
  return {pos,nor,fem,bones,weights,surf,uv,index:n>65535?new Uint32Array(idx):new Uint16Array(idx),triangles:idx.length/3,vertices:n};
 }
}
const cross=(a:V3,b:V3,c:V3):V3=>{const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];};

// ---------------------------------------------------------------- weights that everything worn shares
/** Trunk by height. */
export function trunkW(y:number):W{
 if(y<.97)return [J.pelvis,1];if(y<1.1){const t=smooth(.97,1.1,y);return [J.pelvis,1-t,J.spine,t];}
 if(y<1.28){const t=smooth(1.13,1.28,y);return [J.spine,1-t,J.chest,t];}if(y<1.46)return [J.chest,1];const t=smooth(1.46,1.53,y);return [J.chest,1-t,J.head,t];
}
/** Skirts and coat tails: the sides go with their own leg, the middle with both, and below the knee with the shins. */
export function skirtW(a:number,y:number):W{
 const t=smooth(.98,.78,y),l=smooth(-.75,.75,Math.sin(a)),k=smooth(.56,.3,y)*.8;return [J.pelvis,1-t,J.thighL,t*l*(1-k),J.shinL,t*l*k,J.thighR,t*(1-l)*(1-k),J.shinR,t*(1-l)*k].filter((_,i,A)=>A[i|1]>.001);
}
/** Arm of one side by height in the bind pose. */
export function armW(sd:1|-1,y:number):W{
 const u=sd>0?J.armL:J.armR;if(y>1.165)return [u,1];if(y>1.085){const t=smooth(1.165,1.085,y);return [u,1-t,u+1,t];}if(y>.9)return [u+1,1];if(y>.86){const t=smooth(.9,.86,y);return [u+1,1-t,u+2,t];}return [u+2,1];
}
export function legW(sd:1|-1,y:number):W{
 const u=sd>0?J.thighL:J.thighR;if(y>.56)return [u,1];if(y>.44){const t=smooth(.56,.44,y);return [u,1-t,u+1,t];}if(y>.115)return [u+1,1];const t=smooth(.115,.07,y);return [u+1,1-t,u+2,t];
}
