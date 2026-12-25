/** THE BLOCK PEOPLE'S JOINTS. The proportions of the shared rig (characterRig.ts) stay as they are: big head, short sturdy limbs, feet at 0 and crown near 1.19.
 *  New are elbow, knee and ankle, where the blocks were already cut. A pose made for a grown body (../human/skeleton) is carried over: feet and hips keep their
 *  places at the scale of these legs, hands keep their place before the chest at the scale of these arms. Pure maths, no three.js.
 *  Here +X is the person's left, as in the poses; the rig calls the bone on that side armR and legR. */
import {BODY_CLASSES,type BodyClass,type RigBone} from '../characterRig';
import {BUILD,J,P,SKIN_FLOATS,joints as H,solve,type Pose} from '../human/skeleton';

export const K={hips:0,chest:1,head:2,armL:3,foreL:4,armR:5,foreR:6,thighL:7,shinL:8,footL:9,thighR:10,shinR:11,footR:12} as const;
export const BLOCK_JOINTS=13,BLOCK_FLOATS=BLOCK_JOINTS*12;
/** Cloth that spans joints: a skirt goes with both legs, a cloak or long tunic hangs from the chest and below the belt with the hips. */
export const SKIRT=20,CLOAK=21;
export const SIZE={hip:.5,hipX:.083,knee:.285,ankle:.06,neck:.93,shoulderX:.24,shoulder:.86,elbow:.685,/** the forearm of the blocks leans ahead */tilt:.215,grip:.485,upper:.175,fore:.207} as const;
const LEG=(SIZE.hip-SIZE.ankle)/.856,ARM=.6;
export type V3=[number,number,number];
type T=Float64Array;const N=()=>new Float64Array(12);
/** Joints of the last solved person: columns x, y, z and place. */
export const blockJoints:T[]=Array.from({length:BLOCK_JOINTS},N);
const BIND:readonly V3[]=[[0,SIZE.hip,0],[0,SIZE.hip,0],[0,SIZE.neck,0],[SIZE.shoulderX,SIZE.shoulder,0],[SIZE.shoulderX,SIZE.elbow,0],[-SIZE.shoulderX,SIZE.shoulder,0],[-SIZE.shoulderX,SIZE.elbow,0],
 [SIZE.hipX,SIZE.hip,0],[SIZE.hipX,SIZE.knee,0],[SIZE.hipX,SIZE.ankle,0],[-SIZE.hipX,SIZE.hip,0],[-SIZE.hipX,SIZE.knee,0],[-SIZE.hipX,SIZE.ankle,0]];
/** Which joint a block of the rig hangs on. `top` and `low`: its highest and lowest point. */
export function jointOf(bone:RigBone,low:number,top:number):number{
 const mid=(low+top)/2;
 switch(bone){
  case 'head':return K.head;
  case 'hips':return low<.4?SKIRT:K.hips;
  case 'spine':return low<.44?CLOAK:K.chest;
  case 'armR':return mid<SIZE.elbow+.004?K.foreL:K.armL;case 'armL':return mid<SIZE.elbow+.004?K.foreR:K.armR;
  default:{const l=bone==='legR';return top<.125&&mid<.085?(l?K.footL:K.footR):mid<SIZE.knee?(l?K.shinL:K.shinR):l?K.thighL:K.thighR;}
 }
}
const unit=(o:T,x:number,y:number,z:number,fx:number,fy:number,fz:number)=>{ // y axis given, z near (fx fy fz)
 let l=Math.hypot(x,y,z)||1;x/=l;y/=l;z/=l;let a=y*fz-z*fy,b=z*fx-x*fz,c=x*fy-y*fx;l=Math.hypot(a,b,c);if(l<1e-6){a=1;b=0;c=0;l=1;}a/=l;b/=l;c/=l;
 o[0]=a;o[1]=b;o[2]=c;o[3]=x;o[4]=y;o[5]=z;o[6]=b*z-c*y;o[7]=c*x-a*z;o[8]=a*y-b*x;
};
const at=(g:T,x:number,y:number,z:number,o:number[])=>{o[0]=g[0]*x+g[3]*y+g[6]*z+g[9];o[1]=g[1]*x+g[4]*y+g[7]*z+g[10];o[2]=g[2]*x+g[5]*y+g[8]*z+g[11];return o;};
const _m=[0,0,0],_e=[0,0,0],_a=[0,0,0],_b=[0,0,0];
function bend(a:number[],c:number[],l1:number,l2:number,px:number,py:number,pz:number){
 let x=c[0]-a[0],y=c[1]-a[1],z=c[2]-a[2];const d=Math.hypot(x,y,z)||1e-6,r=Math.max(Math.abs(l1-l2)+.02,Math.min((l1+l2)*.999,d));x/=d;y/=d;z/=d;
 const k=px*x+py*y+pz*z;px-=k*x;py-=k*y;pz-=k*z;const q=Math.hypot(px,py,pz)||1e-6,u=(l1*l1-l2*l2+r*r)/(2*r),h=Math.sqrt(Math.max(0,l1*l1-u*u))/q;
 for(let i=0;i<3;i++){const D=i===0?x:i===1?y:z,Q=i===0?px:i===1?py:pz;_m[i]=a[i]+D*u+Q*h;_e[i]=a[i]+D*r;}return Math.abs(d-r);
}
const scratch=new Float32Array(SKIN_FLOATS);
export type BlockSolved={toolR:T;toolL:T;missFoot:number};
const out0:BlockSolved={toolR:N(),toolL:N(),missFoot:0};
/** Sideways place of a hand: hanging it is beside this broad chest, before the body it is where the pose has it, so that two hands meet on one shaft. */
const across=(x:number)=>{const a=Math.abs(x);return Math.sign(x)*(a<.08?a*.75:a<.23?.06+(a-.08)*1.27:.25+(a-.23)*.62);};
export function solveBlock(p:Pose,cls:BodyClass,out:Float32Array,o0=0,female=0):BlockSolved{
 const S=BODY_CLASSES[cls],G=blockJoints,s=solve(p,cls==='elder'?BUILD.oldMan:BUILD.man,scratch),hp=H[J.pelvis],hs=H[J.spine],hc=H[J.chest],hh=H[J.head];
 const down=(g:T,h:T)=>{g[9]=h[9]*LEG;g[10]=SIZE.ankle+(h[10]-.085)*LEG;g[11]=h[11]*LEG;};
 const hip=G[K.hips];hip.set(hp);down(hip,hp);if(hip[10]<.1)hip[10]=.1; // lying: the back is on the ground, not under it
 // one trunk for the two of the pose
 const ch=G[K.chest];unit(ch,hs[3]*.35+hc[3]*.65,hs[4]*.35+hc[4]*.65,hs[5]*.35+hc[5]*.65,hc[6],hc[7],hc[8]);ch[9]=hip[9];ch[10]=hip[10];ch[11]=hip[11];
 const hd=G[K.head];hd.set(hh);at(ch,0,SIZE.neck-SIZE.hip,0,_a);hd[9]=_a[0];hd[10]=_a[1];hd[11]=_a[2];
 let miss=0;const wide=SIZE.hipX-.092*LEG;
 for(const sd of [1,-1] as const){
  const j=sd>0?K.thighL:K.thighR,h=sd>0?J.thighL:J.thighR,hk=H[h+1],hf=H[h+2],ht=H[h];at(hip,SIZE.hipX*sd,0,0,_a);
  const f=G[j+2];f.set(hf);down(f,hf);f[9]+=hip[0]*wide*sd;f[11]+=hip[2]*wide*sd;_b[0]=f[9];_b[1]=f[10];_b[2]=f[11];
  // the knee goes where the pose's knee goes
  const mx=(ht[9]+hf[9])/2,my=(ht[10]+hf[10])/2,mz=(ht[11]+hf[11])/2;let kx=hk[9]-mx+hip[6]*.03,ky=hk[10]-my,kz=hk[11]-mz+hip[8]*.03;if(Math.hypot(kx,ky,kz)<.01){kx=hip[6];ky=hip[7];kz=hip[8];}
  miss=Math.max(miss,bend(_a,_b,SIZE.hip-SIZE.knee,SIZE.knee-SIZE.ankle,kx,ky,kz));
  const t=G[j],n=G[j+1];unit(t,_a[0]-_m[0],_a[1]-_m[1],_a[2]-_m[2],ht[6],ht[7],ht[8]);t[9]=_a[0];t[10]=_a[1];t[11]=_a[2];unit(n,_m[0]-_e[0],_m[1]-_e[1],_m[2]-_e[2],hk[6],hk[7],hk[8]);n[9]=_m[0];n[10]=_m[1];n[11]=_m[2];f[9]=_e[0];f[10]=_e[1];f[11]=_e[2];
 }
 // hands before the chest: measured from the middle between the shoulders
 const W=S.width*(1-.07*female),hand=(sd:1|-1,o:number[])=>{const t=sd>0?s.toolL:s.toolR,sx=hc[3]*.2,sy=hc[4]*.2,sz=hc[5]*.2,x=t[9]-hc[9]-sx,y=t[10]-hc[10]-sy,z=t[11]-hc[11]-sz,lx=x*hc[0]+y*hc[1]+z*hc[2],ly=x*hc[3]+y*hc[4]+z*hc[5],lz=x*hc[6]+y*hc[7]+z*hc[8];
  // the belly of the blocks is deeper than that of the pose
  const ax=Math.abs(lx),front=lz>.02&&ax<.2?.05*Math.min(1,(lz-.02)/.12)*Math.min(1,(.2-ax)/.1):0;
  return at(ch,across(lx)*W,SIZE.shoulder-SIZE.hip+ly*ARM,lz*ARM*.98+front,o);};
 const R=hand(-1,[0,0,0]),L=hand(1,[0,0,0]);
 {// both fists on one shaft: the second goes where the shaft is
  const a=s.toolR,b=s.toolL,dx=b[9]-a[9],dy=b[10]-a[10],dz=b[11]-a[11],t=dx*a[3]+dy*a[4]+dz*a[5],off=Math.hypot(dx-t*a[3],dy-t*a[4],dz-t*a[5]),w=p[P.axisR+3]*Math.max(0,1-Math.max(0,off-.035)/.04);if(w>0&&(p[P.axisL+3]<.05||Math.abs(a[3]*b[3]+a[4]*b[4]+a[5]*b[5])>.9)&&Math.abs(t)<.95&&Math.hypot(dx,dy,dz)>.03){const k=t*ARM;for(let i=0;i<3;i++)L[i]+=(R[i]+a[3+i]*k-L[i])*w;}}
 for(const sd of [1,-1] as const){
  const j=sd>0?K.armL:K.armR,h=sd>0?J.armL:J.armR,c=sd>0?L:R,ha=H[h],he=H[h+1],hw=H[h+2];at(ch,SIZE.shoulderX*sd*W,SIZE.shoulder-SIZE.hip,0,_a);
  let ex=he[9]-(ha[9]+hw[9])/2-ch[6]*.02,ey=he[10]-(ha[10]+hw[10])/2,ez=he[11]-(ha[11]+hw[11])/2-ch[8]*.02;if(Math.hypot(ex,ey,ez)<.004){ex=-ch[6];ey=-.2;ez=-ch[8];}
  bend(_a,c,SIZE.upper,SIZE.fore,ex,ey,ez);const u=G[j],f=G[j+1],T=sd>0?out0.toolL:out0.toolR,t=sd>0?s.toolL:s.toolR;
  unit(u,_a[0]-_m[0],_a[1]-_m[1],_a[2]-_m[2],-ex,-ey,-ez);u[9]=_a[0];u[10]=_a[1];u[11]=_a[2];
  // hanging, the arm turns with the chest and not with the elbow's small bend
  {const st=Math.min(1,Math.hypot(_m[0]-(_a[0]+_e[0])/2,_m[1]-(_a[1]+_e[1])/2,_m[2]-(_a[2]+_e[2])/2)/.05);if(st<1)unit(u,u[3],u[4],u[5],ch[6]+(-ex*8-ch[6])*st*.5,ch[7]+(-ey*8-ch[7])*st*.5,ch[8]+(-ez*8-ch[8])*st*.5);}
  unit(f,_m[0]-_e[0],_m[1]-_e[1],_m[2]-_e[2],u[6]+t[3]*.2,u[7]+t[4]*.2,u[8]+t[5]*.2);f[9]=_m[0];f[10]=_m[1];f[11]=_m[2];
  T.set(t);T[9]=_e[0];T[10]=_e[1];T[11]=_e[2];for(let i=9;i<12;i++)T[i]*=S.scale;
 }
 const ct=Math.cos(SIZE.tilt),st=Math.sin(SIZE.tilt);out0.missFoot=miss;
 for(let j=0;j<BLOCK_JOINTS;j++){
  const g=G[j],B=BIND[j],o=o0+j*12,arm=j>=K.armL&&j<=K.foreR,sx=(j===K.chest||arm?W:j===K.head?S.head:j===K.hips?1+.05*female:1)*S.scale,sy=(j===K.head?S.head:1)*S.scale,sz=(j===K.chest||arm?S.width:j===K.head?S.head:1)*S.scale;
  let a0=g[0]*sx,a1=g[1]*sx,a2=g[2]*sx,b0=g[3]*sy,b1=g[4]*sy,b2=g[5]*sy,c0=g[6]*sz,c1=g[7]*sz,c2=g[8]*sz;
  if(j===K.foreL||j===K.foreR){const u=[b0,b1,b2],v=[c0,c1,c2];b0=u[0]*ct+v[0]*st;b1=u[1]*ct+v[1]*st;b2=u[2]*ct+v[2]*st;c0=v[0]*ct-u[0]*st;c1=v[1]*ct-u[1]*st;c2=v[2]*ct-u[2]*st;}
  const x=g[9]*S.scale,y=g[10]*S.scale,z=g[11]*S.scale;
  out[o]=a0;out[o+1]=b0;out[o+2]=c0;out[o+3]=x-(a0*B[0]+b0*B[1]+c0*B[2]);out[o+4]=a1;out[o+5]=b1;out[o+6]=c1;out[o+7]=y-(a1*B[0]+b1*B[1]+c1*B[2]);out[o+8]=a2;out[o+9]=b2;out[o+10]=c2;out[o+11]=z-(a2*B[0]+b2*B[1]+c2*B[2]);
 }
 return out0;
}
