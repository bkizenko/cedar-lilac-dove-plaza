/** Walls and gates of the first four ages. A cell is 4 x 4 m and runs to its own edge, so a row of cells is one wall; height, thickness and the
 *  spacing of stakes and battlements never change from cell to cell. Neither side is "outside" (the wall follows a line), so both faces are finished.
 *  Notes and sources: docs/BUILDINGS-EARLY.md. */
import type {CivId} from '../../civStyles';
import {layoutOf} from '../../villageJoin';
import {wob,type Build,type V3} from '../shell';
import {banner} from '../props';
import {gable} from '../roofs';
import {gableEnd} from '../walls';
import {cover,type RoofKind} from './plans';
import {MAKE} from './shelters';
import {STAIRS} from '../../../game/wallStairs';
import {WALL_TOP} from '../../../game/wallTop';
import type {WorkCtx} from './works';

type Fence=
 |{kind:'stakes';h:number;n:number;r:number;foot?:'bank'|'stone'|'none';blunt?:boolean;mat?:string;ties?:boolean}
 |{kind:'logs';h:number}
 |{kind:'mud';h:number;t:number;cope:'thatch'|'spikes'|'tile'|'round';socle?:string;ribs?:boolean}
 |{kind:'thorn';h:number};
type Wall={mat:string;socle?:string;h:number;t:number;lean?:number;crown:'square'|'step'|'round'|'point'|'tile'|'thatch'|'breast'|'flat'|'spikes';ribs?:'butt'|'pegs'|'beams'|'layers'|'none';crownMat?:string};
const S=(h:number,n:number,r:number,foot:'bank'|'stone'|'none'='bank',o:Partial<Extract<Fence,{kind:'stakes'}>>={}):Fence=>({kind:'stakes',h,n,r,foot,ties:true,...o}),L=(h:number):Fence=>({kind:'logs',h}),M=(h:number,cope:'thatch'|'spikes'|'tile'|'round',o:{t?:number;socle?:string;ribs?:boolean}={}):Fence=>({kind:'mud',h,t:.55,cope,...o}),T=(h:number):Fence=>({kind:'thorn',h});
const cane=(h:number,n=20):Fence=>S(h,n,.075,'none',{mat:'b.reed',blunt:true});
/** Light barriers, age by age. */
const FENCE:Record<CivId,readonly [Fence,Fence,Fence,Fence]>={
 skoldar:[S(2.3,9,.17),S(2.7,10,.2),S(2.9,11,.21),S(3.1,11,.21,'stone')],brythen:[S(2.2,9,.16),S(2.6,10,.19),S(2.8,11,.2),S(3,11,.2)],
 aureline:[S(2.2,9,.16),S(2.6,10,.18,'stone'),M(2.6,'tile',{socle:'b.stone'}),M(2.8,'tile',{socle:'b.block'})],rusvolt:[S(2.4,9,.18),S(2.7,10,.21),L(2.9),L(3.1)],
 sandrill:[T(1.7),M(2.1,'spikes'),M(2.4,'spikes',{socle:'b.stone'}),M(2.6,'round',{socle:'b.stone'})],tigrane:[S(2.1,16,.09,'none',{mat:'b.reed',blunt:true}),M(2.2,'round',{ribs:true}),M(2.5,'round',{ribs:true}),M(2.7,'round',{ribs:true,socle:'b.brick'})],
 nilemark:[S(2,16,.09,'none',{mat:'b.reed',blunt:true}),M(2.2,'round'),M(2.5,'round'),M(2.7,'round',{socle:'b.stone'})],sahelan:[T(1.8),M(2,'spikes'),M(2.3,'spikes',{ribs:true}),M(2.5,'spikes',{ribs:true})],
 hanrei:[S(2.2,9,.16),M(2.3,'thatch',{t:.7}),M(2.6,'thatch',{t:.7}),M(2.8,'tile',{t:.7,socle:'b.stone'})],vedara:[cane(2.2,18),S(2.6,10,.18),S(2.9,11,.2),M(2.7,'tile',{socle:'b.brick'})],
 steppan:[S(1.9,7,.15),S(2.2,8,.17),S(2.5,9,.19),M(2.6,'spikes',{t:.8})],mekhari:[cane(2.3),cane(2.6),cane(2.8),cane(3)],
 quillan:[M(1.6,'thatch',{t:.7}),M(1.9,'thatch',{t:.7,socle:'b.stone'}),M(2.2,'thatch',{t:.7,socle:'b.stone'}),M(2.5,'thatch',{t:.7,socle:'b.stone'})],kaaltun:[S(2.1,10,.15,'none'),S(2.4,11,.16,'stone'),S(2.7,11,.17,'stone'),S(2.9,11,.18,'stone')]};
/** Great walls (from the Iron Age). */
const WALK=3; // every great wall is as high as its people stand on it (game/wallTop.ts)
const WALL:Record<CivId,Wall>={
 skoldar:{mat:'b.stone',h:WALK,t:1.5,lean:.1,crown:'breast'},brythen:{mat:'b.stone',h:WALK,t:1.4,lean:.05,crown:'breast',ribs:'beams'},
 aureline:{mat:'b.block',h:WALK,t:1.2,lean:.02,crown:'square'},rusvolt:{mat:'b.stone',h:WALK,t:1.5,lean:.08,crown:'breast'},
 sandrill:{mat:'b.mudbrick',socle:'b.stone',h:WALK,t:1.2,lean:.06,crown:'step'},tigrane:{mat:'b.brick',h:WALK,t:1.3,lean:.03,crown:'step',ribs:'butt'},
 nilemark:{mat:'b.lime',socle:'b.stone',h:WALK,t:1.3,lean:.07,crown:'round',ribs:'butt'},sahelan:{mat:'b.earth',h:WALK,t:1.2,lean:.12,crown:'point',ribs:'pegs'},
 hanrei:{mat:'b.earth',socle:'b.stone',h:WALK,t:1.4,lean:.09,crown:'tile',ribs:'layers'},vedara:{mat:'b.brick',socle:'b.stone',h:WALK,t:1.2,lean:.04,crown:'round'},
 steppan:{mat:'b.earth',h:WALK,t:1.5,lean:.12,crown:'spikes',ribs:'layers'},mekhari:{mat:'b.stone',h:WALK,t:1.3,lean:.08,crown:'spikes'},
 quillan:{mat:'b.stone',h:WALK,t:1.3,lean:.1,crown:'thatch'},kaaltun:{mat:'b.block',h:WALK,t:1.5,lean:.12,crown:'flat',crownMat:'b.lime'}};
const CELL=4;
/** Which side of a wall is the town's, and whether a flight of steps leans on this piece (game/wallStairs.ts). Added to the neighbour bits. */
export const FACE={known:16,inZ:32,inX:64,stairs:128,turned:256} as const;
type Side={/** the town's side of this arm: +1 or -1 along its own z, 0 unknown */inside:number};
const era=(c:WorkCtx)=>Math.min(3,Math.max(0,c.S.era));
/** One slab of wall along X: front, back, top and ends, thinner at the top. */
function slab(b:Build,mat:string,l:number,t0:number,t1:number,y0:number,y1:number,o:{top?:boolean;foot?:number;x?:number}={}){
 const s=b.m(mat),a=l/2,x=o.x??0,f=o.foot??1,q=(u:number,z:number,y:number):V3=>[x+u*a,y,z];
 for(const k of [-1,1])s.quad(q(-1,k*t0/2,y0),q(1,k*t0/2,y0),q(1,k*t1/2,y1),q(-1,k*t1/2,y1),[0,0,k],[f,f,1,1]);
 if(o.top!==false)s.quad(q(-1,t1/2,y1),q(1,t1/2,y1),q(1,-t1/2,y1),q(-1,-t1/2,y1),[0,1,0],1.05);
 if(!b.far)for(const k of [-1,1])s.quad(q(k,-t0/2,y0),q(k,t0/2,y0),q(k,t1/2,y1),q(k,-t1/2,y1),[k,0,0],.95);
}
/** Little roof along the top of a wall. */
function coping(b:Build,mat:string,l:number,t:number,y:number,h:number){const s=b.m(mat),a=l/2;for(const k of [-1,1])s.quad([-a,y-.06,k*t/2],[a,y-.06,k*t/2],[a,y+h,0],[-a,y+h,0],[0,1,k],[.86,.86,1.08,1.08]);if(!b.far){for(const k of [-1,1]){s.quad([-a,y-.16,k*t/2],[a,y-.16,k*t/2],[a,y-.06,k*t/2],[-a,y-.06,k*t/2],[0,0,k],.72);s.tri([k*a,y-.06,-t/2],[k*a,y-.06,t/2],[k*a,y+h,0],[k,0,0],[k,0,0],[k,0,0],[0,0],[t,0],[t/2,h],.9);}
 if(b.near&&mat==='b.tile')for(let i=0;i<Math.round(l/.5);i++){const x=-a+.25+i*.5;for(const k of [-1,1])b.m('b.tile').bar([x,y-.04,k*t/2],[x,y+h,0],.12,.07,1.05);}
 if(b.small)b.m(mat==='b.tile'?'b.tile':'b.timber').log([-a,y+h+.02,0],[a,y+h+.02,0],.07,.07,b.n(5,4),{cap:false});}}
/** Row of n pointed stakes, evenly spaced over the length so that it goes on in the next cell. */
function row(b:Build,mat:string,l:number,n:number,r:number,y0:number,h:number,o:{blunt?:boolean;tip?:number;z?:number}={}){
 const s=b.m(mat),tip=o.tip??r*2,z0=o.z??0,step=l/n;
 for(let i=0;i<n;i++){const x=-l/2+step*(i+.5),H=h+(o.blunt?.16:.1)*wob(i*3.1,n,5),t=.86+.24*((i*7)%5)/4,z=z0+(i%2?.04:-.04);
  if(b.near){const w=step*.58;s.lathe(x,y0,z,o.blunt?[[w,0],[w*.94,H],[0,H+.02]]:[[w*1.04,0],[w,H-tip*.4],[0,H+tip*.6]],o.blunt?4:5,{tone:t,smooth:false,grain:true});}
  else{const w=step/2;for(const k of [-1,1]){s.quad([x-w,y0,z+k*r],[x+w,y0,z+k*r],[x+w,y0+H-tip*.4,z+k*r],[x-w,y0+H-tip*.4,z+k*r],[0,0,k],t,[0,0],true);if(!o.blunt)s.tri([x-w,y0+H-tip*.4,z+k*r],[x+w,y0+H-tip*.4,z+k*r],[x,y0+H+tip*.6,z],[0,.3,k],[0,.3,k],[0,.3,k],[0,0],[step,0],[w,tip],t);}}}
}
function fence(b:Build,f:Fence,l:number){
 if(f.kind==='stakes'){const n=Math.max(2,Math.round(f.n*l/CELL)),mat=f.mat??'b.logs',y=f.foot==='stone'?.4:0;
  b.step(0,()=>{if(f.foot==='stone')slab(b,'b.stone',l,.95,.75,0,.45);else if(f.foot==='bank'&&!b.far)for(const k of [-1,1])b.m('b.earth').quad([-l/2,0,k*.85],[l/2,0,k*.85],[l/2,.38,k*.12],[-l/2,.38,k*.12],[0,1,k],[.95,.95,.8,.8]);});
  if(b.far){b.step(.3,()=>slab(b,mat,l,f.r*2,f.r*1.6,y,y+f.h));return;}
  b.step(.3,()=>row(b,mat,l,b.near?n:Math.ceil(n*.7),f.r,y,f.h,{blunt:f.blunt}));
  b.step(.75,()=>{for(const h of b.near?[.36,.76]:[.72])for(const k of b.near?[1]:[1,-1])b.m('b.timber').log([-l/2,y+f.h*h,k*(f.r+.07)],[l/2,y+f.h*h,k*(f.r+.07)],.06,.06,b.n(5,4),{cap:false});
   if(b.near){b.m('b.timber').log([-l/2,y+f.h*.6,-f.r-.07],[l/2,y+f.h*.6,-f.r-.07],.06,.06,4,{cap:false});if(f.ties)for(let i=0;i<Math.round(l/1.33);i++)b.m('b.pale').box(-l/2+.66+i*1.33,y+f.h*.76-.09,f.r+.07,.13,.18,.16);}});return;}
 if(f.kind==='logs'){const n=b.near?7:4,r=f.h/n/2;if(b.far){slab(b,'b.logs',l,.4,.4,0,f.h);return;}
  b.step(.15,()=>{for(const x of [-l/4,l/4])for(const k of [-1,1])b.m('b.timber').log([x,0,k*(r+.1)],[x,f.h+.3,k*(r+.1)],.11,.09,b.n(6,4));});
  b.step(.35,()=>{for(let i=0;i<n;i++)b.m('b.logs').log([-l/2,r+i*r*2,0],[l/2,r+i*r*2,0],r*1.04,r*1.04,b.n(7,4),{tone:.9+.2*((i*3)%4)/3,cap:b.near});});b.step(.85,()=>coping(b,'b.plank',l,.95,f.h+.02,.24));return;}
 if(f.kind==='thorn'){ // cut thorn heaped on stakes
  if(b.small)for(let i=0;i<b.n(5,3);i++)b.m('b.timber').log([-l/2+l*(i+.5)/b.n(5,3),0,0],[-l/2+l*(i+.5)/b.n(5,3)+.08,f.h+.35,.06],.06,.04,4);
  b.step(.3,()=>{slab(b,'b.brush',l,.8,b.far?.2:.3,0,f.h*(b.far?.92:.62));if(b.far)return;const n=b.n(9,5,2),s=b.m('b.brush');for(let i=0;i<n;i++){const x=-l/2+l*(i+.5)/n,w=l/n*.86,x1=Math.min(1,(l/2+.06-Math.abs(x))/(w*1.15)),h=f.h*(.82+.2*wob(i,2,3));s.lathe(x,0,(i%2?.1:-.1),[[w*.9*x1,0],[w*1.15*x1,h*.45],[0,h]],b.n(6,5,4),{smooth:false,tone:.8+.32*((i*5)%4)/3,squash:Math.min(1.9,.62/w/x1)});if(b.near)for(let k=0;k<2;k++){const a=i*2.3+k*2.1;b.m('b.timber').log([x,h*.55,0],[x+Math.cos(a)*w*1.2*x1,h*(.75+.2*k),Math.sin(a)*.7],.02,.008,3,{cap:false});}}});return;}
 const t=f.t,y=f.socle?.6:0;
 b.step(0,()=>{if(f.socle)slab(b,f.socle,l,t+.22,t+.12,0,y);});
 b.step(.3,()=>slab(b,'b.daub',l,t+.1,t-.08,y,f.h,{foot:.8,top:f.cope==='spikes'||f.cope==='round'}));
 if(f.ribs&&b.small)b.step(.4,()=>{for(const x of [-l/4,l/4])for(const k of [-1,1])b.m('b.daub').box(x,0,k*(t/2+.02),.42,f.h-.1,.24,{taper:.8});});
 b.step(.8,()=>{if(f.cope==='thatch'||f.cope==='tile')coping(b,f.cope==='tile'?'b.tile':'b.thatch',l,t+.5,f.h,.34);
  else if(f.cope==='round'){if(!b.far)for(const k of [-1,1])b.m('b.daub').quad([-l/2,f.h-.02,k*t*.46],[l/2,f.h-.02,k*t*.46],[l/2,f.h+.2,0],[-l/2,f.h+.2,0],[0,1,k],1.06);}
  else if(b.small){const n=b.n(8,6);for(let i=0;i<n;i++){const x=-l/2+l*(i+.5)/n;b.m('b.timber').log([x,f.h-.05,0],[x+(i%2?.1:-.1),f.h+.5,i%2?.14:-.14],.04,.012,4,{cap:false});}}
  if(b.near&&f.cope!=='tile')for(let i=0;i<Math.round(l/1.33);i++)for(const k of [-1,1])b.m('b.timber').box(-l/2+.66+i*1.33,f.h*.7,k*(t/2),.1,.1,.26);});
}
/** Battlements: four to a cell, so the rhythm holds across every joint. */
function crown(b:Build,w:Wall,l:number,y:number,t:number,side:Side={inside:0}){
 if(side.inside&&!b.far){battlement(b,w,l,y,t,side.inside);return;}
 const mat=w.crownMat??w.mat,n=Math.max(1,Math.round(l)),ed=t/2-.17;
 if(w.crown==='tile'||w.crown==='thatch'){const m=w.crown==='tile'?'b.tile':'b.thatch';if(b.far)coping(b,m,l,t+.45,y,.46);else for(const k of [-1,1])b.local(0,0,k*(t/2-.08),0,()=>{b.m(w.mat).box(0,y,0,l,.5,.26);coping(b,m,l,.5,y+.5,.2);});return;} // a low roofed wall on either edge, room to walk between
 if(w.crown==='breast'){ // timber breastwork on the stone
  if(b.far){slab(b,'b.logs',l,.3,.3,y-.02,y+1.15);return;}for(const k of [-1,1]){row(b,'b.logs',l,b.near?Math.round(l*2.5):Math.round(l*1.75),.14,y-.05,.85,{z:k*(t/2-.12)});if(b.near)b.m('b.timber').log([-l/2,y+.5,k*(t/2-.3)],[l/2,y+.5,k*(t/2-.3)],.05,.05,4,{cap:false});}return;} // stakes on both edges, people walk between them
 if(w.crown==='spikes'){if(b.small){const m=Math.round(l*b.n(2.5,1.5));for(let i=0;i<m;i++){const x=-l/2+l*(i+.5)/m,k=i%2?1:-1;b.m('b.timber').log([x,y-.1,k*(t/2-.12)],[x+.06,y+.7,k*(t/2+.2)],.05,.012,4,{cap:false});}}return;}
 if(w.crown==='flat'){if(b.small)for(const k of [-1,1]){b.m(mat).box(0,y,k*ed,l,.5,.3);}else slab(b,mat,l,t,t,y,y+.45,{});return;}
 if(b.far){slab(b,mat,l,t*.9,t*.9,y,y+.5);return;}
 for(const k of [-1,1]){const z=k*ed;if(b.near)b.m(mat).box(0,y,z,l,.3,.3);for(let i=0;i<n;i++){const x=-l/2+l*(i+.5)/n,y1=b.near?y+.3:y,h=b.near?.55:.85;
  if(w.crown==='step'&&b.near){b.m(mat).box(x,y1,z,.72,.25,.3);b.m(mat).box(x,y1+.25,z,.36,.3,.3);}
  else if(w.crown==='point')b.m(mat).lathe(x,y1,z,[[.25,0],[.2,h*.6],[0,h*1.15]],b.n(6,4),{smooth:b.near});
  else if(w.crown==='round'&&b.near)b.m(mat).lathe(x,y1,z,[[.33,0],[.33,h*.45],[.24,h*.85],[0,h]],8,{squash:.5});
  else b.m(mat).box(x,y1,z,.56,h,.3,{taper:w.crown==='step'||w.crown==='round'?.82:1});}}
}
/** A wall whose town side is known: outside, raised stones as tall as a man with a gap to shoot from between them, each people's in its own shape; inside only a low kerb, so that one steps onto the walk. */
function battlement(b:Build,w:Wall,l:number,y:number,t:number,inside:number){
 const mat=w.crownMat??w.mat,z=-inside*(t/2-.16),n=Math.max(1,Math.round(l)),low=.62,high=1.62,log=w.crown==='breast'||w.crown==='spikes',m=log?'b.logs':mat;
 b.m(mat).box(0,y,inside*(t/2-.09),l,.12,.18);b.m(b.small?'b.plank':mat).box(0,y,inside*.1,l,.03,t-.4);
 if(log){for(let i=0;i<n*(b.near?4:2);i++){const k=n*(b.near?4:2),x=-l/2+l*(i+.5)/k,up=Math.abs(((x+l/2)%1)-.5)<.3;const H=(up?high:low)+.06*((i*7)%3);b.m('b.logs').lathe(x,y-.1,z,[[l/k*.53,0],[l/k*.5,H],[0,H+(up?.24:.05)]],b.near?6:4,{smooth:false,tone:.86+.24*((i*5)%4)/3,grain:true});}
  if(b.small)for(const h of[.35,1.2])b.m('b.timber').log([-l/2,y+h,z+inside*.16],[l/2,y+h,z+inside*.16],.055,.055,b.n(5,4),{cap:false});return;}
 b.m(m).box(0,y,z,l,low,.32);if(b.near)b.m(m).box(0,y+low,z,l,.05,.4,{tone:1.08});
 for(let i=0;i<n;i++){const x=-l/2+l*(i+.5)/n,h=high-low;
  if(w.crown==='step'){b.m(m).box(x,y+low,z,.62,h*.62,.32);b.m(m).box(x,y+low+h*.62,z,.34,h*.38,.32);}
  else if(w.crown==='point')b.m(m).lathe(x,y+low,z,[[.33,0],[.29,h*.55],[0,h*1.12]],b.n(8,5),{smooth:b.near,squash:.55});
  else if(w.crown==='round')b.m(m).lathe(x,y+low,z,[[.33,0],[.33,h*.55],[.24,h*.9],[0,h]],b.n(9,5),{squash:.52});
  else{b.m(m).box(x,y+low,z,.62,h,.32);if(w.crown==='tile'||w.crown==='thatch')b.m(w.crown==='tile'?'b.tile':'b.thatch').box(x,y+high,z,.8,.14,.56,{taper:.6});else if(b.near)b.m(m).box(x,y+high,z,.7,.07,.4,{tone:1.1});}
  if(b.near)b.m('recess').quad([x-.035,y+low+.18,z+inside*.165],[x+.035,y+low+.18,z+inside*.165],[x+.035,y+low+.72,z+inside*.165],[x-.035,y+low+.72,z+inside*.165],[0,0,inside]);}
}
/** The flight itself, along the inner face: solid steps of the wall's own stuff, or hewn planks on posts behind stakes. dir: which way it climbs. */
function flight(b:Build,mat:string,top:number,inside:number,dir:number,wood:boolean){
 const S=STAIRS,n=b.near?S.steps:b.small?S.steps:5,run=(S.to-S.from)/n,z=inside*S.out;
 for(let i=0;i<n;i++){const h=top*(i+1)/n,x=dir*(S.from+run*(i+.5));if(wood){b.m('b.plank').box(x,h-.07,z,run*1.12,.07,S.wide,{tone:.9+.2*((i*3)%4)/3});}else b.m(mat).box(x,0,z,run,h,S.wide,{tone:.94+.12*((i*5)%4)/3});}
 // the landing before the walk
 const land=dir*(S.to+.42);if(wood)b.m('b.plank').box(land,top-.07,z,.86,.07,S.wide);else b.m(mat).box(land,0,z,.84,top,S.wide);
 if(wood){for(const q of[-1,1]){b.m('b.timber').bar([dir*S.from,.02,z+q*S.wide*.42],[dir*S.to,top-.1,z+q*S.wide*.42],.12,.16);if(b.small)for(const x of[S.from+1.4,S.from+2.8,S.to+.75])b.m('b.logs').log([dir*x,0,z+q*S.wide*.42],[dir*x,top*Math.min(1,Math.max(.2,(x-S.from)/(S.to-S.from)))-.1,z+q*S.wide*.42],.08,.07,b.n(6,4),{cap:false});}}
 if(b.small&&wood){const q=inside*S.wide*.46;b.m('b.timber').log([dir*S.from,.9,z+q],[dir*S.to,top+.9,z+q],.035,.035,4,{cap:false});for(const x of[S.from,(S.from+S.to)/2,S.to])b.m('b.timber').log([dir*x,top*(x-S.from)/(S.to-S.from),z+q],[dir*x,top*(x-S.from)/(S.to-S.from)+.95,z+q],.035,.035,4,{cap:false});}
}
/** Behind stakes: a deck of planks on posts for those who stand watch, and boards nailed up to hide behind. */
function platform(b:Build,l:number,inside:number,stake:number){
 const y=WALL_TOP.height.palisade,z=inside*.72,n=b.near?5:3;for(let i=0;i<n;i++)b.m('b.plank').box(0,y-.07,inside*(.32+i*(.86/n)+.43/n),l,.07,.86/n*.95,{tone:.86+.26*((i*3)%4)/3});
 for(const x of[-l/2+.5,l/2-.5]){b.m('b.logs').log([x,0,inside*1.08],[x,y-.07,inside*1.08],.09,.08,b.n(6,4),{cap:false});if(b.small){b.m('b.timber').log([x,y-.14,inside*.2],[x,y-.14,inside*1.15],.07,.07,4);b.m('b.timber').bar([x,y-.8,inside*1.05],[x,y-.14,inside*.45],.07,.09);}}
 const up=Math.max(y+1.55,stake),m=Math.max(1,Math.round(l));for(let i=0;i<m;i++){const x=-l/2+l*(i+.5)/m;for(let k=0;k<(b.near?3:1);k++){const w=b.near?.2:.6;b.m('b.plank').box(x+(b.near?(k-1)*.21:0),y+.02,inside*.27,w,up-y+.05*((i+k*2)%3),.05,{tone:.84+.28*((i*5+k*3)%4)/3});}if(b.small)b.m('b.timber').box(x,y+1.1,inside*.31,.66,.08,.05);}void z;
}
function greatWall(b:Build,w:Wall,l:number,y0=0,up=0,side:Side={inside:0}){
 const h=w.h+up,lean=w.lean??.05,sock=w.socle?.9:0,t1=w.t-lean*2*Math.max(0,h-sock)*.6;
 b.step(0,()=>{if(sock)slab(b,w.socle!,l,w.t+.3,w.t+.16,y0,y0+sock,{foot:.86});});
 b.step(.2,()=>slab(b,w.mat,l,w.t,b.far?t1:(w.t+t1)/2,y0+sock,y0+(b.far?h:sock+(h-sock)/2),{foot:.88,top:b.far}));
 if(!b.far)b.step(.5,()=>slab(b,w.mat,l,(w.t+t1)/2,t1,y0+sock+(h-sock)/2,y0+h));
 b.step(.55,()=>{if(b.far)return;const n=Math.max(1,Math.round(l));
  if(w.ribs==='butt'){for(const k of [-1,1])b.m(w.mat).box(0,y0,k*(w.t/2),1.05,h-.15,.5,{taper:.84});}
  else if(!b.near)return;
  else if(w.ribs==='beams'){for(let r=0;r<3;r++)for(let i=0;i<n;i++)for(const k of [-1,1])b.m('b.timber').box(-l/2+(i+.5+(r%2)*.25)*l/n,y0+.55+r*.95,k*(w.t/2-.1-r*.04),.2,.2,.36);}
  else if(w.ribs==='pegs'){for(let r=0;r<2;r++)for(let i=0;i<n;i++)for(const k of [-1,1])b.m('b.timber').log([-l/2+(i+.5)*l/n,y0+1.5+r*.95,k*(w.t/2-.25-r*.1)],[-l/2+(i+.5)*l/n,y0+1.54+r*.95,k*(w.t/2+.2-r*.1)],.05,.04,4);}
  else if(w.ribs==='layers'){for(let r=1;r<4;r++)for(const k of [-1,1]){const y=y0+sock+(h-sock)*r/4,z=k*((w.t+(t1-w.t)*r/4)/2+.012);b.m(w.mat).quad([-l/2,y-.05,z],[l/2,y-.05,z],[l/2,y+.03,z],[-l/2,y+.03,z],[0,0,k],.68);}}
  if(w.crown!=='breast'&&w.crown!=='thatch'&&w.crown!=='spikes'&&w.ribs!=='butt')for(const k of [-1,1])b.m('recess').quad([-.08,y0+h*.62,k*((w.t+t1)/4+.03)],[.08,y0+h*.62,k*((w.t+t1)/4+.03)],[.08,y0+h*.62+.6,k*(t1/2+.05)],[-.08,y0+h*.62+.6,k*(t1/2+.05)],[0,0,k]);
  if(w.mat==='b.stone')for(let i=0;i<n*2;i++){const k=i%2?1:-1,y=y0+.15+.5*((i*3)%5)*(h/3.4);b.m('b.stone').box(-l/2+l*(i+.5)/(n*2),y,k*(w.t/2-lean*y*.6),.42+.2*((i*7)%3)/2,.26,.2,{tone:.84+.3*((i*5)%4)/3,taper:.85});}});
 b.step(.8,()=>crown(b,w,l,y0+h,t1,side));
}
export function lineArms(c:WorkCtx,t:number,fn:(l:number,side:Side,along:'x'|'z')=>void){const j=c.join??0,y=layoutOf(c.join??3,CELL,CELL,t);for(const a of y.arms)c.b.frame(a.cx,a.cz,a.along==='x'?0:Math.PI/2,()=>fn(a.len,{inside:j&FACE.known?(j&(a.along==='x'?FACE.inZ:FACE.inX)?1:-1):0},a.along));return y;}
const climbs=(c:WorkCtx,along:'x'|'z',fn:(dir:number)=>void)=>{const j=c.join??0;if(j&FACE.stairs&&j&FACE.known)fn((j&FACE.turned?-1:1)*(along==='x'?1:-1));};

function palisade(c:WorkCtx){const {b}=c,f=FENCE[c.civ][era(c)],mud=f.kind==='mud',lay=lineArms(c,.5,(l,side,along)=>{fence(b,f,l);if(side.inside&&!b.far){b.step(.6,()=>platform(b,l,side.inside,f.h));climbs(c,along,d=>b.step(.7,()=>flight(b,'b.plank',WALL_TOP.height.palisade,side.inside,d,true)));}}),H=f.h+(mud&&f.cope!=='round'?.5:.45);
 const post=(x:number,z:number)=>b.step(.15,()=>{if(mud){const r=f.t*.85;b.m(f.socle??'b.daub').box(x,0,z,r*2.1,.6,r*2.1);b.m('b.daub').box(x,.5,z,r*1.9,H-.4,r*1.9,{taper:.86});if(b.small)b.m(f.cope==='tile'?'b.tile':f.cope==='thatch'?'b.thatch':'b.daub').lathe(x,H+.08,z,[[r*1.45,0],[0,.5]],4,{smooth:false});}
  else b.m('b.logs').lathe(x,0,z,[[.3,0],[.27,H],[.12,H+.32],[0,H+.34]],b.n(7,5,4),{smooth:false,grain:true});});
 if(lay.hub)post(0,0);if(lay.kind==='isolated')for(const s of [-1,1])post(s*1.55,0);}
function stonewall(c:WorkCtx){const {b}=c,w=WALL[c.civ],lay=lineArms(c,w.t,(l,side,along)=>{greatWall(b,w,l,0,0,side);if(side.inside)climbs(c,along,d=>b.step(.6,()=>flight(b,w.mat==='b.lime'||w.mat==='b.daub'?'b.stone':w.mat,w.h,side.inside,d,false)));});
 const tower=(x:number,z:number,k:number,up:number)=>b.frame(x,z,0,()=>{const q:Wall={...w,t:k,crown:w.crown==='tile'||w.crown==='thatch'?'flat':w.crown,ribs:'none'};if(b.far){b.m(w.mat).box(0,0,0,k,w.h+up,k,{taper:.88});return;}greatWall(b,q,k*.94,0,up);if(w.crown==='tile'||w.crown==='thatch')b.step(.9,()=>b.m(w.crown==='tile'?'b.tile':'b.thatch').lathe(0,w.h+up+.45,0,[[k*.82,0],[k*.4,.5],[0,1.05]],4,{smooth:false}));});
 if(lay.hub)tower(0,0,2.5,1.1);if(lay.kind==='isolated')for(const s of [-1,1])tower(s*1.15,0,1.6,.45);}

const IN=1.58; // half of the clear way through
function leaves(b:Build,open:boolean,h:number,look:'withy'|'plank'|'stud',z:number){for(const s of [-1,1])b.local(s*(IN+.07),0,z,open?-s*1.75:0,()=>{ // hinge on the post; shut leaves meet in the middle
 const w=IN+.05,x=-s*w/2,m=look==='withy'?'b.weave':'b.door';b.m(m).box(x,.08,0,w,h,look==='withy'?.06:.1,{});if(b.far)return;const t=b.m('b.timber');for(const f of b.near?[1,-1]:[1]){for(const y of [.35,h-.35])t.box(x,y,f*.07,w,.16,.06);if(b.near)t.bar([-s*.08,.4,f*.08],[-s*(w-.08),h-.3,f*.08],.05,.14);}
 if(b.near&&look==='stud')for(let i=0;i<4;i++)b.m('b.metal').box(-s*(.3+i*.32),.36,.11,.07,.12,.05);if(b.near&&s<0)t.box(-s*(w-.12),h*.5,.1,.1,.34,.08);});}
type GateLook={roof?:RoofKind|'flat'|'none';masonry:boolean};
function gate(c:WorkCtx){const {b}=c,e=era(c),k=MAKE[c.civ][e],w=WALL[c.civ],lay=layoutOf(c.join??3,CELL,CELL,.5),turn=(lay.pz||lay.nz)&&!lay.px&&!lay.nx,
 look:GateLook={masonry:e>=2&&w.crown!=='breast'&&w.crown!=='spikes',roof:e===0?'none':k.kind==='flat'?'flat':k.roof};
 b.frame(0,0,turn?Math.PI/2:0,()=>{const D=e>=2?1.9:.7,pw=2-IN,px=IN+pw/2,H=e===0?2.9:3.15;b.entry={x:0,z:.9,width:3};
  const lv=()=>b.step(.85,()=>leaves(b,c.open,2.6,e===0?'withy':e>=2?'stud':'plank',D/2-.12));
  if(look.masonry){const m=w.mat,top=4.5;
   b.step(.1,()=>{for(const s of [-1,1]){if(w.socle)b.m(w.socle).box(s*px,0,0,pw,.9,D);b.m(m).box(s*px,w.socle?.9:0,0,pw,H-(w.socle?.9:0),D);if(b.small&&e===3&&c.civ==='aureline')for(const q of [-1,1])b.m('b.block').box(s*px,H-.24,q*(D/2+.03),pw,.2,.1);}});
   b.step(.5,()=>{const r=w.crown==='square'||w.crown==='round'&&c.civ==='vedara'||c.civ==='tigrane';if(r&&b.small){ // round arch: the spandrel is cut from the block above
     const n=b.n(8,5),y0=H-.55,R=IN,yy=(u:number)=>y0+Math.sin(u)*.95;for(const q of [-1,1])for(let i=0;i<n;i++){const a=Math.PI*i/n,d=Math.PI*(i+1)/n,A:V3=[-Math.cos(a)*R,yy(a),q*D/2],B:V3=[-Math.cos(d)*R,yy(d),q*D/2];b.m(m).quad(A,B,[B[0],top,q*D/2],[A[0],top,q*D/2],[0,0,q]);if(q>0)b.m(m).quad(A,B,[B[0],B[1],-D/2],[A[0],A[1],-D/2],[0,-1,0],.55);if(b.near)b.m('b.paint').quad([A[0],A[1],q*(D/2+.02)],[B[0],B[1],q*(D/2+.02)],[B[0]*1.0,B[1]+.16,q*(D/2+.02)],[A[0]*1.0,A[1]+.16,q*(D/2+.02)],[0,0,q]);}
     for(const s of [-1,1])b.m(m).box(s*px,H,0,pw,top-H,D);b.m(m).quad([-2,top,D/2],[2,top,D/2],[2,top,-D/2],[-2,top,-D/2],[0,1,0],1.05);}
    else{b.m(m).box(0,H,0,4,top-H,D,{bottom:true});if(b.small)for(const q of [-1,1])b.m('b.timber').box(0,H-.02,q*(D/2+.02),IN*2+.5,.26,.1,{bottom:true});}
    if(b.near)for(const q of [-1,1]){b.m('b.paint').box(0,top-.32,q*(D/2+.02),4,.14,.06);}});
   b.step(.75,()=>{if(w.crown==='tile'||w.crown==='thatch'||look.roof==='tile'&&w.crown!=='square'){const rk=cover(w.crown==='thatch'?'thatch':'tile',b),rise=.95;if(!b.far)for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([s*1.7,top,q*(D/2-.2)],[s*1.7,top+.9,q*(D/2-.2)],.09,.08,b.n(6,4),{cap:false});gable(b,{...rk,axis:'x',len:3.9,span:D+.1,y:top+(b.far?.1:.9),rise,eave:.4,verge:.05,ridge:rk.ridge,lift:c.civ==='hanrei'?.18:0,seed:3,lined:true});}
    else crown(b,w,4,top,D);});
   lv();}
  else{const post=(x:number,z:number,h:number,r=.2)=>b.m('b.logs').log([x,0,z],[x,h,z],r,r*.92,b.n(7,5,4),{cap:b.small,capTone:1.3});
   if(e<2){b.step(.1,()=>{for(const s of [-1,1])post(s*(IN+.21),0,e?4.1:3.5,.21);});
    b.step(.5,()=>{b.m('b.logs').log([-1.98,H,0],[1.98,H,0],.15,.14,b.n(6,4),{capTone:1.3});if(b.small){if(e===0){for(const s of [-1,1])b.m('b.pale').log([s*(IN+.21),H-.2,0],[s*(IN+.21),H+.2,0],.25,.25,b.n(7,5),{cap:false});for(const s of [-1,1])b.m('b.bone').log([s*.06,H+.18,.05],[s*.5,H+.62,.05],.05,.012,b.n(5,4));b.m('b.bone').box(0,H+.02,.14,.18,.34,.14,{taper:1.3});}
      else for(const s of [-1,1])b.m('b.timber').bar([s*(IN+.1),H-.48,0],[s*(IN-.42),H-.06,0],.12,.14);}});
    if(e===1&&look.roof!=='none')b.step(.72,()=>{const rk=cover(look.roof==='flat'?'reed':look.roof as RoofKind,b);gable(b,{...rk,axis:'x',len:3.9,span:.9,y:H+.55,rise:.55,eave:.28,verge:.03,ridge:rk.ridge,seed:3});for(const s of [-1,1])if(b.small)b.m('b.timber').box(s*(IN+.21),H+.45,0,.14,.14,1.3);});}
   else{ // a fighting floor over the way through
    const F=3.2,br=F+1;b.step(.1,()=>{for(const s of [-1,1])for(const q of [-1,1])post(s*(IN+.21),q*(D/2-.15),br+(b.small?.95:0),.19);if(b.small)for(const s of [-1,1])for(let i=0;i<b.n(5,2);i++)b.m('b.plank').box(s*(IN+.21),i*F/b.n(5,2),0,.16,F/b.n(5,2)-.03,D-.5,{tone:.88+.2*((i*3)%4)/3});else for(const s of [-1,1])b.m('b.plank').box(s*(IN+.21),0,0,.3,F,D-.3);});
    b.step(.45,()=>{b.m('b.plank').box(0,F,0,3.96,.18,D+.3,{bottom:true});for(const q of [-1,1])b.m('b.plank').box(0,F+.18,q*(D/2+.05),3.96,.85,.1);if(b.small)for(const s of [-1,1]){b.m('b.plank').box(s*1.93,F+.18,0,.1,.85,D);for(const q of [-1,1])b.m('b.timber').bar([s*(IN+.05),F-.5,q*(D/2-.15)],[s*(IN-.45),F-.02,q*(D/2-.15)],.12,.14);}
     if(b.near)for(const q of [-1,1])for(let i=0;i<4;i++){const x=-1.5+i;b.m(i%2?'b.paint':'b.cloth').log([x,F+.62,q*(D/2+.08)],[x,F+.62,q*(D/2+.16)],.31,.27,8);}});
    b.step(.72,()=>{const rk=cover(look.roof==='flat'?'reed':look.roof as RoofKind,b);const p=D/2*Math.max(.7,Math.min(1.1,k.pitch));const y=b.small?br+.9:br+.1,g=gable(b,{...rk,axis:'x',len:3.9,span:D,y,rise:p,eave:.35,verge:.05,ridge:rk.ridge,lift:k.lift??0,seed:3,lined:b.near});if(b.small)for(const s of [-1,1])gableEnd(b,'b.plank','x',s*1.88,y-.02,D/2,p,s,{prof:g.prof});});}
   lv();}
  if(!c.mourning&&b.small)b.step(.95,()=>{for(const s of b.near?[-1,1]:[1])banner(b,[s*1.78,D/2+.12,s<0?Math.PI:0],e?3.6:3,undefined,.38,.9);});
 });}
export const LINES:Record<string,(c:WorkCtx)=>void>={palisade,stonewall,gate};
