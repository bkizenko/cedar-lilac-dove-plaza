/** Working places of the first ages. The shelter shows whose village it is; what stands in it shows the trade from afar: a dome and a stack of pots,
 *  a furnace and its bellows, tan pits, hanging fish. Real sizes, and only what the work needs. */
import type {CivId} from '../../civStyles';
import {wob,type Build,type P2,type V3} from '../shell';
import {round,wall} from '../walls';
import {gable,loft} from '../roofs';
import {basket,bench,hangRack,hearthRing,herbs,hideFrame,jar,ladder,loom,mortar,oven,put,quern,sack,stones,woodpile} from '../props';
import type {People} from './peoples';
import {cover,roundHouse,type Site} from './plans';
import {MAKE,frameRoof,shelter,type Make} from './shelters';
import {HALLS,barracks,stables,temple} from './halls';
import {AGE_WORKS} from './ages';
import {LAND} from './land';
import {store,well,cistern,market,watchtower} from './civic';

export type WorkCtx={b:Build;S:Site;civ:CivId;people:People;lit:boolean;open:boolean;join?:number;axis?:string;waterSide?:string;mourning:boolean};
export const makeOf=(c:WorkCtx):Make=>MAKE[c.civ][Math.min(3,Math.max(0,c.S.era))];
const door=(c:WorkCtx,x=0,w=1.4)=>{c.b.entry={x,z:c.S.d/2,width:w};};
const sideOf=(b:Build,n='flip')=>b.pick(n,[-1,1]);
/** A work bench or table. */
export const table=(b:Build,x:number,z:number,w:number,d:number,yaw=0,h=.72,mat='b.plank')=>{if(!b.small)return;put(b,x,0,z,yaw,m=>{m(mat).box(0,h-.07,0,w,.07,d,{bottom:true});if(b.near)for(const sx of [-1,1])for(const sz of [-1,1])m('b.timber').log([sx*(w/2-.08),0,sz*(d/2-.07)],[sx*(w/2-.1),h-.05,sz*(d/2-.08)],.035,.035,4,{cap:false});});};
/** Shelf with rows of pots: the potter's sign. */
export const potShelf=(b:Build,x:number,z:number,w:number,yaw=0,rows=3,mat='b.clay')=>{if(!b.small)return;put(b,x,0,z,yaw,m=>{for(const s of [-1,1])m('b.timber').log([s*w/2,0,0],[s*w/2,.45+rows*.42,0],.04,.035,b.n(5,4));for(let r=0;r<rows;r++){const y=.3+r*.44;m('b.plank').box(0,y,0,w,.04,.32,{bottom:true});const n=b.near?Math.round(w/.26):Math.round(w/.5);for(let i=0;i<n;i++){const u=-w/2+w*(i+.5)/n,k=.09+.03*wob(i,r,3);if(b.near)m(r%2?'b.daub':mat).lathe(u,y+.04,0,[[k*.55,0],[k,.1],[k*.95,.17],[k*.5,.25],[k*.6,.29]],6);else m(mat).box(u,y+.04,0,.2,.24,.2,{taper:.7});}}});};
export const heap=(b:Build,x:number,z:number,r:number,h:number,mat:string,seed=1)=>{if(!b.small)return;const n=b.n(9,6);b.m(mat).lathe(x,0,z,[[r,0],[r*.8,h*.35],[r*.42,h*.8],[0,h]],n,{tone:.95+.05*wob(seed,1,1)});};
/** Clay pit or vat sunk in the ground with dark liquor. */
const pit=(b:Build,x:number,z:number,r:number,rim='b.stone',liquid='b.liquor')=>{if(b.far)return;const n=b.n(11,7);b.m(rim).lathe(x,0,z,[[r*1.25,0],[r*1.15,.14],[r*.98,.16],[r*.94,.05]],n);b.m(liquid).lathe(x,.09,z,[[r*.96,0],[0,.004]],n);};
/** Stretched bag bellows with a clay nozzle, lying along +X toward the fire. */
const bellows=(b:Build,x:number,z:number,yaw:number)=>{if(!b.small)return;put(b,x,0,z,yaw,m=>{for(const s of [-1,1]){m('b.hide').lathe(-.25,.05,s*.2,[[.2,0],[.24,.16],[.17,.34],[.05,.42]],b.n(8,5),{squash:.85});if(b.near)m('b.timber').log([-.25,.46,s*.2],[-.32,.95,s*.2],.018,.018,4);}m('b.clay').log([-.05,.13,0],[.5,.12,0],.06,.05,b.n(6,4));});};
const chipHeap=(b:Build,x:number,z:number,mat='b.pale')=>{if(!b.near)return;const s=b.m(mat);for(let i=0;i<14;i++){const a=i*2.4,r=.12+.42*Math.sqrt(i/14);s.box(x+Math.cos(a)*r,0,z+Math.sin(a)*r,.09,.02,.05,{yaw:a});}};
const post=(b:Build,x:number,z:number,h:number,r=.07)=>{if(b.small)b.m('b.timber').log([x,0,z],[x,h,z],r,r*.85,b.n(6,4));};
/** Bones and horns at the trade's edge. */
const bones=(b:Build,x:number,z:number)=>{if(!b.near)return;const s=b.m('b.bone');for(let i=0;i<6;i++){const a=i*1.9;s.log([x+Math.cos(a)*.25,.05,z+Math.sin(a)*.2],[x+Math.cos(a)*.25+Math.cos(a*3)*.3,.06,z+Math.sin(a)*.2+Math.sin(a*3)*.25],.03,.025,5);}s.lathe(x+.1,0,z+.1,[[.1,0],[.13,.1],[.07,.22]],6,{squash:.8});};

// --------------------------------------------------------------------------------------------- crafts
function workshop(c:WorkCtx){const {b,S}=c,k=makeOf(c),w=S.w-.85,d=S.d*.5,z=-S.d/2+d/2+.42,f=sideOf(b);shelter(b,k,{z,w,d,h:2.4});door(c,-f*w*.2);
 b.step(.9,()=>{table(b,f*w*.24,z+.1,1.5,.62);if(b.near){b.m('b.stone').box(f*w*.24-.35,.72,z+.1,.26,.1,.16);b.m('b.timber').log([f*w*.24+.1,.76,z],[f*w*.24+.55,.78,z+.15],.02,.02,4);b.m('b.metal').box(f*w*.24+.52,.77,z+.16,.1,.05,.18);}
  // chopping block, a log on trestles being hewn
  b.m('b.timber').lathe(-f*w*.3,0,S.d*.2,[[.26,0],[.24,.46],[0,.47]],b.n(9,6),{smooth:false});if(b.near)b.m('b.timber').log([-f*w*.3,.45,S.d*.2],[-f*w*.3+.38,.98,S.d*.2+.1],.02,.025,5);
  const x=f*w*.16,zz=S.d*.27;for(const s of [-1,1])if(b.small)for(const q of [-1,1])b.m('b.timber').log([x+s*.62,0,zz+q*.26],[x+s*.62,.62,zz-q*.1],.04,.035,4);b.m('b.timber').log([x-1.05,.62,zz],[x+1.05,.62,zz],.13,.115,b.n(7,5),{capTone:1.45});chipHeap(b,x+.2,zz+.35);
  if(b.near)for(let i=0;i<5;i++)b.m('b.timber').log([-w*.42+i*.13,0,z-d*.2],[-w*.42+i*.1,2.15,z-d/2+.22],.028,.024,5);basket(b,[-f*w*.1,z-d*.12],.22,.26,'b.pale');});}
function forge(c:WorkCtx){const {b,S,lit}=c,k=makeOf(c),w=S.w-1,d=S.d*.5,z=-S.d/2+d/2+.45,f=sideOf(b);shelter(b,k,{z,w,d,h:2.5,walls:['back']});door(c,-f*w*.22);
 b.step(.9,()=>{ // shaft of clay, waist high to chest high as metal and age demand
  const x=f*w*.25,H=S.era>=2?1.75:1.25,r=S.era>=2?.52:.45,zf=z+d*.02;b.m('b.oven').lathe(x,0,zf,[[r,0],[r*.94,H*.4],[r*.66,H*.86],[r*.72,H]],b.n(12,8,5));if(b.small)b.m('recess').lathe(x,H-.05,zf,[[r*.62,0],[0,.01]],b.n(10,6));const m=b.m(lit?'fire':'recess');m.quad([x-.17,.04,zf+r*.98],[x+.17,.04,zf+r*.98],[x+.13,.42,zf+r*.93],[x-.13,.42,zf+r*.93],[0,.1,1]);if(lit&&b.small)b.m('fire').lathe(x,H-.03,zf,[[r*.5,0],[0,.06]],7);
  bellows(b,x-f*1.0,zf+.12,f>0?0:Math.PI);
  // anvil: a stone in the first ages, an iron block on a stump later
  const ax=-f*w*.08,az=S.d*.18;b.m('b.timber').lathe(ax,0,az,[[.27,0],[.25,.5],[0,.51]],b.n(9,6),{smooth:false});b.m(S.era>=2?'b.metal':'b.stone').box(ax,.5,az,.34,.17,.22,{taper:.92});if(b.near){b.m('b.timber').log([ax+.05,.69,az],[ax+.5,.72,az+.14],.02,.02,5);b.m('b.metal').box(ax+.03,.66,az-.03,.12,.09,.09);}
  heap(b,f*w*.42,S.d*.2,.46,.42,'b.char');heap(b,f*w*.18,S.d*.36,.32,.16,'b.slag',2);jar(b,[-f*w*.32,z+d*.3],.26,.62,'b.clay');table(b,-f*w*.34,z-d*.18,1.25,.5);
  if(b.near)for(let i=0;i<5;i++)b.m('b.metal').box(-f*w*.34-.4+i*.2,.72,z-d*.18,.13,.05,.3,{yaw:.1*i});woodpile(b,[-f*w*.38,S.d*.33,0],1.1,.55);});}
function kiln(c:WorkCtx){const {b,S,lit}=c,k=makeOf(c),f=sideOf(b);door(c,-f*S.w*.2);b.ground.polys.push([{x:-1.6,z:-1.6},{x:1.6,z:-1.6},{x:1.6,z:1.4},{x:-1.6,z:1.4}]);b.ground.round=true;
 b.step(.2,()=>{const x=f*S.w*.16,z=-S.d*.12,r=S.w*.29,H=S.era>=2?2.25:1.85;b.m('b.stone').lathe(x,0,z,[[r*1.1,0],[r*1.05,.42]],b.n(14,9,6));b.m('b.oven').lathe(x,.4,z,[[r,0],[r*.98,H*.3],[r*.72,H*.66],[r*.34,H*.82],[r*.36,H*.95]],b.n(14,9,6));if(b.small)b.m('recess').lathe(x,.4+H*.9,z,[[r*.32,0],[0,.01]],8);
  // stoke hole in front, loading door plugged with clay slabs
  b.m('recess').quad([x-.3,0,z+r*1.13],[x+.3,0,z+r*1.13],[x+.24,.5,z+r*1.07],[x-.24,.5,z+r*1.07],[0,.1,1],.8);if(lit)b.m('fire').quad([x-.2,.02,z+r*1.15],[x+.2,.02,z+r*1.15],[x+.12,.32,z+r*1.12],[x-.12,.32,z+r*1.12],[0,.1,1]);if(b.near){b.m('b.stone').bar([x-.42,.5,z+r*1.02],[x+.42,.5,z+r*1.02],.2,.14);for(let i=0;i<3;i++)b.m('b.brick').box(x,.62+i*.2,z+r*.98-i*.02,.62-.06*i,.19,.12);}
  woodpile(b,[x-f*.1,z+r+.95,.1],1.2,.5,3);});
 b.step(.9,()=>{potShelf(b,-f*S.w*.3,-S.d*.22,1.25,0,3);heap(b,-f*S.w*.32,S.d*.22,.42,.26,'b.ash');for(let i=0;i<(b.near?4:0);i++)jar(b,[-f*S.w*.38+f*i*.32,S.d*.04+.12*wob(i,1,2)],.13,.3+.06*wob(i,2,2));});void k;}
function potter(c:WorkCtx){const {b,S}=c,k=makeOf(c),w=S.w-.75,d=S.d*.52,z=-S.d/2+d/2+.4,f=sideOf(b);shelter(b,k,{z,w,d,h:2.3});door(c,-f*w*.2);
 b.step(.9,()=>{potShelf(b,f*w*.2,z-d*.25,w*.5,0,3);const x=-f*w*.16,zz=z+d*.32;if(S.era>=1){b.m('b.timber').lathe(x,0,zz,[[.16,0],[.1,.3],[.42,.34],[.42,.41],[0,.42]],b.n(12,7),{smooth:false});}else b.m('b.weave').lathe(x,0,zz,[[.4,0],[.4,.06],[0,.07]],b.n(10,6));if(b.small)jar(b,[x,zz,0,S.era>=1?.42:.07],.17,.34,'b.daub');
  heap(b,f*w*.32,S.d*.27,.48,.42,'b.daub');jar(b,[f*w*.06,S.d*.32],.22,.4);if(b.near){put(b,-f*w*.24,0,S.d*.36,.2,m=>{m('b.plank').box(0,.1,0,1.1,.04,.36);for(let i=0;i<4;i++)m('b.daub').lathe(-.4+i*.27,.14,0,[[.06,0],[.1,.09],[.05,.2],[.07,.23]],6);});bench(b,[x,zz+.55],.6);}});}
function weaver(c:WorkCtx){const {b,S}=c,k=makeOf(c),w=S.w-.75,d=S.d*.54,z=-S.d/2+d/2+.4,f=sideOf(b);shelter(b,k,{z,w,d,h:2.4});door(c,-f*w*.2);
 b.step(.9,()=>{loom(b,[f*w*.2,z+d*.05,0],Math.min(1.5,w*.45),1.9);hangRack(b,[-f*w*.24,S.d*.27,.15],1.2,1.45,'yarn',1,2);basket(b,[f*w*.04,S.d*.18],.24,.28,'b.pale');basket(b,[f*w*.3,S.d*.24],.2,.24,'b.cloth');bench(b,[f*w*.2,z+d*.42],.9);hangRack(b,[f*w*.22,S.d*.38],1.1,1.3,'cloth',1,1);});}
function tailor(c:WorkCtx){const {b,S}=c,k=makeOf(c),w=S.w-.75,d=S.d*.5,z=-S.d/2+d/2+.4,f=sideOf(b);shelter(b,k,{z,w,d,h:2.35});door(c,-f*w*.2);
 b.step(.9,()=>{table(b,f*w*.18,z+.05,1.35,.6);if(b.near){b.m('b.cloth').box(f*w*.18-.2,.72,z+.05,.6,.05,.42);b.m('b.hide').box(f*w*.18+.36,.72,z,.4,.07,.36);}hangRack(b,[-f*w*.18,S.d*.25,.1],1.55,1.5,'cloth',1,1);hideFrame(b,[f*w*.32,S.d*.3,-f*.3],1,1.3);basket(b,[-f*w*.3,z],.2,.24,'b.fur');bench(b,[f*w*.12,z+d*.38],.9);});}
function tanner(c:WorkCtx){const {b,S}=c,k=makeOf(c),w=S.w*.52,d=S.d*.42,f=sideOf(b),z=-S.d/2+d/2+.42,x=f*(S.w/2-w/2-.38);shelter(b,k,{x,z,w,d,h:2.15,walls:['back']});door(c,0);
 b.step(.4,()=>{pit(b,-f*S.w*.25,-S.d*.1,.44);pit(b,-f*S.w*.02,S.d*.14,.4);if(S.w>3.5)pit(b,-f*S.w*.3,S.d*.2,.38);});
 b.step(.9,()=>{hideFrame(b,[f*S.w*.29,S.d*.2,-.2],1.05,1.45);hideFrame(b,[-f*S.w*.3,-S.d*.36,.1],1,1.4);if(b.small){b.m('b.timber').log([x-.3,.75,z+.3],[x-.2,.05,z+1.15],.16,.14,b.n(7,5));b.m('b.hide').log([x-.28,.79,z+.36],[x-.24,.42,z+.82],.18,.17,b.n(8,5),{cap:false,from:0,to:.5});}heap(b,x+f*.3,z,.36,.36,'b.bark');});}
function butcher(c:WorkCtx){const {b,S}=c,k=makeOf(c),w=S.w*.6,d=S.d*.42,f=sideOf(b),z=-S.d/2+d/2+.42,x=f*(S.w/2-w/2-.38);shelter(b,k,{x,z,w,d,h:2.2,walls:['back']});door(c,0);
 b.step(.9,()=>{const X=-f*S.w*.24,Z=S.d*.08;if(b.small){for(const s of [-1,1]){b.m('b.timber').log([X+s*.75,0,Z-.3],[X+s*.62,2.05,Z],.05,.045,b.n(5,4));b.m('b.timber').log([X+s*.75,0,Z+.3],[X+s*.62,2.05,Z],.05,.045,b.n(5,4));}b.m('b.timber').log([X-.85,2.02,Z],[X+.85,2.04,Z],.055,.05,b.n(6,4));
   for(const u of [-.32,.3]){b.m('b.meat').lathe(X+u,.72,Z,[[.03,0],[.12,.16],[.2,.5],[.17,.9],[.07,1.18]],b.n(8,5),{squash:.62});if(b.near){b.m('b.bone').log([X+u,1.88,Z],[X+u,2.05,Z],.02,.02,4);for(let i=0;i<4;i++)b.m('b.pale').bar([X+u-.12,1.15+i*.09,Z+.115],[X+u+.12,1.15+i*.09,Z+.115],.02,.025);}}}
  b.m('b.timber').lathe(x,0,z+.1,[[.36,0],[.34,.6],[0,.61]],b.n(10,6),{smooth:false});if(b.near){b.m('b.meat').box(x-.05,.61,z+.1,.32,.13,.2,{taper:.8});b.m('b.metal').box(x+.22,.62,z+.16,.2,.03,.07);}hangRack(b,[x,z+d*.52],w*.7,1.75,'meat',1,3);hideFrame(b,[f*S.w*.26,S.d*.3,0],1,1.25);bones(b,-f*S.w*.3,S.d*.34);jar(b,[-f*S.w*.05,S.d*.3],.17,.34);});}
function dryrack(c:WorkCtx){const {b,S}=c,w=S.w-.75,f=sideOf(b);door(c);b.ground.piers.push({x:-w/2,z:0,r:.06},{x:w/2,z:0,r:.06});
 b.step(.1,()=>{hangRack(b,[0,-S.d*.2],w,1.85,'fish',b.near?2:1,1);hangRack(b,[-f*w*.2,S.d*.2],w*.5,1.55,'meat',1,2);if(b.far)b.m('b.hide').box(0,.9,-S.d*.15,w*.9,.8,.2);});
 b.step(.8,()=>{gable(b,{...cover(c.people.ground==='arid'?'reed':'bark',b),axis:'x',len:w-.1,span:.95,y:1.95,rise:.3,eave:.14,verge:.05,cz:-S.d*.2,ridge:'none',seed:2});hideFrame(b,[f*w*.32,S.d*.22,-f*.15],1.05,1.4);basket(b,[f*w*.04,S.d*.32],.2,.24,'b.pale');hearthRing(b,[-f*w*.2,S.d*.24],.26,c.lit);});}
function smokehouse(c:WorkCtx){const {b,S,lit}=c,k=makeOf(c),f=sideOf(b);
 // a tight little house with a gap under the ridge; smoke leaks there
 const s:Site={...S,w:S.w*.78,d:S.d*.78,floors:1};b.step(0,()=>{const r=Math.min(s.w,s.d)/2-.35,l=round(r,r,b.n(12,8,6),f*.35,-.32),mat=k.wall==='logs'||k.wall==='pole'||k.wall==='plank'?'b.logs':k.wall==='stone'||k.wall==='block'?'b.stone':'b.daub',ds=l.front(f*.35);b.ground.polys.push(l.pts.map(p=>({x:p[0],z:p[1]})));b.ground.round=true;b.step(.1,()=>wall(b,l,{mat,h:2.05,rough:.04,batter:.06,openings:[{s:ds,w:.72,y0:.1,y1:1.55,deep:.22}],seed:4,thick:.2}));
  b.step(.7,()=>{const R=round(r-.05,r-.05,b.n(12,8,6),f*.35,-.32);loft(b,{...cover(k.kind==='flat'||k.roof==='tile'?'thatch':k.roof,b),mat:cover(k.kind==='flat'?'thatch':k.roof,b).mat,sharp:false,ribs:0,o:R,cx:f*.35,cz:-.32,y:2.14,rise:r*1.15,eave:.34,rough:.03,seed:5});if(b.small)b.m('b.char').lathe(f*.35,2.02,-.32,[[r*.96,0],[r*.9,.14]],b.n(12,8));});if(b.small)b.step(.88,()=>b.m('b.door').quad([f*.35-.36,.1,-.32+r+.02],[f*.35-.2,.1,-.32+r+.5],[f*.35-.2,1.5,-.32+r+.46],[f*.35-.36,1.55,-.32+r-.02],[f>0?1:1,0,.3],.95));});
 b.step(.9,()=>{hangRack(b,[-f*S.w*.26,S.d*.1,Math.PI/2],1.5,1.55,'fish',1,3);woodpile(b,[-f*S.w*.2,S.d*.38],1.3,.6,2);if(lit&&b.small)b.m('fire').quad([f*.35-.16,.12,-.32+Math.min(s.w,s.d)/2-.52],[f*.35+.16,.12,-.32+Math.min(s.w,s.d)/2-.52],[f*.35+.08,.36,-.32+Math.min(s.w,s.d)/2-.54],[f*.35-.08,.36,-.32+Math.min(s.w,s.d)/2-.54],[0,0,1]);});door(c,f*.35,.9);}
function bakery(c:WorkCtx){const {b,S,lit}=c,k=makeOf(c),f=sideOf(b),r=S.w*.21;door(c,-f*.4);b.step(.15,()=>oven(b,[f*S.w*.2,-S.d*.08,0],r,lit,'b.oven'));if(b.far)b.m('b.oven').lathe(f*S.w*.2,0,-S.d*.08,[[r*1.1,0],[r,.6],[r*.6,1.1],[0,1.3]],6);
 shelter(b,{...k,kind:k.kind==='cone'?'gable':k.kind},{z:-S.d*.16,w:S.w-.75,d:S.d*.56,h:2.35,walls:[]});
 b.step(.9,()=>{table(b,-f*S.w*.22,-S.d*.14,1.15,.55);if(b.near)for(let i=0;i<5;i++)b.m('b.straw').lathe(-f*S.w*.22-.4+i*.2,.72,-S.d*.14+.08*(i%2),[[.1,0],[.1,.05],[0,.09]],7,{tone:.8});quern(b,[-f*S.w*.28,S.d*.2]);jar(b,[-f*S.w*.08,-S.d*.3],.2,.5);sack(b,[-f*S.w*.36,-S.d*.26]);woodpile(b,[f*S.w*.18,S.d*.36],1.3,.5,4);});}
function hearth(c:WorkCtx){const {b,S,lit}=c;door(c,0,1);b.ground.polys.push([{x:-.6,z:-.6},{x:.6,z:-.6},{x:.6,z:.6},{x:-.6,z:.6}]);hearthRing(b,[0,0],.55,lit);if(b.far){b.m('b.stone').lathe(0,0,0,[[.62,0],[.5,.16],[0,.18]],6);if(lit)b.m('fire').lathe(0,.14,0,[[.22,0],[0,.45]],4);return;}
 b.step(.6,()=>{if(b.yes('tripod',.65)){for(let i=0;i<3;i++){const a=i*2.094+.5;b.m('b.timber').log([Math.cos(a)*.78,0,Math.sin(a)*.78],[-Math.cos(a)*.06,1.62,-Math.sin(a)*.06],.032,.026,b.n(5,4));}if(b.near)b.m('b.char').log([0,1.5,0],[0,.92,0],.008,.008,3,{cap:false});jar(b,[0,0,0,.5],.2,.36,S.era>=2?'b.metal':'b.clay');}
  else{for(const s of [-1,1])b.m('b.timber').log([s*.72,0,0],[s*.72,.98,0],.035,.03,b.n(5,4));b.m('b.timber').log([-.86,.92,0],[.86,.94,0],.025,.025,b.n(5,4));b.m('b.meat').log([-.3,.93,0],[.02,.94,0],.05,.1,b.n(7,4),{cap:false});b.m('b.meat').log([.02,.94,0],[.32,.94,0],.1,.04,b.n(7,4));}
  for(let i=0;i<2;i++){const a=.8+i*2.3+b.one('seat'),x=Math.cos(a)*1.08,z=Math.sin(a)*1.08;b.m('b.timber').log([x-Math.sin(a)*.5,.14,z+Math.cos(a)*.5],[x+Math.sin(a)*.5,.14,z-Math.cos(a)*.5],.15,.14,b.n(7,5),{capTone:1.4});}jar(b,[-.95,.5],.13,.3);});}
function mill(c:WorkCtx){const {b,S}=c,k=makeOf(c);shelter(b,k,{z:-S.d*.1,w:S.w-.8,d:S.d*.55,h:2.1,walls:['back']});door(c);b.step(.9,()=>{for(const x of [-.55,.55])put(b,x,0,0,.1*x,m=>{const q=m('b.stone');if(!b.small)return;q.box(0,0,0,.52,.34,.72,{taper:.92});q.log([-.2,.4,.06],[.2,.4,.06],.075,.075,b.n(7,4));m('b.pale').box(0,.34,.22,.3,.03,.18);});sack(b,[-S.w*.32,.35]);sack(b,[-S.w*.32+.4,.42],.18,.38);basket(b,[S.w*.3,S.d*.26],.24,.26,'b.straw');jar(b,[S.w*.32,-S.d*.18],.17,.4);});}
function press(c:WorkCtx){const {b,S}=c,k=makeOf(c),f=sideOf(b);shelter(b,k,{z:-S.d*.12,w:S.w-.8,d:S.d*.6,h:2.5,walls:['back']});door(c);
 b.step(.85,()=>{const x=f*S.w*.18,z=-S.d*.1;b.m('b.stone').lathe(x,0,z,[[.62,0],[.6,.42],[.52,.42],[.5,.34],[0,.34]],b.n(14,8));if(b.small){for(let i=0;i<4;i++)b.m('b.weave').lathe(x,.38+i*.11,z,[[.38,0],[.39,.05],[.36,.1]],b.n(10,6));b.m('b.timber').log([x+f*.75,.95,z],[x-f*2.1,1.18,z+.1],.13,.1,b.n(7,5),{capTone:1.35});post(b,x+f*.78,z-.16,1.6);post(b,x+f*.78,z+.16,1.6);b.m('b.stone').lathe(x-f*1.95,.2,z+.1,[[.22,0],[.24,.25],[.12,.45]],b.n(8,5),{squash:.8});if(b.near)b.m('b.pale').log([x-f*1.95,.62,z+.1],[x-f*1.95,1.1,z+.1],.02,.02,4);}
  for(let i=0;i<3;i++)jar(b,[-f*S.w*.32+i*.36*f,S.d*.3],.18,.62,'b.clay',i%2===0);basket(b,[f*S.w*.32,S.d*.26],.26,.28,'b.fruit');});}
function threshing(c:WorkCtx){const {b,S}=c,R=Math.min(S.w,S.d)/2-.35;door(c);b.ground.polys.push(round(R,R,12).pts.map(p=>({x:p[0],z:p[1]})));b.ground.round=true;const n=b.n(20,12,8);b.m('b.earth').lathe(0,0,0,[[R,0],[R*.96,.05],[0,.06]],n,{tone:1.08});
 b.step(.4,()=>{if(b.small)for(let i=0;i<n;i++){const a=(i+.5)/n*6.283;if(Math.sin(a)>.85)continue;b.m('b.stone').lathe(Math.cos(a)*R,0,Math.sin(a)*R,[[.17,0],[.18,.11],[.08,.2],[0,.21]],b.n(5,4),{smooth:false,tone:.9+.2*wob(i,1,1)});}});
 b.step(.9,()=>{b.m('b.straw').lathe(-R*.1,.05,0,[[R*.52,0],[R*.4,.08],[R*.15,.2],[0,.23]],b.n(11,7,5));for(let i=0;i<b.n(6,3);i++){const a=2.4+i*.42;b.m('b.straw').lathe(Math.cos(a)*R*.78,.04,Math.sin(a)*R*.78,[[.2,0],[.09,.3],[.24,.8],[.1,.92]],b.n(7,5),{tone:.85+.1*wob(i,2,2)});}if(b.near){b.m('b.timber').log([R*.3,.1,R*.3],[R*.75,.12,-R*.1],.02,.02,5);b.m('b.timber').log([R*.3,.1,R*.3],[R*.12,.1,R*.48],.028,.028,5);}basket(b,[R*.55,-R*.35],.28,.26,'b.straw');if(S.era>=1&&b.small)put(b,R*.5,.05,R*.42,.5,m=>{m('b.plank').box(0,0,0,.7,.07,1.1);});});}

export const WORKS:Record<string,(c:WorkCtx)=>void>={workshop,forge,kiln,potter,fibreWorkshop:weaver,tailor,tanner,butcher,dryrack,smokehouse,oven:bakery,hearth,grindingStone:mill,press,threshingFloor:threshing,
 townhall:c=>HALLS[c.civ](c),barracks,stables,temple,warehouse:store,well,cistern,greatCistern:cistern,market,watchtower,...AGE_WORKS,...LAND};
void ((_:P2|V3)=>_);void [ladder,mortar,herbs,stones,frameRoof,roundHouse];
