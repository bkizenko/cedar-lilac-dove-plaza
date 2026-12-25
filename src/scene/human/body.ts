/** THE BODY (people v3): trunk, limbs, hands, feet, head, hair and beard, as smooth skins in four levels of detail. Pure data, no three.js.
 *  Measures are those of a grown person 1.75 m tall; other builds stretch the joints (skeleton.ts). */
import {J,type V3} from './skeleton';
import {PAT,SLOT,Surface,armW,bump,clamp01,legW,lerp,skirtW,smooth,trunkW,type Pat,type Q,type Ring,type Slot,type W} from './mesh';

const {skin,hair}=SLOT;
/** Trunk outline by height: half width, front, back, and what changes on a woman. */
type Out={y:number;x:number;f:number;b:number;z:number;wx:number;wf:number;wb:number};
const TORSO:readonly Out[]=[
 {y:.835,x:.085,f:.055,b:.06,z:0,wx:.005,wf:0,wb:.005},{y:.87,x:.15,f:.085,b:.1,z:0,wx:.014,wf:0,wb:.01},{y:.925,x:.17,f:.095,b:.118,z:0,wx:.018,wf:.002,wb:.012},{y:.98,x:.166,f:.099,b:.108,z:0,wx:.01,wf:.006,wb:.01},
 {y:1.035,x:.152,f:.097,b:.086,z:0,wx:-.004,wf:.004,wb:0},{y:1.09,x:.143,f:.095,b:.078,z:0,wx:-.012,wf:-.004,wb:-.004},{y:1.15,x:.147,f:.099,b:.083,z:0,wx:-.012,wf:-.004,wb:-.004},{y:1.215,x:.159,f:.107,b:.094,z:0,wx:-.01,wf:.004,wb:-.004},
 {y:1.28,x:.17,f:.114,b:.104,z:-.004,wx:-.008,wf:.012,wb:-.006},{y:1.335,x:.18,f:.112,b:.108,z:-.008,wx:-.008,wf:.004,wb:-.008},{y:1.385,x:.196,f:.094,b:.1,z:-.013,wx:-.01,wf:-.004,wb:-.01},{y:1.42,x:.194,f:.071,b:.083,z:-.018,wx:-.01,wf:-.004,wb:-.008},
 {y:1.445,x:.152,f:.056,b:.07,z:-.022,wx:-.01,wf:-.003,wb:-.006},{y:1.47,x:.083,f:.05,b:.058,z:-.021,wx:-.008,wf:-.005,wb:-.006},{y:1.5,x:.057,f:.05,b:.053,z:-.017,wx:-.008,wf:-.006,wb:-.006},{y:1.545,x:.053,f:.05,b:.051,z:-.012,wx:-.007,wf:-.006,wb:-.006}];
export function torsoAt(y:number):Out{
 let i=0;while(i<TORSO.length-2&&y>TORSO[i+1].y)i++;const a=TORSO[i],b=TORSO[i+1],t=clamp01((y-a.y)/(b.y-a.y)),m=(k:keyof Out)=>lerp(a[k],b[k],t);return {y,x:m('x'),f:m('f'),b:m('b'),z:m('z'),wx:m('wx'),wf:m('wf'),wb:m('wb')};
}
/** Muscle and bust: radius factor by angle. */
const chestK=(y:number)=>(a:number)=>1+.035*bump(y,1.31,.05)*(bump(a,.45,.3)+bump(a,-.45,.3)+bump(a,Math.PI*2-.45,.3))-.05*bump(y,1.28,.09)*(bump(a,0,.16)+bump(a,Math.PI*2,.16))-.04*bump(a,Math.PI,.25)*smooth(1,1.15,y);
const bustK=(y:number)=>(a:number)=>1+.2*bump(y,1.272,.052)*(bump(a,.5,.34)+bump(a,Math.PI*2-.5,.34)+bump(a,-.5,.34));
/** The outside of the shoulder goes with the arm a little, so that skin and cloth run on from the chest. */
export function shoulderW(y:number):W|((a:number)=>W){
 if(y<1.3||y>1.462)return trunkW(y);return a=>{const S=Math.sin(a),t=smooth(.55,1,Math.abs(S))*smooth(1.3,1.38,y)*smooth(1.475,1.43,y)*.6;return [J.chest,1-t,S>0?J.armL:J.armR,t];};
}
/** One ring of the trunk, `off` metres outside the skin. */
export function torsoRing(y:number,off:number,o:Partial<Ring>={}):Ring{
 const t=torsoAt(y),soft=off>.03?.35:1;return {c:[0,y,t.z],x:t.x+off,f:t.f+off,b:t.b+off,w:shoulderW(y),sq:2.35,k:a=>1+(chestK(y)(a)-1)*soft,fem:{x:t.wx*soft,f:t.wf,b:t.wb*soft,k:a=>1+(bustK(y)(a)-1)*(soft<1?.7:1)},...o};
}
const TQ=[20,12,8,5] as const,LQ=[12,8,5,4] as const;
const qOf=(i:number,keep2:readonly number[],keep3:readonly number[]):Q=>keep3.includes(i)?3:keep2.includes(i)?2:1;
/** Bare trunk from the crotch to the neck; `from`/`to` cut it where clothes cover the rest. */
export function trunk(s:Surface,from=.835,to=1.545){
 const ys=TORSO.map(t=>t.y).filter(y=>y>=from-.001&&y<=to+.001);
 s.loft(ys.map((y,i)=>torsoRing(y,0,{q:qOf(TORSO.findIndex(t=>t.y===y),[0,2,5,8,10,11,13,15],[0,2,5,10,12,15]),w:y<.97?skirtW0(y):shoulderW(y),shade:i===0?.8:1})),{n:s.n(TQ),slot:skin,pat:PAT.skin,capA:true});
}
/** The hips give a little to the legs. */
const skirtW0=(y:number)=>(a:number):W=>{const t=smooth(.95,.84,y)*.5,l=smooth(-.5,.5,Math.sin(a));return [J.pelvis,1-t,J.thighL,t*l,J.thighR,t*(1-l)];};
/** Neck alone, under clothes. */
export function neck(s:Surface){s.loft([[1.45,-.04],[1.474,-.007],[1.5,0],[1.545,0]].map(([y,o],i)=>torsoRing(y,o,{q:i===1?1:3})),{n:s.n([12,8,6,4]),slot:skin,pat:PAT.skin});}

// ---------------------------------------------------------------- limbs. [y, half across, front, back, coarsest detail]
type L=readonly [number,number,number,number,Q];
const ARM:readonly L[]=[[1.434,0.016,0.018,0.018,3],[1.427,0.033,0.037,0.039,1],[1.4,0.047,0.053,0.056,3],[1.35,0.052,0.057,0.058,1],[1.28,0.05,0.055,0.048,2],[1.21,0.045,0.048,0.046,1],[1.155,0.041,0.042,0.044,2],[1.125,0.041,0.039,0.045,3],[1.095,0.042,0.043,0.042,1],[1.05,0.043,0.045,0.041,2],[0.98,0.035,0.037,0.034,1],[0.92,0.027,0.029,0.027,1],[0.875,0.022,0.027,0.026,3]];
const LEG:readonly L[]=[[.97,.04,.045,.05,3],[.94,.082,.085,.092,1],[.88,.088,.09,.098,3],[.79,.081,.085,.085,1],[.69,.071,.077,.071,2],[.6,.061,.066,.058,1],[.54,.056,.061,.05,1],[.5,.055,.062,.047,3],[.46,.051,.054,.05,1],[.4,.055,.047,.066,2],[.34,.053,.044,.066,1],[.26,.044,.039,.053,2],[.17,.034,.034,.038,1],[.115,.031,.035,.036,3],[.08,.031,.037,.04,3]];
const limb=(T:readonly L[],y:number)=>{let i=0;while(i<T.length-2&&y<T[i+1][0])i++;const a=T[i],b=T[i+1],t=clamp01((y-a[0])/(b[0]-a[0]));return {x:lerp(a[1],b[1],t),f:lerp(a[2],b[2],t),b:lerp(a[3],b[3],t)};};
export const armAt=(y:number)=>limb(ARM,y),legAt=(y:number)=>limb(LEG,y);
export const ARM_X=.186,ARM_Z=-.02,LEG_X=.092;
export const legZ=(y:number)=>y>.5?lerp(0,.008,(.925-y)/.425):lerp(.008,-.012,(.5-y)/.415);
export function armRing(sd:1|-1,y:number,off:number,o:Partial<Ring>={}):Ring{const r=armAt(y);return {c:[sd*ARM_X,y,ARM_Z],x:r.x+off,f:r.f+off,b:r.b+off,w:armW(sd,y),...o};}
export function legRing(sd:1|-1,y:number,off:number,o:Partial<Ring>={}):Ring{const r=legAt(y);return {c:[sd*LEG_X,y,legZ(y)],x:r.x+off,f:r.f+off,b:r.b+off,w:legW(sd,y),...o};}
export function arms(s:Surface,from=1.434){for(const sd of [1,-1] as const)s.loft(ARM.filter(r=>r[0]<=from+.001).map((r,i)=>armRing(sd,r[0],0,{q:i?r[4]:3})),{n:s.n(LQ),slot:skin,pat:PAT.skin,capA:from>1.4});}
export function legs(s:Surface,from=.97,to=.08){for(const sd of [1,-1] as const)s.loft(LEG.filter(r=>r[0]<=from+.001&&r[0]>=to-.001).map((r,i)=>legRing(sd,r[0],0,{q:i?r[4]:3})),{n:s.n([14,9,6,4]),slot:skin,pat:PAT.skin,capA:from>.9});}
/** Hands half closed: they rest naturally and close round a shaft. The palm looks at the body, the thumb ahead. */
export function hands(s:Surface){
 for(const sd of [1,-1] as const){
  const j=sd>0?J.handL:J.handR,w:W=[j,1],x=sd*ARM_X,z=ARM_Z,q=s.q;
  if(q>=2){s.loft([{c:[x,.88,z],x:.022,f:.026,w:[j-1,.5,j,.5]},{c:[x-sd*.004,.82,z],x:.024,f:.042,w},{c:[x-sd*.016,.765,z],x:.026,f:.036,w}],{n:q===2?5:4,slot:skin,pat:PAT.skin,capB:true});continue;}
  // palm and back of the hand
  s.loft([{c:[x,.885,z],x:.0225,f:.027,b:.026,w:[j-1,.6,j,.4]},{c:[x+sd*.001,.858,z],x:.021,f:.034,b:.032,w},{c:[x+sd*.002,.828,z],x:.0195,f:.041,b:.039,w,sq:2.6},{c:[x+sd*.001,.796,z],x:.0165,f:.042,b:.04,w,sq:2.8}],{n:q===0?12:6,slot:skin,pat:PAT.skin});
  const curl=(zz:number,l:number,r:number):V3[]=>[[x+sd*.002,0.802,zz],[x-sd*.003,0.802-.036*l,zz],[x-sd*.022,0.802-.05*l,zz],[x-sd*.043,0.802-.036*l,zz],[x-sd*.046,0.802-.012*l,zz]].slice(0,q===0?5:4).map(p=>p as V3).map((p,i)=>i===0?p:[p[0],p[1],p[2]+r*i] as V3);
  if(q===0){[[.031,.95],[.0105,1.05],[-.0105,1],[-.031,.82]].forEach(([dz,l],i)=>s.tube(curl(z+dz,l,-dz*.02),[.0105,.0102,.0098,.0092,.0075].map(r=>r*(i===3?.86:1)),w,{n:6,slot:skin,pat:PAT.skin,shade:.97}));}
  else s.loft([{c:[x,.805,z],x:.016,f:.041,w},{c:[x-sd*.007,.766,z],x:.015,f:.041,w,tilt:[0,-sd*.5]},{c:[x-sd*.03,.756,z],x:.012,f:.038,w,tilt:[0,-sd*1.6]},{c:[x-sd*.046,.78,z],x:.01,f:.034,w,tilt:[0,-sd*2.6]}],{n:6,slot:skin,pat:PAT.skin,capB:true,capA:true});
  s.tube([[x-sd*.004,.85,z+.026],[x-sd*.012,.826,z+.049],[x-sd*.026,.798,z+.05],[x-sd*.036,.778,z+.042]],[.0135,.0135,.0115,.009],w,{n:q===0?7:3,slot:skin,pat:PAT.skin});
 }
}
/** A foot along Z. `sole` lifts it inside a shoe; the outline is shared by every shoe (clothes.ts). */
export type FootCut=readonly [z:number,half:number,top:number,q:Q];
export const FOOT:readonly FootCut[]=[[-.068,.012,.03,3],[-.058,.028,.055,1],[-.03,.033,.085,2],[.01,.035,.092,1],[.055,.039,.073,2],[.1,.045,.052,1],[.135,.047,.04,3],[.165,.043,.031,1],[.185,.032,.024,2],[.196,.014,.018,3]];
export function footLoft(s:Surface,o:{off:number;slot:Slot;pat:Pat;toe?:number;up?:number;shade?:number;n?:readonly [number,number,number,number]}){
 for(const sd of [1,-1] as const){const j=sd>0?J.footL:J.footR,x0=sd*LEG_X;
  s.loft(FOOT.map(([z,h,t,q])=>{const e=smooth(.12,.196,z),zz=-.012+z+(z>0?o.off*1.2+e*(o.toe??0):-o.off),top=t+o.off*1.3+e*(o.up??0),bot=e*(o.up??0)*.8,cx=x0+sd*(z>0?z*.05:0)-sd*e*.006;
   // section stands up: ring axis turned to run along the foot
   return {c:[cx,(top+bot)/2,zz],x:h+o.off,f:(top-bot)/2,b:(top-bot)/2,sq:2.7,tilt:[-Math.PI/2,0],w:z<-.02?[j,1]:[j,1],q,shade:o.shade??1} as Ring;}),{n:s.n(o.n??[12,6,5,4]),slot:o.slot,pat:o.pat,capA:true,capB:true});
 }
}
export function bareFeet(s:Surface){
 footLoft(s,{off:0,slot:skin,pat:PAT.skin});
 if(s.q===0)for(const sd of [1,-1] as const){const j=sd>0?J.footL:J.footR;[[-.026,.186,.0115],[-.008,.184,.0085],[.007,.178,.008],[.02,.169,.0075],[.031,.158,.007]].forEach(([dx,z,r])=>s.ball([sd*(LEG_X+dx+.008),.012,z-.004],[r,r,r*1.5],[j,1],{n:6,m:4,slot:skin,pat:PAT.skin}));}
}

// ---------------------------------------------------------------- head
/** Outline of the head by height: half width, front, back. */
const HEAD:readonly (readonly [number,number,number,number])[]=[[1.508,.036,.024,.045],[1.518,.04,.062,.05],[1.529,.044,.08,.053],[1.545,.0525,.086,.058],[1.562,.0595,.0875,.066],[1.58,.0655,.0875,.076],[1.602,.071,.0865,.088],[1.628,.0745,.086,.1],[1.652,.0765,.0855,.107],[1.676,.0775,.0905,.11],[1.697,.0752,.089,.107],[1.715,.069,.0815,.098],[1.73,.0592,.069,.084],[1.742,.0455,.053,.064],[1.75,.029,.034,.042],[1.7545,.0135,.0155,.019],[1.756,.001,.001,.001]];
export function headAt(y:number){let i=0;while(i<HEAD.length-2&&y>HEAD[i+1][0])i++;const a=HEAD[i],b=HEAD[i+1],t=clamp01((y-a[0])/(b[0]-a[0])),e=t;return {x:lerp(a[1],b[1],e),f:lerp(a[2],b[2],e),b:lerp(a[3],b[3],e)};}
/** A point on the bare skull, `off` outside it; angle 0 ahead, + to the left. */
export function headPoint(a:number,y:number,off=0,wide=1):V3{const r=headAt(y),s=Math.sin(a),c=Math.cos(a),e=2/2.12,sx=Math.sign(s)*Math.abs(s)**e,cz=Math.sign(c)*Math.abs(c)**e,top=smooth(1.69,1.756,y);return [sx*(r.x*wide+off),y+off*top,cz*((c>=0?r.f:r.b)+off)-.006];}
const HW:W=[J.head,1];
/** Three cuts of face for a man, two softer ones; the numbers are how far each feature stands out. */
export type Face={nose:number;noseW:number;brow:number;jaw:number;cheek:number;lip:number;chin:number;/** eyes: size, how far the upper lid hangs (radians), slant; brows: thickness, inner end up, height */eye?:number;lid?:number;slant?:number;thick?:number;frown?:number;high?:number};
export const FACES:readonly Face[]=[
 {nose:1,noseW:1,brow:1,jaw:1,cheek:1,lip:1,chin:1,lid:.24,thick:1.1},{nose:1.28,noseW:.85,brow:1.25,jaw:1.07,cheek:.8,lip:.8,chin:1.15,eye:.9,lid:.08,thick:1.45,frown:-1,high:-.002},{nose:.78,noseW:1.3,brow:.75,jaw:1.03,cheek:1.25,lip:1.35,chin:.85,eye:1.02,lid:.18,thick:.9,high:.002},
 {nose:1.1,noseW:1.1,brow:1.1,jaw:1.1,cheek:1.1,lip:1,chin:1.1,eye:.86,lid:-.02,slant:.12,thick:1.2,frown:-.5},{nose:.92,noseW:1,brow:.9,jaw:.97,cheek:.9,lip:1.1,chin:.9,eye:.96,lid:.12,slant:-.08,thick:.8,frown:.8},
 {nose:.74,noseW:.9,brow:.35,jaw:.9,cheek:1.1,lip:1.25,chin:.7,eye:1.1,lid:.3,thick:.7,high:.002},{nose:.95,noseW:.8,brow:.3,jaw:.88,cheek:.9,lip:1.05,chin:.8,eye:1,lid:.16,slant:.12,thick:.6,frown:-.4},{nose:.7,noseW:1.15,brow:.4,jaw:.93,cheek:1.3,lip:1.4,chin:.75,eye:1.02,lid:.1,slant:.05,thick:.85,frown:.5},{nose:1.05,noseW:.85,brow:.5,jaw:.92,cheek:1,lip:.95,chin:.9,eye:.94,lid:.02,slant:-.05,thick:.95,frown:-.2}];
/** How many of them are men's; the rest are women's and children's. */
export const MEN_FACES=5;
/** Eye height and side in the bind pose. */
export const EYE={x:.0315,y:1.648,z:.0775} as const;
export function head(s:Surface,F:Face){
 const q=s.q;
 // columns crowd at the front, where the face is
 const cols=q===0?30:q===1?15:q===2?9:6,ys=q===0?[1.508,1.519,1.529,1.539,1.549,1.557,1.563,1.569,1.576,1.585,1.594,1.602,1.61,1.62,1.63,1.638,1.645,1.652,1.66,1.669,1.68,1.695,1.71,1.724,1.736,1.746,1.7525,1.756]:q===1?[1.508,1.526,1.545,1.558,1.567,1.58,1.597,1.61,1.632,1.65,1.668,1.69,1.715,1.74,1.756]:q===2?[1.508,1.53,1.565,1.6,1.65,1.7,1.737,1.756]:[1.508,1.56,1.66,1.735,1.756];
 const angle=(i:number)=>{const t=i/cols*2-1;return Math.PI*(q<=1?Math.sign(t)*(Math.abs(t)*.42+.58*Math.abs(t)**2.1):t);};
 const rows=ys.map(y=>Array.from({length:cols+1},(_,i)=>{
  const a=angle(i),p=headPoint(a,y),r=Math.cos(a)>0?1:0,x=p[0],ax=Math.abs(x);let dz=0,dx=0,sh=1,slot:Slot=skin;
  if(r){
   // jaw line, chin, cheeks
   dx+=Math.sign(x)*(F.jaw-1)*.06*bump(y,1.55,.03);dz+=.006*F.chin*bump(y,1.531,.012)*bump(x,0,.02)+.0045*F.cheek*bump(y,1.618,.016)*bump(ax,.05,.014);
   // brow over the eyes, sockets under it, and the bridge between them
   dz+=.0055*F.brow*bump(y,1.671,.0085)*bump(ax,.028,.022)-.0145*bump(y,1.648,.0125)*bump(ax,.0335,.0145)*(q<=1?1:.7);
   // nose: a ridge that grows to the tip, wings, and the shadow under it
   const ny=clamp01((1.668-y)/.062),ridge=y>1.5985?Math.pow(ny,1.25)*.0245*F.nose:.0245*F.nose*bump(y,1.5985,.0055);dz+=ridge*bump(x,0,(.0072+.0055*ny)*F.noseW*(q>=2?2:1))+.0075*bump(y,1.6035,.007)*bump(ax,.0135*F.noseW,.0062);
   if(y<1.601)sh*=1-.22*bump(y,1.592,.0055)*bump(x,0,.017);
   // lips and the line between them
   if(q<=1){const lx=bump(x,0,.0235)**.8;dz+=.0052*F.lip*lx*(bump(y,1.5715,.0046)+1.1*bump(y,1.5605,.0055))-.0028*lx*bump(y,1.566,.0026)-.002*bump(y,1.5495,.005)*bump(x,0,.02);sh*=1-.3*lx*bump(y,1.566,.0027)-.1*lx*bump(y,1.566,.009);}
   sh*=1-.16*bump(y,1.65,.011)*bump(ax,.0335,.016);
  }
  sh*=1-.22*smooth(1.545,1.508,y);
  return {p:[p[0]+dx,p[1],p[2]+dz] as V3,w:y<1.53?[J.chest,.12,J.head,.88] as W:HW,slot,pat:PAT.face as Pat,shade:sh,u:a/Math.PI*.5+.5,v:y};
 }));
 s.grid(rows);
 if(q<=1)for(const sd of [1,-1]){
  // eyes: a white ball with the iris drawn by the shader, under an upper and a lower lid
  const [ex,ey,ez]=[sd*EYE.x,EYE.y,EYE.z-.0135],r=.0122*(F.eye??1),sl=F.slant??0,n=q===0?12:6,m=q===0?8:4;
  s.grid(Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{const h=(i/n-.5)*2.3,v=(j/m-.5)*1.5,c=Math.cos(v);return {p:[ex+Math.sin(h)*c*r*1.12,ey+Math.sin(v)*r+Math.sin(h)*c*r*sl*sd,ez+Math.cos(h)*c*r] as V3,w:HW,slot:SLOT.eye,pat:PAT.eye as Pat,shade:.96,u:.5+Math.sin(h)*c*.5,v:.5+Math.sin(v)*.5};})));
  const lid=(v0:number,v1:number,k:number)=>s.grid(Array.from({length:q===0?4:2},(_,j,)=>Array.from({length:n+1},(_,i)=>{const t=j/((q===0?4:2)-1),h=(i/n-.5)*2.5,arch=Math.cos((i/n-.5)*Math.PI),v=lerp(v1,v0*(.7+.3*arch),t),c=Math.cos(v),R=r*lerp(1.2,1.07,t);return {p:[ex+Math.sin(h)*c*R*1.1,ey+Math.sin(v)*R+Math.sin(h)*c*R*sl*sd,ez+Math.cos(h)*c*R] as V3,w:HW,slot:skin,pat:PAT.skin as Pat,shade:k*lerp(1,.86,t)};})),{both:true});
  lid(F.lid??.2,1.1,1);lid(-.42,-1.05,1);
  // brow
  const by=(i:number)=>1.6715+(F.high??0)+.0035*Math.sin(i/(n>8?6:3)*Math.PI)+(F.frown??0)*.0032*(1-1.6*i/(n>8?6:3)),bn=n>8?6:3;s.tube(Array.from({length:bn+1},(_,i)=>{const x=.0125+i/bn*.0375;return [sd*x,by(i),.0935+.0035*(F.brow-.5)-Math.pow(x/.05,2.6)*.0125] as V3;}),Array.from({length:bn+1},(_,i)=>(.0036+.0012*F.brow)*(F.thick??1)*(1-.5*Math.abs(i/bn-.35))),HW,{n:q===0?5:3,slot:hair,pat:PAT.hair,shade:.9});
 }
 else for(const sd of [1,-1])if(q===2){const p=headPoint(sd*.42,1.648,.0025);s.grid([0,1].map(j=>[0,1].map(i=>({p:[sd*(.018+i*.027),1.641+j*.0145,p[2]+.0015-i*.008] as V3,w:HW,slot:hair,pat:PAT.plain as Pat,shade:.55}))),{flip:sd<0});}
 // ears
 if(q<=1)for(const sd of [1,-1]){const n=q===0?9:5,c:V3=[sd*.077,1.634,-.012];s.grid([0,.55,.85,1,.8].slice(0,q===0?5:4).map((r,j)=>Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2,out=[.003,.004,.0085,.0095,-.002][j]*(1.05-.55*Math.sin(a));return {p:[c[0]+sd*out,c[1]+Math.cos(a)*r*(.0265-(Math.cos(a)<0?.0045:0)),c[2]-.006*Math.cos(a)+Math.sin(a)*r*.0155] as V3,w:HW,slot:skin,pat:PAT.skin as Pat,shade:[.7,.8,1,1.02,.8][j]};})),{both:q===0,flip:sd>0});}
}

// ---------------------------------------------------------------- hair
type Shell={/** lowest height of the hair by angle */line:(a:number)=>number;thick:(a:number,t:number)=>number;wide?:number;slot?:Slot;pat?:Pat;shade?:number;curl?:number;cols?:readonly [number,number,number,number]};
/** A cap that follows the skull from its edge up to the crown. */
export function shell(s:Surface,o:Shell,w:W|((a:number,y:number)=>W)=HW){
 const c=o.cols??[28,16,9,6],n=c[s.q],m=[9,6,4,3][s.q],top=1.756;
 s.grid(Array.from({length:m+2},(_,j)=>Array.from({length:n+1},(_,i)=>{const a=(i/n*2-1)*Math.PI,l=o.line(a),t=j===0?0:(j-1)/m,y=l+(top-l)*(1-Math.pow(1-t,2.1)),th=j===0?-.002:o.thick(a,t)*(1+(o.curl??0)*Math.sin(a*9+t*21)*Math.sin(t*17+a*3)),p=headPoint(a,Math.min(top,y),th,o.wide??1);if(t>=1){p[0]=0;p[2]=-.006;}return {p:[p[0],p[1],p[2]] as V3,w:typeof w==='function'?w(a,y):w,slot:o.slot??hair,pat:o.pat??PAT.hair as Pat,shade:(o.shade??1)*(j===0?.7:.9+.1*t),u:a*.08,v:y};})));
}
const aa=(a:number)=>Math.abs(a)>Math.PI?Math.PI*2-Math.abs(a):Math.abs(a);
/** Hair line: forehead, temple, round the ear, nape. */
export const hairline=(fore:number,nape:number,ear=1.655)=>(a:number)=>{const x=aa(a);return x<.75?fore-.004*Math.cos(x*4):x<1.25?lerp(fore-.004*Math.cos(3),ear,smooth(.75,1.25,x)):x<1.8?ear:lerp(ear,nape,smooth(1.8,2.35,x));};
const backW=(y:number):W=>{const t=smooth(1.52,1.36,y);return [J.head,1-t,J.chest,t*.35,J.cape,t*.65];};
export type HairId='shaved'|'crop'|'bob'|'long'|'topknot'|'bun'|'braids'|'plait'|'curls'|'locks'|'crest'|'bald'|'nape'|'crownBraid';
export const HAIRS:readonly HairId[]=['shaved','crop','bob','long','topknot','bun','braids','plait','curls','locks','crest','bald','nape','crownBraid'];
/** Hanging hair: a sheet from the back of the head to `to`, with weight on the back. */
function fall(s:Surface,to:number,wide:number,wave=.004){const m=[8,5,3,2][s.q],n=s.n([12,8,5,3]);s.grid(Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{const t=j/m,y=lerp(1.66,to,t),a=lerp(1.75,Math.PI*2-1.75,i/n),h=headPoint(a,Math.max(1.6,y),.02),k=smooth(1.6,1.45,y),bx=Math.sin(a)*lerp(.09,wide,k),bz=lerp(h[2],-.115-.02*Math.cos((i/n-.5)*Math.PI)+.0*t,k);return {p:[lerp(h[0],bx,k)+Math.sin(i*2.1+j)*wave,y-(j===m?Math.cos((i/n-.5)*Math.PI)*.03:0),bz+Math.cos(i*3.3+j*.7)*wave*1.4] as V3,w:backW(y),slot:hair,pat:PAT.hair as Pat,shade:.95-.12*k+.1*Math.sin(i*2.7),u:i*.012,v:y};})),{both:s.q<3});}
const plaited=(s:Surface,pts:V3[],r:number,w:W|((i:number)=>W),tie=true)=>{const P:V3[]=[],R:number[]=[],k=s.q===0?4:s.q===1?2:1;for(let i=0;i<pts.length-1;i++)for(let j=0;j<k;j++){const t=j/k;P.push([0,1,2].map(c=>lerp(pts[i][c],pts[i+1][c],t)) as V3);R.push(r*(1-.35*(i+t)/pts.length)*(j%2?.8:1.1));}P.push(pts[pts.length-1]);R.push(r*.45);s.tube(P,R,typeof w==='function'?i=>w(Math.min(pts.length-1,i/k)):w,{n:s.n([7,5,4,3]),slot:hair,pat:PAT.hair,shade:.95});if(tie&&s.q<=1){const e=pts[pts.length-2],f=pts[pts.length-1];s.tube([[lerp(e[0],f[0],.6),lerp(e[1],f[1],.6),lerp(e[2],f[2],.6)],[lerp(e[0],f[0],.78),lerp(e[1],f[1],.78),lerp(e[2],f[2],.78)]],r*.9,typeof w==='function'?w(pts.length-1):w,{n:5,slot:SLOT.accent});}};
export function hairDo(s:Surface,id:HairId){
 const cap=(fore:number,nape:number,th:number,ear?:number,curl=0)=>shell(s,{line:hairline(fore,nape,ear),thick:(a,t)=>th*(.55+.6*Math.sin(Math.min(1,t*1.3)*Math.PI*.6))*(1+.25*bump(aa(a),Math.PI,1.1)),curl});
 switch(id){
  case 'bald':shell(s,{line:a=>aa(a)<1.2?1.7535:lerp(1.655,1.575,smooth(1.9,2.5,aa(a))),thick:(_a,t)=>.009*(1-t),shade:1});break;
  case 'shaved':cap(1.703,1.585,.0035,1.66);break;
  case 'crop':cap(1.7,1.568,.014);break;
  case 'nape':cap(1.698,1.545,.02,1.62);break;
  case 'bob':cap(1.692,1.56,.024,1.62);shell(s,{line:a=>aa(a)<1.05?1.72:lerp(1.72,1.545,smooth(1.05,1.35,aa(a))),thick:(a,t)=>.03*(1-t*.6)*smooth(1,1.4,aa(a))+.004,wide:1.06});break;
  case 'long':cap(1.698,1.56,.021,1.625);fall(s,1.28,.115);break;
  case 'topknot':cap(1.7,1.575,.012,1.66);s.ball([0,1.79,-.022],[.03,.034,.03],HW,{n:s.n([10,7,5,4]),slot:hair,pat:PAT.hair});if(s.q<=1)s.tube([[0,1.757,-.02],[0,1.768,-.021]],.021,HW,{n:7,slot:SLOT.accent});break;
  case 'bun':cap(1.7,1.565,.014,1.645);s.ball([0,1.63,-.137],[.046,.04,.033],HW,{n:s.n([11,8,5,4]),slot:hair,pat:PAT.hair,shade:.95});break;
  case 'braids':cap(1.7,1.565,.014,1.65);for(const sd of [1,-1])plaited(s,[[sd*.075,1.6,-.03],[sd*.088,1.53,-.02],[sd*.095,1.44,.045],[sd*.09,1.34,.105],[sd*.085,1.235,.125]],.0165,i=>i<1?HW:i<2?[J.head,.5,J.chest,.5]:[J.chest,1]);break;
  case 'plait':cap(1.7,1.56,.015,1.645);plaited(s,[[0,1.6,-.118],[0,1.53,-.105],[.004,1.43,-.13],[0,1.31,-.142],[-.004,1.17,-.135]],.023,i=>i<1?HW:backW(1.6-i*.09));break;
  case 'curls':cap(1.697,1.555,.033,1.63,.22);break;
  case 'locks':cap(1.7,1.57,.018,1.65,.1);{const n=[15,9,5,0][s.q];for(let i=0;i<n;i++){const a=lerp(1.35,Math.PI*2-1.35,i/(n-1)),p=headPoint(a,1.625,.012),l=1.42+.03*((i*7)%3);s.tube([p,[p[0]*1.1,1.55,p[2]*1.08],[p[0]*1.12,l,Math.min(p[2]*1.05,-.02)-.03*Math.abs(Math.cos(a))]],[.0095,.009,.006],i2=>i2<1?HW:backW(1.52-i2*.05),{n:s.q===0?5:3,slot:hair,pat:PAT.hair,shade:.85+.1*(i%2)});}}break;
  case 'crest':shell(s,{line:hairline(1.703,1.585,1.66),thick:()=>.003,shade:.95});s.loft([[1.7,.088,.007],[1.745,.062,.012],[1.775,0,.013],[1.76,-.07,.013],[1.7,-.115,.012],[1.61,-.125,.009]].map(([y,z,h],i,A)=>{const p=A[Math.max(0,i-1)],q=A[Math.min(5,i+1)],ang=Math.atan2(q[0]-p[0],q[1]-p[1]);return {c:[0,y as number,z as number] as V3,x:h as number+.004,f:.03,b:.012,w:HW,tilt:[ang-Math.PI/2-Math.PI/2+Math.PI,0] as [number,number]};}),{n:s.n([8,6,4,3]),slot:hair,pat:PAT.hair,capA:true,capB:true});break;
  case 'crownBraid':cap(1.7,1.565,.014,1.645);plaited(s,Array.from({length:9},(_,i)=>{const a=(i/8*2-1)*Math.PI,p=headPoint(a,1.7-.03*(1-Math.cos(a))/2,.018);return p;}),.017,HW,false);break;
 }
}
export type BeardId='stubble'|'short'|'full'|'long'|'moustache';
export function beard(s:Surface,id:BeardId){
 const q=s.q,n=[16,10,6,4][q],m=[7,4,2,2][q],th={stubble:.0016,short:.009,full:.02,long:.024,moustache:0}[id],down={stubble:0,short:.008,full:.032,long:.13,moustache:0}[id];
 if(id!=='moustache')s.grid(Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{const a=(i/n*2-1)*1.5,x=Math.abs(a),t=j/m,hi=lerp(1.5535,1.648,smooth(.26,1.15,x)),lo=lerp(1.516,1.592,smooth(.7,1.5,x)),y=lerp(hi,lo,t),e=Math.sin(Math.min(1,t*1.6)*Math.PI/2),p=headPoint(a,y,j===0?-.001:th*e*(1-.55*smooth(.7,1.5,x))),d=down*t*t*(1-smooth(.15,1,x));return {p:[p[0]*(1-.35*d/.13),p[1]-d,p[2]+(j===0?0:.002)-d*.12] as V3,w:HW,slot:hair,pat:(id==='stubble'?PAT.skin:PAT.hair) as Pat,shade:(id==='stubble'?.95:.95)*(j===0?.85:1),u:a*.08,v:y};})),{both:q<=1&&id!=='stubble'});
 if(q<=1&&id!=='stubble')for(const sd of [1,-1])s.tube([[sd*.001,1.5805,.1075],[sd*.013,1.579,.104],[sd*.026,1.5735,.095],[sd*.035,id==='moustache'?1.562:1.568,.0855]],[.0055,.0062,.005,.0028],HW,{n:q===0?6:4,slot:hair,pat:PAT.hair,shade:.95});
}
