/** WORK MOTIONS: what people really do with their hands. Owner, 2026-12-24: "Animation for the grinding stone is terrible, it doesn't really exist."
 *
 *  The old work clips turned the arms by fixed angles, with nothing in the hands and nothing in front of them, and stationary legs were always straight. Here a motion says
 *  where the hands are and where the tool bites, in metres before the person; the arms are then turned so that the hands really get there. A few plain things of the work
 *  stand or move with it (quern and handstone, beam and hide, loom, anvil, spindle). Pure data and maths: no three.js, no clock. A worker costs one small solve and one to
 *  three instances, near people only; far people stay still figures as before.
 *
 *  Unit frame: feet at y 0, +Z ahead, shoulders at .86, an arm .375 long without an elbow, so the back and hips bring the hands to low work. */
import {part,type LodTier,type Part} from './buildingParts';
import {BODY_CLASSES,RIG_PIVOTS,HAND_OFFSET,composeEuler,mul,type BodyClass,type ItemId,type RigPart,type RigSlot} from './characterRig';
import type {ClipId,Pose} from './animationClips';

type V3=[number,number,number];
export type WorkPropId='pail'|'quern'|'handstone'|'quernLower'|'quernUpper'|'beam'|'fleshBlade'|'distaff'|'spindle'|'loom'|'shuttle'|'mat'|'tub'|'lump'|'dough'|'cloth'|'basket'|'handBasket'|'seedBasket'|'needle'|'core'|'hammerstone'|'anvil'|'hotBar'|'mortar'|'pestle'|'pot'|'paddle'|'sheaf'|'handful'|'shears';
export type WorkProp={id:WorkPropId;at:V3;rot?:V3};
type Legs='stand'|'lunge'|'kneel'|'sit';
type Motion={legs:Legs;/** degrees */lean:(p:number)=>number;twist?:(p:number)=>number;head?:number;root?:(p:number)=>V3;L?:(p:number)=>V3;R?:(p:number)=>V3;
 /** the held tool and where its working end is */tool?:ItemId;tip?:(p:number)=>V3;/** the other hand holds the butt of the same shaft */both?:boolean;props?:readonly WorkProp[];moving?:(p:number,L:V3,R:V3)=>WorkProp[]};
const TAU=Math.PI*2,D=Math.PI/180,mix=(a:number,b:number,t:number)=>a+(b-a)*t,mix3=(a:V3,b:V3,t:number):V3=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
/** there and back, soft at both ends */
const sway=(p:number)=>.5-.5*Math.cos(TAU*p),ease=(t:number)=>t*t*(3-2*t);
/** lifted at 0, down at .4 (when the sound of the blow is played), a moment there, and up again */
export const strike=(p:number)=>p<.4?Math.pow(p/.4,2.6):p<.5?1:1-ease((p-.5)/.5);
const mid=(a:V3,b:V3):V3=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
/** Push away and draw back along a dished stone that slopes a little to the far end. */
const rub=(p:number,x:number):V3=>{const t=sway(p);return [x,mix(.245,.215,t),mix(.41,.66,t)];};
export type MotionId='grind'|'grindRotary'|'pound'|'scrape'|'wash'|'spin'|'weave'|'sew'|'basketry'|'felt'|'knead'|'knap'|'smith'|'till'|'sow'|'planting'|'reap'|'pick'|'chop'|'quarry'|'thresh'|'stir'|'shear'|'milk';
export const MOTIONS:Record<MotionId,Motion>={
 // kneeling at the saddle quern, the whole back behind the handstone
 grind:{legs:'kneel',lean:p=>mix(34,60,sway(p)),head:-22,root:p=>[0,0,mix(-.02,.05,sway(p))],L:p=>rub(p,-.12),R:p=>rub(p,.12),props:[{id:'quern',at:[0,0,.55]}],moving:(p,l,r)=>[{id:'handstone',at:[0,mid(l,r)[1]-.045,mid(l,r)[2]]}]},
 // one hand turns the upper stone by its peg, the other feeds the eye with grain
 grindRotary:{legs:'kneel',lean:p=>38+4*Math.cos(TAU*p),head:-18,R:p=>[.03+.13*Math.sin(TAU*p),.36,.44+.13*Math.cos(TAU*p)],L:p=>[-.12,.34+.05*sway(p*2%1),.42],props:[{id:'quernLower',at:[0,0,.44]}],moving:p=>[{id:'quernUpper',at:[0,.13,.44],rot:[0,TAU*p,0]}]},
 pound:{legs:'stand',lean:p=>mix(4,15,strike(p)),head:14,L:p=>[-.03,mix(.93,.72,strike(p)),.36],R:p=>[.03,mix(1.05,.84,strike(p)),.36],props:[{id:'mortar',at:[0,0,.38]}],moving:(p)=>[{id:'pestle',at:[0,mix(.55,.34,strike(p)),.37]}]},
 scrape:{legs:'lunge',lean:p=>mix(20,40,sway(p)),head:-4,L:p=>mix3([-.17,.72,.42],[-.17,.52,.68],sway(p)),R:p=>mix3([.17,.72,.42],[.17,.52,.68],sway(p)),props:[{id:'beam',at:[0,0,0]}],moving:(p,l,r)=>[{id:'fleshBlade',at:mid(l,r)}]},
 wash:{legs:'kneel',lean:p=>42+6*Math.sin(TAU*p),head:-14,L:p=>[-.1,.26+.05*sway(p),.45+.05*Math.cos(TAU*p)],R:p=>[.1,.26+.05*sway((p+.5)%1),.45-.05*Math.cos(TAU*p)],props:[{id:'tub',at:[0,0,.48]}]},
 // the left hand holds up the wool, the right draws the thread down with the turning spindle under it
 spin:{legs:'stand',lean:()=>3,head:8,L:()=>[-.23,1.06,.31],R:p=>[-.02,mix(.92,.62,p<.75?ease(p/.75):1-ease((p-.75)/.25)),.3],props:[{id:'distaff',at:[-.23,.86,.3]}],moving:(p,_l,r)=>[{id:'spindle',at:[r[0],r[1]-.24,r[2]+.02],rot:[0,TAU*p*9,0]}]},
 weave:{legs:'stand',lean:p=>8+3*sway(p),twist:p=>10*Math.sin(TAU*p),head:-2,L:p=>[mix(-.36,-.08,sway((p+.5)%1)),.84,.37],R:p=>[mix(.08,.36,sway((p+.5)%1)),.84,.37],props:[{id:'loom',at:[0,0,.5]}],moving:p=>[{id:'shuttle',at:[.28*Math.sin(TAU*p),.84,.42]}]},
 sew:{legs:'sit',lean:()=>20,head:20,L:()=>[-.12,.3,.3],R:p=>mix3([.03,.31,.31],[.24,.58,.26],sway(p)),props:[{id:'cloth',at:[-.02,.14,.28]}],moving:(_p,_l,r)=>[{id:'needle',at:r}]},
 basketry:{legs:'sit',lean:()=>22,head:18,L:p=>[-.17,.32,.32+.03*Math.sin(TAU*p)],R:p=>[.12+.06*Math.cos(TAU*p),.36+.05*sway(p),.33+.09*Math.sin(TAU*p)],props:[{id:'basket',at:[0,.12,.32]}]},
 felt:{legs:'kneel',lean:p=>mix(36,56,sway(p)),head:-16,L:p=>mix3([-.15,.16,.38],[-.15,.14,.62],sway(p)),R:p=>mix3([.15,.16,.38],[.15,.14,.62],sway(p)),props:[{id:'mat',at:[0,0,.52]}]},
 knead:{legs:'kneel',lean:p=>mix(36,50,strike(p)),head:-14,L:p=>[-.09,mix(.27,.17,strike(p)),mix(.38,.48,strike(p))],R:p=>[.09,mix(.27,.17,strike(p)),mix(.38,.48,strike(p))],props:[{id:'lump',at:[0,0,.47]}]},
 knap:{legs:'sit',lean:p=>mix(16,24,strike(p)),head:22,L:()=>[-.07,.3,.32],R:p=>mix3([.26,.62,.22],[.0,.4,.33],strike(p)),props:[{id:'core',at:[-.05,.29,.33]}],moving:(_p,_l,r)=>[{id:'hammerstone',at:r}]},
 smith:{legs:'lunge',lean:p=>mix(4,18,strike(p)),head:10,twist:p=>mix(-10,6,strike(p)),L:()=>[-.17,.58,.32],R:p=>mix3([.27,1.12,.18],[.13,.67,.4],strike(p)),tool:'hammer',tip:p=>mix3([.3,1.5,-.05],[.02,.56,.66],strike(p)),props:[{id:'anvil',at:[0,0,.66]},{id:'hotBar',at:[-.17,.58,.34],rot:[1.62,.52,0]}]},
 till:{legs:'lunge',lean:p=>mix(4,30,strike(p)),head:-6,twist:p=>mix(-8,6,strike(p)),root:p=>[0,0,mix(-.02,.08,strike(p))],R:p=>mix3([.16,1.12,.2],[.06,.56,.47],strike(p)),both:true,tool:'hoe',tip:p=>mix3([.3,1.8,-.15],[.12,.02,.98],strike(p))},
 // a hand into the basket, a wide throw
 sow:{legs:'lunge',lean:p=>mix(8,3,sway(p)),twist:p=>mix(14,-22,p<.5?ease(p*2):1-ease(p*2-1)),head:6,L:()=>[-.2,.66,.3],R:p=>mix3([-.06,.7,.33],[.52,.86,.24],p<.5?ease(p*2):1-ease(p*2-1)),props:[{id:'seedBasket',at:[-.19,.5,.3]}]},
 planting:{legs:'kneel',lean:p=>mix(40,54,sway(p)),head:-14,L:()=>[-.12,.08,.5],R:p=>mix3([.12,.2,.42],[.03,.04,.52],sway(p))},
 // bent to the crop: one hand holds the stalks, the sickle is drawn through them
 reap:{legs:'lunge',lean:p=>40+5*sway(p),head:-18,twist:p=>mix(10,-6,sway(p)),L:()=>[-.12,.36,.5],R:p=>mix3([.36,.38,.42],[-.02,.29,.5],strike(p)),tool:'sickle',tip:p=>mix3([.42,.32,.78],[-.22,.24,.74],strike(p)),props:[{id:'handful',at:[-.12,.12,.52]}]},
 pick:{legs:'stand',lean:p=>10+4*sway(p),head:4,L:()=>[-.2,.6,.27],R:p=>mix3([.16,.86,.4],[-.1,.66,.32],p<.6?0:Math.sin((p-.6)/.4*Math.PI)),props:[{id:'handBasket',at:[-.2,.36,.28]}]},
 chop:{legs:'lunge',lean:p=>mix(-6,24,strike(p)),head:-4,twist:p=>mix(-18,8,strike(p)),root:p=>[0,0,mix(-.04,.08,strike(p))],R:p=>mix3([.22,1.13,.03],[.08,.66,.46],strike(p)),both:true,tool:'axe',tip:p=>mix3([.42,1.72,-.42],[0,.52,1.12],strike(p))},
 quarry:{legs:'lunge',lean:p=>mix(-6,30,strike(p)),head:-4,twist:p=>mix(-12,6,strike(p)),root:p=>[0,0,mix(-.04,.08,strike(p))],R:p=>mix3([.18,1.18,.05],[.07,.58,.47],strike(p)),both:true,tool:'pick',tip:p=>mix3([.3,1.78,-.4],[0,.25,1.05],strike(p))},
 thresh:{legs:'lunge',lean:p=>mix(-3,26,strike(p)),head:-6,R:p=>mix3([.14,1.17,.14],[.06,.6,.46],strike(p)),both:true,tool:'flail',tip:p=>mix3([.1,1.8,-.1],[0,.1,1.02],strike(p)),props:[{id:'sheaf',at:[0,0,1.05]}]},
 stir:{legs:'stand',lean:()=>12,head:10,L:()=>[-.24,.55,.2],R:p=>[.05+.09*Math.sin(TAU*p),.66,.42+.07*Math.cos(TAU*p)],props:[{id:'pot',at:[0,0,.55]}],moving:(_p,_l,r)=>[{id:'paddle',at:[r[0]*.5,.24,.5+(r[2]-.42)*.5],rot:[-.18+(r[2]-.42),0,-(r[0]-.05)*.7]}]},
 // one hand after the other, down into the pail between the knees
 milk:{legs:'kneel',lean:()=>26,head:-2,L:p=>[-.07,mix(.46,.36,sway(p)),.46],R:p=>[.07,mix(.46,.36,sway((p+.5)%1)),.46],props:[{id:'pail',at:[0,0,.46]}]},
 shear:{legs:'kneel',lean:()=>34,head:-6,L:()=>[-.2,.42,.44],R:p=>mix3([.16,.5,.38],[-.04,.4,.52],sway(p)),props:[],moving:(_p,_l,r)=>[{id:'shears',at:r,rot:[1.3,0,0]}]},
};
/** Which motion a clip has, by the recipe in hand and the people's age. Null: the clip keeps its own poses. */
/** Work with the hands on an animal has no clip of its own: the keeper's own words say what it is (herds of every people, husbandry.ts). */
export const herdMotion=(reason?:string):MotionId|null=>reason?.startsWith('Milking')?'milk':reason?.startsWith('Shearing')?'shear':null;
export function motionFor(clip:ClipId,o:{recipe?:string;era?:number;field?:string}={}):MotionId|null{
 const r=o.recipe??'';
 switch(clip){
  case 'grind':return /gunpowder/i.test(r)?'pound':/Watermill|Windmill/.test(r)?null:(o.era??1)>=3?'grindRotary':'grind';
  case 'scrape':return /wash/i.test(r)?'wash':/extractTannin/.test(r)?'pound':'scrape';
  case 'spin':return 'spin';
  case 'weave':return /^sew/.test(r)?'sew':/basket/i.test(r)?'basketry':/^felt/.test(r)?'felt':'weave';
  case 'knead':return 'knead';case 'stir':return 'stir';case 'thresh':return 'thresh';case 'till':return 'till';case 'chop':return 'chop';case 'quarry':return 'quarry';
  case 'plant':return o.field==='plant'?'sow':'planting';
  case 'harvest':return o.field==='harvest'?'reap':'pick';
  case 'build':return r?'smith':null; // consolidating a bloom on the anvil; ordinary building keeps its mallet
  case 'craft':return /^(knapFlint|make(Flint|Stone|Antler)|makeBone)/.test(r)?'knap':/^(forge|cast|shoe|carburize|strike|mend(Coin)|make(Copper|Bronze|Iron|Steel))/.test(r)?'smith':/^(mix|dye|brewInk|pulp)/.test(r)?'pound':null;
  default:return null;
 }
}
const LEGS:Record<Legs,{l:V3;r:V3;y:number}>={
 stand:{l:[-4*D,0,-1.5*D],r:[5*D,0,1.5*D],y:-.002},lunge:{l:[-24*D,0,-1.8*D],r:[24*D,0,1.8*D],y:-.043},
 // shins on the ground behind; seated with the legs before the body
 kneel:{l:[66*D,0,-4*D],r:[66*D,0,4*D],y:-.262},sit:{l:[-80*D,0,-14*D],r:[-80*D,0,14*D],y:-.37}};
const _h=new Array(16).fill(0),_s=new Array(16).fill(0),_r=new Array(16).fill(0),_t=new Array(16).fill(0),ARM=Math.hypot(HAND_OFFSET[1],HAND_OFFSET[2]),ARM_TILT=Math.atan2(HAND_OFFSET[2],-HAND_OFFSET[1]);
/** Turn an arm that hangs down so that the hand points at `to` (unit frame), given the torso matrix; `hand` is where it then is. */
function aim(m:readonly number[],side:-1|1,to:V3):{rot:V3;hand:V3;miss:number}{
 const x=side*RIG_PIVOTS.armR[0],y=RIG_PIVOTS.armR[1]-RIG_PIVOTS.spine[1],s=[m[0]*x+m[4]*y+m[12],m[1]*x+m[5]*y+m[13],m[2]*x+m[6]*y+m[14]],d=[to[0]-s[0],to[1]-s[1],to[2]-s[2]],far=Math.hypot(d[0],d[1],d[2])||1;
 const c=local(m,d);return {rot:[Math.atan2(-c[2],-c[1])+ARM_TILT,0,Math.asin(Math.max(-1,Math.min(1,c[0])))],hand:[s[0]+d[0]/far*ARM,s[1]+d[1]/far*ARM,s[2]+d[2]/far*ARM],miss:Math.abs(far-ARM)};
}
/** A direction in the frame of the torso, as a unit vector. */
function local(m:readonly number[],d:readonly number[]):V3{const c=[0,1,2].map(i=>{const l=Math.hypot(m[i*4],m[i*4+1],m[i*4+2])||1;return (d[0]*m[i*4]+d[1]*m[i*4+1]+d[2]*m[i*4+2])/l;}),n=Math.hypot(c[0],c[1],c[2])||1;return [c[0]/n,c[1]/n,c[2]/n];}
export type MotionFrame={pose:Pose;props:WorkProp[];tool?:ItemId;/** how far each hand is from where it should be, metres (for tests) */miss:number};
/** The pose of a person at `phase` (0..1) of a motion, and the things that belong to it. */
export function motionFrame(id:MotionId,phase:number,cls:BodyClass='adult'):MotionFrame{
 const M=MOTIONS[id],p=phase-Math.floor(phase),S=BODY_CLASSES[cls],legs=LEGS[M.legs],off=M.root?.(p)??[0,0,0],root:V3=[off[0],off[1]+legs.y,off[2]];
 const spine:V3=[(M.lean(p)-S.stoop)*D,(M.twist?.(p)??0)*D,0],pose:Pose={parts:{hips:[0,0,0],spine,head:[(M.head??0)*D-S.stoop*.8*D,0,0],armL:[0,0,0],armR:[0,0,0],legL:[...legs.l],legR:[...legs.r]},root,rootRot:[0,0,0],itemR:[0,0,0],itemL:[0,0,0]};
 // the torso as boneMatrices will build it, for a grown body; children are the same shape made smaller, and the work shrinks with them
 composeEuler(_r,root,[0,0,0],1);composeEuler(_t,RIG_PIVOTS.hips,[0,0,0],1);mul(_h,_r,_t);composeEuler(_t,[0,0,0],[M.lean(p)*D,spine[1],0],[S.width,1,S.width]);mul(_s,_h,_t);
 const R=aim(_s,1,M.R?.(p)??[.24,.5,.05]);pose.parts.armR=R.rot;let l=M.L?.(p)??[-.24,.5,.05] as V3;
 if(M.tool&&M.tip){ // the tool lies from the hand to its working end
  const t=M.tip(p),d:V3=[t[0]-R.hand[0],t[1]-R.hand[1],t[2]-R.hand[2]],c=local(_s,d),n=Math.hypot(d[0],d[1],d[2])||1;pose.itemR=[Math.atan2(c[2],c[1]),0,-Math.asin(Math.max(-1,Math.min(1,c[0])))];
  if(M.both)l=[R.hand[0]-d[0]/n*BUTT,R.hand[1]-d[1]/n*BUTT,R.hand[2]-d[2]/n*BUTT];
 }
 const L=aim(_s,-1,l);pose.parts.armL=L.rot;
 return {pose,props:[...(M.props??[]),...(M.moving?.(p,L.hand,R.hand)??[])],tool:M.tool,miss:Math.max(R.miss,L.miss)};
}
/** from the leading hand to the other, along the shaft */
const BUTT=.2;

// ---- The things of the work, in plain shapes. Base of each at its own origin.
const B=(col:string,shape:Part['shape'],size:V3,pos:V3,lod:LodTier=1,rot?:V3,sides?:number):RigPart=>({...part(shape,'cloth',size,pos,lod,rot,sides),slot:'wood' as RigSlot,col});
const STONE='#8d877b',PALE='#a8a295',DARK='#6b665c',FLOUR='#efe7d2',GRAIN='#d3b768',WOOD='#7d5c3a',WICKER='#a67f49',HIDE='#b89468',WOOL='#e6dfcc',CLOTH='#cdbb96',CLAY='#a5694a',IRON='#5b5d60',GLOW='#e8843a',STRAW='#d6b45c';
export const WORK_PROPS:Record<WorkPropId,()=>RigPart[]>={
 quern:()=>[B(STONE,'box',[.36,.13,.66],[0,.02,0],1,[.06,0,0]),B(DARK,'box',[.42,.05,.5],[0,0,0],1),B(PALE,'box',[.27,.02,.56],[0,.145,.0],1,[.06,0,0]),B(FLOUR,'box',[.25,.012,.16],[0,.142,.25],1,[.06,0,0]),
  // flour gathers on a cloth at the far end, the grain waits in a basket
  B(CLOTH,'cylinder',[.5,.012,.5],[0,.002,.5],1,undefined,9),B(FLOUR,'cone',[.3,.09,.3],[0,.012,.47],1,undefined,9),B(WICKER,'cylinder',[.2,.12,.26],[.34,0,.05],1,undefined,8),B(GRAIN,'cylinder',[.22,.02,.22],[.34,.115,.05],0,undefined,8)],
 handstone:()=>[B(PALE,'box',[.34,.055,.11],[0,0,0],1),B(PALE,'cylinder',[.1,.3,.1],[-.15,.03,0],1,[0,0,-Math.PI/2],7)],
 quernLower:()=>[B(CLOTH,'cylinder',[.8,.01,.8],[0,0,0],1,undefined,10),B(FLOUR,'cylinder',[.6,.03,.6],[0,.005,0],1,undefined,10),B(STONE,'cylinder',[.46,.13,.44],[0,0,0],1,undefined,12),B(WICKER,'cylinder',[.2,.12,.26],[-.42,0,-.05],1,undefined,8),B(GRAIN,'cylinder',[.22,.02,.22],[-.42,.115,-.05],0,undefined,8)],
 quernUpper:()=>[B(PALE,'cylinder',[.44,.11,.4],[0,0,0],1,undefined,12),B(DARK,'cylinder',[.09,.012,.09],[0,.108,0],0,undefined,7),B(WOOD,'cylinder',[.035,.14,.03],[.03,.09,.13],1,undefined,5)],
 beam:()=>[B(WOOD,'cylinder',[.2,1.15,.17],[0,.06,1.12],1,[-.98,0,0],8),B(WOOD,'box',[.05,.62,.05],[-.12,0,.42],1,[-.06,0,.14]),B(WOOD,'box',[.05,.62,.05],[.12,0,.42],1,[-.06,0,-.14]),B(HIDE,'box',[.4,.78,.03],[0,.24,.99],1,[-.98,0,0]),B(HIDE,'box',[.03,.6,.24],[-.2,.12,1.02],1,[-.98,0,0]),B(HIDE,'box',[.03,.6,.24],[.2,.12,1.02],1,[-.98,0,0])],
 fleshBlade:()=>[B(WOOD,'cylinder',[.035,.44,.035],[-.22,0,0],1,[0,0,-Math.PI/2],5),B(DARK,'box',[.24,.012,.06],[0,-.02,.02],1,[.6,0,0])],
 distaff:()=>[B(WOOD,'cylinder',[.022,.52,.02],[0,0,0],1,undefined,5),B(WOOL,'sphere',[.13,.22,.13],[0,.3,0],1)],
 spindle:()=>[B(WOOD,'cylinder',[.016,.2,.012],[0,0,0],1,undefined,5),B(CLAY,'cylinder',[.075,.02,.075],[0,.02,0],1,undefined,8),B(WOOL,'sphere',[.05,.09,.05],[0,.06,0],1),B(WOOL,'box',[.007,.1,.007],[0,.18,0],0)],
 loom:()=>[B(WOOD,'box',[.05,1.5,.05],[-.5,0,0],1),B(WOOD,'box',[.05,1.5,.05],[.5,0,0],1),B(WOOD,'cylinder',[.06,1.12,.06],[-.56,1.42,0],1,[0,0,-Math.PI/2],6),B(WOOD,'box',[1.02,.035,.035],[0,.7,.03],1),B(CLOTH,'box',[.8,.5,.02],[0,.9,0],1),...Array.from({length:9},(_,i)=>B(WOOL,'box',[.012,.78,.012],[-.36+i*.09,.13,0],1)),...Array.from({length:5},(_,i)=>B(CLAY,'cylinder',[.09,.07,.09],[-.32+i*.16,.07,0],1,undefined,6))],
 shuttle:()=>[B(WOOD,'box',[.2,.035,.04],[0,-.02,0],1)],
 mat:()=>[B(WICKER,'box',[.72,.03,.66],[0,0,0],1),B(WOOL,'box',[.58,.06,.5],[0,.03,0],1)],
 tub:()=>[B(WOOD,'cylinder',[.5,.24,.6],[0,0,0],1,undefined,10),B('#7f97a0','cylinder',[.52,.012,.52],[0,.215,0],1,undefined,10),B(WOOL,'sphere',[.24,.1,.2],[.02,.18,0],1)],
 lump:()=>[B(WOOD,'box',[.5,.05,.42],[0,0,0],1),B(CLAY,'sphere',[.26,.15,.24],[0,.03,0],1)],
 dough:()=>[B(WOOD,'box',[.5,.05,.42],[0,0,0],1),B(FLOUR,'sphere',[.28,.13,.24],[0,.03,0],1)],
 cloth:()=>[B(HIDE,'box',[.48,.05,.36],[0,0,0],1,[.1,0,0]),B(HIDE,'box',[.2,.04,.3],[-.28,-.05,.05],1,[.1,0,.5])],
 basket:()=>[B(WICKER,'cylinder',[.24,.2,.32],[0,0,0],1,undefined,9),...[-.12,0,.12].map(x=>B(STRAW,'box',[.012,.24,.012],[x,.16,.1-Math.abs(x)*.5],1,[.2,0,-x*2]))],
 handBasket:()=>[B(WICKER,'cylinder',[.2,.15,.28],[0,0,0],1,undefined,8),B('#8c3340','cylinder',[.23,.02,.23],[0,.14,0],0,undefined,8),B(WICKER,'box',[.02,.12,.02],[-.12,.14,0],0,[0,0,-.5]),B(WICKER,'box',[.02,.12,.02],[.12,.14,0],0,[0,0,.5])],
 seedBasket:()=>[B(WICKER,'cylinder',[.24,.15,.32],[0,0,0],1,undefined,8),B(GRAIN,'cylinder',[.27,.02,.27],[0,.135,0],1,undefined,8)],
 needle:()=>[B('#eee6d2','box',[.012,.09,.012],[0,-.05,0],0),B(WOOL,'box',[.006,.2,.006],[-.02,-.25,.02],0,[.1,0,-.1])],
 core:()=>[B('#4c4a47','sphere',[.13,.12,.12],[0,-.02,0],1),B('#6d6a64','box',[.07,.06,.05],[.03,.05,.02],1,[.4,.5,.2]),B('#5a5854','box',[.3,.012,.24],[.04,-.27,.08],0)],
 hammerstone:()=>[B(PALE,'sphere',[.1,.09,.1],[0,-.06,.01],1)],
 anvil:()=>[B(WOOD,'cylinder',[.36,.36,.34],[0,0,0],1,undefined,9),B(IRON,'box',[.3,.12,.18],[0,.36,0],1),B(IRON,'cone',[.12,.2,.12],[.15,.43,0],1,[0,0,-Math.PI/2],6)],
 hotBar:()=>[B(IRON,'box',[.03,.24,.03],[0,0,0],1),B(GLOW,'box',[.045,.2,.045],[0,.22,0],1)],
 mortar:()=>[B(WOOD,'cylinder',[.26,.44,.34],[0,0,0],1,undefined,9),B(DARK,'cylinder',[.25,.012,.25],[0,.435,0],1,undefined,9)],
 pestle:()=>[B(WOOD,'cylinder',[.075,.34,.045],[0,0,0],1,undefined,6),B(WOOD,'cylinder',[.045,.5,.045],[0,.3,0],1,undefined,6)],
 pot:()=>[...[0,1,2].map(i=>B(DARK,'box',[.12,.12,.12],[Math.sin(i*2.1)*.19,0,Math.cos(i*2.1)*.19],1,[0,i,0])),B(CLAY,'sphere',[.42,.36,.42],[0,.08,0],1),B(CLAY,'cylinder',[.3,.06,.34],[0,.38,0],1,undefined,10),B('#b58a4a','cylinder',[.28,.012,.28],[0,.432,0],1,undefined,10)],
 paddle:()=>[B(WOOD,'cylinder',[.028,.62,.028],[0,0,0],1,undefined,5)],
 sheaf:()=>[B(STRAW,'cylinder',[.3,.62,.2],[-.31,.1,-.05],1,[0,.2,-Math.PI/2],8),B(STRAW,'cylinder',[.26,.6,.2],[-.28,.09,.2],1,[0,-.15,-Math.PI/2],8),B(WICKER,'cylinder',[.27,.03,.27],[-.02,.1,-.05],0,[0,.2,-Math.PI/2],8)],
 handful:()=>[B(STRAW,'cylinder',[.05,.42,.1],[0,0,0],1,[-.12,0,.05],6),B(GRAIN,'cylinder',[.09,.12,.13],[.02,.4,-.05],1,[-.12,0,.05],6)],
 pail:()=>[B(WOOD,'cylinder',[.24,.22,.28],[0,0,0],1,undefined,9),B('#f3eee0','cylinder',[.22,.012,.22],[0,.2,0],1,undefined,9)],
 shears:()=>[B(IRON,'box',[.02,.2,.012],[-.012,0,0],1,[0,0,.08]),B(IRON,'box',[.02,.2,.012],[.012,0,0],1,[0,0,-.08])],
};
