/** HUMAN SKELETON (people v3): seventeen joints, two-bone limbs solved so that hands and feet are where the work is. Pure maths: no three.js, no clock.
 *
 *  Frame: metres of a grown person 1.75 m tall. Feet at y 0, +Z ahead, +Y up; the person's LEFT is +X and the RIGHT is -X (right-handed axes).
 *  A pose is one flat Float32Array (layout `P`), always in this frame, so two poses blend by plain mixing and planted feet and gripping hands stay
 *  where they are while everything between them moves. `solve` turns a pose into the 17 skin matrices (3x4 rows, the layout the shader reads).
 *  Bind pose: standing, arms hanging straight down. Every limb is a ball joint at the top and a soft hinge at the knee or elbow. */

export const J={pelvis:0,spine:1,chest:2,head:3,armL:4,foreL:5,handL:6,armR:7,foreR:8,handR:9,thighL:10,shinL:11,footL:12,thighR:13,shinR:14,footR:15,cape:16} as const;
export const JOINTS=17,SKIN_FLOATS=JOINTS*12;
export type V3=[number,number,number];
/** Joint positions in the bind pose. */
export const BIND:readonly V3[]=[[0,.95,0],[0,1.04,-.012],[0,1.2,-.02],[0,1.475,-.018],[.186,1.405,-.02],[.186,1.125,-.02],[.186,.875,-.02],[-.186,1.405,-.02],[-.186,1.125,-.02],[-.186,.875,-.02],
 [.092,.925,0],[.092,.5,.008],[.092,.085,-.012],[-.092,.925,0],[-.092,.5,.008],[-.092,.085,-.012],[0,1.42,-.09]];
export const LEN={upper:.28,fore:.25,/** wrist to the middle of a closed fist */grip:.078,thigh:.425,shin:.415,ankle:.085,/** ankle to the ball of the foot */ball:.135,heel:.055,height:1.75} as const;

/** Offsets into a pose. */
export const P={pelvis:0,pelvisRot:3,spine:6,chest:9,head:12,footL:15,/** x y z pitch(toe up +) yaw(out +) */footR:20,kneeL:25,kneeR:26,handL:27,/** x y z of the grip, swivel of the elbow (out +) */handR:31,
 /** direction of what the fist holds (towards the thumb), and how much the hand obeys it 0..1 */axisL:35,axisR:39,/** which way a held thing faces */faceL:43,faceR:46,/** cloak and long hair: swing back, sideways */cape:49,/** extra bend of the wrist when the hand holds nothing */curl:51,/** whole body about the ground: pitch, roll (falls, lying) and lift */bodyRot:52,bodyLift:54,size:55} as const;
export type Pose=Float32Array;
export const newPose=():Pose=>rest(new Float32Array(P.size));
export function rest(o:Pose):Pose{
 o.fill(0);o[1]=.945;o[15]=.095;o[16]=.085;o[17]=-.012;o[19]=.1;o[20]=-.095;o[21]=.085;o[22]=-.012;o[24]=.1;
 o[27]=.222;o[28]=.812;o[29]=.045;o[31]=-.222;o[32]=.812;o[33]=.045;o[37]=1;o[41]=1;o[45]=1;o[48]=1;return o;
}
export function mixPose(o:Pose,a:Pose,b:Pose,t:number):Pose{for(let i=0;i<P.size;i++)o[i]=a[i]+(b[i]-a[i])*t;return o;}

/** Proportions of one person: lengths and girths as multiples of the grown body. */
export type Build={/** shoulder breadth */shoulder:number;hip:number;torso:number;arm:number;leg:number;head:number;/** girths */chest:number;waist:number;limb:number;hand:number;/** resting stoop, radians */stoop:number;/** 0 man .. 1 woman */female:number};
export const BUILD:Record<'man'|'woman'|'child'|'youth'|'oldMan'|'oldWoman',Build>={
 man:{shoulder:1,hip:1,torso:1,arm:1,leg:1,head:1.06,chest:1,waist:1,limb:1,hand:1.06,stoop:0,female:0},
 woman:{shoulder:.9,hip:1.03,torso:.985,arm:.95,leg:.98,head:1.04,chest:.93,waist:.9,limb:.9,hand:.95,stoop:0,female:1},
 child:{shoulder:.86,hip:.92,torso:.98,arm:.9,leg:.87,head:1.42,chest:.92,waist:1.02,limb:.94,hand:1.08,stoop:0,female:.15},
 youth:{shoulder:.9,hip:.93,torso:.97,arm:.98,leg:.98,head:1.16,chest:.88,waist:.88,limb:.86,hand:1.04,stoop:0,female:.3},
 oldMan:{shoulder:.95,hip:1,torso:.97,arm:1,leg:.97,head:1.07,chest:.95,waist:1.06,limb:.9,hand:1.08,stoop:.2,female:0},
 oldWoman:{shoulder:.88,hip:1.02,torso:.96,arm:.95,leg:.95,head:1.05,chest:.94,waist:1.04,limb:.88,hand:.98,stoop:.24,female:.8}};

/** A joint in space: 3x3 rotation (columns x,y,z) and position. */
type T=Float64Array;const newT=():T=>new Float64Array(12);
const G:T[]=Array.from({length:JOINTS},newT);
/** The joints of the last solved pose (scratch: read before the next solve). */
export const joints=G;
const eul=(o:T,x:number,y:number,z:number)=>{ // Ry * Rx * Rz
 const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);
 o[0]=c*e+d*b*f;o[1]=a*f;o[2]=c*b*f-d*e;o[3]=d*b*e-c*f;o[4]=a*e;o[5]=d*f+c*b*e;o[6]=a*d;o[7]=-b;o[8]=a*c;
};
const _r=newT();
const child=(o:T,p:T,ox:number,oy:number,oz:number,x:number,y:number,z:number)=>{
 eul(_r,x,y,z);for(let c=0;c<3;c++){const i=c*3,u=_r[i],v=_r[i+1],w=_r[i+2];o[i]=p[0]*u+p[3]*v+p[6]*w;o[i+1]=p[1]*u+p[4]*v+p[7]*w;o[i+2]=p[2]*u+p[5]*v+p[8]*w;}
 o[9]=p[0]*ox+p[3]*oy+p[6]*oz+p[9];o[10]=p[1]*ox+p[4]*oy+p[7]*oz+p[10];o[11]=p[2]*ox+p[5]*oy+p[8]*oz+p[11];
};
/** Columns from a down direction (the bone runs along -Y) and a rough forward. */
const frame=(o:T,dx:number,dy:number,dz:number,fx:number,fy:number,fz:number)=>{
 let yx=-dx,yy=-dy,yz=-dz,l=Math.hypot(yx,yy,yz)||1;yx/=l;yy/=l;yz/=l;
 let xx=yy*fz-yz*fy,xy=yz*fx-yx*fz,xz=yx*fy-yy*fx;l=Math.hypot(xx,xy,xz);if(l<1e-5){xx=1;xy=0;xz=0;l=1;}xx/=l;xy/=l;xz/=l;
 o[0]=xx;o[1]=xy;o[2]=xz;o[3]=yx;o[4]=yy;o[5]=yz;o[6]=xy*yz-xz*yy;o[7]=xz*yx-xx*yz;o[8]=xx*yy-xy*yx;
};
/** Middle joint of a two-bone limb from a to c, bent towards the pole. Returns the miss (metres the end falls short). Writes mid and the reached end. */
const _m=[0,0,0],_e=[0,0,0];
const twoBone=(ax:number,ay:number,az:number,cx:number,cy:number,cz:number,l1:number,l2:number,px:number,py:number,pz:number)=>{
 let dx=cx-ax,dy=cy-ay,dz=cz-az,d=Math.hypot(dx,dy,dz)||1e-6;const max=(l1+l2)*.998,min=Math.abs(l1-l2)+.02,r=Math.max(min,Math.min(max,d));dx/=d;dy/=d;dz/=d;
 const k=px*dx+py*dy+pz*dz;let qx=px-k*dx,qy=py-k*dy,qz=pz-k*dz;const q=Math.hypot(qx,qy,qz)||1e-6;qx/=q;qy/=q;qz/=q;
 const u=(l1*l1-l2*l2+r*r)/(2*r),h=Math.sqrt(Math.max(0,l1*l1-u*u));
 _m[0]=ax+dx*u+qx*h;_m[1]=ay+dy*u+qy*h;_m[2]=az+dz*u+qz*h;_e[0]=ax+dx*r;_e[1]=ay+dy*r;_e[2]=az+dz*r;return Math.abs(d-r);
};
export type Solved={/** how far each end stayed from its target, metres */missHand:number;missFoot:number;/** how far the hips were let down so that the feet reach */drop:number;/** tool frames: grip position, then columns x,y,z */toolR:Float64Array;toolL:Float64Array};
const _s:Solved={missHand:0,missFoot:0,drop:0,toolR:new Float64Array(12),toolL:new Float64Array(12)};
/** Arm of one side. `sd` +1 left, -1 right. */
function arm(p:Pose,b:Build,sd:1|-1){
 const H=sd>0?P.handL:P.handR,A=sd>0?P.axisL:P.axisR,F=sd>0?P.faceL:P.faceR,ja=sd>0?J.armL:J.armR,ch=G[J.chest],tx=p[H],ty=p[H+1],tz=p[H+2],sw=p[H+3],w=p[A+3];
 let sx=sd*.186*b.shoulder,sy=.205*b.torso,sz=0;
 // the shoulder follows the hand a little: up when it reaches up, ahead when it reaches ahead
 let ox=ch[0]*sx+ch[3]*sy+ch[6]*sz+ch[9],oy=ch[1]*sx+ch[4]*sy+ch[7]*sz+ch[10],oz=ch[2]*sx+ch[5]*sy+ch[8]*sz+ch[11];
 {const dx=tx-ox,dy=ty-oy,dz=tz-oz,d=Math.hypot(dx,dy,dz)||1,up=(dx*ch[3]+dy*ch[4]+dz*ch[5])/d,ah=(dx*ch[6]+dy*ch[7]+dz*ch[8])/d;sy+=Math.max(0,up+.25)*.045;sz+=ah*.03;sx-=sd*Math.max(0,up)*.022;
  ox=ch[0]*sx+ch[3]*sy+ch[6]*sz+ch[9];oy=ch[1]*sx+ch[4]*sy+ch[7]*sz+ch[10];oz=ch[2]*sx+ch[5]*sy+ch[8]*sz+ch[11];}
 const l1=LEN.upper*b.arm,l2=LEN.fore*b.arm,lg=LEN.grip*b.hand;
 // elbow points down, back and out: down is down even when the back is bent; the swivel turns it outwards
 const cs=Math.cos(sw),sn=Math.sin(sw),lx=sd*(.2*cs+.95*sn),ly=-.72*cs+.3*sn,lz=-.62*cs;let fx0=ch[6]+ch[3]*.4*Math.max(0,-ch[7]),fz0=ch[8]+ch[5]*.4*Math.max(0,-ch[7]);const fl=Math.hypot(fx0,fz0)||1;fx0/=fl;fz0/=fl;
 const px=ch[0]*lx+fx0*lz,py=ch[1]*lx+ly,pz=ch[2]*lx+fz0*lz;
 // the wrist: behind the grip along the forearm; two rounds are plenty
 let wx=tx,wy=ty,wz=tz,miss=0;const ax=p[A],ay=p[A+1],az=p[A+2],al=Math.hypot(ax,ay,az)||1,X=ax/al,Y=ay/al,Z=az/al;let hx=0,hy=-1,hz=0;
 for(let k=0;k<4;k++){
  miss=twoBone(ox,oy,oz,wx,wy,wz,l1,l2,px,py,pz);
  let fx=_e[0]-_m[0],fy=_e[1]-_m[1],fz=_e[2]-_m[2];const l=Math.hypot(fx,fy,fz)||1;fx/=l;fy/=l;fz/=l;
  // fingers cross the shaft at a right angle, as near to the line of the forearm as that allows
  if(w>0){const d=fx*X+fy*Y+fz*Z;let gx=fx-d*X,gy=fy-d*Y,gz=fz-d*Z;const g=Math.hypot(gx,gy,gz);if(g>.02){gx/=g;gy/=g;gz/=g;const t=w*.9*Math.min(1,g*g*1.7);fx+=(gx-fx)*t;fy+=(gy-fy)*t;fz+=(gz-fz)*t;const q=Math.hypot(fx,fy,fz)||1;fx/=q;fy/=q;fz/=q;}}
  hx=fx;hy=fy;hz=fz;if(k<3){wx=tx-hx*lg;wy=ty-hy*lg;wz=tz-hz*lg;}
 }
 const ga=G[ja],gf=G[ja+1],gh=G[ja+2];
 // the limb's own forward is away from the pole
 frame(ga,_m[0]-ox,_m[1]-oy,_m[2]-oz,-px,-py,-pz);ga[9]=ox;ga[10]=oy;ga[11]=oz;
 frame(gf,_e[0]-_m[0],_e[1]-_m[1],_e[2]-_m[2],-px,-py,-pz);gf[9]=_m[0];gf[10]=_m[1];gf[11]=_m[2];
 // hand: thumb side towards the axis; at rest the thumb is ahead and a little inwards
 let ux=gf[6],uy=gf[7],uz=gf[8];if(w>0){ux+=(X-ux)*w;uy+=(Y-uy)*w;uz+=(Z-uz)*w;}
 else{ux-=gf[0]*.35*sd;uy-=gf[1]*.35*sd;uz-=gf[2]*.35*sd;}
 frame(gh,hx,hy,hz,ux,uy,uz);gh[9]=_e[0];gh[10]=_e[1];gh[11]=_e[2];
 if(p[P.curl]&&w<.5){const c=p[P.curl]*(1-w*2);child(_t,gh,0,0,0,-c,0,0);_t[9]=gh[9];_t[10]=gh[10];_t[11]=gh[11];gh.set(_t);}
 // what the hand holds: +Y along the axis, +Z the way it faces
 const t=sd>0?_s.toolL:_s.toolR,gx=gh[9]-gh[3]*lg,gy=gh[10]-gh[4]*lg,gz=gh[11]-gh[5]*lg;frame(t,-X,-Y,-Z,p[F],p[F+1],p[F+2]);t[9]=gx;t[10]=gy;t[11]=gz;
 return Math.max(miss,Math.hypot(gx-tx,gy-ty,gz-tz));
}
const _t=newT();
/** Solve one pose into `out` (SKIN_FLOATS numbers from `at`): for each joint three rows of a 3x4 matrix that takes bind-pose points to the posed person. */
export function solve(p:Pose,b:Build,out:Float32Array,at=0):Solved{
 const pel=G[J.pelvis],hl=.092*b.hip,LL=LEN.thigh*b.leg,LS=LEN.shin*b.leg,max=(LL+LS)*.996;
 // the hips come down until both feet reach their places
 eul(pel,p[3],p[4],p[5]);let py=p[1]-(1-b.leg)*.84,drop=0;const px=p[0],pz=p[2];
 for(const sd of [1,-1]){const f=sd>0?P.footL:P.footR,hx=px+pel[0]*hl*sd-pel[3]*.025,hz=pz+pel[2]*hl*sd-pel[5]*.025,hy=pel[1]*hl*sd-pel[4]*.025,dx=p[f]-hx,dz=p[f+2]-hz,flat=dx*dx+dz*dz,reach=flat<max*max?Math.sqrt(max*max-flat):0,top=p[f+1]+reach-hy;if(py-drop>top)drop=py-top;}
 if(drop>.45)drop=.45;py-=drop;_s.drop=drop;pel[9]=px;pel[10]=py;pel[11]=pz;
 const st=b.stoop,tl=b.torso;
 child(G[J.spine],pel,0,.09*tl,-.012,p[6]+st*.35,p[7],p[8]);child(G[J.chest],G[J.spine],0,.16*tl,-.008,p[9]+st*.65,p[10],p[11]);child(G[J.head],G[J.chest],0,.275*tl,.002,p[12]-st*.75,p[13],p[14]);
 let missFoot=0;
 for(const sd of [1,-1] as const){
  const f=sd>0?P.footL:P.footR,k=p[sd>0?P.kneeL:P.kneeR],j=sd>0?J.thighL:J.thighR,hx=pel[0]*hl*sd-pel[3]*.025+px,hy=pel[1]*hl*sd-pel[4]*.025+py,hz=pel[2]*hl*sd-pel[5]*.025+pz,yaw=p[f+4]*sd;
  // the knee points the way between the hips and the toes
  const sx=Math.sin(yaw*.6+k*sd),cz=Math.cos(yaw*.6+k*sd),kx=pel[0]*sx+pel[6]*cz,ky=pel[1]*sx+pel[7]*cz,kz=pel[2]*sx+pel[8]*cz;
  missFoot=Math.max(missFoot,twoBone(hx,hy,hz,p[f],p[f+1],p[f+2],LL,LS,kx,ky,kz));
  const th=G[j],sh=G[j+1],ft=G[j+2];frame(th,_m[0]-hx,_m[1]-hy,_m[2]-hz,kx,ky,kz);th[9]=hx;th[10]=hy;th[11]=hz;frame(sh,_e[0]-_m[0],_e[1]-_m[1],_e[2]-_m[2],kx,ky,kz);sh[9]=_m[0];sh[10]=_m[1];sh[11]=_m[2];
  eul(ft,-p[f+3],yaw,0);ft[9]=_e[0];ft[10]=_e[1];ft[11]=_e[2];
 }
 _s.missFoot=missFoot;_s.missHand=Math.max(arm(p,b,1),arm(p,b,-1));
 child(G[J.cape],G[J.chest],0,.22*tl,-.07,p[P.cape]-p[9]*.75-p[6]*.8-p[3]*.8-st*.7,0,p[P.cape+1]);
 // the whole body about the ground
 const rx=p[P.bodyRot],rz=p[P.bodyRot+1],lift=p[P.bodyLift];
 if(rx||rz||lift){eul(_r,rx,0,rz);const R=Float64Array.from(_r);const turn=(g:T)=>{for(let c=0;c<4;c++){const i=c*3,u=g[i],v=g[i+1],w=g[i+2];g[i]=R[0]*u+R[3]*v+R[6]*w;g[i+1]=R[1]*u+R[4]*v+R[7]*w;g[i+2]=R[2]*u+R[5]*v+R[8]*w;}g[10]+=lift;};for(const g of G)turn(g);turn(_s.toolL);turn(_s.toolR);}
 // to skin matrices: girth across the bone, length along it
 for(let j=0;j<JOINTS;j++){
  const g=G[j],o=at+j*12;let sx=1,sy=1,sz=1;
  if(j===J.pelvis){sx=b.hip;sy=tl;sz=.5+.5*b.hip;}else if(j===J.spine){sx=b.waist;sy=tl;sz=b.waist;}else if(j===J.chest){sx=b.shoulder*.6+b.chest*.4;sy=tl;sz=b.chest;}
  else if(j===J.head)sx=sy=sz=b.head;else if(j===J.handL||j===J.handR)sx=sy=sz=b.hand;else if(j===J.armL||j===J.armR||j===J.foreL||j===J.foreR){sx=sz=b.limb;sy=b.arm;}
  else if(j===J.footL||j===J.footR){sx=sz=.4+.6*b.hand;sy=1;}else if(j===J.cape){sx=b.shoulder;sy=tl;}else{sx=sz=b.limb;sy=b.leg;}
  const B=BIND[j],a0=g[0]*sx,a1=g[1]*sx,a2=g[2]*sx,b0=g[3]*sy,b1=g[4]*sy,b2=g[5]*sy,c0=g[6]*sz,c1=g[7]*sz,c2=g[8]*sz;
  out[o]=a0;out[o+1]=b0;out[o+2]=c0;out[o+3]=g[9]-(a0*B[0]+b0*B[1]+c0*B[2]);out[o+4]=a1;out[o+5]=b1;out[o+6]=c1;out[o+7]=g[10]-(a1*B[0]+b1*B[1]+c1*B[2]);out[o+8]=a2;out[o+9]=b2;out[o+10]=c2;out[o+11]=g[11]-(a2*B[0]+b2*B[1]+c2*B[2]);
 }
 return _s;
}
