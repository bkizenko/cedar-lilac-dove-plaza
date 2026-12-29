/** ANIMAL BODIES (animals v3): one smooth skin over the measured skeleton (animalSpecs.ts), with shoulder and haunch, joints that bend, hooves or paws, ears,
 *  tail, mane, horns by sex. Pure except for the horn shapes, which the first animal rig already cut well (animalModels.ts). */
import {QUADS,type QuadId,type QuadSpec} from '../animalSpecs';
import {quadModel,type Sex} from '../animalModels';
import {Surface,bump,clamp01,lerp,smooth,type MeshData,type Q,type Ring,type W} from '../human/mesh';
import {B,BEAST_JOINTS,anatomy,type Anatomy,type V3} from './frame';

export type BeastMesh=MeshData&{color:Uint8Array};
/** What a vertex belongs to; colours come from the coat. */
const HIDE=0,LEG=1,MUZZLE=2,HOOF=3,EYE=4,HORN=5,MANE=6,TAIL=7,FACE=8,DARK=9,WOOL=10,PINK=11;
const N12=[18,11,7,5] as const;
const hex=(h:string)=>{const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255];};
/** A ring between an upper and a lower point of the outline. */
const span=(top:V3,bot:V3,half:number,w:Ring['w'],o:Partial<Ring>={}):Ring=>{const dy=top[1]-bot[1],dz=top[2]-bot[2],h=Math.hypot(dy,dz)/2;return {c:[0,(top[1]+bot[1])/2,(top[2]+bot[2])/2],x:half,f:h,b:h,w,sq:2.3,tilt:[-Math.atan2(dy,dz),0],...o};};
function build(A:Anatomy,s:Surface,sex:Sex,horned:boolean){
 const sp=A.spec,L=A.L,y0=A.y0,q=s.q,J=A.at,T=sp.T,wool=sp.id==='sheep',shag=sp.id==='mammoth'||sp.id==='woollyRhino'?1:0,n=s.n(N12),hide=wool?WOOL:HIDE,puff=wool?.035:shag*.05*sp.real.shoulder;
 const S=(k:number)=>k as never;
 // ---- trunk, withers, brisket and neck in one skin
 const tw=(z:number):W=>{const t=smooth(-.16*L,.12*L,z);return [B.hips,1-t,B.chest,t];};
 const rings:Ring[]=[],a=T[0];rings.push(span([0,y0+a[1]*.82,-.5*L-.045*L],[0,y0+a[2]*.5,-.5*L-.03*L],a[3]*.3,[B.hips,1],{q:3}),span([0,y0+a[1]*.97,-.5*L-.02*L],[0,y0+a[2]*.9,-.5*L-.01*L],a[3]*.86,[B.hips,1],{q:1}));
 T.forEach((r,i)=>{if(r[0]>.36)return;const z=r[0]*L;rings.push(span([0,y0+r[1]+puff,z],[0,y0+r[2]-puff*.8,z],r[3]+puff,tw(z),{q:(i===1||i===5?1:i===3?2:3) as Q,k:(an:number)=>1-.05*bump(Math.abs(Math.sin(an)),1,.35)*(r[0]<-.3?0:1)}));});
 const last=T[T.length-1],r5=T.find(t=>t[0]>=.34)??T[T.length-2],na=A.neckDir,nu:V3=[0,Math.cos(na),-Math.sin(na)],nf:V3=[0,Math.sin(na),Math.cos(na)],nk=J[B.neck],nl=A.neckLen,brisk:V3=[0,y0+lerp(last[2],last[1],.12),L*.53];
 const neckAt=(t:number,k:number):V3=>{const r=lerp(sp.neck.r0[0],sp.neck.r1[0],Math.pow(t,.8))*k;return [0,nk[1]+nf[1]*nl*t+nu[1]*r,nk[2]+nf[2]*nl*t+nu[2]*r];},nw=(t:number)=>lerp(sp.neck.r0[1],sp.neck.r1[1],Math.pow(t,.8));
 const w1=(t:number):W=>t<.5?[B.chest,Math.max(0,.55-t*1.4),B.neck,.45+t*1.1,B.neck2,0]:[B.neck,1-smooth(.4,.7,t),B.neck2,smooth(.4,.7,t)*(1-smooth(.86,1.05,t)),B.head,smooth(.86,1.05,t)];
 // crest and throat as two curves, from withers to poll and from between the forelegs to the jaw
 const bez=(p:V3[],t:number):V3=>{const u=1-t,k=[u*u*u,3*u*u*t,3*u*t*t,t*t*t];return [0,k.reduce((n,v,i)=>n+v*p[i][1],0),k.reduce((n,v,i)=>n+v*p[i][2],0)];},z5=r5[0]*L,m1=neckAt(1.03,1),m2=neckAt(1.03,-1),c2=neckAt(.6,1),t2=neckAt(.62,-1),rise=Math.max(0,m1[1]-(y0+r5[1]));
 const topLine:V3[]=[[0,y0+r5[1]+puff,z5],[0,y0+r5[1]+puff*.8+rise*.1,z5+.1*L],[0,c2[1],c2[2]],m1],throat:V3[]=[[0,y0+r5[2]-puff*.8,z5],[0,y0+lerp(last[2],last[1],-.12),L*.55],[0,Math.min(t2[1],m2[1]+.4*rise),t2[2]+.03*L],m2];
 for(const [t,qq] of [[.14,1],[.3,3],[.46,1],[.62,2],[.8,1],[1,3]] as [number,Q][])rings.push(span(bez(topLine,t),bez(throat,t),lerp(r5[3]*1.02,nw(1),Math.pow(t,.72))+puff*(1-t),w1(t),{q:qq}));
 s.loft(rings,{n,slot:S(hide),capA:true});
 // ---- head
 const hc=J[B.head],ha=A.headAbs,hp=(d:number,u:number,x=0):V3=>[x,hc[1]+Math.sin(ha)*d+Math.cos(ha)*u,hc[2]+Math.cos(ha)*d-Math.sin(ha)*u],HW:W=[B.head,1],sec=sp.head.sec,at=(d:number)=>{let i=0;while(i<sec.length-2&&d>sec[i+1][0])i++;const p=sec[i],r=sec[i+1],t=clamp01((d-p[0])/(r[0]-p[0]));return {u:lerp(p[1],r[1],t),ru:lerp(p[2],r[2],t),rv:lerp(p[3],r[3],t)};},hl=sp.head.len;
 const paws=sp.kind!=='ungulate',ds:[number,Q][]=[[-.03*hl,3],[.05*hl,1],[.17*hl,2],[.3*hl,3],[.42*hl,1],[.55*hl,2],[.7*hl,1],[.84*hl,3],[.94*hl,1],[1.0*hl,3]];
 s.loft(ds.map(([d,qq],i)=>{const h=at(Math.max(0,d)),e=i===0?.7:i===ds.length-1?.72:1,mz=d>.74*hl,cheek=1+.13*bump(d/hl,.24,.14);return {...span(hp(d,h.u+h.ru*e),hp(d-(i===ds.length-1?.03*hl:0),h.u-h.ru*e*(1+.08*bump(d/hl,.22,.12))),h.rv*e*cheek*(mz&&!paws?1.05:1),HW,{q:qq}),slot:S(mz?MUZZLE:FACE)};}),{n:s.n([14,9,6,5]),slot:S(FACE),capA:true,capB:true});
 if(q===2){const [ed,eu]=sp.head.eye,h=at(ed),er=Math.max(.012,.062*Math.pow(hl,.8));for(const sd of [1,-1])s.ball(hp(ed,eu,sd*h.rv*.9),[er*.7,er,er],HW,{n:4,m:3,slot:S(EYE)});}
 if(q<=1){ // eyes under a brow, nostrils, the line of the mouth
  const [ed,eu]=sp.head.eye,h=at(ed),er=Math.max(.008,.05*Math.pow(hl,.8)*(sp.id==='hare'?1.9:1));for(const sd of [1,-1]){const ex=h.rv*.93;s.ball(hp(ed,eu,sd*ex*.93),[er*.72,er,er*1.05],HW,{n:q===0?9:6,m:q===0?6:4,slot:S(EYE)});
   if(q===0)s.ball(hp(ed-.002,eu+er*.62,sd*ex*.95),[er*.85,er*.62,er*1.45],HW,{n:7,m:4,slot:S(FACE),shade:.92});
   const nz=at(hl*.95);s.ball(hp(hl*.955,nz.u+nz.ru*.3,sd*nz.rv*.62),[nz.rv*.2,nz.ru*.2,nz.rv*.24],HW,{n:6,m:3,slot:S(DARK),shade:.7});}
  if(paws){const nz=at(hl);s.ball(hp(hl*1.0,nz.u+nz.ru*.5),[nz.rv*.62,nz.ru*.36,nz.rv*.5],HW,{n:8,m:4,slot:S(DARK)});}
  for(const sd of [1,-1]){const P=[.62,.78,.95].map(k=>{const m=at(hl*k);return hp(hl*k,m.u-m.ru*.42,sd*m.rv*.94);});s.tube(P,.0035*Math.max(1,hl*3),HW,{n:3,slot:S(DARK),shade:.6});}
 }
 // ---- ears: a folded leaf, thin at the root
 if(q<=2)for(const sd of [1,-1] as const){const e=sp.head.ear,j=sd>0?B.earL:B.earR,o=J[j],pitch=ha+e.pitch*Math.PI/180,sl=e.splay*Math.PI/180,dir:V3=[sd*Math.sin(sl)*1.0,Math.sin(pitch+.55)*Math.cos(sl),Math.cos(pitch+.55)*Math.cos(sl)*-.35],l=Math.hypot(...dir),d=dir.map(v=>v/l) as V3,sideV:V3=[d[1]*sd*-.0+0,0,1],m=s.n([5,3,2,2]);void sideV;
  s.grid(Array.from({length:m+1},(_,r)=>{const t=r/m,w=e.w*(Math.sin(Math.PI*Math.min(1,.14+t*.86))**.8+.06);return [-1,-.45,0,.45,1].map(u=>({p:[o[0]+d[0]*e.len*t+sd*(Math.abs(u)*w*.55-.2*w)*-1*(1-t*.4),o[1]+d[1]*e.len*t,o[2]+d[2]*e.len*t+u*w*.95] as V3,w:[j,1] as W,slot:S(Math.abs(u)<.5&&t>.1&&t<.8?PINK:HIDE),pat:0 as never,shade:Math.abs(u)<.5?.72:1,u,v:t}));}),{both:true});}
 // ---- legs: muscle at the top, bone and sinew below
 for(const l of A.legs){
  const g=l.fore?sp.fore:sp.hind,r0=g.r[0],r1=g.r[1],j=l.joint,P=[0,1,2,3].map(i=>J[j+i]),end:V3=[P[3][0],P[3][1]-Math.cos(l.abs[3])*l.len[3],P[3][2]+Math.sin(l.abs[3])*l.len[3]],body=l.fore?B.chest:B.hips,sd=l.sd,rr:Ring[]=[];
  const p=(i:number,t:number):V3=>{const u=P[i],v=i<3?P[i+1]:end;return [lerp(u[0],v[0],t),lerp(u[1],v[1],t),lerp(u[2],v[2],t)];},ang=(i:number)=>l.abs[i],R=(i:number,t:number,x:number,f:number,b:number,w:W,qq:Q,o:Partial<Ring>={})=>{const c=p(i,t),A2=o.tilt?0:-ang(i);rr.push({c,x,f,b,w,q:qq,tilt:[A2,0],slot:S(i===0||(i===1&&t<.45)?hide:LEG),...o});};
  const big=l.fore?1.0:1.18,depth=(T.find(t=>t[0]>=(l.fore?.15:-.42))!),flat=Math.min(depth[3]*.62,r0*1.25);
  // blade or haunch, lying against the ribs
  rr.push({c:[P[0][0]*.62,P[0][1]+l.len[0]*(l.fore?.62:.42),P[0][2]+(l.fore?-.05:.02)*L],x:flat*.35,f:r0*1.0*big,b:r0*1.0*big,w:[body,1],q:3,slot:S(hide)});
  rr.push({c:[P[0][0]*.92,P[0][1]+l.len[0]*(l.fore?.25:.14),P[0][2]+(l.fore?-.02:.0)*L],x:flat*.9+puff*.5,f:r0*1.75*big,b:r0*1.85*big,w:[body,.7,j,.3],q:1,slot:S(hide)});
  R(0,.32,flat*.98+puff*.6,r0*1.6*big,r0*(l.fore?1.5:1.75)*big,[body,.2,j,.8],3);R(0,.75,lerp(flat,r0*.8,.55)+puff*.5,r0*1.05*big,r0*1.25*big,[j,1],1);
  R(1,.03,r0*.86+puff*.3,r0*.98,r0*1.02,[j,.5,j+1,.5],3);R(1,.32,r0*.74,r0*.82,r0*.86,[j+1,1],1);R(1,.7,lerp(r0,r1,.7),lerp(r0,r1,.66),lerp(r0,r1,.66),[j+1,1],2);
  const knob=l.fore?1.14:1.18;R(2,.0,r1*knob,r1*(l.fore?1.22:1.1),r1*(l.fore?1.05:1.42),[j+1,.5,j+2,.5],3);R(2,.2,r1*.84,r1*.86,r1*.98,[j+2,1],1);R(2,.62,r1*.72,r1*.74,r1*.86,[j+2,1],1);R(2,.95,r1*.92,r1*.94,r1*1.08,[j+2,.5,j+3,.5],2);
  const paw=sp.foot==='paw'||sp.foot==='plantigrade'||sp.foot==='hare';
  if(paw){const fl=l.len[3]*(sp.foot==='paw'?.62:.95);R(3,.35,r1*.95,r1*.95,r1*.95,[j+3,1],1,{tilt:[0,0]});rr.push({c:[end[0],r1*.62,end[2]+fl*.12],x:r1*1.15,f:r1*1.6+fl*.3,b:r1*.95,w:[j+3,1],q:3,slot:S(LEG)},{c:[end[0],.002,end[2]+fl*.14],x:r1*1.12,f:r1*1.7+fl*.3,b:r1*.9,w:[j+3,1],q:3,slot:S(DARK),shade:.7});}
  else{R(3,.45,r1*.76,r1*.78,r1*.84,[j+3,1],1);const cl=sp.foot==='cloven',hh=l.len[3]*.42;
   rr.push({c:[end[0],hh,end[2]-hh*.42],x:r1*.98,f:r1*1.0,b:r1*.95,w:[j+3,1],q:2,slot:S(LEG)},{c:[end[0],hh*.98,end[2]-hh*.4],x:r1*1.0,f:r1*1.02,b:r1*.97,w:[j+3,1],q:2,slot:S(HOOF)},{c:[end[0],.001,end[2]],x:r1*(cl?1.18:1.3),f:r1*(cl?1.55:1.45),b:r1*1.05,w:[j+3,1],q:3,slot:S(HOOF),k:cl&&q<2?(an:number)=>1-.3*bump(an,0,.2)-.3*bump(an,Math.PI*2,.2):undefined});}
  s.loft(rr,{n:s.n([11,8,5,4]),slot:S(LEG),capA:true,capB:true});void sd;
 }
 // ---- tail
 {const t=sp.tail,o=J[B.tail],a0=A.tailAbs,dn=t.kind==='switch'||t.kind==='horsehair'||t.kind==='whip',P:V3[]=[],Rr:number[]=[],m=t.kind==='brush'||t.kind==='horsehair'?6:dn?6:3;let c:V3=[0,o[1],o[2]+.02],an=a0;
  for(let i=0;i<=m;i++){const u=i/m;P.push([...c] as V3);const hang=dn?lerp(a0,-1.5,Math.min(1,u*2.2)):a0*(1-u*.2);an=hang;const st=t.len/m;c=[0,c[1]+Math.sin(an)*st,c[2]-Math.cos(an)*st];
   Rr.push(t.kind==='brush'?t.r*(.55+.85*Math.sin(Math.PI*Math.min(1,u*.93+.05))):t.kind==='horsehair'?t.r*(1+1.3*Math.sin(Math.PI*Math.min(1,u*.85+.1))):t.kind==='switch'?t.r*(u<.7?1-.45*u:.6+2.3*bump(u,.9,.12)):t.kind==='scut'||t.kind==='stub'?t.r*1.2*Math.sin(Math.PI*(u*.8+.2)):t.r*(1.1-.6*u));}
  s.tube(P,Rr,(i:number):W=>{const u=i/m;return u<.12?[B.hips,.6,B.tail,.4]:u<.5?[B.tail,1]:[B.tail,1-smooth(.4,.75,u),B.tail2,smooth(.4,.75,u)];},{n:s.n([8,6,4,3]),slot:S(t.kind==='horsehair'||t.kind==='switch'?TAIL:hide),flat:t.kind==='short'||t.kind==='scut'?.7:1});}
 // ---- mane
 const lionMane=sp.id==='lion'&&sex==='m',crest=sp.coat.mane&&!lionMane&&(sp.id==='horse'||sp.id==='wildHorse'||sp.id==='donkey'||sp.id==='boar'||sp.id==='hyena');
 if(crest&&q<3){const stiff=sp.id!=='horse',m=s.n([12,8,4,3]),hgt=(sp.id==='boar'?.05:sp.id==='donkey'?.06:sp.id==='wildHorse'?.1:.13)*Math.sqrt(sp.real.shoulder);
  const back=(t:number):V3=>{const z=lerp(r5[0]*L,(sp.id==='boar'?-.34:-.05)*L,clamp01(-t));let i=0;while(i<T.length-2&&z>T[i+1][0]*L)i++;return [0,y0+lerp(T[i][1],T[i+1][1],clamp01((z/L-T[i][0])/(T[i+1][0]-T[i][0]))),z];};const line=(t:number):V3=>t>=0?bez(topLine,Math.min(1,t)):back(t);const t0=sp.id==='boar'||sp.id==='hyena'?-1:-.02;
  if(stiff)s.grid(Array.from({length:m+1},(_,i)=>{const t=lerp(t0,1.02,i/m),b=line(t),h=hgt*(.55+.6*Math.sin(Math.PI*clamp01((i/m)*.9+.1)))*(1+.16*Math.sin(i*2.7)),w=t<0?tw(b[2]):w1(t);return [[-.016,0],[0,1],[.016,0]].map(([x,k])=>({p:[x,b[1]+k*h*(t<0?1:nu[1]),b[2]+k*h*(t<0?0:nu[2])-(k?.02:0)] as V3,w,slot:S(MANE),pat:0 as never,shade:k?1.1:.8,u:x,v:t}));}),{both:true});
  else for(const sd of [1,-1])s.grid(Array.from({length:m+1},(_,i)=>{const t=lerp(t0,1.02,i/m),b=line(t),dw=sd>0?hgt*1.9:hgt*.35,w=w1(Math.max(0,t));return [0,.35,.7,1].map(k=>({p:[sd*(nw(Math.max(0,t))*Math.sin(Math.min(1.35,k*1.5))*1.12+.006),b[1]+.012-dw*k*(1+.14*Math.sin(i*2.3))*.9,b[2]-dw*k*.28] as V3,w,slot:S(MANE),pat:0 as never,shade:1.05-.25*k+.1*Math.sin(i*2.3),u:k,v:t}));}),{both:true});
  if(sp.id==='horse')s.tube([hp(-.01,at(0).ru),hp(.08*hl,at(.08*hl).ru+.03,.01),hp(.24*hl,at(.24*hl).u+at(.24*hl).ru+.012,.012)],[.02,.028,.006],HW,{n:s.n([6,5,3,3]),slot:S(MANE),flat:.6});
 }
 if(lionMane)s.loft([[.02,1.35],[.3,1.65],[.62,1.85],[.9,1.95],[1.04,1.4]].map(([t,k],i)=>{const r=span(neckAt(t,k*.92),neckAt(t,-k*1.05),nw(t)*k,w1(t),{q:(i===1||i===3?1:3) as Q});return {...r,slot:S(MANE),k:(an:number)=>1+.06*Math.sin(an*9+i*2)};}),{n:s.n([20,13,8,6]),slot:S(MANE),capA:true,capB:true});
 // beard and dewlap
 if((sp.id==='goat'&&sex==='m'||sp.id==='ibex'&&sex==='m')&&q<3){const c=at(hl*.62);s.tube([hp(hl*.62,c.u-c.ru*.8),[0,hp(hl*.62,c.u-c.ru)[1]-.06,hp(hl*.6,c.u)[2]],[0,hp(hl*.62,c.u-c.ru)[1]-.13,hp(hl*.55,c.u)[2]-.01]],[.02,.018,.004],HW,{n:s.n([6,5,3,3]),slot:S(MANE),flat:.5});}
 if((sp.id==='cattle'||sp.id==='aurochs')&&q<2)s.grid([.0,.25,.5,.75,1].map(t=>{const b=neckAt(lerp(.0,.86,t),-1),d=.1*Math.sin(Math.PI*clamp01(t*.8+.12))*Math.sqrt(sp.real.shoulder);return [0,1].map(k=>({p:[0,b[1]-(k?d:-.03),b[2]+(k?.015:-.0)] as V3,w:w1(lerp(0,.86,t)),slot:S(hide),pat:0 as never,shade:.95,u:k,v:t}));}),{both:true});
 // a cow's udder
 if(sp.id==='cattle'&&sex==='f'&&q<3||sp.id==='goat'&&sex==='f'&&q<2){const k=sp.real.shoulder/1.2;s.ball([0,y0+T[1][2]-.02*k,-.3*L],[.1*k,.085*k,.13*k],[B.hips,1],{n:s.n([10,7,5,4]),slot:S(PINK)});if(q<2)for(const x of [1,-1])for(const z of [.05,-.05])s.ball([x*.045*k,y0+T[1][2]-.1*k,-.3*L+z*k],[.012*k,.028*k,.012*k],[B.hips,1],{n:5,m:3,slot:S(PINK)});}
 // the mammoth's trunk, hanging from between the tusks
 if(sp.id==='mammoth'||sp.id==='elephant'){const o=J[B.trunk],b=J[B.trunk2];s.tube([hp(hl*.3,0),o,[0,lerp(o[1],b[1],.6),lerp(o[2],b[2],.6)+.05],b,[0,b[1]-.34*sp.real.shoulder*.5,b[2]+.02],[0,b[1]-.5*sp.real.shoulder*.5,b[2]+.16]],[.2,.17,.14,.12,.1,.075],(i:number):W=>i<1?HW:i<2?[B.head,.5,B.trunk,.5]:i<3?[B.trunk,1]:i<4?[B.trunk,.5,B.trunk2,.5]:[B.trunk2,1],{n:s.n([12,8,6,4]),slot:S(hide)});}
 void horned;
}
const cache=new Map<string,BeastMesh>();
const parse=(id:string)=>{const [sp,sex,horn]=id.split('|');return {sp:sp as QuadId,sex:sex as Sex,horned:horn==='h'};};
/** `id`: species|m or f|h (horned) or n. */
export function beastMesh(id:string,q:Q):BeastMesh{
 const key=id+q,hit=cache.get(key);if(hit)return hit;const {sp,sex,horned}=parse(id),spec=QUADS[sp],A=anatomy(spec),s=new Surface(q);build(A,s,sex,horned);const m=s.build();
 const c=spec.coat,C=[c.back,c.legs,c.muzzle,c.hoof,c.eye,c.horn??'#cfc4a6',c.mane??c.back,c.tail??c.mane??c.back,c.face??c.back,'#1a1512',c.back,'#b08474'].map(hex),belly=hex(c.belly),flank=hex(c.flank??c.back),rump=c.rump?hex(c.rump):null,mix=(a:number[],b:number[],t:number)=>a.map((v,i)=>v+(b[i]-v)*t);
 let color=new Uint8Array(m.vertices*3);const yb=A.y0-.3*spec.real.shoulder*.5;
 for(let i=0;i<m.vertices;i++){
  const k=m.surf[i*4],y=m.pos[i*3+1],z=m.pos[i*3+2],ny=m.nor[i*3+1];let v=C[k];
  if(k===HIDE||k===WOOL){v=mix(C[k===WOOL?10:0],flank,smooth(.5,-.2,ny));v=mix(v,belly,smooth(-.25,-.85,ny)*(y<A.y0+.1?1:.25));if(rump&&z<-.4*A.L)v=mix(v,rump,smooth(-.44*A.L,-.5*A.L,z)*.95);if(y<yb)v=mix(v,C[1],smooth(yb,yb-.25*A.y0,y));}
  else if(k===LEG)v=mix(mix(flank,C[1],smooth(A.y0*.75,A.y0*.42,y)),C[1],.35);
  else if(k===FACE)v=mix(C[8],C[0],smooth(.45,.05,Math.max(0,(A.at[B.head][2]*0+z-A.at[B.head][2])/(spec.head.len*Math.cos(A.headAbs)||1))));
  else if(k===MUZZLE)v=C[2];else if(k===PINK)v=mix(C[11],C[0],.25);
  const sh=Math.min(1.2,m.surf[i*4+2]/204);for(let j=0;j<3;j++)color[i*3+j]=Math.max(0,Math.min(255,Math.round(v[j]*sh)));
  m.surf[i*4+1]=k===WOOL||sp==='mammoth'&&k===HIDE||sp==='woollyRhino'&&k===HIDE?2:k===HIDE||k===LEG||k===FACE?1:k===MANE||k===TAIL?3:k===HOOF||k===HORN?4:k===EYE?5:0;
 }
 let out:BeastMesh={...m,color};
 if(horned&&q<3){const g=quadModel(sp,sex,1).geo;for(const part of ['hornL','hornR'] as const){const h=g[part];if(h)out=join(out,h,A,q);}}
 cache.set(key,out);return out;
}
/** Horns and antlers as cut by the first rig, set on the new head (that rig looks along +x, this one along +z). */
function join(m:BeastMesh,g:{getAttribute(n:string):{count:number;getX(i:number):number;getY(i:number):number;getZ(i:number):number}|undefined;index:{count:number;getX(i:number):number}|null},A:Anatomy,q:Q):BeastMesh{
 const p=g.getAttribute('position')!,n=g.getAttribute('normal')!,c=g.getAttribute('color'),N=p.count,V=m.vertices,ca=Math.cos(A.headAbs),sa=Math.sin(A.headAbs),h=A.at[B.head];void q;
 const pos=new Float32Array((V+N)*3),nor=new Float32Array((V+N)*3),fem=new Float32Array((V+N)*3),bones=new Uint8Array((V+N)*4),weights=new Uint8Array((V+N)*4),surf=new Uint8Array((V+N)*4),uv=new Float32Array((V+N)*2),color=new Uint8Array((V+N)*3);
 pos.set(m.pos);nor.set(m.nor);bones.set(m.bones);weights.set(m.weights);surf.set(m.surf);uv.set(m.uv);color.set(m.color);const srgb=(x:number)=>Math.round(255*(x<=.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-.055));
 for(let i=0;i<N;i++){const k=V+i,X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);pos[k*3]=-Z;pos[k*3+1]=h[1]+sa*X+ca*Y;pos[k*3+2]=h[2]+ca*X-sa*Y;nor[k*3]=-nz;nor[k*3+1]=sa*nx+ca*ny;nor[k*3+2]=ca*nx-sa*ny;bones[k*4]=B.head;weights[k*4]=255;surf[k*4]=HORN;surf[k*4+1]=4;surf[k*4+2]=204;uv[k*2]=X;uv[k*2+1]=Y;for(let j=0;j<3;j++)color[k*3+j]=c?srgb([c.getX(i),c.getY(i),c.getZ(i)][j]):180;}
 const idx=[...m.index];if(g.index)for(let i=0;i<g.index.count;i++)idx.push(V+g.index.getX(i));else for(let i=0;i<N;i++)idx.push(V+i);
 return {pos,nor,fem,bones,weights,surf,uv,color,index:V+N>65535?new Uint32Array(idx):new Uint16Array(idx),triangles:idx.length/3,vertices:V+N};
}
void BEAST_JOINTS;
