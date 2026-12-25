/** ANIMAL SKELETON (animals v3): the measured anatomy of animalSpecs.ts as 27 joints, with legs solved from the ground up so that hooves stay where they are set.
 *  Pure maths, no three.js. Frame: metres, +Z ahead, +Y up, +X the animal's left, y 0 the ground it stands on. */
import type {QuadSpec} from '../animalSpecs';

export const B={hips:0,chest:1,neck:2,neck2:3,head:4,earL:5,earR:6,tail:7,tail2:8,fL:9,fR:13,hL:17,hR:21,trunk:25,trunk2:26} as const;
export const BEAST_JOINTS=27;
export type V3=[number,number,number];
const D=Math.PI/180;
export type Anatomy={spec:QuadSpec;/** height of the trunk's own zero above the ground */y0:number;L:number;/** joint positions standing */at:V3[];/** standing angle about x of each joint's own frame (0 = world) */rest:number[];
 /** per leg: hip or shoulder joint, bone lengths, standing angles (forward +) and where the hoof stands */legs:{joint:number;fore:boolean;sd:1|-1;pivot:V3;len:readonly number[];abs:readonly number[];foot:V3}[];neckDir:number;headAbs:number;neckLen:number;graze:{neck:number;head:number;pitch:number;/** the neck stretches this much */reach:number};tailAbs:number};
const cache=new Map<string,Anatomy>();
/** Hair and wool make the belly hang lower than the measured ribs: a boar and a sheep look short in the leg. */
const LOW:Record<string,number>={boar:1.24,sheep:1.3,mouflon:1.08};
/** Some of the great beasts were cut from a smaller one's numbers with only the length changed: bring height and girth to the measured shoulder. */
function trueSize(sp:QuadSpec):QuadSpec{
 const g=sp.fore,h=g.len.reduce((n,l,i)=>n+l*Math.cos(g.abs[i]*D),0)-g.pivot[1]+Math.max(...sp.T.map(t=>t[1])),k=sp.real.shoulder/h;if(k<1.12)return sp;const m=(a:readonly number[])=>a.map(v=>v*k) as never,leg=(l:typeof g)=>({...l,pivot:[l.pivot[0],l.pivot[1]*k] as never,z:l.z*k,len:m(l.len),r:m(l.r)});
 return {...sp,T:sp.T.map(t=>[t[0],t[1]*k,t[2]*k,t[3]*k] as never),neck:{...sp.neck,len:sp.neck.len*k,pivot:[sp.neck.pivot[0],sp.neck.pivot[1]*k],r0:m(sp.neck.r0),r1:m(sp.neck.r1)},head:{...sp.head,len:sp.head.len*k,sec:sp.head.sec.map(s=>m(s)),eye:m(sp.head.eye),earAt:m(sp.head.earAt),ear:{...sp.head.ear,len:sp.head.ear.len*k,w:sp.head.ear.w*k}},fore:leg(sp.fore),hind:leg(sp.hind),tail:{...sp.tail,len:sp.tail.len*k,r:sp.tail.r*k}};
}
const topAt=(sp:QuadSpec,f:number)=>{const T=sp.T;for(let i=0;i<T.length-1;i++)if(f<=T[i+1][0]){const t=(f-T[i][0])/(T[i+1][0]-T[i][0]);return T[i][1]+(T[i+1][1]-T[i][1])*t;}return T[T.length-1][1];};
export function anatomy(sp0:QuadSpec):Anatomy{
 const hit=cache.get(sp0.id);if(hit)return hit;const full=trueSize(sp0),low=LOW[sp0.id],sp=low?{...full,T:full.T.map(t=>[t[0],t[1],t[2]*low,t[3]*1.06] as never)}:full;const L=sp.real.trunk;
 // lengths may leave fore and hind a little uneven: the ground is where the withers have their measured height
 const drop=(g:typeof sp.fore)=>g.len.reduce((n,l,i)=>n+l*Math.cos(g.abs[i]*D),0)-g.pivot[1],y0=(drop(sp.fore)+drop(sp.hind))/2;
 const at:V3[]=Array.from({length:BEAST_JOINTS},()=>[0,0,0]),rest=new Array(BEAST_JOINTS).fill(0);
 at[B.hips]=[0,y0+.02*L,-.2*L];at[B.chest]=[0,y0+.02*L,.08*L];const na=sp.neck.abs*D,np:V3=[0,y0+topAt(sp,sp.neck.pivot[0])-sp.neck.r0[0]*.78,sp.neck.pivot[0]*L],nl=sp.neck.len;at[B.neck]=np;at[B.neck2]=[0,np[1]+Math.sin(na)*nl*.52,np[2]+Math.cos(na)*nl*.52];at[B.head]=[0,np[1]+Math.sin(na)*nl,np[2]+Math.cos(na)*nl];
 const ha=sp.head.abs*D,hd=(s:number,u:number,x=0):V3=>[x,at[B.head][1]+Math.sin(ha)*s+Math.cos(ha)*u,at[B.head][2]+Math.cos(ha)*s-Math.sin(ha)*u];
 for(const sd of [1,-1])at[sd>0?B.earL:B.earR]=hd(sp.head.earAt[0],sp.head.earAt[1],sd*sp.head.sec[0][3]*.8);
 at[B.tail]=[0,y0+sp.T[0][1]-.02,-L/2+.02*L];const ta=sp.tail.abs*D;at[B.tail2]=[0,at[B.tail][1]+Math.sin(ta)*sp.tail.len*.4,at[B.tail][2]-Math.cos(ta)*sp.tail.len*.4];
 at[B.trunk]=hd(sp.head.len*.62,-sp.head.sec[2][2]*.4);at[B.trunk2]=[0,at[B.trunk][1]-.45*sp.real.shoulder*.5,at[B.trunk][2]+.05];
 const legs:Anatomy['legs']=[];
 for(const [g,fore] of [[sp.fore,true],[sp.hind,false]] as const)for(const sd of [1,-1] as const){
  const j=fore?(sd>0?B.fL:B.fR):(sd>0?B.hL:B.hR),pivot:V3=[sd*g.z,y0+g.pivot[1],g.pivot[0]*L];let p:V3=[...pivot];
  // spread what is over or under evenly on the bones, so that the hoof touches
  const need=pivot[1],have=g.len.reduce((n,l,i)=>n+l*Math.cos(g.abs[i]*D),0),k=need/have,len=g.len.map(l=>l*k);
  for(let i=0;i<4;i++){at[j+i]=[...p];rest[j+i]=g.abs[i]*D;p=[p[0],p[1]-Math.cos(g.abs[i]*D)*len[i],p[2]+Math.sin(g.abs[i]*D)*len[i]];}
  legs.push({joint:j,fore,sd,pivot,len,abs:g.abs.map(a=>a*D),foot:[p[0],0,p[2]]});
 }
 const A:Anatomy={spec:sp,y0,L,at,rest,legs,neckDir:na,headAbs:ha,neckLen:nl,graze:{neck:0,head:0,pitch:0,reach:0},tailAbs:ta};
 // to crop: the neck goes down as far as a neck does, then the forehand sinks and the forelegs give, until the mouth is in the grass
 {const hs=(p:number,r=1)=>{const nn=(-1.12-na),x=J0(p),a1=na+nn*.55-p,a2=na+nn-p,h=-1.28;return x+(Math.sin(a1)*nl*.52+Math.sin(a2)*nl*.48)*r+Math.sin(h)*sp.head.len;},J0=(p:number)=>y0+(np[1]-y0)*Math.cos(p)-np[2]*Math.sin(p)-p*.18*y0;let p=0;while(p<(sp.kind==='ungulate'?.15:.34)&&hs(p)>.015)p+=.01;let r=1;while(r<1.75&&hs(p,r)>.015)r+=.02;const nn=(-1.12-na);A.graze={neck:nn,head:-1.28-(na+nn-p)-(ha-na),pitch:p,reach:r-1};}
 cache.set(sp0.id,A);return A;
}
/** What a beast does with itself, in angles (radians) and metres; legs as places of the hooves. */
export type BeastPose={y:number;z:number;pitch:number;roll:number;yaw:number;/** bend of the loins, up and sideways */flex:number;side:number;neck:number;neckSide:number;reach:number;head:number;headSide:number;earL:number;earR:number;tail:number;tailSide:number;trunk:number;
 /** four legs in the order of anatomy(): hoof x, y, z from its standing place; cannon turned from standing; hoof turned from standing */leg:Float32Array;jaw:number};
export const newBeastPose=():BeastPose=>({y:0,z:0,pitch:0,roll:0,yaw:0,flex:0,side:0,neck:0,neckSide:0,reach:0,head:0,headSide:0,earL:0,earR:0,tail:0,tailSide:0,trunk:0,leg:new Float32Array(20),jaw:0});
export function mixBeast(o:BeastPose,a:BeastPose,b:BeastPose,t:number){for(const k of Object.keys(a) as (keyof BeastPose)[])if(k!=='leg')(o[k] as number)=(a[k] as number)+((b[k] as number)-(a[k] as number))*t;for(let i=0;i<20;i++)o.leg[i]=a.leg[i]+(b.leg[i]-a.leg[i])*t;return o;}

type T=Float64Array;const G:T[]=Array.from({length:BEAST_JOINTS},()=>new Float64Array(12)),_r=new Float64Array(9);
export const beastJoints=G;
const eul=(o:Float64Array,x:number,y:number,z:number)=>{const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);o[0]=c*e+d*b*f;o[1]=a*f;o[2]=c*b*f-d*e;o[3]=d*b*e-c*f;o[4]=a*e;o[5]=d*f+c*b*e;o[6]=a*d;o[7]=-b;o[8]=a*c;};
/** Child joint turned by angles about its standing place. All bind frames are the world's, so a joint's rotation is the change from standing. */
const child=(o:T,p:T,at:V3,pa:V3,x:number,y:number,z:number,s=1,far=1)=>{eul(_r,x,y,z);for(let c=0;c<3;c++){const i=c*3,u=_r[i],v=_r[i+1],w=_r[i+2];o[i]=(p[0]*u+p[3]*v+p[6]*w)*s;o[i+1]=(p[1]*u+p[4]*v+p[7]*w)*s;o[i+2]=(p[2]*u+p[5]*v+p[8]*w)*s;}const a=(at[0]-pa[0])*far,b=(at[1]-pa[1])*far,c=(at[2]-pa[2])*far;o[9]=p[0]*a+p[3]*b+p[6]*c+p[9];o[10]=p[1]*a+p[4]*b+p[7]*c+p[10];o[11]=p[2]*a+p[5]*b+p[8]*c+p[11];};
export const beastSolved={miss:0};
/** Joints to skin matrices. `age` 0..1: young have a bigger head and longer legs for their body. */
export function solveBeast(A:Anatomy,p:BeastPose,age:number,out:Float32Array,at=0){
 const sp=A.spec,J=A.at,y=1-Math.max(0,Math.min(1,age)),headK=1+(sp.young.head-1)*y,legK=1+(sp.young.leg-1)*y*.8,up=(legK-1)*A.y0;beastSolved.miss=0;
 const root=G[B.hips];eul(root,-p.pitch-p.flex*.5,p.yaw-p.side*.5,p.roll);
 // the trunk turns about its middle
 {const m:V3=[0,A.y0,0],a=J[B.hips],dx=a[0]-m[0],dy=a[1]-m[1],dz=a[2]-m[2];root[9]=root[0]*dx+root[3]*dy+root[6]*dz;root[10]=root[1]*dx+root[4]*dy+root[7]*dz+m[1]+p.y+up;root[11]=root[2]*dx+root[5]*dy+root[8]*dz+p.z;}
 child(G[B.chest],root,J[B.chest],J[B.hips],p.flex,p.side,0);
 child(G[B.neck],G[B.chest],J[B.neck],J[B.chest],-p.neck*.55,p.neckSide*.5,0);child(G[B.neck2],G[B.neck],J[B.neck2],J[B.neck],-p.neck*.45,p.neckSide*.5,0,1,1+p.reach);child(G[B.head],G[B.neck2],J[B.head],J[B.neck2],-p.head,p.headSide,p.headSide*.3,headK,1+p.reach);
 child(G[B.earL],G[B.head],J[B.earL],J[B.head],p.earL*.8,0,p.earL*.5);child(G[B.earR],G[B.head],J[B.earR],J[B.head],p.earR*.8,0,-p.earR*.5);
 child(G[B.trunk],G[B.head],J[B.trunk],J[B.head],-p.trunk,p.tailSide*.4,0);child(G[B.trunk2],G[B.trunk],J[B.trunk2],J[B.trunk],-p.trunk*1.4,p.tailSide*.4,0);
 child(G[B.tail],root,J[B.tail],J[B.hips],p.tail,p.tailSide,0);child(G[B.tail2],G[B.tail],J[B.tail2],J[B.tail],p.tail*.5,p.tailSide*1.2,0);
 A.legs.forEach((l,i)=>{
  const o=i*5,q=p.leg,base=l.fore?G[B.chest]:root,bp=l.fore?J[B.chest]:J[B.hips],dx=l.pivot[0]-bp[0],dy=l.pivot[1]-bp[1],dz=l.pivot[2]-bp[2],sx=base[0]*dx+base[3]*dy+base[6]*dz+base[9],sy=base[1]*dx+base[4]*dy+base[7]*dz+base[10],sz=base[2]*dx+base[5]*dy+base[8]*dz+base[11];
  const [U,M,C,H]=l.len.map(v=>v*legK),hoof=l.abs[3]+q[o+4],can=l.abs[2]+q[o+3];let fx=l.foot[0]+q[o],fy=q[o+1],fz=l.foot[2]+q[o+2];
  // from the hoof up: pastern, cannon, then the two long bones reach for it
  const hz=fz-Math.sin(hoof)*H,hy=fy+Math.cos(hoof)*H,cz=hz-Math.sin(can)*C,cy=hy+Math.cos(can)*C,ex=fx+(sx-fx)*.25;
  let vz=cz-sz,vy=cy-sy,vx=ex-sx;const d0=Math.hypot(vx,vy,vz)||1e-6,max=(U+M)*.997,d=Math.min(max,Math.max(Math.abs(U-M)+.01,d0));beastSolved.miss=Math.max(beastSolved.miss,Math.abs(d-d0));vx/=d0;vy/=d0;vz/=d0;
  const u=(U*U-M*M+d*d)/(2*d),h=Math.sqrt(Math.max(0,U*U-u*u)),bend=l.fore?-1:1,pz=-vy*bend,py=vz*bend;// elbow back, stifle ahead
  const n=Math.hypot(py,pz)||1,mz=sz+vz*u+pz/n*h,my=sy+vy*u+py/n*h,mx=sx+vx*u,tz=sz+vz*d,ty=sy+vy*d,tx=sx+vx*d,dz2=tz-cz,dy2=ty-cy;
  const P:number[][]=[[sx,sy,sz],[mx,my,mz],[tx,ty,tz],[ex*.35+fx*.65,hy+dy2,hz+dz2],[fx,fy+dy2,fz+dz2]];
  for(let k=0;k<4;k++){const a=P[k],b=P[k+1],ang=Math.atan2(b[2]-a[2],a[1]-b[1]),ab=Math.atan2(b[0]-a[0],a[1]-b[1]),g=G[l.joint+k];eul(g,-(ang-l.abs[k]),0,ab*.9);for(let c=0;c<9;c++)g[c]*=1;const S=k<4?legK:1;for(let c=0;c<9;c++)g[c]*=S;g[9]=a[0];g[10]=a[1];g[11]=a[2];}
 });
 for(let j=0;j<BEAST_JOINTS;j++){const g=G[j],q=J[j],o=at+j*12;for(let r=0;r<3;r++){out[o+r*4]=g[r];out[o+r*4+1]=g[3+r];out[o+r*4+2]=g[6+r];out[o+r*4+3]=g[9+r]-(g[r]*q[0]+g[3+r]*q[1]+g[6+r]*q[2]);}}
}
