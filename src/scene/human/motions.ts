/** HOW PEOPLE MOVE AT WORK (people v3). Each motion is a loop of a few poses, written as places in metres before a grown person: where the feet stand, where
 *  the hands are, where the tool lies. Between them runs a smooth curve; blows stop dead where they land. Loops are baked once into tables, so a frame costs
 *  one lookup. Sources and what was measured: docs/PEOPLE_SOURCES.md. Pure data and maths. */
import {LEN,P,newPose,rest,type Pose,type V3} from './skeleton';
import type {PropId} from './props';

const D=Math.PI/180;
/** Foot flat at x,z; heel up (degrees, turns on the ball) or toes up (negative, turns on the heel); toes out; raised. */
export type Foot=readonly [x:number,z:number,heel?:number,out?:number,up?:number];
export type Key={t?:number;pel?:V3;/** hips, waist, chest, head: bend ahead, turn left, tilt left (degrees) */pr?:V3;sp?:V3;ch?:V3;hd?:V3;fl?:Foot;fr?:Foot;/** hands: left and right grip */hl?:V3;hr?:V3;
 /** what the fists hold, as directions */al?:V3;ar?:V3;faL?:V3;faR?:V3;/** elbows out, degrees */sl?:number;sr?:number;/** knees out, degrees */kl?:number;kr?:number;
 /** a shaft in both hands: right grip, direction to the working end, way the edge faces, distance of the left hand along it (minus: towards the butt) */two?:{g:V3;d:V3;f?:V3;k?:number;left?:boolean};
 /** hands hang from the shoulders instead: arm ahead, out, elbow bend (degrees) */hang?:[l:V3,r:V3];cape?:number;curl?:number;body?:[pitch:number,roll:number,lift:number];/** the blow lands here: no easing in, a dead stop */hit?:boolean};
export type PropAt={id:PropId;at?:V3;rot?:V3;/** follows a hand, the middle between both, or the tool line */on?:'L'|'R'|'LR'|'toolR'|'toolL'|'bow'|'nock';off?:V3;/** turns with the phase */spin?:number;/** seen only between these phases */show?:readonly [number,number]};
export type Motion={/** seconds for one round */period:number;base:Key;keys:Key[];/** held item: rig item id, or a prop */toolR?:string;toolL?:string;props?:PropAt[];/** when the blow lands (sound, chips) */hit?:number;/** knees or seat on the ground: the pose does not follow the slope with the feet */low?:boolean;/** does not loop */once?:boolean};

/** Chest frame of a pose (grown body, no stoop): for hands that go with the shoulders. */
const R=[0,0,0,0,0,0,0,0,0],T=[0,0,0];
const E=(x:number,y:number,z:number)=>{const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);return [c*e+d*b*f,a*f,c*b*f-d*e,d*b*e-c*f,a*e,d*f+c*b*e,a*d,-b,a*c];};
const M=(p:number[],q:number[])=>{const o=new Array<number>(9);for(let c=0;c<3;c++)for(let r=0;r<3;r++)o[c*3+r]=p[r]*q[c*3]+p[3+r]*q[c*3+1]+p[6+r]*q[c*3+2];return o;};
const at=(m:number[],t:number[],x:number,y:number,z:number)=>[m[0]*x+m[3]*y+m[6]*z+t[0],m[1]*x+m[4]*y+m[7]*z+t[1],m[2]*x+m[5]*y+m[8]*z+t[2]];
export function chestFrame(o:Pose){const a=E(o[3],o[4],o[5]),t0=[o[0],o[1],o[2]],b=M(a,E(o[6],o[7],o[8])),t1=at(a,t0,0,.09,-.012),c=M(b,E(o[9],o[10],o[11])),t2=at(b,t1,0,.16,-.008);for(let i=0;i<9;i++)R[i]=c[i];T[0]=t2[0];T[1]=t2[1];T[2]=t2[2];}
/** A point given in the frame of the chest (after chestFrame). */
export const onChest=(x:number,y:number,z:number):V3=>at(R,T,x,y,z) as V3;
const REACH=LEN.fore+LEN.grip;
/** Hand of an arm that hangs from the shoulder: ahead, out, elbow (radians), hand turned in. After chestFrame. */
export function hang(o:Pose,sd:1|-1,ahead:number,out:number,elbow:number,inw=.18){
 const x=sd*.186,cb=Math.cos(out),e1=[x+sd*Math.sin(out)*LEN.upper,.205-cb*Math.cos(ahead)*LEN.upper,cb*Math.sin(ahead)*LEN.upper],b=out-inw*Math.min(1,elbow),f=ahead+elbow,p=onChest(e1[0]+sd*Math.sin(b)*REACH,e1[1]-Math.cos(b)*Math.cos(f)*REACH,e1[2]+Math.cos(b)*Math.sin(f)*REACH),H=sd>0?P.handL:P.handR;o[H]=p[0];o[H+1]=p[1];o[H+2]=p[2];
}
export function foot(o:Pose,sd:1|-1,x:number,z:number,heel=0,out=6,up=0){
 const f=sd>0?P.footL:P.footR,h=heel*D,c=Math.cos(h),s=Math.sin(Math.abs(h));o[f]=x;
 if(heel>=0){o[f+1]=LEN.ankle*c+LEN.ball*s+up;o[f+2]=z+LEN.ball-LEN.ball*c+LEN.ankle*s;}else{o[f+1]=LEN.ankle*c+LEN.heel*s+up;o[f+2]=z-LEN.heel+LEN.heel*c-LEN.ankle*s;}
 o[f+3]=-h;o[f+4]=out*D;
}
export function keyPose(b:Key,k:Key):Pose{
 const v={...b,...k},o=rest(newPose()),set=(i:number,a?:readonly number[],m=1)=>{if(a)for(let j=0;j<a.length;j++)o[i+j]=a[j]*m;};
 set(P.pelvis,v.pel);set(P.pelvisRot,v.pr,D);set(P.spine,v.sp,D);set(P.chest,v.ch,D);set(P.head,v.hd,D);
 const l=v.fl??[.095,0],r=v.fr??[-.095,0];foot(o,1,l[0],l[1],l[2],l[3],l[4]);foot(o,-1,r[0],r[1],r[2],r[3],r[4]);o[P.kneeL]=(v.kl??0)*D;o[P.kneeR]=(v.kr??0)*D;
 chestFrame(o);const h=v.hang??[[4,7,12],[4,7,12]];hang(o,1,h[0][0]*D,h[0][1]*D,h[0][2]*D);hang(o,-1,h[1][0]*D,h[1][1]*D,h[1][2]*D);
 // a key's own hands come before what the base holds
 if(!(k.hang&&!k.hl))set(P.handL,v.hl);if(!(k.hang&&!k.hr))set(P.handR,v.hr);o[P.handL+3]=(v.sl??0)*D;o[P.handR+3]=(v.sr??0)*D;
 const ax=(i:number,a?:V3,w=1)=>{if(!a)return;const n=Math.hypot(...a)||1;o[i]=a[0]/n;o[i+1]=a[1]/n;o[i+2]=a[2]/n;o[i+3]=w;};
 ax(P.axisL,v.al);ax(P.axisR,v.ar);set(P.faceL,v.faL);set(P.faceR,v.faR);
 const w=k.two??(k.hr||k.hang?undefined:v.two);
 if(w){const n=Math.hypot(...w.d)||1,d=w.d.map(c=>c/n) as V3,q=w.k??-.3,m=w.left?P.handL:P.handR,s=w.left?P.handR:P.handL;for(let j=0;j<3;j++){o[m+j]=w.g[j];o[s+j]=w.g[j]+d[j]*q;}ax(P.axisL,d);ax(P.axisR,d);if(w.f){set(P.faceR,w.f);set(P.faceL,w.f);}}
 o[P.cape]=(v.cape??0)*D;o[P.curl]=(v.curl??0)*D;if(v.body){o[P.bodyRot]=v.body[0]*D;o[P.bodyRot+1]=v.body[1]*D;o[P.bodyLift]=v.body[2];}
 return o;
}
// ---------------------------------------------------------------- ways to be near the ground
/** Kneeling, `back` degrees from upright (0) to sitting on the heels (62). */
const kneel=(back:number,o:Key={}):Key=>{const a=back*D;return {pel:[0,.08+.425*Math.cos(a),-.1-.425*Math.sin(a)],fl:[.1,-.565,62,3,-.02],fr:[-.1,-.565,62,3,-.02],kl:4,kr:4,...o};};
/** One knee down, the other foot ahead. */
const halfKneel=(o:Key={}):Key=>({pel:[0,.5,-.06],fl:[.13,.33,0,8],fr:[-.1,-.5,60,2,-.02],...o});
const squat=(h:number,o:Key={}):Key=>({pel:[0,h,-.24+h*.18],fl:[.15,.02,0,18],fr:[-.15,.02,0,18],kl:12,kr:12,...o});
const sitGround=(o:Key={}):Key=>({pel:[0,.13,-.16],pr:[-8,0,0],fl:[-.07,.2,18,-40,0],fr:[.09,.33,14,-40,0],kl:52,kr:52,...o});
const sitStool=(o:Key={}):Key=>({pel:[0,.47,-.12],fl:[.13,.33,0,8],fr:[-.13,.3,0,8],...o});
const stride=(a:number,b:number,o:Key={}):Key=>({fl:[.12,a,0,8],fr:[-.13,b,0,22],...o});

// ---------------------------------------------------------------- the work
const X:Record<string,Motion>={};
const def=(id:string,m:Motion)=>{X[id]=m;};
// felling: weight on the back foot, the axe over the right shoulder, hips lead the shoulders, the blow lands low across the trunk
def('chop',{period:1.55,hit:.4,toolR:'axe',base:{fl:[.17,.24,0,14],fr:[-.2,-.2,0,38]},keys:[
 {t:0,pel:[-.05,.9,-.06],pr:[4,-22,0],sp:[2,-12,-3],ch:[-2,-22,-4],hd:[8,38,2],two:{g:[-.3,1.36,-.02],d:[-.25,.72,-.6],f:[.3,.6,.5],k:-.22}},
 {t:.2,pel:[-.05,.92,-.08],pr:[2,-30,0],sp:[-4,-16,-4],ch:[-8,-26,-4],hd:[10,52,2],two:{g:[-.34,1.5,-.08],d:[-.1,.45,-.9],f:[.2,.9,.4],k:-.22}},
 {t:.4,pel:[.05,.86,.1],pr:[14,14,0],sp:[12,8,2],ch:[10,12,4],hd:[-6,-22,0],two:{g:[-.03,.9,.52],d:[-.12,-.12,1],f:[.72,-.5,.1],k:-.22},hit:true},
 {t:.52,pel:[.05,.865,.09],pr:[13,13,0],sp:[11,8,2],ch:[9,11,4],hd:[-6,-20,0],two:{g:[-.04,.91,.5],d:[-.13,-.08,1],f:[.72,-.5,.1],k:-.22}},
 {t:.74,pel:[0,.885,.02],pr:[8,-4,0],sp:[6,-2,0],ch:[4,-6,0],hd:[0,6,0],two:{g:[-.2,1.05,.34],d:[-.35,.4,.75],f:[.6,-.2,.6],k:-.22}}]});
// pick into a rock face: straight up, straight down
def('quarry',{period:1.75,hit:.4,toolR:'pick',base:{fl:[.15,.2,0,12],fr:[-.17,-.18,0,28]},keys:[
 {t:0,pel:[0,.91,-.05],pr:[2,-10,0],sp:[-4,-6,0],ch:[-6,-10,0],hd:[2,16,0],two:{g:[-.14,1.5,.16],d:[-.1,.92,-.35],f:[0,.4,1],k:-.26}},
 {t:.2,pel:[0,.925,-.07],pr:[-2,-12,0],sp:[-8,-6,0],ch:[-10,-10,0],hd:[4,18,0],two:{g:[-.12,1.66,.05],d:[-.05,.55,-.83],f:[0,.9,.5],k:-.26}},
 {t:.4,pel:[.02,.83,.12],pr:[20,6,0],sp:[16,4,0],ch:[14,4,0],hd:[-20,-8,0],two:{g:[-.03,.84,.5],d:[0,-.2,1],f:[0,-1,-.2],k:-.26},hit:true},
 {t:.5,pel:[.02,.835,.11],pr:[19,6,0],sp:[15,4,0],ch:[13,4,0],hd:[-20,-8,0],two:{g:[-.03,.86,.48],d:[0,-.1,1],f:[0,-1,-.1],k:-.26}},
 {t:.75,pel:[0,.875,.02],pr:[10,-2,0],sp:[6,-2,0],ch:[4,-4,0],hd:[-6,6,0],two:{g:[-.11,1.14,.42],d:[-.08,.62,.7],f:[0,-.6,.8],k:-.26}}]});
// hoeing: the blade drops in front, bites, and is drawn back to the feet
def('till',{period:2,hit:.4,toolR:'hoe',base:{fl:[.13,.28,0,10],fr:[-.14,-.16,8,24]},keys:[
 {t:0,pel:[0,.9,-.03],pr:[8,-8,0],sp:[6,-5,0],ch:[4,-8,0],hd:[4,12,0],two:{g:[-.12,1.2,.4],d:[0,.62,.72],f:[0,-.7,.7],k:-.42}},
 {t:.2,pel:[0,.905,-.04],pr:[5,-10,0],sp:[2,-6,0],ch:[0,-10,0],hd:[8,14,0],two:{g:[-.13,1.36,.32],d:[0,.86,.4],f:[0,-.35,.9],k:-.42}},
 {t:.4,pel:[.01,.84,.09],pr:[24,2,0],sp:[16,2,0],ch:[12,2,0],hd:[-14,0,0],two:{g:[-.05,.68,.5],d:[.04,-.72,.62],f:[0,-.6,-.7],k:-.42},hit:true},
 {t:.62,pel:[0,.85,-.02],pr:[24,-4,0],sp:[16,-2,0],ch:[12,-4,0],hd:[-12,4,0],two:{g:[-.09,.72,.3],d:[.03,-.8,.52],f:[0,-.55,-.8],k:-.42}},
 {t:.8,pel:[0,.875,-.02],pr:[16,-6,0],sp:[10,-4,0],ch:[8,-6,0],hd:[-4,8,0],two:{g:[-.11,.95,.36],d:[0,-.1,1],f:[0,-1,-.1],k:-.42}}]});
// digging with a spade or a stick: step on it, lever, throw aside
def('dig',{period:2.8,hit:.3,toolR:'spade',base:{fl:[.12,.1,0,8],fr:[-.13,-.22,0,24]},keys:[
 {t:0,pel:[0,.89,.0],pr:[12,-4,0],sp:[8,-2,0],ch:[6,-4,0],hd:[8,4,0],two:{g:[-.06,.72,.4],d:[0,-.94,.3],f:[0,.3,1],k:-.4}},
 {t:.12,pel:[.02,.9,.02],pr:[10,-4,0],sp:[6,-2,0],ch:[4,-4,0],hd:[12,4,0],fl:[.05,.34,0,4,.2],two:{g:[-.06,.8,.4],d:[0,-.95,.25],f:[0,.3,1],k:-.4}},
 {t:.3,pel:[.03,.83,.08],pr:[18,-2,0],sp:[12,0,0],ch:[10,-2,0],hd:[4,4,0],fl:[.05,.34,0,4,.1],two:{g:[-.05,.55,.42],d:[0,-.96,.22],f:[0,.3,1],k:-.4},hit:true},
 {t:.46,pel:[0,.8,-.06],pr:[26,-4,0],sp:[16,0,0],ch:[10,-2,0],hd:[-6,4,0],fl:[.12,.12,0,8],two:{g:[-.07,.48,.42],d:[0,-.55,.83],f:[0,.85,.5],k:-.4}},
 {t:.62,pel:[0,.87,-.02],pr:[14,8,0],sp:[8,8,0],ch:[6,10,0],hd:[2,10,0],two:{g:[-.03,.72,.42],d:[.1,-.25,.96],f:[0,1,.2],k:-.4}},
 {t:.76,pel:[-.02,.89,0],pr:[8,26,0],sp:[4,16,0],ch:[2,18,0],hd:[6,10,0],two:{g:[.12,.92,.4],d:[.86,-.05,.5],f:[.3,.6,.8],k:-.4}},
 {t:.88,pel:[0,.89,0],pr:[10,6,0],sp:[6,4,0],ch:[4,4,0],hd:[6,0,0],two:{g:[-.02,.82,.42],d:[.3,-.75,.6],f:[0,.4,1],k:-.4}}]});
// broadcast sowing: a dip into the cloth at the hip, a wide even throw with the step
def('sow',{period:1.9,base:{fl:[.1,.16,0,8],fr:[-.12,-.18,6,16],hl:[.2,.98,.2],sl:20,pel:[0,.915,0]},props:[{id:'seedCloth',at:[.2,.98,.2],on:'L'}],keys:[
 {t:0,pr:[4,14,0],sp:[4,8,0],ch:[2,10,0],hd:[8,-8,0],hr:[.1,1.0,.26],sr:22},{t:.18,pr:[4,16,0],sp:[5,8,0],ch:[3,12,0],hd:[10,-10,0],hr:[.13,.97,.24],sr:22},
 {t:.42,pr:[2,-6,0],sp:[2,-4,0],ch:[0,-8,0],hd:[0,6,0],hr:[-.22,1.08,.52],sr:10,curl:-20},{t:.6,pr:[2,-20,0],sp:[0,-10,0],ch:[-2,-20,0],hd:[-2,16,0],hr:[-.66,1.16,.2],sr:0,curl:-45},{t:.8,pr:[3,-4,0],sp:[2,-2,0],ch:[0,-4,0],hd:[4,2,0],hr:[-.28,1.02,.34],sr:14}]});
// setting out plants and roots: down on the haunches, a hole, a plant, the soil pressed round it
def('plant',{period:3.2,low:true,base:squat(.34,{pr:[26,0,0],sp:[14,0,0],ch:[10,0,0],hd:[-10,0,0],hl:[.14,.1,.46],sl:14}),toolR:'digstick',keys:[
 {t:0,hr:[-.1,.36,.42],ar:[.1,-.95,.25],hl:[.16,.22,.38]},{t:.12,hr:[-.03,.2,.48],ar:[.05,-.98,.15],hl:[.16,.2,.4],hit:true},{t:.3,hr:[-.06,.24,.42],ar:[.05,-.85,.5],hl:[.12,.14,.44]},{t:.5,hr:[-.16,.26,.36],ar:[-.6,-.5,.5],hl:[.02,.06,.5]},{t:.7,hr:[-.12,.2,.4],ar:[-.6,-.4,.6],hl:[.05,.05,.5]},{t:.85,hr:[-.16,.3,.36],ar:[-.4,-.7,.5],hl:[.14,.16,.42]}]});
// reaping: stooped, the left hand gathers the stalks, the sickle is drawn through them towards the body, the handful is laid aside
def('reap',{period:2.3,hit:.42,toolR:'sickle',base:{fl:[.17,.26,0,12],fr:[-.16,-.14,10,22],pel:[0,.82,-.12],pr:[44,0,0],sp:[18,0,0],ch:[10,0,0],hd:[-34,0,0]},props:[{id:'handful',on:'L',show:[.2,.86]}],keys:[
 {t:0,pr:[42,-8,0],hl:[.14,.52,.48],al:[0,1,.1],hr:[-.42,.52,.42],ar:[-.2,.1,1],faR:[1,0,0]},{t:.2,pr:[45,-6,0],hl:[.06,.48,.6],al:[0,1,.1],hr:[-.4,.36,.5],ar:[-.1,.05,1],faR:[1,0,0]},
 {t:.42,pr:[46,4,0],hl:[.07,.48,.58],al:[0,1,.1],hr:[-.1,.3,.42],ar:[.45,.05,.85],faR:[.8,0,-.6],hit:true},{t:.55,pr:[42,8,0],hl:[.12,.56,.5],al:[.1,1,.2],hr:[-.14,.36,.34],ar:[.35,.15,.9],faR:[.8,0,-.6]},{t:.74,pr:[42,24,0],hd:[-28,10,0],hl:[.42,.36,.36],al:[.7,.6,.3],hr:[-.24,.48,.32],ar:[.1,.2,1],faR:[1,0,-.3]},{t:.88,pr:[40,8,0],hl:[.3,.52,.42],al:[.3,1,.1],hr:[-.34,.54,.38],ar:[-.1,.15,1],faR:[1,0,0]}]});
// picking from a bush into the basket on the arm
def('pick',{period:2.2,base:{fl:[.12,.06],fr:[-.12,-.05],pel:[0,.91,-.01],pr:[6,0,0],sp:[6,0,0],ch:[4,0,0],hd:[8,0,0],hl:[.24,1.0,.2],sl:26},props:[{id:'armBasket',on:'L'}],keys:[
 {t:0,hr:[-.12,1.0,.52],sr:18},{t:.16,hr:[-.06,1.04,.58],sr:18},{t:.28,hr:[-.09,1.0,.5],sr:20},{t:.42,hr:[.12,1.02,.3],sr:30,hd:[14,8,0],ch:[4,8,0]},{t:.56,hr:[-.1,.92,.48],sr:18},{t:.7,hr:[-.22,.82,.56],sr:12,hd:[14,-6,0]},{t:.82,hr:[-.16,.86,.48],sr:16},{t:.92,hr:[.1,1.0,.32],sr:28,ch:[4,8,0]}]});
// the flail: high behind the head, and flat on the sheaves
def('thresh',{period:1.35,hit:.42,toolR:'flail',base:{fl:[.14,.18,0,10],fr:[-.15,-.18,6,24]},props:[{id:'sheaves',at:[0,0,1.12]}],keys:[
 {t:0,pel:[0,.91,-.03],pr:[4,-6,0],sp:[0,-4,0],ch:[-2,-6,0],hd:[6,10,0],two:{g:[-.1,1.4,.3],d:[0,.92,.2],f:[0,0,1],k:-.36}},{t:.2,pel:[0,.92,-.06],pr:[0,-8,0],sp:[-6,-4,0],ch:[-6,-6,0],hd:[6,10,0],two:{g:[-.09,1.6,.18],d:[0,.7,-.7],f:[0,.7,.7],k:-.36}},
 {t:.42,pel:[0,.85,.08],pr:[20,0,0],sp:[14,0,0],ch:[10,0,0],hd:[-10,0,0],two:{g:[-.05,.78,.52],d:[0,-.35,.93],f:[0,-.9,-.35],k:-.36},hit:true},{t:.54,pel:[0,.86,.06],pr:[18,0,0],sp:[12,0,0],ch:[9,0,0],hd:[-8,0,0],two:{g:[-.05,.82,.5],d:[0,-.26,.96],f:[0,-.95,-.3],k:-.36}},{t:.78,pel:[0,.885,0],pr:[10,-2,0],sp:[6,-2,0],ch:[4,-2,0],hd:[0,4,0],two:{g:[-.08,1.1,.44],d:[0,.5,.86],f:[0,-.8,.5],k:-.36}}]});
// winnowing: the tray tossed, chaff drifts off, grain falls back
def('winnow',{period:1.5,base:{fl:[.13,.12],fr:[-.13,-.1],pel:[0,.9,0],pr:[4,0,0],sp:[4,0,0],hd:[10,0,0],al:[-.2,0,1],ar:[.2,0,1],sl:12,sr:12},props:[{id:'tray',on:'LR'}],keys:[
 {t:0,hl:[.27,.96,.34],hr:[-.27,.96,.34]},{t:.22,hl:[.27,.9,.36],hr:[-.27,.9,.36],pel:[0,.88,0]},{t:.42,hl:[.27,1.14,.42],hr:[-.27,1.14,.42],ch:[-4,0,0],hd:[2,0,0]},{t:.6,hl:[.27,1.06,.4],hr:[-.27,1.06,.4]},{t:.78,hl:[.27,.96,.35],hr:[-.27,.96,.35]}]});
// the saddle quern: on the knees, the whole back behind the handstone, long strokes down the stone and back
def('grind',{period:1.05,low:true,base:kneel(50,{al:[-1,.05,0],ar:[-1,.05,0],sl:18,sr:18}),props:[{id:'quern',at:[0,0,.52]},{id:'handstone',on:'LR'}],keys:[
 {t:0,...kneel(52),pr:[34,0,0],sp:[16,0,0],ch:[10,0,0],hd:[-22,0,0],hl:[.12,.25,.33],hr:[-.12,.25,.33]},{t:.45,...kneel(26),pr:[50,0,0],sp:[20,0,0],ch:[10,0,0],hd:[-34,0,0],hl:[.12,.205,.72],hr:[-.12,.205,.72]},{t:.55,...kneel(25),pr:[51,0,0],sp:[20,0,0],ch:[10,0,0],hd:[-34,0,0],hl:[.12,.215,.73],hr:[-.12,.215,.73]}]});
// the rotary quern: one hand turns the peg, the other feeds the eye
def('grindRotary',{period:1.45,low:true,base:kneel(40,{pr:[34,0,0],sp:[16,0,0],ch:[8,0,0],hd:[-10,0,0],ar:[0,1,0],sl:14}),props:[{id:'quernLower',at:[0,0,.44]},{id:'quernUpper',at:[0,.13,.44],spin:-1}],keys:[0,1,2,3,4,5,6,7].map(i=>{const a=i/8*Math.PI*2;return {t:i/8,hr:[.13*Math.sin(-a),.33,.44+.13*Math.cos(a)] as V3,ch:[8+4*Math.cos(a),5*Math.sin(-a),0] as V3,hl:(i<4?[.1,.36,.42]:[.3,.24+.02*(i%2),.3]) as V3};})});
// pounding in a mortar, both hands on the pestle
def('pound',{period:1.1,hit:.45,base:{fl:[.15,.02,0,12],fr:[-.15,-.02,0,12],pel:[0,.9,-.03],al:[0,1,0],ar:[0,1,0],sl:14,sr:14},props:[{id:'mortar',at:[0,0,.42]},{id:'pestle',on:'LR',off:[0,-.05,0]}],keys:[
 {t:0,pr:[4,0,0],sp:[2,0,0],hd:[14,0,0],hl:[.02,1.08,.4],hr:[-.02,1.24,.4]},{t:.22,pel:[0,.92,-.03],pr:[0,0,0],sp:[-2,0,0],hd:[16,0,0],hl:[.02,1.2,.4],hr:[-.02,1.36,.4]},{t:.45,pel:[0,.86,-.03],pr:[14,0,0],sp:[10,0,0],ch:[6,0,0],hd:[8,0,0],hl:[.02,.86,.42],hr:[-.02,1.02,.42],hit:true},{t:.55,pel:[0,.865,-.03],pr:[13,0,0],sp:[9,0,0],ch:[6,0,0],hd:[8,0,0],hl:[.02,.88,.42],hr:[-.02,1.04,.42]}]});
// scraping a hide on a slanting beam: push away with the weight, draw back
def('scrape',{period:1.4,base:{fl:[.13,.22,0,8],fr:[-.14,-.24,12,18],al:[-1,0,0],ar:[-1,0,0],sl:16,sr:16},props:[{id:'beam',at:[0,0,0]},{id:'twoHandScraper',on:'LR'}],keys:[
 {t:0,pel:[0,.88,-.06],pr:[20,0,0],sp:[12,0,0],ch:[8,0,0],hd:[-2,0,0],hl:[.17,.98,.42],hr:[-.17,.98,.42]},{t:.5,pel:[0,.84,.08],pr:[34,0,0],sp:[16,0,0],ch:[10,0,0],hd:[-16,0,0],hl:[.17,.72,.72],hr:[-.17,.72,.72]},{t:.62,pel:[0,.845,.07],pr:[33,0,0],sp:[16,0,0],ch:[10,0,0],hd:[-16,0,0],hl:[.17,.78,.72],hr:[-.17,.78,.72]}]});
def('wash',{period:1.2,low:true,base:kneel(40,{pr:[36,0,0],sp:[16,0,0],ch:[10,0,0],hd:[-10,0,0],sl:10,sr:10}),props:[{id:'tub',at:[0,0,.5]}],keys:[{t:0,hl:[.1,.3,.42],hr:[-.1,.3,.56]},{t:.25,hl:[.1,.34,.5],hr:[-.1,.34,.5],ch:[10,4,0]},{t:.5,hl:[.1,.3,.56],hr:[-.1,.3,.42]},{t:.75,hl:[.1,.34,.5],hr:[-.1,.34,.5],ch:[10,-4,0]}]});
// spinning with a distaff under the arm: the thread drawn down with the turning spindle
def('spin',{period:3.4,base:{fl:[.1,.05],fr:[-.11,-.05],pel:[.02,.935,0],pr:[0,4,2],hd:[12,6,0],hl:[.27,1.14,.2],sl:24,al:[.3,1,.12]},toolL:'distaff',props:[{id:'spindle',on:'R',off:[0,-.36,0],spin:9}],keys:[{t:0,hr:[.06,1.24,.3],sr:26},{t:.6,hr:[-.1,.98,.34],sr:12,hd:[20,-4,0]},{t:.72,hr:[-.1,.97,.34],sr:12,hd:[20,-4,0]},{t:.88,hr:[-.02,1.12,.32],sr:20,hd:[14,2,0]}]});
// the upright loom: the shuttle passed from hand to hand, the weft beaten up
def('weave',{period:2.6,base:{fl:[.12,.04],fr:[-.12,-.02],pel:[0,.93,0],hd:[4,0,0],sl:16,sr:16},props:[{id:'loom',at:[0,0,.52]},{id:'shuttle',on:'R',show:[0,.38]},{id:'shuttle',on:'L',show:[.38,.8]}],keys:[
 {t:0,hr:[-.3,1.14,.42],hl:[.26,1.2,.4],ch:[4,-8,0],hd:[4,-10,0]},{t:.3,hr:[-.02,1.14,.44],hl:[.12,1.14,.44],ch:[4,0,0]},{t:.42,hr:[-.12,1.16,.42],hl:[.06,1.14,.44],ch:[4,2,0]},{t:.62,hr:[-.2,1.24,.4],hl:[.32,1.14,.42],ch:[4,10,0],hd:[4,12,0]},{t:.76,hr:[-.1,1.34,.4],hl:[.16,1.34,.4],hd:[-4,0,0]},{t:.86,hr:[-.1,1.22,.44],hl:[.16,1.22,.44],hit:true}]});
def('sew',{period:1.9,low:true,base:sitGround({sp:[16,0,0],ch:[14,0,0],hd:[20,0,0],hl:[.09,.36,.26],sl:20}),props:[{id:'lapCloth',at:[.0,.2,.2]}],keys:[{t:0,hr:[-.02,.36,.28],sr:18},{t:.2,hr:[.0,.34,.28],sr:18},{t:.5,hr:[-.28,.6,.26],sr:26,hd:[14,-6,0]},{t:.62,hr:[-.29,.62,.26],sr:26},{t:.85,hr:[-.1,.42,.3],sr:20}]});
def('basketry',{period:2,low:true,base:sitGround({sp:[14,0,0],ch:[12,0,0],hd:[18,0,0]}),props:[{id:'basketWork',at:[0,.1,.26]}],keys:[{t:0,hl:[.16,.38,.26],hr:[-.1,.42,.34]},{t:.25,hl:[.15,.38,.28],hr:[.02,.4,.4]},{t:.5,hl:[.17,.4,.22],hr:[.08,.46,.32]},{t:.75,hl:[.16,.38,.26],hr:[-.14,.48,.26]}]});
// kneading: heels of the hands press and fold
def('knead',{period:1.25,low:true,base:kneel(36,{sl:14,sr:14}),props:[{id:'board',at:[0,0,.5]},{id:'dough',at:[0,.12,.5]}],keys:[{t:0,...kneel(42),pr:[30,0,0],sp:[14,0,0],ch:[8,0,0],hd:[-6,0,0],hl:[.08,.32,.4],hr:[-.08,.32,.4]},{t:.42,...kneel(24),pr:[42,0,0],sp:[18,0,0],ch:[10,0,0],hd:[-14,0,0],hl:[.08,.2,.56],hr:[-.08,.2,.56]},{t:.7,...kneel(34),pr:[36,0,0],sp:[16,0,0],ch:[8,0,0],hd:[-10,0,0],hl:[.12,.28,.5],hr:[-.12,.28,.5]}]});
// flint: seated, the core on the thigh, a glancing blow
def('knap',{period:1.15,hit:.45,low:true,base:sitStool({pel:[0,.34,-.12],pr:[8,0,0],sp:[14,0,0],ch:[10,0,0],hd:[18,4,0],hl:[.1,.54,.3],al:[.3,.2,1],sl:16}),props:[{id:'stoneSeat',at:[0,0,-.14]},{id:'core',on:'L'},{id:'hammerstone',on:'R'}],keys:[{t:0,hr:[-.2,.72,.3],sr:24},{t:.24,hr:[-.26,.84,.26],sr:28},{t:.45,hr:[.0,.57,.33],sr:18,hit:true},{t:.55,hr:[-.03,.54,.34],sr:18}]});
// the smith: hot iron held on the anvil, the hammer from the shoulder
def('smith',{period:1.05,hit:.42,toolR:'hammer',base:{fl:[.14,.16,0,10],fr:[-.15,-.16,0,26],pel:[0,.9,0],hl:[.2,.93,.36],al:[-.36,-.16,.9],sl:10},props:[{id:'anvil',at:[0,.07,.7]},{id:'hotBar',on:'L'}],keys:[
 {t:0,pr:[6,-6,0],sp:[4,-4,0],ch:[0,-10,0],hd:[14,14,0],hr:[-.3,1.32,.24],ar:[-.1,.85,.4],faR:[0,-.4,1]},{t:.2,pr:[2,-10,0],sp:[0,-6,0],ch:[-4,-16,0],hd:[14,20,0],hr:[-.32,1.56,.12],ar:[-.1,.7,-.6],faR:[0,.6,.8]},{t:.42,pr:[14,2,0],sp:[10,0,0],ch:[8,2,0],hd:[8,0,0],hr:[-.14,.93,.36],ar:[.3,-.08,.95],faR:[0,-1,0],hit:true},{t:.52,pr:[13,1,0],sp:[9,0,0],ch:[7,1,0],hd:[8,0,0],hr:[-.15,1.0,.35],ar:[.25,.25,.93],faR:[0,-1,.3]}]});
// building: pegs and beams at breast height, the mallet; then a hand laid on to feel the joint
def('build',{period:1.25,hit:.42,toolR:'mallet',base:{fl:[.14,.14,0,10],fr:[-.15,-.16,0,24],pel:[0,.91,0],hl:[.13,1.16,.52],sl:14},keys:[
 {t:0,pr:[2,-6,0],sp:[2,-4,0],ch:[0,-8,0],hd:[2,10,0],hr:[-.3,1.36,.24],ar:[-.1,.9,.3],faR:[0,-.3,1]},{t:.2,pr:[0,-10,0],sp:[-2,-6,0],ch:[-4,-14,0],hd:[2,18,0],hr:[-.34,1.48,.1],ar:[-.1,.75,-.6],faR:[0,.6,.8]},{t:.42,pr:[8,2,0],sp:[6,2,0],ch:[4,2,0],hd:[-2,0,0],hr:[-.1,1.14,.46],ar:[.1,.5,.86],faR:[0,-.86,.5],hit:true},{t:.52,pr:[7,1,0],sp:[5,1,0],ch:[3,1,0],hd:[-2,0,0],hr:[-.12,1.18,.42],ar:[.05,.6,.8],faR:[0,-.8,.6]}]});
// low work: driving stakes, laying stones, one knee down
def('buildLow',{period:1.35,hit:.42,low:true,toolR:'mallet',base:halfKneel({hl:[.1,.34,.5],sl:12,pr:[14,0,0],sp:[12,0,0],ch:[8,0,0],hd:[-4,0,0]}),keys:[{t:0,hr:[-.3,.86,.3],ar:[-.1,.9,.3],faR:[0,-.3,1],ch:[2,-8,0]},{t:.2,hr:[-.34,1.0,.16],ar:[-.1,.75,-.6],faR:[0,.6,.8],ch:[0,-14,0]},{t:.42,hr:[-.1,.46,.46],ar:[.2,.1,.95],faR:[0,-1,.1],ch:[12,2,0],hit:true},{t:.52,hr:[-.12,.52,.43],ar:[.15,.25,.9],faR:[0,-1,.2],ch:[10,1,0]}]});
// lifting a block or a beam into place and setting it down
def('buildLift',{period:3.4,base:{fl:[.17,.12,0,12],fr:[-.17,-.06,0,14],al:[0,0,1],ar:[0,0,1]},props:[{id:'block',on:'LR',show:[.14,.62]}],keys:[
 {t:0,pel:[0,.62,-.2],pr:[48,0,0],sp:[14,0,0],ch:[6,0,0],hd:[-26,0,0],hl:[.17,.2,.42],hr:[-.17,.2,.42]},{t:.14,pel:[0,.62,-.2],pr:[48,0,0],sp:[14,0,0],ch:[6,0,0],hd:[-26,0,0],hl:[.16,.2,.42],hr:[-.16,.2,.42]},{t:.34,pel:[0,.88,-.05],pr:[2,0,0],sp:[-4,0,0],ch:[-2,0,0],hd:[2,0,0],hl:[.16,.95,.32],hr:[-.16,.95,.32]},{t:.52,pel:[0,.915,.05],pr:[4,0,0],sp:[0,0,0],hd:[2,0,0],hl:[.16,1.12,.56],hr:[-.16,1.12,.56]},{t:.62,pel:[0,.91,.06],pr:[6,0,0],sp:[2,0,0],hd:[4,0,0],hl:[.17,1.08,.58],hr:[-.17,1.08,.58]},{t:.78,pel:[0,.925,0],pr:[2,0,0],hl:[.2,1.0,.4],hr:[-.2,1.0,.4]}]});
def('stir',{period:1.9,base:{fl:[.13,.08],fr:[-.13,-.06],pel:[0,.92,-.02],pr:[8,0,0],sp:[6,0,0],ch:[4,0,0],hd:[14,0,0],hl:[.22,.94,.24],ar:[0,1,-.1],sl:10},props:[{id:'pot',at:[0,0,.6]}],toolR:'paddle',keys:[0,1,2,3,4,5,6,7].map(i=>{const a=i/8*Math.PI*2;return {t:i/8,hr:[-.06+.09*Math.sin(a),1.02,.52+.08*Math.cos(a)] as V3,ar:[-.25*Math.sin(a),-1,.12-.25*Math.cos(a)] as V3,ch:[4+3*Math.cos(a),4*Math.sin(a),0] as V3};})});
// at the fire on the haunches: feed it, poke it, look at it
def('tend',{period:5.2,low:true,base:squat(.33,{pr:[18,0,0],sp:[10,0,0],ch:[6,0,0],hd:[-4,0,0],hl:[.2,.5,.2],sl:16}),toolR:'stick',keys:[{t:0,hr:[-.18,.42,.4],ar:[.15,-.3,.95]},{t:.16,hr:[-.1,.36,.5],ar:[.1,-.25,.96]},{t:.3,hr:[-.16,.38,.44],ar:[.3,-.2,.93]},{t:.44,hr:[-.1,.36,.5],ar:[-.05,-.3,.95]},{t:.6,hr:[-.2,.5,.34],ar:[.1,.1,1],hd:[-10,8,0]},{t:.82,hr:[-.2,.5,.33],ar:[.1,.1,1],hd:[-10,-8,0],hl:[.16,.56,.36]}]});
def('warm',{period:6,low:true,base:squat(.32,{pr:[12,0,0],sp:[8,0,0],ch:[6,0,0],hd:[2,0,0],curl:-50}),keys:[{t:0,hl:[.12,.56,.46],hr:[-.12,.56,.46]},{t:.3,hl:[.12,.58,.48],hr:[-.12,.58,.48]},{t:.45,hl:[.03,.56,.36],hr:[-.03,.56,.36]},{t:.55,hl:[.02,.54,.36],hr:[-.02,.58,.36]},{t:.65,hl:[.02,.58,.36],hr:[-.02,.54,.36]},{t:.8,hl:[.12,.56,.46],hr:[-.12,.56,.46],hd:[-4,16,0]}]});
def('bake',{period:3.4,base:{fl:[.13,.16,0,8],fr:[-.13,-.18,6,18]},toolR:'peel',keys:[{t:0,pel:[0,.91,-.04],pr:[8,0,0],sp:[6,0,0],hd:[6,0,0],two:{g:[-.1,1.0,.3],d:[0,-.05,1],f:[0,1,0],k:-.36}},{t:.36,pel:[0,.86,.1],pr:[22,0,0],sp:[12,0,0],ch:[6,0,0],hd:[-10,0,0],two:{g:[-.06,.86,.62],d:[0,-.08,1],f:[0,1,0],k:-.36}},{t:.5,pel:[0,.86,.1],pr:[22,0,0],sp:[12,0,0],ch:[6,0,0],hd:[-10,0,0],two:{g:[-.06,.9,.6],d:[0,-.14,1],f:[0,1,0],k:-.36}},{t:.75,pel:[0,.91,-.04],pr:[6,-12,0],sp:[4,-6,0],hd:[8,-6,0],two:{g:[-.16,1.02,.26],d:[-.2,0,1],f:[0,1,0],k:-.36}}]});
def('hang',{period:3,base:{fl:[.12,.06],fr:[-.12,-.05]},props:[{id:'hanging',on:'LR',show:[.12,.62]}],keys:[{t:0,pel:[0,.8,-.1],pr:[34,8,0],sp:[14,4,0],ch:[8,4,0],hd:[-14,0,0],hl:[.22,.5,.4],hr:[-.02,.5,.42]},{t:.14,pel:[0,.8,-.1],pr:[34,8,0],sp:[14,4,0],ch:[8,4,0],hd:[-14,0,0],hl:[.2,.5,.4],hr:[-.04,.5,.42]},{t:.4,pel:[0,.955,.03],pr:[0,0,0],sp:[-6,0,0],ch:[-6,0,0],hd:[-18,0,0],hl:[.16,1.72,.4],hr:[-.16,1.72,.4],fl:[.12,.06,22],fr:[-.12,-.05,22]},{t:.62,pel:[0,.955,.03],pr:[0,0,0],sp:[-6,0,0],ch:[-6,0,0],hd:[-18,0,0],hl:[.17,1.68,.42],hr:[-.17,1.68,.42],fl:[.12,.06,18],fr:[-.12,-.05,18]},{t:.78,pel:[0,.93,0],pr:[4,4,0],hl:[.22,1.1,.36],hr:[-.16,1.1,.36]}]});
def('shear',{period:1.5,low:true,base:halfKneel({pr:[26,0,0],sp:[14,0,0],ch:[8,0,0],hd:[-2,0,0],hl:[.18,.5,.44],sl:12}),props:[{id:'shears',on:'R'}],keys:[{t:0,hr:[-.16,.54,.36],ar:[.4,-.2,.9]},{t:.5,hr:[.0,.48,.52],ar:[.5,-.2,.85]},{t:.7,hr:[-.02,.56,.48],ar:[.5,0,.85]}]});
def('milk',{period:.95,low:true,base:sitStool({pel:[0,.33,-.12],pr:[16,0,0],sp:[16,0,0],ch:[10,0,0],hd:[8,20,0],sl:10,sr:10}),props:[{id:'stoneSeat',at:[0,0,-.14]},{id:'pail',at:[0,0,.42]}],keys:[{t:0,hl:[.06,.62,.44],hr:[-.06,.54,.44]},{t:.5,hl:[.06,.54,.44],hr:[-.06,.62,.44]}]});
// the well: hand over hand on the rope, then the bucket set down
def('drawWater',{period:2,base:{fl:[.16,.1,0,12],fr:[-.16,-.08,0,14],pel:[0,.89,-.04],al:[0,1,0],ar:[0,1,0]},props:[{id:'rope',on:'R',off:[0,0,0]}],keys:[{t:0,pr:[14,6,0],sp:[8,4,0],hd:[10,0,0],hl:[.03,1.34,.4],hr:[-.05,.82,.38]},{t:.25,pr:[12,0,0],sp:[6,0,0],hd:[8,0,0],hl:[.03,1.1,.4],hr:[-.05,1.1,.36]},{t:.5,pr:[14,-6,0],sp:[8,-4,0],hd:[10,0,0],hl:[.03,.82,.38],hr:[-.05,1.34,.4]},{t:.75,pr:[12,0,0],sp:[6,0,0],hd:[8,0,0],hl:[.03,1.1,.36],hr:[-.05,1.1,.4]}]});
def('fish',{period:7,base:{fl:[.14,.14,0,10],fr:[-.14,-.12,0,20],pel:[0,.92,0],hd:[8,0,0]},toolR:'rod',keys:[{t:0,pr:[2,-4,0],hr:[-.14,1.04,.34],ar:[.05,.45,.9],hl:[.02,.98,.2]},{t:.5,pr:[3,-3,0],hr:[-.14,1.05,.35],ar:[.02,.42,.9],hl:[.02,.99,.21]},{t:.68,pr:[3,-3,0],hr:[-.14,1.05,.35],ar:[.02,.42,.9],hl:[.02,.99,.21]},{t:.74,pr:[-6,-10,0],sp:[-6,-4,0],hr:[-.2,1.34,.2],ar:[-.05,.95,-.1],hl:[-.02,1.18,.14],hd:[0,6,0]},{t:.8,pr:[-4,-10,0],sp:[-6,-4,0],hr:[-.24,1.42,.1],ar:[-.05,.8,-.6],hl:[-.02,1.24,.1]},{t:.87,pr:[8,0,0],sp:[6,0,0],hr:[-.12,1.12,.46],ar:[.05,.3,.95],hl:[.02,1.02,.3]}]});
def('row',{period:2.2,low:true,base:{pel:[0,.3,-.1],fl:[.12,.42,-30,4,.05],fr:[-.12,.42,-30,4,.05],al:[-1,0,0],ar:[1,0,0]},keys:[{t:0,pr:[26,0,0],sp:[16,0,0],ch:[10,0,0],hd:[-24,0,0],hl:[.2,.62,.62],hr:[-.2,.62,.62]},{t:.12,pr:[26,0,0],sp:[16,0,0],ch:[10,0,0],hd:[-24,0,0],hl:[.2,.7,.62],hr:[-.2,.7,.62]},{t:.5,pr:[-16,0,0],sp:[-4,0,0],hd:[8,0,0],hl:[.14,.72,.2],hr:[-.14,.72,.2]},{t:.62,pr:[-17,0,0],sp:[-4,0,0],hd:[8,0,0],hl:[.14,.62,.2],hr:[-.14,.62,.2]}]});
def('paddle',{period:1.7,low:true,base:kneel(38,{al:[-.1,-1,.1],ar:[-.1,-1,.1]}),keys:[{t:0,pr:[20,-10,0],sp:[10,-6,0],ch:[6,-10,0],hd:[-14,12,0],hr:[-.2,1.0,.34],hl:[-.24,.5,.42]},{t:.45,pr:[2,8,0],sp:[0,6,0],hd:[2,-8,0],hr:[-.2,1.0,.2],hl:[-.24,.5,.2]},{t:.65,pr:[4,8,0],sp:[2,6,0],hd:[0,-8,0],hr:[-.16,1.1,.2],hl:[-.22,.62,.24]}]});
// ---------------------------------------------------------------- fighting
// the bow: side on, the string drawn to the jaw, a breath, let go, a hand back for the next arrow
def('shoot',{period:2,base:{fl:[.06,.3,0,58],fr:[-.08,-.24,0,72],pel:[0,.93,.02],pr:[0,-62,0],sp:[0,-6,0],ch:[-2,-8,0],hd:[0,70,0],hl:[.02,1.42,.66],al:[0,1,0],faL:[0,0,1],sl:-10},props:[{id:'warbow',on:'bow'},{id:'arrow',on:'nock',show:[.12,.635]}],keys:[
 {t:0,hr:[-.06,1.36,.42],sr:60},{t:.3,hr:[-.08,1.42,.12],sr:74},{t:.55,hr:[-.1,1.46,-.03],sr:80,ch:[-4,-10,0]},{t:.61,hr:[-.1,1.46,-.03],sr:80,ch:[-4,-10,0]},{t:.66,hr:[-.16,1.46,-.14],sr:70,ch:[-2,-14,0]},{t:.82,hl:[.03,1.32,.62],hr:[-.22,1.5,-.12],sr:50,hd:[6,64,0]},{t:.93,hl:[.03,1.34,.62],hr:[-.1,1.3,.3],sr:50,hd:[10,62,0]}]});
def('sling',{period:1.6,hit:.7,base:{fl:[.12,.26,0,30],fr:[-.14,-.2,8,44],pel:[0,.92,0],hl:[.16,1.2,.42]},toolR:'sling',keys:[{t:0,pr:[0,-26,0],ch:[-4,-18,0],hd:[0,40,0],hr:[-.36,1.6,-.1],ar:[-.5,.6,-.6]},{t:.2,pr:[0,-24,0],ch:[-4,-16,0],hd:[0,38,0],hr:[-.3,1.72,.04],ar:[0,.5,.9]},{t:.4,pr:[0,-26,0],ch:[-4,-18,0],hd:[0,40,0],hr:[-.36,1.62,-.12],ar:[-.5,.6,-.6]},{t:.55,pr:[0,-20,0],ch:[-6,-20,0],hd:[0,36,0],hr:[-.34,1.7,-.08],ar:[-.2,.7,-.7]},{t:.7,pr:[12,14,0],sp:[8,8,0],ch:[6,14,0],hd:[-10,-20,0],hr:[-.1,1.5,.6],ar:[.1,.2,1],pel:[0,.88,.1],hit:true},{t:.84,pr:[10,16,0],sp:[6,8,0],ch:[4,12,0],hd:[-8,-20,0],hr:[.1,1.1,.5],ar:[.3,-.6,.8],pel:[0,.89,.06]}]});
// the gun: a kick, then the long loading from the front, and up to the cheek again; quick guns stay up and only the bolt hand works
const aimed:Partial<Key>={pr:[2,-50,0],sp:[2,-4,0],ch:[2,-6,0],hd:[6,58,0],two:{g:[-.1,1.36,.2],d:[.02,.0,1],f:[0,1,0],k:.44}};
const shooter:Key={fl:[.08,.28,0,40],fr:[-.1,-.22,0,64],pel:[0,.92,.02]};
def('fireLong',{period:5,hit:.5,toolR:'musket',base:shooter,keys:[{t:0,pr:[10,-34,0],hd:[28,34,0],two:{g:[-.12,.88,.26],d:[.1,1,.12],f:[0,0,1],k:.2}},{t:.08,pr:[3,-34,0],hd:[20,34,0],two:{g:[-.12,.92,.26],d:[.1,1,.12],f:[0,0,1],k:.56}},{t:.16,pr:[10,-34,0],hd:[28,34,0],two:{g:[-.12,.88,.26],d:[.1,1,.12],f:[0,0,1],k:.22}},{t:.24,pr:[3,-34,0],hd:[20,34,0],two:{g:[-.12,.92,.26],d:[.1,1,.12],f:[0,0,1],k:.5}},{t:.34,pr:[2,-42,0],hd:[10,46,0],two:{g:[-.12,1.1,.22],d:[.06,.5,.8],f:[0,1,0],k:.42}},{t:.42,...aimed},{t:.5,...aimed,hit:true},{t:.525,...aimed,pel:[0,.92,-.03],ch:[-6,-8,0],two:{g:[-.1,1.4,.12],d:[.02,.16,1],f:[0,1,0],k:.44}},{t:.6,...aimed,two:{g:[-.1,1.3,.2],d:[.04,.3,1],f:[0,1,0],k:.44}},{t:.7,pr:[4,-34,0],hd:[24,34,0],two:{g:[-.12,.9,.26],d:[.1,1,.12],f:[0,0,1],k:.44}},{t:.82,pr:[8,-34,0],hd:[26,34,0],two:{g:[-.12,.88,.26],d:[.1,1,.12],f:[0,0,1],k:.26}},{t:.92,pr:[4,-34,0],hd:[22,34,0],two:{g:[-.12,.9,.26],d:[.1,1,.12],f:[0,0,1],k:.48}}]});
def('fireQuick',{period:1.5,hit:.5,toolR:'rifle',base:shooter,keys:[{t:0,...aimed,two:{g:[-.12,1.34,.16],d:[.03,.05,1],f:[0,1,0],k:.42}},{t:.4,...aimed},{t:.5,...aimed,hit:true},{t:.56,...aimed,ch:[-3,-8,0],two:{g:[-.1,1.38,.15],d:[.02,.08,1],f:[0,1,0],k:.44}},{t:.75,...aimed,two:{g:[-.13,1.34,.1],d:[.04,.06,1],f:[0,1,0],k:.4}}]});
// down on a knee: the same work of the hands, lower; the other foot stands ahead
const onKnee=(id:string,drop:number)=>{const m=X[id],low=(v?:V3):V3|undefined=>v&&[v[0],v[1]-drop,v[2]],k=(q:Key):Key=>{const {fl:_l,fr:_r,...o}=q;void _l;void _r;return{...o,...(q.pel?{pel:[q.pel[0],q.pel[1]-drop,q.pel[2]-.04] as V3}:{}),...(q.hl?{hl:low(q.hl)}:{}),...(q.hr?{hr:low(q.hr)}:{}),...(q.two?{two:{...q.two,g:low(q.two.g)!}}:{})};};
 def(id+'Kneel',{...m,low:true,base:{...k(m.base),fl:[.14,.34,0,10],fr:[-.12,-.46,60,8,-.02]},keys:m.keys.map(k)});};
onKnee('fireLong',.42);onKnee('fireQuick',.42);onKnee('shoot',.42);
// flat on the chest, the elbows under, the gun before the face; the middle of the body lies where the person is
const Y=-.72,lying:Key={body:[88,0,.17],pel:[0,.93+Y,0],sp:[-10,0,0],ch:[-12,0,0],hd:[-46,-6,0],fl:[.2,0,58,26,Y],fr:[-.2,0,58,30,Y]},flat=(y:number,z:number,tip=0):Partial<Key>=>({two:{g:[-.1,y+Y,z],d:[.02,1,tip],f:[0,0,-1],k:.4},sl:26,sr:34});
def('fireProne',{period:1.5,hit:.5,low:true,toolR:'rifle',base:lying,keys:[{t:0,...flat(1.52,.02)},{t:.4,...flat(1.52,.01)},{t:.5,...flat(1.52,.01),hit:true},{t:.56,...flat(1.47,-.01,-.06)},{t:.75,...flat(1.5,.03)}]});
// a knee and a shield; a knee and whatever is in the hand
def('crouchLow',{period:4,low:true,base:halfKneel({pr:[12,0,0],sp:[8,0,0],ch:[4,0,0],hd:[-16,0,0],hr:[-.26,.72,.3],ar:[0,1,.15],hl:[.2,.9,.34],al:[0,1,0]}),keys:[{t:0},{t:.5,ch:[2,0,0]}]});
// the high volley: the whole upper body leans back and the bow with it
def('shootHigh',{...X.shoot,base:{...X.shoot.base,sp:[0,-6,16],ch:[-2,-8,22],hd:[-14,64,14],hl:[.0,1.82,.42],al:[0,.62,-.78],faL:[0,.78,.62]},keys:[{t:0,hr:[-.08,1.56,.2],sr:60},{t:.3,hr:[-.1,1.42,.04],sr:74},{t:.55,hr:[-.1,1.36,-.08],sr:80},{t:.61,hr:[-.1,1.36,-.08],sr:80},{t:.66,hr:[-.16,1.32,-.18],sr:70},{t:.82,hl:[.03,1.62,.5],hr:[-.22,1.42,-.14],sr:50},{t:.93,hl:[.03,1.6,.5],hr:[-.1,1.3,.28],sr:50}]});
// a pistol: one arm out straight, the other hangs free
const onePistol:Partial<Key>={pr:[2,-38,0],sp:[2,-4,0],ch:[2,-8,0],hd:[2,46,0],hr:[-.12,1.42,.56],ar:[.02,.02,1],faR:[0,1,0],hl:[.28,.92,.02],al:[0,-.6,.8]};
def('firePistol',{period:1.3,hit:.4,toolR:'rifle',base:shooter,keys:[{t:0,...onePistol},{t:.36,...onePistol},{t:.4,...onePistol,hit:true},{t:.46,...onePistol,ch:[-2,-10,0],hr:[-.13,1.5,.5],ar:[.02,.34,.94]},{t:.7,...onePistol}]});
// a torch is held up under the eaves and moved along them
const toEaves:Partial<Key>={pr:[4,-26,0],sp:[-4,-4,0],ch:[-6,-6,0],hd:[-16,30,0],hl:[.26,1.02,.16],al:[0,.2,1]};
def('kindle',{period:2.6,base:{fl:[.1,.3,0,14],fr:[-.14,-.2,8,44],pel:[0,.92,.04]},keys:[{t:0,...toEaves,hr:[-.2,1.66,.42],ar:[-.1,.8,.6],faR:[1,0,0]},{t:.3,...toEaves,hr:[-.02,1.72,.46],ar:[.15,.8,.6],faR:[1,0,0]},{t:.55,...toEaves,hr:[.06,1.6,.44],ar:[.25,.72,.65],faR:[1,0,0]},{t:.8,...toEaves,hr:[-.16,1.56,.44],ar:[-.05,.75,.66],faR:[1,0,0]}]});
// a fresh magazine: the muzzle goes up, the left hand drops the empty one, goes to the belt, brings the full one up, slaps it home and works the bolt
def('swapMagazine',{period:2.4,toolR:'rifle',base:{...shooter,ar:[.12,.5,.86],faR:[0,1,-.4],al:[0,.2,1]},keys:[
 {t:0,pr:[4,-30,0],hd:[18,34,0],hr:[-.2,1.24,.24],hl:[.0,1.3,.42]},{t:.14,pr:[6,-26,0],hd:[26,30,0],hr:[-.2,1.18,.24],hl:[-.06,1.12,.36],ar:[.16,.7,.7]},
 {t:.36,pr:[8,-18,0],hd:[34,-10,0],hr:[-.2,1.18,.24],hl:[.24,.86,.12],ar:[.16,.72,.68]},{t:.5,pr:[8,-18,0],hd:[34,-10,0],hr:[-.2,1.18,.24],hl:[.25,.88,.1],ar:[.16,.72,.68]},
 {t:.66,pr:[6,-26,0],hd:[28,28,0],hr:[-.2,1.18,.24],hl:[-.04,1.02,.36],ar:[.16,.7,.7]},{t:.72,pr:[5,-27,0],hd:[27,29,0],hr:[-.2,1.21,.25],hl:[-.06,1.15,.36],ar:[.14,.66,.74]},
 {t:.84,pr:[3,-32,0],hd:[14,38,0],hr:[-.18,1.28,.22],hl:[-.1,1.34,.26],ar:[.08,.3,.95]},{t:.92,pr:[3,-36,0],hd:[8,44,0],hr:[-.16,1.32,.16],hl:[-.08,1.34,.12],ar:[.06,.2,.97]}]});
def('fireLow',{period:.6,hit:.5,toolR:'heavyGun',low:true,base:halfKneel({}),keys:[{t:0,pr:[16,0,0],sp:[8,0,0],ch:[6,0,0],hd:[-10,0,0],two:{g:[-.02,.56,.36],d:[0,.02,1],f:[0,1,0],k:.2}},{t:.5,pr:[16,0,0],sp:[8,0,0],ch:[6,0,0],hd:[-10,0,0],two:{g:[-.02,.56,.36],d:[0,.02,1],f:[0,1,0],k:.2},hit:true},{t:.6,pr:[14,0,0],sp:[7,0,0],ch:[5,0,0],hd:[-9,0,0],two:{g:[-.02,.57,.33],d:[0,.04,1],f:[0,1,0],k:.2}}]});
const guard:Key={fl:[.12,.28,0,14],fr:[-.15,-.22,6,46],pel:[0,.87,0]};
// spear in both hands; and beside a shield, over the arm
def('thrust',{period:1.1,hit:.45,toolR:'spear',base:guard,keys:[{t:0,pr:[4,-34,0],sp:[4,-8,0],ch:[0,-14,0],hd:[2,50,0],two:{g:[-.22,1.0,-.06],d:[.16,.06,1],k:.5}},{t:.24,pel:[0,.87,-.07],pr:[2,-42,0],sp:[4,-10,0],ch:[0,-18,0],hd:[2,62,0],two:{g:[-.26,1.02,-.2],d:[.18,.04,1],k:.5}},{t:.45,pel:[.02,.82,.16],pr:[14,-6,0],sp:[8,0,0],ch:[4,2,0],hd:[-10,8,0],fl:[.12,.42,0,10],two:{g:[-.14,1.12,.36],d:[.08,.03,1],k:.46},hit:true},{t:.56,pel:[.02,.83,.14],pr:[12,-8,0],sp:[7,0,0],ch:[3,0,0],hd:[-8,10,0],fl:[.12,.42,0,10],two:{g:[-.14,1.12,.32],d:[.08,.03,1],k:.46}}]});
def('thrustShield',{period:1.15,hit:.45,toolR:'spear',toolL:'shield',base:{...guard,hl:[.24,1.14,.32],al:[0,1,.05],faL:[.3,0,1],sl:30},keys:[{t:0,pr:[4,-26,0],ch:[0,-12,0],hd:[4,36,0],hr:[-.36,1.5,-.02],ar:[-.03,-.08,1],sr:30},{t:.24,pel:[0,.87,-.06],pr:[0,-34,0],ch:[-4,-18,0],hd:[4,48,0],hr:[-.4,1.56,-.2],ar:[-.03,-.08,1],sr:34},{t:.45,pel:[.02,.83,.12],pr:[12,-2,0],sp:[8,0,0],ch:[6,4,0],hd:[-8,2,0],fl:[.12,.38,0,10],hr:[-.3,1.5,.44],ar:[-.03,-.14,1],sr:26,hl:[.26,1.16,.34],hit:true},{t:.56,pel:[.02,.84,.1],pr:[10,-4,0],sp:[7,0,0],ch:[5,2,0],hd:[-6,4,0],fl:[.12,.38,0,10],hr:[-.31,1.5,.4],ar:[-.03,-.12,1],sr:26,hl:[.26,1.16,.34]}]});
def('slash',{period:1.05,hit:.42,toolR:'blade',base:{...guard,hl:[.2,1.12,.3],sl:16},keys:[{t:0,pr:[2,-24,0],ch:[0,-16,0],hd:[2,36,0],hr:[-.36,1.42,.08],ar:[-.2,.9,-.2],faR:[.6,.1,.8]},{t:.2,pel:[0,.88,-.06],pr:[-2,-32,0],sp:[-4,-8,0],ch:[-4,-24,0],hd:[4,54,0],hr:[-.4,1.6,-.1],ar:[-.3,.6,-.75],faR:[.4,.8,.4]},{t:.42,pel:[.02,.83,.12],pr:[14,12,0],sp:[8,8,0],ch:[6,14,0],hd:[-10,-22,0],fl:[.12,.38,0,10],hr:[-.02,1.16,.56],ar:[.2,-.05,1],faR:[.75,-.65,0],hit:true},{t:.55,pr:[14,26,0],sp:[8,10,0],ch:[6,20,0],hd:[-8,-40,0],pel:[.02,.84,.1],hr:[.24,.88,.38],ar:[.8,-.35,.45],faR:[.3,-.8,-.4]},{t:.78,pr:[6,0,0],sp:[4,0,0],hd:[0,0,0],hr:[-.1,1.1,.4],ar:[.2,.6,.7],faR:[.9,0,-.2]}]});
def('slashShield',{...X.slash,/* the blade comes down beside the shield, never through it */keys:X.slash.keys.map(k=>k.hr?{...k,hr:[Math.min(-.3,k.hr[0]),k.hr[1],k.hr[2]] as V3}:k),toolL:'shield',base:{...X.slash.base,hl:[.26,1.14,.34],al:[0,1,.05],faL:[.15,0,1],sl:30}});
def('club',{period:1.1,hit:.42,toolR:'club',base:{...guard,hl:[.2,1.16,.34],sl:14},keys:[{t:0,pr:[2,-20,0],ch:[0,-14,0],hd:[2,30,0],hr:[-.34,1.44,.1],ar:[-.1,.9,.1],faR:[0,0,1]},{t:.2,pel:[0,.88,-.06],pr:[-4,-26,0],sp:[-6,-6,0],ch:[-6,-20,0],hd:[6,46,0],hr:[-.36,1.66,-.08],ar:[-.1,.5,-.85],faR:[0,.8,.5]},{t:.42,pel:[.02,.82,.14],pr:[18,6,0],sp:[12,4,0],ch:[8,8,0],hd:[-16,-12,0],fl:[.12,.38,0,10],hr:[-.08,1.06,.54],ar:[.05,-.15,1],faR:[0,-1,-.1],hit:true},{t:.55,pel:[.02,.83,.12],pr:[17,8,0],sp:[11,4,0],ch:[8,8,0],hd:[-14,-12,0],hr:[-.06,1.0,.5],ar:[.1,-.2,1],faR:[0,-1,-.1]}]});
def('punch',{period:1,hit:.42,base:{...guard,sl:14,sr:14},keys:[{t:0,pr:[4,-24,0],hd:[2,24,0],hl:[.12,1.3,.4],hr:[-.16,1.26,.22]},{t:.22,pr:[2,-34,0],hd:[2,34,0],hl:[.12,1.32,.42],hr:[-.22,1.22,.06]},{t:.42,pr:[8,20,0],sp:[4,8,0],ch:[2,10,0],hd:[-6,-30,0],hl:[.18,1.28,.2],hr:[-.02,1.36,.72],pel:[.02,.86,.12],hit:true},{t:.55,pr:[7,14,0],sp:[4,6,0],hd:[-6,-20,0],hl:[.16,1.28,.24],hr:[-.05,1.34,.62],pel:[.02,.865,.1]}]});
def('throw',{period:1.7,hit:.5,toolR:'javelin',base:{fl:[.12,.3,0,12],fr:[-.14,-.24,10,40],pel:[0,.9,0],hl:[.18,1.42,.5],sl:0},keys:[{t:0,pr:[0,-34,0],ch:[-4,-20,0],hd:[-2,54,0],hr:[-.34,1.5,-.12],ar:[.12,.16,1]},{t:.28,pel:[0,.88,-.12],pr:[-8,-44,0],sp:[-6,-10,0],ch:[-8,-26,0],hd:[2,76,0],hr:[-.42,1.56,-.34],ar:[.16,.2,1]},{t:.5,pel:[.02,.87,.16],pr:[16,10,0],sp:[10,8,0],ch:[8,14,0],hd:[-20,-20,0],fr:[-.14,-.2,40,20],hl:[.3,1.0,.1],hr:[-.12,1.66,.44],ar:[.05,.05,1],hit:true},{t:.66,pel:[.02,.85,.18],pr:[24,22,0],sp:[12,10,0],ch:[8,16,0],hd:[-24,-34,0],fr:[-.14,-.2,44,20],hl:[.3,.92,-.02],hr:[.1,.98,.56],ar:[.4,-.6,.7]},{t:.84,pel:[0,.89,.06],pr:[8,-4,0],sp:[4,0,0],hr:[-.3,1.08,.3],ar:[.2,.3,1]}]});
def('block',{period:1.6,toolL:'shield',base:{...guard,pel:[0,.8,-.05]},keys:[{t:0,pr:[12,-8,0],sp:[8,0,0],hd:[-4,8,0],hl:[.06,1.24,.4],al:[0,1,.12],faL:[0,.1,1],hr:[-.3,1.1,.16]},{t:.5,pr:[13,-8,0],sp:[9,0,0],hd:[-4,8,0],hl:[.06,1.25,.38],al:[0,1,.12],faL:[0,.1,1],hr:[-.3,1.1,.15]}]});
def('shieldUp',{period:3,toolL:'shield',base:{...guard,pel:[0,.78,-.05]},keys:[{t:0,pr:[16,-4,0],sp:[10,0,0],hd:[6,4,0],hl:[.05,1.62,.24],al:[0,.5,-.86],faL:[0,.9,.45],hr:[-.26,1.2,.2]},{t:.5,pr:[17,-4,0],sp:[10,0,0],hd:[6,4,0],hl:[.05,1.61,.24],al:[0,.5,-.86],faL:[0,.9,.45],hr:[-.26,1.2,.2]}]});
def('guard',{period:3.6,base:{...guard,pel:[0,.89,0]},keys:[{t:0,pr:[3,-20,0],hd:[0,22,0],hl:[.16,1.08,.36],hr:[-.28,1.08,.18],ar:[.05,.8,.6]},{t:.5,pel:[.01,.88,.01],pr:[4,-20,0],hd:[0,16,0],hl:[.16,1.09,.36],hr:[-.28,1.09,.19],ar:[.05,.8,.6]}]});
// ---------------------------------------------------------------- pulling, pushing, riding
def('ride',{period:1,low:true,base:{pel:[0,.62,0],fl:[.365,-.05,.1,14,-.12],fr:[-.365,-.05,.1,14,-.12],kl:30,kr:30,hl:[.08,.86,.36],hr:[-.08,.86,.36]},keys:[{t:0,pr:[2,0,0]},{t:.5,pr:[5,0,0],pel:[0,.635,.01]}]});
// in the saddle: over the arm downwards, the lance under the arm, the blade to the side. The shaft always passes outside the horse's neck
def('rideThrust',{period:1.1,hit:.45,toolR:'spear',base:{pel:[0,.93,0],hl:[.12,1.12,.34]},keys:[{t:0,ch:[0,-10,0],hd:[4,12,0],hr:[-.4,1.62,-.04],ar:[-.04,-.16,1],sr:34},{t:.24,ch:[-6,-20,0],hd:[4,22,0],hr:[-.42,1.72,-.2],ar:[-.04,-.2,1],sr:40},{t:.45,sp:[10,4,0],ch:[10,12,0],hd:[-8,-8,0],hr:[-.36,1.42,.46],ar:[-.02,-.36,1],sr:16,hit:true},{t:.58,sp:[9,3,0],ch:[8,9,0],hd:[-6,-6,0],hr:[-.37,1.45,.38],ar:[-.02,-.34,1],sr:18}]});
def('rideCouch',{period:1.2,hit:.5,base:{pel:[0,.93,0],hl:[.12,1.14,.32],hr:[-.36,1.13,.04],sr:26},keys:[{t:0,sp:[10,-4,0],ch:[6,-6,0],hd:[-10,8,0],ar:[-.02,-.05,1]},{t:.5,sp:[13,-2,0],ch:[7,-4,0],hd:[-12,6,0],hr:[-.36,1.12,.1],ar:[-.02,-.08,1]}]});
def('rideSlash',{period:1.05,hit:.42,toolR:'blade',base:{pel:[0,.93,0],hl:[.12,1.12,.34]},keys:[{t:0,ch:[0,-12,0],hd:[2,14,0],hr:[-.42,1.56,.04],ar:[-.25,.9,-.2],faR:[.6,.1,.8]},{t:.2,ch:[-4,-22,0],hd:[2,24,0],hr:[-.44,1.7,-.14],ar:[-.3,.6,-.75],faR:[.4,.8,.4]},{t:.42,sp:[8,0,-10],ch:[10,6,-8],hd:[-6,-6,6],hr:[-.5,1.02,.34],ar:[-.25,-.5,.85],faR:[-.2,-.8,-.5],hit:true},{t:.58,sp:[8,0,-8],ch:[8,4,-6],hd:[-4,-4,4],hr:[-.5,.94,.14],ar:[-.3,-.75,.5],faR:[-.2,-.6,-.7]}]});
def('drive',{period:2.4,base:{fl:[.15,.12,0,10],fr:[-.15,-.1,0,16],pel:[0,.87,0],pr:[6,0,0]},keys:[{t:0,hl:[.08,1.08,.42],hr:[-.08,1.08,.42]},{t:.5,hl:[.08,1.1,.38],hr:[-.08,1.06,.44],pel:[0,.86,0]}]});
def('crank',{period:1.5,base:{fl:[.17,.14,0,10],fr:[-.17,-.14,0,18],al:[-1,0,0],ar:[-1,0,0]},keys:[0,1,2,3,4,5].map(i=>{const a=i/6*Math.PI*2;return {t:i/6,pel:[0,.85-.05*Math.cos(a+2.6),.02*Math.sin(a)] as V3,pr:[18-14*Math.cos(a),0,0] as V3,sp:[8,0,0] as V3,hd:[-6,0,0] as V3,hl:[.18,.95+.2*Math.cos(a),.46+.2*Math.sin(a)] as V3,hr:[-.18,.95+.2*Math.cos(a),.46+.2*Math.sin(a)] as V3};})});
// ---------------------------------------------------------------- rest and company
def('sit',{period:7,low:true,base:sitGround({sp:[6,0,0],ch:[4,0,0]}),keys:[{t:0,hd:[2,0,0],hl:[.24,.3,.22],hr:[-.24,.3,.22]},{t:.35,hd:[4,22,0],hl:[.24,.3,.22],hr:[-.24,.3,.22]},{t:.65,hd:[0,-18,0],hl:[.24,.3,.22],hr:[-.1,.36,.3]}]});
def('sitTalk',{period:4.6,low:true,base:sitGround({sp:[6,0,0],ch:[4,0,0]}),keys:[{t:0,hd:[0,6,0],hl:[.24,.3,.22],hr:[-.22,.34,.26]},{t:.2,hd:[-4,10,3],hl:[.24,.3,.22],hr:[-.26,.62,.42],curl:-30},{t:.34,hd:[2,8,0],hl:[.24,.3,.22],hr:[-.2,.54,.46],curl:-30},{t:.48,hd:[-4,4,-3],hl:[.26,.56,.4],hr:[-.26,.6,.42],curl:-30},{t:.7,hd:[4,2,0],hl:[.24,.3,.22],hr:[-.22,.34,.26]}]});
def('eat',{period:4.2,low:true,base:sitGround({sp:[10,0,0],ch:[8,0,0],hl:[.1,.4,.26],sl:14}),props:[{id:'bowl',on:'L'}],keys:[{t:0,hr:[-.02,.44,.28],hd:[16,4,0]},{t:.2,hr:[-.04,.86,.2],hd:[6,0,0],sr:26},{t:.3,hr:[-.04,.87,.19],hd:[4,0,0],sr:26},{t:.5,hr:[-.02,.44,.28],hd:[14,4,0]},{t:.75,hr:[-.03,.45,.28],hd:[4,18,0]}]});
def('sleep',{period:4.5,low:true,base:{pel:[0,.95,0],body:[-88,0,.13],fl:[.1,-.0,20,30],fr:[-.09,-.03,20,30],hl:[.16,1.06,.13],hr:[-.27,.86,.02],hd:[4,24,0]},keys:[{t:0},{t:.45,ch:[-2.5,0,0],hl:[.16,1.065,.145]}]});
def('talk',{period:5.4,base:{fl:[.12,.04,0,12],fr:[-.11,-.05,0,16],pel:[.015,.935,0],pr:[0,0,1.5],sp:[0,0,-1.5]},keys:[{t:0,hd:[0,6,0],hang:[[10,8,20],[14,8,24]]},{t:.16,hd:[-4,8,4],hl:[.24,.94,.2],hr:[-.28,1.18,.36],curl:-34},{t:.28,hd:[4,6,0],hl:[.24,.94,.2],hr:[-.2,1.08,.4],curl:-34},{t:.42,hd:[-3,2,-4],hl:[.26,1.14,.36],hr:[-.26,1.14,.36],curl:-34,ch:[-3,0,0]},{t:.56,hd:[6,6,0],hl:[.2,1.0,.32],hr:[-.2,1.0,.32],curl:-20},{t:.72,hd:[2,-6,0],hang:[[10,8,20],[12,8,24]]}]});
def('listen',{period:6.2,base:{fl:[.1,.03,0,12],fr:[-.13,-.02,0,18],pel:[-.02,.935,0],pr:[0,0,-2],sp:[0,0,2],hl:[-.06,1.13,.2],hr:[.06,1.17,.19],sl:22,sr:22},keys:[{t:0,hd:[2,4,0]},{t:.3,hd:[7,6,3]},{t:.38,hd:[1,6,3]},{t:.46,hd:[7,6,3]},{t:.7,hd:[2,-8,0],pel:[.02,.935,0],pr:[0,0,2],sp:[0,0,-2]}]});
def('play',{period:1.1,base:{},keys:[{t:0,pel:[0,.8,-.02],pr:[16,0,0],sp:[8,0,0],hd:[-12,0,0],hang:[[-34,16,30],[-34,16,30]]},{t:.28,pel:[0,1.04,.02],pr:[-2,0,0],hd:[-12,0,0],hl:[.3,1.72,.1],hr:[-.3,1.72,.1],fl:[.1,0,34,6,.16],fr:[-.1,-.05,46,6,.2]},{t:.5,pel:[0,1.02,.02],pr:[2,0,0],hl:[.38,1.6,.1],hr:[-.38,1.6,.1],hd:[-8,0,0],fl:[.12,.05,20,6,.13],fr:[-.12,.02,20,6,.13]},{t:.7,pel:[0,.84,0],pr:[14,0,0],sp:[6,0,0],hang:[[10,30,40],[10,30,40]]}]});
def('cheer',{period:1.15,base:{fl:[.14,.06,0,12],fr:[-.14,-.06,0,16]},keys:[{t:0,pel:[0,.9,0],hd:[-6,0,0],hl:[.22,1.2,.24],hr:[-.3,1.5,.2],ar:[0,1,.1]},{t:.4,pel:[0,.955,0],ch:[-8,0,0],hd:[-18,0,0],hl:[.26,1.3,.2],hr:[-.3,1.86,.12],ar:[0,1,.1],fl:[.14,.06,14],fr:[-.14,-.06,14]}]});
def('nurse',{period:4,base:{pel:[.01,.935,0],hl:[-.04,1.12,.24],hr:[.06,1.02,.24],sl:20,sr:20},props:[{id:'infant',on:'LR'}],keys:[{t:0,pr:[0,-4,2],hd:[18,8,0]},{t:.5,pr:[0,4,-2],hd:[18,-2,0],pel:[-.01,.935,0]}]});
// ---------------------------------------------------------------- falling: knees go first, then the body follows its own way down
const down=(rot:[number,number,number],o:Key):Key=>({body:rot,...o});
def('fallBack',{period:1.25,once:true,low:true,base:{},keys:[{t:0,pel:[0,.93,0],hang:[[4,8,14],[4,8,14]]},{t:.14,pel:[0,.9,-.05],pr:[-8,0,0],sp:[-10,0,0],ch:[-12,0,0],hd:[18,0,0],hl:[.4,1.24,.3],hr:[-.42,1.2,.34]},{t:.42,pel:[0,.62,-.22],pr:[-14,0,0],sp:[-6,0,0],hd:[20,0,0],hl:[.52,1.0,.2],hr:[-.5,.98,.28],...down([-26,0,0],{})},{t:.7,pel:[0,.86,-.02],pr:[-4,0,0],hd:[-6,14,0],hl:[.62,1.2,.06],hr:[-.58,1.0,.1],fl:[.16,.12,10,30,.1],fr:[-.13,-.02,14,36],...down([-90,0,.14],{})},{t:.82,pel:[0,.9,.0],hd:[6,18,0],hl:[.6,1.22,.02],hr:[-.56,1.02,.05],fl:[.18,.1,12,34,.06],fr:[-.13,-.02,14,40],...down([-86,0,.13],{})},{t:1,pel:[0,.92,0],hd:[2,26,0],hl:[.58,1.24,.01],hr:[-.5,1.0,.03],fl:[.19,.06,14,40,.03],fr:[-.13,-.02,14,44],...down([-88,0,.13],{})}]});
def('fallForward',{period:1.25,once:true,low:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.16,pel:[0,.8,.02],pr:[16,0,0],sp:[14,0,0],ch:[8,0,0],hd:[12,0,0],hl:[.16,1.0,.24],hr:[-.1,1.04,.24],kl:6,kr:6},{t:.42,...kneel(16),pr:[22,0,4],sp:[20,0,4],ch:[12,0,0],hd:[18,0,8],hl:[.2,.5,.3],hr:[-.22,.44,.34]},{t:.72,pel:[0,.93,0],pr:[0,0,0],hd:[-14,34,0],hl:[.32,1.6,.1],hr:[-.36,1.32,.1],fl:[.12,-.02,40,20],fr:[-.16,.0,40,26,.08],...down([87,0,.15],{})},{t:.84,pel:[0,.93,0],hd:[-10,44,0],hl:[.32,1.58,.08],hr:[-.36,1.3,.08],fl:[.12,-.02,40,24],fr:[-.17,.0,40,30,.05],...down([84,0,.14],{})},{t:1,pel:[0,.93,0],hd:[-8,52,0],hl:[.32,1.58,.07],hr:[-.36,1.28,.07],fl:[.12,-.02,40,26],fr:[-.17,0,40,34,.03],...down([87,0,.14],{})}]});
const side=(s:1|-1):Motion=>({period:1.25,once:true,low:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.16,pel:[s*.05,.82,0],pr:[8,s*10,s*-8],sp:[8,0,s*-6],ch:[4,0,s*-6],hd:[10,0,s*-14],hl:[.24,.98,.26],hr:[-.24,.98,.26]},{t:.44,pel:[s*.12,.56,-.1],pr:[16,s*14,s*-22],sp:[10,0,s*-8],ch:[4,0,s*-6],hd:[8,0,s*-18],hl:[s>0?.56:.1,s>0?.5:.8,.24],hr:[s>0?-.1:-.56,s>0?.8:.5,.24]},{t:.72,pel:[0,.93,-.05],pr:[10,0,0],sp:[8,0,0],hd:[6,0,s*-10],hl:[.14,1.24,.42],hr:[-.14,1.18,.4],fl:[.08,.16,20,6,s<0?.1:0],fr:[-.08,.1,24,6,s>0?.1:0],...down([0,s*-90,.2],{})},{t:.84,pel:[0,.93,-.05],pr:[12,0,0],sp:[10,0,0],hd:[8,0,s*-6],hl:[.14,1.18,.42],hr:[-.14,1.1,.4],fl:[.08,.18,20,6],fr:[-.08,.1,24,6],...down([0,s*-86,.2],{})},{t:1,pel:[0,.93,-.05],pr:[14,0,0],sp:[12,0,0],hd:[10,0,s*-4],hl:[.13,1.14,.42],hr:[-.13,1.06,.4],fl:[.08,.2,20,6],fr:[-.08,.1,24,6],...down([0,s*-88,.2],{})}]});
def('fallLeft',side(1));def('fallRight',side(-1));
def('flinch',{period:.4,once:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.3,pel:[0,.88,-.06],pr:[-6,8,0],sp:[-8,6,0],ch:[-8,8,0],hd:[16,-6,4],hl:[.3,1.2,.26],hr:[-.32,1.1,.2]},{t:1,pel:[0,.93,0]}]});
// struck from behind, from the side, by a horse or a great blow, and on the shield
def('flinchFore',{period:.4,once:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.3,pel:[0,.87,.08],pr:[14,-6,0],sp:[12,-6,0],ch:[8,-8,0],hd:[-16,8,0],hl:[.34,1.05,.2],hr:[-.36,1.02,.12],fl:[.1,.2],fr:[-.1,-.12,24]},{t:1,pel:[0,.93,0]}]});
const reel=(s:1|-1):Motion=>({period:.4,once:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.3,pel:[s*.09,.87,-.02],pr:[4,s*10,s*9],sp:[4,0,s*10],ch:[4,0,s*8],hd:[8,0,s*12],hl:[.32,s>0?.92:1.15,.2],hr:[-.32,s>0?1.15:.92,.2],fl:[s>0?.24:.1,.02],fr:[s>0?-.08:-.24,-.02]},{t:1,pel:[0,.93,0]}]});
def('flinchL',reel(1));def('flinchR',reel(-1));
def('stagger',{period:.8,once:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.3,pel:[0,.8,-.2],pr:[-14,8,0],sp:[-12,6,0],ch:[-10,8,0],hd:[20,-6,4],hl:[.5,1.3,.12],hr:[-.52,1.22,.1],fl:[.13,.14,-20],fr:[-.14,-.4,20]},{t:1,pel:[0,.93,0]}]});
def('knock',{period:.4,once:true,base:{},keys:[{t:0,pel:[0,.93,0]},{t:.3,pel:[0,.84,-.07],pr:[6,-8,0],sp:[4,-6,0],ch:[2,-10,0],hd:[14,4,0],hl:[.1,1.2,.22],faL:[.1,0,1],al:[0,1,0],hr:[-.3,1.0,.04],fl:[.12,.14],fr:[-.13,-.26,14]},{t:1,pel:[0,.93,0]}]});
// ---------------------------------------------------------------- badly wounded: on the back holding the belly, curled up on one side, up on an elbow calling, dragging along
def('hurtBack',{period:3.8,low:true,base:{pel:[0,.92,0],body:[-88,0,.13],fl:[.12,-.04,58,14,.4],fr:[-.12,-.02,18,34],kl:8,hl:[.08,1.06,.2],hr:[-.06,1.0,.21],sl:14,sr:14},keys:[{t:0,hd:[0,20,0]},{t:.25,hd:[-8,-14,0],ch:[5,0,2],fl:[.14,-.04,62,14,.46]},{t:.5,hd:[4,-24,0],ch:[-3,0,-2],fr:[-.14,-.03,40,24,.22]},{t:.75,hd:[-10,6,0],ch:[4,0,0]}]});
def('hurtSide',{period:4.6,low:true,base:{pel:[0,.93,-.05],pr:[26,0,0],sp:[24,0,0],ch:[14,0,0],body:[0,88,.2],fl:[.08,.44,20,6,.24],fr:[-.08,.34,24,6,.2],hl:[.1,.98,.34],hr:[-.1,.94,.32]},keys:[{t:0,hd:[24,0,0]},{t:.4,hd:[12,8,-6],sp:[30,0,0],fl:[.08,.5,20,6,.32]},{t:.7,hd:[28,0,4],ch:[18,0,0]}]});
def('hurtCall',{period:5.2,low:true,base:sitGround({pr:[-26,0,0],sp:[-10,0,-6],ch:[4,0,-6],hr:[-.36,.1,-.34],ar:[0,0,1]}),keys:[{t:0,hd:[14,6,0],hl:[.12,.36,.2]},{t:.25,hd:[-6,16,0],hl:[.36,.86,.5],curl:-34,sp:[-4,0,-6]},{t:.5,hd:[-10,-8,0],hl:[.3,.94,.52],curl:-34,sp:[-4,0,-4]},{t:.72,hd:[20,0,0],hl:[.1,.34,.2],sp:[-14,0,-8]}]});
def('hurtCrawl',{period:2.2,low:true,base:{body:[84,0,.15],pel:[0,.93,0]},keys:[{t:0,hd:[-34,8,0],hl:[.2,1.66,.12],hr:[-.3,1.16,.12],fl:[.17,.0,40,40,.2],fr:[-.14,-.05,40,24],ch:[-8,8,0]},{t:.5,hd:[-28,-8,0],hl:[.3,1.16,.12],hr:[-.2,1.66,.12],fl:[.13,-.05,40,24],fr:[-.18,.0,40,40,.2],ch:[-8,-8,0]}]});
export const MOTIONS:Readonly<Record<string,Motion>>=X;
export type MotionId=string;

// ---------------------------------------------------------------- tables
const N=48,TAB=new Map<string,Float32Array>();
/** A loop as N+1 poses: cubic between keys, with slopes from the neighbours; a blow arrives at full speed and stays. */
export function table(id:MotionId):Float32Array{
 const hit=TAB.get(id);if(hit)return hit;const m=X[id];if(!m)throw new Error('no motion '+id);
 const ks=m.keys.map((k,i)=>({t:k.t??i/m.keys.length,hit:!!k.hit,p:keyPose(m.base,k)})),S=P.size,out=new Float32Array((N+1)*S),n=ks.length;
 const get=(i:number)=>m.once?ks[Math.max(0,Math.min(n-1,i))]:ks[((i%n)+n)%n],time=(i:number)=>m.once?ks[Math.max(0,Math.min(n-1,i))].t+(i<0?-.1:i>=n?.1:0):ks[((i%n)+n)%n].t+Math.floor(i/n);
 for(let s=0;s<=N;s++){const x=s/N;let i=n-1;while(i>0&&ks[i].t>x)i--;if(!m.once&&ks[0].t>x)i=-1;const a=get(i),b=get(i+1),ta=time(i),tb=time(i+1),d=Math.max(1e-4,tb-ta),u=n===1?0:Math.max(0,Math.min(1,(x-ta)/d)),u2=u*u,u3=u2*u,h0=2*u3-3*u2+1,h1=u3-2*u2+u,h2=-2*u3+3*u2,h3=u3-u2,pa=get(i-1),nb=get(i+2),da=tb-time(i-1)||1,db=time(i+2)-ta||1;
  for(let c=0;c<S;c++){const v=(b.p[c]-a.p[c])/d,sa=a.hit?0:(b.p[c]-pa.p[c])/da,sb=b.hit?v*1.35:(nb.p[c]-a.p[c])/db,// no overshoot past a turning point
   ma=(b.p[c]-a.p[c])*(a.p[c]-pa.p[c])<=0?0:sa,mb=b.hit?sb:(nb.p[c]-b.p[c])*(b.p[c]-a.p[c])<=0?0:sb;out[s*S+c]=h0*a.p[c]+h1*d*ma+h2*b.p[c]+h3*d*mb;}}
 TAB.set(id,out);return out;
}
/** The pose at a phase 0..1. */
export function sample(o:Pose,id:MotionId,phase:number):Pose{
 const T=table(id),S=P.size,once=X[id].once,x=(once?Math.max(0,Math.min(1,phase)):phase-Math.floor(phase))*N,i=Math.min(N-1,Math.floor(x)),f=x-i,a=i*S;for(let c=0;c<S;c++){const v=T[a+c];o[c]=v+(T[a+S+c]-v)*f;}return o;
}
void stride;
