/** Fine work on steel ships: bodies lofted between two outlines, plated face by face, and everything bolted onto them. Used by shipyard.ts and solarShips.ts. A face is four points seen from outside: bottom left, bottom right, top right, top left. */
import * as THREE from 'three';
import type {Kit,V} from './shipKit';
export type Face=readonly [V,V,V,V];
export type Ring=readonly (readonly [number,number])[];
const mix=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const on=(f:Face,u:number,v:number):V=>mix(mix(f[0],f[1],u),mix(f[3],f[2],u),v);
const vec=(v:V)=>new THREE.Vector3(v[0],v[1],v[2]);
const normal=(f:Face)=>{const n=vec(f[1]).sub(vec(f[0])).cross(vec(f[3]).sub(vec(f[0])));if(n.lengthSq()<1e-9)n.copy(vec(f[2]).sub(vec(f[1])).cross(vec(f[3]).sub(vec(f[1]))));return n.normalize();};
const wide=(f:Face)=>(vec(f[1]).distanceTo(vec(f[0]))+vec(f[2]).distanceTo(vec(f[3])))/2,tall=(f:Face)=>(vec(f[3]).distanceTo(vec(f[0]))+vec(f[2]).distanceTo(vec(f[1])))/2;
export const size=(f:Face)=>[wide(f),tall(f)] as const;
/** a colour a little lighter or darker, always the same for the same number */
export const shade=(c:string,k:number)=>'#'+new THREE.Color(c).convertLinearToSRGB().multiplyScalar(k).convertSRGBToLinear().getHexString();
const odd=(i:number)=>((Math.imul(i+7,2654435761)>>>0)%1000)/1000;
function tris(k:Kit,q:readonly V[][],c:string){const p:number[]=[];for(const f of q)for(let i=2;i<f.length;i++)p.push(...f[0],...f[i-1],...f[i]);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();k.solid(g,c);}
/** a slab on part of a face, standing `out` proud of it */
export function slab(k:Kit,f:Face,u0:number,u1:number,v0:number,v1:number,out:number,c:string,from=0){const n=normal(f),up=(p:V,d:number):V=>[p[0]+n.x*d,p[1]+n.y*d,p[2]+n.z*d],b=[on(f,u0,v0),on(f,u1,v0),on(f,u1,v1),on(f,u0,v1)],t=b.map(p=>up(p,out)),s=b.map(p=>up(p,from));tris(k,[t,...[0,1,2,3].map(i=>[s[i],s[(i+1)%4],t[(i+1)%4],t[i]])],c);return k;}
/** A body between two outlines of the same number of corners. Its sides come back in the order of the corners, then the top. */
export function body(k:Kit,low:Ring,high:Ring,y0:number,y1:number,c:string){
 let area=0;low.forEach(([x,z],i)=>{const [a,b]=low[(i+1)%low.length];area+=x*b-a*z;});const flip=area>0,L=flip?[...low].reverse():low,H=flip?[...high].reverse():high,n=L.length;
 const sides=L.map((p,i):Face=>{const q=L[(i+1)%n],r=H[(i+1)%n],s=H[i];return[[p[0],y0,p[1]],[q[0],y0,q[1]],[r[0],y1,r[1]],[s[0],y1,s[1]]];});
 tris(k,sides.map(f=>[...f]),c);tris(k,[H.map(([x,z]):V=>[x,y1,z])],shade(c,.94));return sides;
}
/** the same outline, drawn in or let out, and moved along */
export const drawn=(r:Ring,sx:number,sz=sx,dz=0,cz=0):Ring=>r.map(([x,z])=>[x*sx,(z-cz)*sz+cz+dz] as const);
/** an outline mirrored from its starboard half, bow first */
export const both=(half:Ring):Ring=>[...half,...[...half].reverse().filter(([x])=>x>0).map(([x,z])=>[-x,z] as const)];
/** steel plates with seams between them, no two of quite the same grey */
export function plates(k:Kit,f:Face,c:string,o:{w?:number;h?:number;gap?:number;out?:number;seed?:number;skip?:(u:number,v:number)=>boolean}={}){
 const [W,H]=size(f),nu=Math.max(1,Math.round(W/(o.w??.8))),nv=Math.max(1,Math.round(H/(o.h??.55))),gu=(o.gap??.022)/Math.max(.05,W),gv=(o.gap??.022)/Math.max(.05,H);
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u0=i/nu+gu,u1=(i+1)/nu-gu,v0=j/nv+gv,v1=(j+1)/nv-gv;if(u1<=u0||v1<=v0||o.skip?.((u0+u1)/2,(v0+v1)/2))continue;const q=odd(i*31+j*17+(o.seed??0)*101);slab(k,f,u0,u1,v0,v1,o.out??.022,shade(c,.94+q*.13));}
 return k;
}
/** a row of windows in a frame */
export function glass(k:Kit,f:Face,u0:number,u1:number,v0:number,v1:number,n:number,frame='#3a4247',c='#17252f'){slab(k,f,u0,u1,v0,v1,.045,frame);const w=(u1-u0)/n,g=w*.09,h=(v1-v0)*.12;for(let i=0;i<n;i++){slab(k,f,u0+i*w+g,u0+(i+1)*w-g,v0+h,v1-h,.058,shade(c,.9+odd(i*7+n)*.5));slab(k,f,u0+i*w+g,u0+(i+1)*w-g,v1-h*2.6,v1-h*1.6,.062,'#7fa6b8');}return k;}
/** slats over an air intake */
export function louvre(k:Kit,f:Face,u0:number,u1:number,v0:number,v1:number,n:number,c:string){slab(k,f,u0,u1,v0,v1,.03,'#14181a');for(let i=0;i<n;i++){const a=v0+(v1-v0)*(i+.12)/n,b=v0+(v1-v0)*(i+.62)/n;slab(k,f,u0,u1,a,b,.06,c);}return frame(k,f,u0,u1,v0,v1,.07,shade(c,1.08));}
export function frame(k:Kit,f:Face,u0:number,u1:number,v0:number,v1:number,out:number,c:string,t=.035){const [W,H]=size(f),a=t/W,b=t/H;slab(k,f,u0-a,u1+a,v0-b,v0,out,c);slab(k,f,u0-a,u1+a,v1,v1+b,out,c);slab(k,f,u0-a,u0,v0,v1,out,c);return slab(k,f,u1,u1+a,v0,v1,out,c);}
/** a watertight door with its dogs, a lamp over it and a sill */
export function door(k:Kit,f:Face,u:number,v0:number,c:string,h=1.35,w=.62){const [W,H]=size(f),a=w/2/W,b=h/H;frame(k,f,u-a,u+a,v0,v0+b,.06,shade(c,.7));slab(k,f,u-a*.92,u+a*.92,v0+b*.03,v0+b*.97,.05,shade(c,.86));for(const y of[.2,.5,.8])for(const s of[-1,1])slab(k,f,u+s*a*.8-a*.12,u+s*a*.8+a*.12,v0+b*(y-.02),v0+b*(y+.02),.075,'#2b3134');slab(k,f,u-a*.3,u+a*.3,v0+b*.66,v0+b*.8,.06,'#1b2a33');slab(k,f,u-a*.3,u+a*.3,v0+b*1.1,v0+b*1.16,.12,'#f2e6b0');return k;}
/** rungs up a face */
export function rungs(k:Kit,f:Face,u:number,v0:number,v1:number,c='#2b3134'){const [W,H]=size(f),n=Math.max(2,Math.round((v1-v0)*H/.28)),a=.17/W;for(const s of[-1,1])slab(k,f,u+s*a-.015/W,u+s*a+.015/W,v0,v1,.1,c,.07);for(let i=0;i<n;i++){const v=v0+(v1-v0)*(i+.5)/n;slab(k,f,u-a,u+a,v,v+.028/H,.095,c,.07);}return k;}
/** a flat radar: many small tiles in a frame */
export function tiles(k:Kit,f:Face,u0:number,u1:number,v0:number,v1:number,n:number,c='#2e373c'){slab(k,f,u0,u1,v0,v1,.04,'#1a2023');const w=(u1-u0)/n,h=(v1-v0)/n;for(let i=0;i<n;i++)for(let j=0;j<n;j++)slab(k,f,u0+w*(i+.08),u0+w*(i+.92),v0+h*(j+.08),v0+h*(j+.92),.06,shade(c,.9+odd(i*5+j*11)*.3),.04);return frame(k,f,u0,u1,v0,v1,.08,'#79858b',.05);}
/** posts and two wires along a line of points */
export function fence(k:Kit,pts:readonly V[],h:number,c:string,step=.95,r=.016){for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],l=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(1,Math.round(l/step));for(let j=i===1?0:1;j<=n;j++){const p=mix(a,b,j/n);k.bar(p,[p[0],p[1]+h,p[2]],r,c,3);}for(const t of[1,.55])k.bar([a[0],a[1]+h*t,a[2]],[b[0],b[1]+h*t,b[2]],r*.8,c,3);}return k;}
/** the plating of the hull itself, seen as bands of plates between heights */
export function strakes(k:Kit,z0:number,z1:number,ys:readonly number[],c:string,len=1.5,out=.016,trim?:(z:number)=>number){const n=Math.round((z1-z0)/len);for(let j=1;j<ys.length;j++)for(let i=0;i<n;i++){const a=z0+(z1-z0)*(i+(j%2?0:.5))/n+.018,b=Math.min(z1,a+(z1-z0)/n-.036);if(b<=a)continue;const y0=ys[j-1]+.012,top=Math.min(trim?.(a)??99,trim?.(b)??99,ys[j]-.012);if(top<=y0+.04)continue;const q=shade(c,.93+odd(i*13+j*29)*.14);for(const s of[1,-1]){const at=(z:number,y:number):V=>[s*(k.h.on(z,y)+out),y,z],f=[at(b,y0),at(a,y0),at(a,top),at(b,top)];tris(k,[s>0?f:f.reverse()],q);}}return k;}
/** a hatch with its coaming, lid and wheel */
export function hatch(k:Kit,x:number,y:number,z:number,s:number,c:string){k.box(s*1.16,.07,s*1.16,x,y+.035,z,shade(c,.7));k.box(s,.05,s,x,y+.09,z,c);k.tub(s*.24,.05,x,y+.115,z,'#22282b',8);k.box(s*.5,.03,.04,x,y+.14,z,'#22282b');return k.box(s*.3,.05,.06,x,y+.09,z-s*.55,'#22282b');}
/** a launch cell: a square lid with its hinge and a seam */
export function cell(k:Kit,x:number,y:number,z:number,s:number,c:string){k.box(s,.03,s,x,y+.015,z,'#1c2225');k.box(s*.84,.045,s*.84,x,y+.03,z,c);k.box(s*.5,.02,s*.05,x,y+.06,z-s*.2,shade(c,.65));for(const e of[-1,1])k.box(s*.12,.05,s*.1,x+e*s*.28,y+.045,z+s*.42,'#2b3134');return k;}
/** life rafts in their white barrels on a cradle */
export function rafts(k:Kit,x:number,y:number,z:number,n:number,yaw=0){const c=Math.cos(yaw),s=Math.sin(yaw);for(let i=0;i<n;i++){const o=(i-(n-1)/2)*.62,px=x+s*o,pz=z+c*o;k.box(.42,.08,.06,px,y+.06,pz,'#3c4347',{ry:yaw});k.bar([px-s*.25,y+.26,pz-c*.25],[px+s*.25,y+.26,pz+c*.25],.17,'#e9e7de',10);for(const e of[-.12,.12])k.bar([px+s*(e-.02),y+.26,pz+c*(e-.02)],[px+s*(e+.02),y+.26,pz+c*(e+.02)],.178,'#c3542f',10);}return k;}
export function bitts(k:Kit,x:number,y:number,z:number,c='#2b3134'){k.box(.2,.05,.55,x,y+.025,z,c);for(const e of[-.16,.16]){k.cyl(.06,.055,.24,x,y,z+e,c,7);k.cyl(.085,.085,.035,x,y+.24,z+e,c,7);}return k;}
/** a ship's anchor chain, windlass and hawse pipe on the foredeck */
export function groundTackle(k:Kit,z:number,x:number,run:number,c='#2b3134'){for(const s of[-1,1]){const y=k.h.deck(z);k.cyl(.17,.15,.2,s*x,y,z,c,9);k.cyl(.21,.21,.05,s*x,y+.2,z,shade(c,1.5),9);const n=Math.round(run/.14);for(let i=0;i<n;i++){const q=z+.2+i*.14;k.box(i%2?.03:.075,i%2?.06:.03,.12,s*x*(1-.35*i/n),k.h.deck(q)+.045,q,c);}const e=z+.2+run;k.tub(.13,.09,s*x*.65,k.h.deck(e),e,'#50595d',9);}return k;}
/** a painted ring, or a letter H in one, on a flat deck */
export function landing(k:Kit,x:number,y:number,z:number,r:number,c='#e4e2d8'){const n=20;for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2;k.box(r*.25,.012,.07,x+Math.sin(a)*r,y,z+Math.cos(a)*r,c,{ry:a});}for(const s of[-1,1])k.box(.09,.012,r*.8,x+s*r*.27,y,z,c);return k.box(r*.55,.012,.09,x,y,z,c);}
/** a flying machine with four shrouded rotors, at rest */
export function drone(k:Kit,x:number,y:number,z:number,s:number,yaw:number,c='#4a555b'){const C=Math.cos(yaw),S=Math.sin(yaw),at=(a:number,b:number,h:number):V=>[x+(a*C+b*S)*s,y+h*s,z+(-a*S+b*C)*s];
 k.box(.34*s,.22*s,.9*s,...at(0,0,.36),c,{ry:yaw});k.box(.26*s,.12*s,.5*s,...at(0,.1,.52),'#17252f',{ry:yaw});k.bar(at(0,.45,.33),at(0,.62,.3),.1*s,'#1b2023',8);k.bar(at(0,.62,.3),at(0,.64,.3),.07*s,'#d8fbff',8);k.box(.05*s,.24*s,.2*s,...at(0,-.42,.56),c,{ry:yaw});
 for(const a of[-1,1])for(const b of[-1,1]){k.bar(at(a*.15,b*.3,.4),at(a*.62,b*.52,.42),.04*s,c,5);k.tub(.36*s,.1*s,...at(a*.72,b*.58,.38),'#2c3438',12);for(const t of[0,1.57])k.box(.66*s,.015*s,.05*s,...at(a*.72,b*.58,.46),'#aab4b8',{ry:yaw+t+a});k.cyl(.05*s,.04*s,.08*s,...at(a*.72,b*.58,.4),'#15191b',6);k.bar(at(a*.22,b*.3,.28),at(a*.3,b*.36,0),.02*s,'#22282b',4);}for(const a of[-1,1])k.bar(at(a*.3,-.45,.015),at(a*.3,.45,.015),.02*s,'#22282b',4);return k;}
/** four lines of a whip aerial, a dome or a dish */
export const whip=(k:Kit,x:number,y:number,z:number,h:number,lean=0)=>{k.cyl(.05,.035,.18,x,y,z,'#2b3134',6);return k.bar([x,y+.16,z],[x+lean,y+h,z-.05],.014,'#1f2426',4,.006);};
export const globe=(k:Kit,x:number,y:number,z:number,r:number,c='#d9dcd8')=>{k.cyl(r*.55,r*.6,r*.5,x,y,z,'#5b656a',9);const g=new THREE.SphereGeometry(r,12,8);g.translate(x,y+r*1.25,z);k.solid(g,c);return k.cyl(r*1.02,r*1.02,r*.05,x,y+r*1.1,z,shade(c,.8),12);};
/** A light gun: a wide glass eye in a cradle, with its cooling ribs, cables and store of current behind. */
export function beamGun(k:Kit,x:number,y:number,z:number,s:number,dir:1|-1,c:string){
 const D='#2a3135',L='#d8fbff',G='#59c7de',q=(a:number,b:number,h:number):V=>[x+a*s,y+h*s,z+dir*b*s];
 k.cyl(1.02*s,.96*s,.14*s,x,y,z,D,20);for(let i=0;i<16;i++){const a=i/16*Math.PI*2;k.box(.06*s,.06*s,.06*s,x+Math.sin(a)*.93*s,y+.16*s,z+Math.cos(a)*.93*s,'#8b969b');}k.cyl(.82*s,.78*s,.16*s,x,y+.14*s,z,c,20);
 for(const e of[-1,1]){const f=body(k,[[x+e*.52*s,z-.42*s],[x+e*.76*s,z-.36*s],[x+e*.76*s,z+.36*s],[x+e*.52*s,z+.42*s]],[[x+e*.52*s,z-.2*s],[x+e*.68*s,z-.18*s],[x+e*.68*s,z+.18*s],[x+e*.52*s,z+.2*s]],y+.3*s,y+1.12*s,c);for(const w of f)plates(k,w,c,{w:.4*s,h:.3*s,seed:e+3});k.bar(q(e*.5,0,.86),q(e*.82,0,.86),.17*s,D,12);k.bar(q(e*.82,0,.86),q(e*.86,0,.86),.1*s,'#a9b4b9',8);}
 // the tube
 k.bar(q(0,-.62,.86),q(0,.5,.9),.4*s,c,16,.42*s);for(let i=0;i<8;i++)k.bar(q(0,-.5+i*.115,.865),q(0,-.46+i*.115,.866),.46*s,i%2?'#aeb8bc':D,16);k.bar(q(0,.5,.9),q(0,1.02,.92),.44*s,shade(c,.86),16,.36*s);k.bar(q(0,1.02,.92),q(0,1.07,.922),.4*s,D,16);k.bar(q(0,1.07,.922),q(0,1.078,.922),.33*s,G,16);k.bar(q(0,1.078,.922),q(0,1.086,.922),.25*s,'#11333f',16);k.bar(q(0,1.086,.922),q(0,1.095,.922),.1*s,L,12);
 for(const e of[-1,1]){k.bar(q(e*.3,-.55,1.14),q(e*.3,.75,1.2),.05*s,D,6);k.bar(q(e*.24,-.6,.55),q(e*.3,-.98,.36),.055*s,'#1a1e20',6);}
 k.bar(q(0,.05,1.32),q(0,.5,1.34),.09*s,D,8);k.bar(q(0,.5,1.34),q(0,.52,1.34),.07*s,G,8);// its small sighting eye
 k.box(.9*s,.42*s,.42*s,...q(0,-.98,.42),c);for(let i=0;i<5;i++)k.box(.1*s,.46*s,.46*s,...q(-.36+i*.18,-.98,.42),D);k.box(.94*s,.04*s,.05*s,...q(0,-.76,.58),G);return k;
}
/** A gun of rails: two long bars held by rings, their stores of current along the breech, in a many sided house. */
export function railMount(k:Kit,x:number,y:number,z:number,s:number,dir:1|-1,len:number,c:string){
 const D='#2a3135',L='#d8fbff',G='#59c7de',q=(a:number,b:number,h:number):V=>[x+a*s,y+h*s,z+dir*b*s];
 k.cyl(1.36*s,1.3*s,.2*s,x,y,z,D,24);for(let i=0;i<20;i++){const a=i/20*Math.PI*2;k.box(.07*s,.07*s,.07*s,x+Math.sin(a)*1.26*s,y+.22*s,z+Math.cos(a)*1.26*s,'#8b969b');}
 const low=both([[.62,1.28],[1.12,.7],[1.18,-.9],[.8,-1.5]] as const).map(([a,b])=>[x+a*s,z+dir*b*s] as const),high=both([[.42,.72],[.8,.36],[.84,-.8],[.56,-1.22]] as const).map(([a,b])=>[x+a*s,z+dir*b*s] as const);
 const f=body(k,low,high,y+.2*s,y+1.08*s,c);f.forEach((w,i)=>plates(k,w,c,{w:.46*s,h:.36*s,seed:i,out:.03}));
 for(const w of f)if(Math.abs(normal(w).x)>.8){louvre(k,w,.36,.62,.3,.72,5,'#5c676c');rungs(k,w,.8,.05,.95);}
 hatch(k,x+.36*s,y+1.08*s,z-dir*.55*s,.4*s,c);k.box(.34*s,.2*s,.4*s,x-.4*s,y+1.18*s,z-dir*.2*s,shade(c,.9));k.box(.26*s,.12*s,.02,x-.4*s,y+1.2*s,z+dir*.01*s,'#17252f');globe(k,x,y+1.08*s,z-dir*.98*s,.16*s);
 const e=len/s,h=(b:number)=>.72+b*.035;for(const u of[-1,1]){let was=q(u*.15,.55,h(.55));for(let i=1;i<=4;i++){const b=.55+(e-.55)*i/4,p=q(u*.15,b,h(b));k.bar(was,p,.075*s,D,4);was=p;}k.bar(q(u*.055,.7,h(.7)),q(u*.055,e-.05,h(e)),.024*s,L,4);}
 const n=Math.round((e-1.1)/.36);for(let i=0;i<n;i++){const b=1.1+i*.36,w=.62-.16*i/n;for(const [a,v,ww,hh] of[[0,.17,w,.07],[0,-.17,w,.07],[w/2,0,.08,.4],[-w/2,0,.08,.4]] as const)k.box(ww*s,hh*s,.13*s,...q(a,b,h(b)+v),i%3?c:'#aeb8bc');k.box(.1*s,.05*s,.15*s,...q(0,b,h(b)+.215),i%3?D:G);}
 for(const u of[-1,1]){k.bar(q(u*.42,.9,.5),q(u*.36,e*.62,h(e*.62)-.13),.045*s,'#1a1e20',6);for(let i=0;i<3;i++)k.bar(q(u*.6,1+i*.02,.42+i*.16),q(u*.6,1.62,.46+i*.16),.075*s,i%2?'#8b969b':c,8);}
 k.box(.64*s,.62*s,.16*s,...q(0,e,h(e)),D);k.box(.2*s,.3*s,.18*s,...q(0,e+.01,h(e)),'#0c0e0f');for(const u of[-1,1])k.box(.05*s,.5*s,.18*s,...q(u*.26,e+.02,h(e)),G);return k;
}
/** The four faces of a block (or a tapered one), seen from outside: right, left, front, back. x,z the middle, y its foot; dz how far forward the top lies. */
export function faces(w0:number,d0:number,w1:number,d1:number,h:number,x:number,y:number,z:number,dz=0){const a=w0/2,b=d0/2,p=w1/2,q=d1/2,t=y+h,Z=z+dz;
 return{r:[[x+a,y,z+b],[x+a,y,z-b],[x+p,t,Z-q],[x+p,t,Z+q]] as Face,l:[[x-a,y,z-b],[x-a,y,z+b],[x-p,t,Z+q],[x-p,t,Z-q]] as Face,f:[[x-a,y,z+b],[x+a,y,z+b],[x+p,t,Z+q],[x-p,t,Z+q]] as Face,b:[[x+a,y,z-b],[x-a,y,z-b],[x-p,t,Z-q],[x+p,t,Z-q]] as Face};}
/** a round window in its brass or steel ring */
export function port(k:Kit,f:Face,u:number,v:number,r:number,ring:string){const n=normal(f),p=on(f,u,v),at=(d:number):V=>[p[0]+n.x*d,p[1]+n.y*d,p[2]+n.z*d];k.bar(at(0),at(.035),r*1.35,ring,8);k.bar(at(.035),at(.045),r,'#17252f',8);return k;}
/** A house on deck in plates, with its windows, doors and ladders. */
export function house(k:Kit,box:ReturnType<typeof faces>,c:string,o:{seed?:number;ports?:number;v?:number;r?:number;ring?:string;doors?:readonly number[];rungs?:number;w?:number;h?:number;front?:number;pipes?:boolean}={}){
 for(const [i,s] of(['r','l','f','b'] as const).entries()){const f=box[s],[W,H]=size(f);plates(k,f,c,{w:o.w??.85,h:o.h??.5,out:.02,seed:(o.seed??0)+i});if(s==='r'||s==='l'){const n=o.ports??Math.floor(W/.8);for(let j=0;j<n;j++){const u=(j+.5)/n;if(o.doors?.some(q=>Math.abs((s==='r'?1-q:q)-u)*W<.5))continue;port(k,f,u,o.v??.66,o.r??.07,o.ring??'#59646a');}for(const q of o.doors??[])door(k,f,s==='r'?1-q:q,.02,c,Math.min(H*.86,1),.42);if(o.rungs!==undefined)rungs(k,f,s==='r'?1-o.rungs:o.rungs,.02,1);
   if(o.pipes){const g=normal(f);for(const v of[.9,.84]){const a=on(f,.02,v),b=on(f,.98,v);k.bar([a[0]+g.x*.05,a[1],a[2]+g.z*.05],[b[0]+g.x*.05,b[1],b[2]+g.z*.05],.018,shade(c,.7),4);}}}
  else if(s==='f'&&o.front)for(let j=0;j<o.front;j++)port(k,f,(j+.5)/o.front,o.v??.66,o.r??.07,o.ring??'#59646a');}
 return k;}
/** A gun house of steel: a many sided body in plates on its ring, hoods over the sights, hatches, rungs, canvas round the barrels, and barrels in steps with an open mouth. */
export function gunHouse(k:Kit,x:number,y:number,z:number,s:number,n:number,len:number,yaw:number,c:string,dark:string,barbette:number){
 const C=Math.cos(yaw),S=Math.sin(yaw),q=(a:number,b:number):[number,number]=>[x+a*C+b*S,z-a*S+b*C],at=(a:number,b:number,h:number):V=>{const [u,v]=q(a,b);return[u,base+h,v];},fine=s>.9,b0=y;let base=b0;
 if(barbette>0){k.cyl(s*.64,s*.64,barbette,x,y,z,c,fine?20:12);if(fine)for(let i=0;i<14;i++){const a=i/14*Math.PI*2;k.box(.04,barbette*.94,.035,x+Math.sin(a)*s*.645,y+barbette/2,z+Math.cos(a)*s*.645,shade(c,.78),{ry:a});}base=y+barbette;}
 k.cyl(s*.69,s*.69,s*.07,x,base,z,dark,fine?20:12);const w=Math.max(.62,n*.21+.14),ring=(m:number,l:number,back:number,cut:number):Ring=>([[-w*m*(1-cut),l],[w*m*(1-cut),l],[w*m,l*.35],[w*m,back*.6],[w*m*.7,back],[-w*m*.7,back],[-w*m,back*.6],[-w*m,l*.35]] as const).map(([a,b])=>q(a*s,b*s));
 const f=body(k,ring(1,.84,-.98,.12),ring(.93,.52,-.9,.16),base+s*.07,base+s*.56,c);f.forEach((p,i)=>plates(k,p,c,{w:fine?.55*Math.min(1.6,s):.95,h:fine?.24*s:.6,out:fine?.024:.014,seed:i+Math.round(z)}));
 const top=.57*s;// on the roof: hood, hatches, a rangefinder with an ear on each side, rungs behind
 k.box(s*w*2.24,s*.12,s*.17,...at(0,-s*.5,s*.46),dark,{ry:yaw});for(const e of[-1,1]){k.box(s*.09,s*.17,s*.21,...at(e*s*w*1.12,-s*.5,s*.46),shade(c,.85),{ry:yaw});k.box(s*.012,s*.09,s*.1,...at(e*s*(w*1.12+.052),-s*.5,s*.46),'#17252f',{ry:yaw});}
 if(fine)for(const e of[-.32,.32]){k.box(s*.2,s*.05,s*.24,...at(e*s,-s*.62,top+s*.02),shade(c,.88),{ry:yaw});if(fine)k.box(s*.16,s*.025,s*.03,...at(e*s,-s*.72,top+s*.05),dark,{ry:yaw});}k.box(s*.17,s*.12,s*.2,...at(s*w*.62,s*.18,top+s*.05),c,{ry:yaw});k.box(s*.11,s*.05,s*.012,...at(s*w*.62,s*.285,top+s*.06),'#17252f',{ry:yaw});
 if(fine){for(const e of[-1,1]){for(let i=0;i<4;i++)k.box(s*.05,.02,s*.16,...at(e*s*(w+.03),-s*.2,s*(.14+i*.11)),dark,{ry:yaw});k.bar(at(e*s*w*.8,s*.42,top+.01),at(e*s*w*.8,-s*.8,top+.01),.012,dark,3);}k.cyl(s*.08,s*.07,s*.09,at(0,-s*.25,0)[0],base+top,at(0,-s*.25,0)[2],dark,8);}
 for(let i=0;i<n;i++){const o=(i-(n-1)/2)*s*.4,a=s*.66,h=s*.31,r=s*.085;k.bar(at(o,a-s*.12,h),at(o,a+s*.13,h+.01),r*1.75,'#6f6a5c',fine?9:6,r*1.3);k.bar(at(o,a+s*.1,h+.01),at(o,a+len*.34,h+len*.018),r*1.2,c,fine?10:6,r*1.05);k.bar(at(o,a+len*.34,h+len*.018),at(o,a+len*.36,h+len*.019),r*1.22,dark,fine?10:6);k.bar(at(o,a+len*.35,h+len*.018),at(o,a+len*.97,h+len*.049),r*.86,c,fine?9:6,r*.6);k.bar(at(o,a+len*.94,h+len*.047),at(o,a+len,h+len*.05),r*.78,shade(c,.86),9);k.bar(at(o,a+len,h+len*.05),at(o,a+len*1.004,h+len*.0502),r*.45,'#0b0c0d',8);}
 return k;}
/** A light gun: two barrels with flash cones in a cradle, sights, a seat, shells in clips, and a wall of plates round it. */
export function lightGun(k:Kit,x:number,y:number,z:number,s:number,yaw:number,c:string,dark:string){const C=Math.cos(yaw),S=Math.sin(yaw),at=(a:number,b:number,h:number):V=>[x+(a*C+b*S)*s,y+h*s,z+(-a*S+b*C)*s];
 k.tub(.55*s,.34*s,x,y,z,c,9);k.cyl(.17*s,.12*s,.24*s,x,y,z,dark,7);k.box(.34*s,.16*s,.2*s,...at(0,-.02,.34),c,{ry:yaw});for(const o of[-1,1]){k.box(.045*s,.24*s,.24*s,...at(o*.17,.02,.4),c,{ry:yaw});k.box(.17*s,.24*s,.02*s,...at(o*.24,.2,.5),shade(c,.9),{ry:yaw});k.bar(at(o*.08,-.16,.34),at(o*.08,.3,.62),.042*s,dark,5,.034*s);k.bar(at(o*.08,.3,.62),at(o*.08,.62,.82),.024*s,dark,5);k.bar(at(o*.08,.62,.82),at(o*.08,.7,.87),.024*s,'#121415',5,.042*s);k.box(.05*s,.13*s,.05*s,...at(o*.08,-.06,.49),'#b98f3c',{ry:yaw});}
 k.box(.14*s,.03*s,.12*s,...at(.24,-.24,.26),'#5a4634',{ry:yaw});k.bar(at(-.2,.1,.56),at(-.2,.16,.66),.012*s,dark,3);return k;}
/** What a funnel carries: bands, a cage over its mouth, pipes up its back and rungs. */
export function funnelGear(k:Kit,x:number,y:number,z:number,w:number,d:number,h:number,rake:number,c:string,cap:string){const lean=(v:number)=>z-h*v*rake,hoop=(v:number,g:number,t:number,q:string)=>{const m=new THREE.CylinderGeometry(.5+g,.5+g,t,14);m.scale(w,1,d);m.translate(x,y+h*v,lean(v));k.solid(m,q);};
 for(const v of[.1,.34,.58,.8])hoop(v,.022,.05,shade(c,.86));hoop(.885,.055,.045,shade(cap,1.5));for(const e of[-.28,0,.28]){k.bar([x+w*e,y+h*1.03,lean(1)-d*.44],[x+w*e,y+h*1.03,lean(1)+d*.44],.016,'#33393c',3);k.bar([x-w*.42,y+h*1.035,lean(1)+d*e],[x+w*.42,y+h*1.035,lean(1)+d*e],.016,'#33393c',3);}
 for(const e of[-1,1]){k.bar([x+e*w*.26,y,z-d*.51],[x+e*w*.26,y+h*1.1,lean(1.1)-d*.5],.045,shade(c,.8),6);k.bar([x+e*w*.16,y,z+d*.52],[x+e*w*.16,y+h*1.06,lean(1.06)+d*.52],.035,shade(c,1.1),6);}for(let i=0;i<Math.floor(h/.24);i++){const v=(i+.5)*.24/h;k.box(.2,.02,.05,x,y+h*v,lean(v)-d*.54,'#33393c');}k.box(w*.3,.09,.12,x,y+h*.74,lean(.74)+d*.55,'#c9a24a');return k;}
/** a mushroom head or a cowl that turns to the wind */
export const mushroom=(k:Kit,x:number,y:number,z:number,s:number,c:string)=>{k.cyl(s*.5,s*.5,s*.9,x,y,z,c,8);k.cyl(s,s*.92,s*.22,x,y+s*.8,z,c,10);return k.cyl(s*.92,s*.3,s*.24,x,y+s*1.02,z,shade(c,1.08),10);};
export const cowl=(k:Kit,x:number,y:number,z:number,s:number,h:number,c:string,inside='#8a3a2a')=>{k.cyl(s*.62,s*.56,h,x,y,z,c,9);k.bar([x,y+h*.94,z-s*.2],[x,y+h+s*.55,z+s*.75],s*.62,c,10,s*1.02);return k.bar([x,y+h+s*.55,z+s*.76],[x,y+h+s*.56,z+s*.79],s*.86,inside,10);};
/** a lamp that throws a beam, on its stand */
export const searchlight=(k:Kit,x:number,y:number,z:number,s:number,yaw:number)=>{const S=Math.sin(yaw),C=Math.cos(yaw);k.cyl(s*.3,s*.2,s*.6,x,y,z,'#3c4347',7);k.bar([x-S*s*.5,y+s,z-C*s*.5],[x+S*s*.45,y+s*1.06,z+C*s*.45],s*.5,'#56616a',12);k.bar([x+S*s*.45,y+s*1.06,z+C*s*.45],[x+S*s*.5,y+s*1.07,z+C*s*.5],s*.44,'#dfe9e4',12);return k;};
/** lifebuoy, hose reel and locker: what hangs about on every deck */
export const buoy=(k:Kit,x:number,y:number,z:number,yaw=0,r=.17)=>{for(let i=0;i<10;i++){const a=(i+.5)/10*Math.PI*2,g=new THREE.BoxGeometry(r*.72,r*.36,.05);g.rotateZ(a+Math.PI/2);g.translate(Math.cos(a)*r,Math.sin(a)*r,0);g.rotateY(yaw);g.translate(x,y,z);k.solid(g,i%5<1?'#c3542f':'#ece9df');}return k;};
export const reel=(k:Kit,x:number,y:number,z:number,s:number,c:string)=>{for(const e of[-1,1]){k.bar([x+e*s*.6,y+s*.62,z],[x+e*s*.66,y+s*.62,z],s*.55,'#3c4347',10);k.box(s*.05,s*.7,s*.1,x+e*s*.72,y+s*.35,z,'#3c4347');}return k.bar([x-s*.6,y+s*.62,z],[x+s*.6,y+s*.62,z],s*.4,c,10);};
export const locker=(k:Kit,x:number,y:number,z:number,w:number,d:number,c:string)=>{k.block(w,.34,d,x,y,z,c);k.box(w*1.06,.05,d*1.06,x,y+.36,z,shade(c,.85));for(const e of[-.3,.3])k.box(.03,.12,.05,x+w*.52,y+.28,z+d*e,'#2b3134');return k;};
/** the seams of a planked deck */
export function planking(k:Kit,z0:number,z1:number,c:string,o:{step?:number;len?:number;lift?:number;clear?:(x:number,z:number)=>boolean}={}){const st=o.step??.36,l=o.len??1.7,n=Math.round((z1-z0)/l);for(let i=0;i<n;i++){const a=z0+(z1-z0)*i/n,b=z0+(z1-z0)*(i+1)/n,m=(a+b)/2,w=Math.min(k.h.side(a),k.h.side(b))-.16,y0=k.h.deck(a)+(o.lift??.012),y1=k.h.deck(b)+(o.lift??.012);for(let x=st/2;x<w;x+=st)for(const s of[-1,1]){if(o.clear&&!o.clear(s*x,m))continue;tris(k,[[[s*x-.011,y1,b],[s*x+.011,y1,b],[s*x+.011,y0,a],[s*x-.011,y0,a]]],c);const e=a+(b-a)*(((Math.round(x/st)*37+i*13+(s>0?5:0))%10)/10);const ye=y0+(y1-y0)*(e-a)/(b-a)+.001;tris(k,([[[s*x,ye,e+.011],[s*(x+st)>w?s*w:s*(x+st),ye,e+.011],[s*(x+st)>w?s*w:s*(x+st),ye,e-.011],[s*x,ye,e-.011]]] as unknown as V[][]).map(f=>s>0?f:[f[1],f[0],f[3],f[2]]),c);}}return k;}
/** small stern and bow gear: a boat in davits with its falls, ribs and cover */
export function davitBoat(k:Kit,x:number,y:number,z:number,l:number,c:string,out:1|-1){const w=l*.3;k.taper(w*.4,l*.62,w,l,l*.19,x,y,z,c);k.box(w*1.06,.035,l*1.02,x,y+l*.19,z,shade(c,.75));k.taper(w*.94,l*.94,w*.25,l*.7,l*.08,x,y+l*.2,z,'#b9ae93');for(const e of[-.3,0,.3])k.box(w*1.02,.02,.035,x,y+l*.23,z+l*e,'#6d6552');for(const e of[-.36,.36]){const q=z+l*e;k.bar([x-out*w*.85,y-.1,q],[x-out*w*.75,y+l*.42,q],.035,'#56616a',5);k.bar([x-out*w*.75,y+l*.42,q],[x+out*w*.1,y+l*.52,q],.032,'#56616a',5);k.bar([x+out*w*.1,y+l*.52,q],[x+out*w*.02,y+l*.24,q],.01,'#1d2022',3);k.box(.05,.07,.05,x+out*w*.06,y+l*.4,q,'#1d2022');}return k;}
