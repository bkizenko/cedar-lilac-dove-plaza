/** WHAT PEOPLE CARRY AND HOW (people v3): the styles of carryStyles.ts on the new body, tied to the joints that bear them. Pure data, no three.js.
 *  Colours are those of things (props.ts). */
import {J,type V3} from './skeleton';
import {PAT,SLOT,Surface,lerp,type Q,type Slot,type W} from './mesh';
import type {CarryChoice} from '../carryStyles';

const C:W=[J.chest,1],H:W=[J.head,1],S={stone:SLOT.cloth2,flour:SLOT.under,cord:SLOT.trim,red:SLOT.accent,hide:SLOT.leather,metal:SLOT.metal,sack:SLOT.cloth,pale:SLOT.legs,wood:SLOT.wood,straw:SLOT.apron,clay:SLOT.flag,ore:SLOT.sleeve} as const;
const rand=(n:number)=>{let h=Math.imul(n+11,2654435761)>>>0;h=Math.imul(h^h>>>15,2246822519)>>>0;return ((h^h>>>13)>>>0)/4294967296;};
function log(s:Surface,a:V3,b:V3,r:number,w:W,i:number){
 const pts=[0,.33,.66,1].map((t,k)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t)+(k===1||k===2?.006*(rand(i*7+k)-.5):0),lerp(a[2],b[2],t)] as V3);s.tube(pts,[r,r*.97,r*1.02,r*.92],w,{n:s.n([9,7,5,4]),slot:SLOT.hair,pat:PAT.wood,shade:1.6,caps:false});
 for(const [p,q] of [[a,b],[b,a]] as const){const l=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]),e=(k:number)=>[p[0]+(q[0]-p[0])/l*k,p[1]+(q[1]-p[1])/l*k,p[2]+(q[2]-p[2])/l*k] as V3;s.tube([e(-.002),e(.004)],r*.96,w,{n:s.n([9,7,5,4]),slot:S.straw,pat:PAT.wood});}
}
const ring=(s:Surface,c:V3,rx:number,ry:number,w:W,ax:'x'|'z',slot:Slot=S.cord)=>{if(s.q>2)return;const n=s.n([14,10,7,5]);s.tube(Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2,u=Math.cos(a)*rx,v=Math.sin(a)*ry;return (ax==='x'?[c[0],c[1]+v,c[2]+u]:[c[0]+u,c[1]+v,c[2]]) as V3;}),.007,w,{n:3,slot,pat:PAT.weave,caps:false});};
const loops=(s:Surface,y:number,z:number,both=true)=>{if(s.q>2)return;for(const sd of both?[1,-1]:[-1])s.tube([[sd*.12,y,z],[sd*.115,1.47,-.09],[sd*.11,1.497,-.02],[sd*.115,1.44,.075],[sd*.12,1.33,.12],[sd*.11,1.2,.13],[sd*.15,1.1,.03],[sd*.12,1.08,-.09]],.011,C,{n:4,slot:S.hide,pat:PAT.hide,flat:.45});};
const basket=(s:Surface,c:V3,b:number,t:number,h:number,w:W)=>{s.loft([[0,b],[h*.5,lerp(b,t,.62)],[h,t],[h*1.04,t*1.04]].map(([y,r])=>({c:[c[0],c[1]+y,c[2]] as V3,x:r,f:r,w})),{n:s.n([18,12,8,5]),slot:S.straw,pat:PAT.wicker,capA:true,both:s.q<2});ring2(s,[c[0],c[1]+h*1.03,c[2]],t*1.03,w);};
const ring2=(s:Surface,c:V3,r:number,w:W)=>{if(s.q>1)return;const n=16;s.tube(Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return [c[0]+Math.sin(a)*r,c[1],c[2]+Math.cos(a)*r] as V3;}),.012,w,{n:4,slot:S.cord,pat:PAT.wicker,caps:false});};
function fill(s:Surface,c:V3,r:number,kind:string,f:number,w:W){
 if(kind==='food'){s.loft([[0,r],[.03+.05*f,r*.7],[.05+.08*f,r*.3],[.055+.09*f,.01]].map(([y,x],i)=>({c:[c[0],c[1]+y,c[2]] as V3,x,f:x,w,k:(a:number)=>1+.05*Math.sin(a*5+i)})),{n:s.n([14,10,7,5]),slot:S.straw,capB:true});return;}
 const n=[9,7,5,3][s.q],slot=kind==='wood'?S.wood:kind==='stone'?S.pale:kind==='copper'?S.clay:S.ore;for(let i=0;i<n;i++){const a=i*2.4,d=r*.72*Math.sqrt(i/n),k=.045+.03*rand(i);s.ball([c[0]+Math.sin(a)*d,c[1]+.02+f*.05*(1-d/r)+.01*(i%3),c[2]+Math.cos(a)*d],[k,k*.8,k*.95],w,{n:s.n([7,5,4,4]),m:4,slot,pat:PAT.wool});}
}
function sack(s:Surface,c:V3,r:number,h:number,w:W,hide:boolean){
 s.loft([[0,.45],[.12,.92],[.35,1],[.62,.86],[.82,.45],[.9,.2],[1,.34]].map(([t,k],i)=>({c:[c[0],c[1]+t*h,c[2]-(t<.7?0:-.02)] as V3,x:r*k,f:r*k*.72,b:r*k*.85,w,k:(a:number)=>1+.06*Math.sin(a*4+i*1.7)*(i>0&&i<5?1:.6),shade:(a:number)=>1+.1*Math.sin(a*4+i*1.7),q:(i===1||i===3||i===5?1:3) as Q})),{n:s.n([14,10,7,5]),slot:hide?S.hide:S.sack,pat:hide?PAT.hide:PAT.weave,capA:true,capB:true});
 if(s.q<2)s.tube(Array.from({length:9},(_,i)=>{const a=i/8*Math.PI*2;return [c[0]+Math.sin(a)*r*.23,c[1]+h*.9,c[2]+.02+Math.cos(a)*r*.2] as V3;}),.009,w,{n:4,slot:S.cord,pat:PAT.weave,caps:false});
}
/** One load on its bearer. `c` is quantised (carryStyles.quantizeChoice), so a crowd shares a handful of shapes. */
export function load(s:Surface,c:CarryChoice){
 const f=c.load,v=c.variety;
 switch(c.style){
  case 'shoulderLog':case 'poleFront':case 'poleRear':{const n=c.style==='shoulderLog'?c.pieces:1,r=c.style==='shoulderLog'?.062+.02*v:.09,l=c.style==='shoulderLog'?.85+.3*v:1.5;for(let i=0;i<n;i++){const x=-.135-(i%2)*r*1.9+(i>1?r*.9:0),y=1.515+r+(i>1?r*1.7:0),o=.12*(rand(i)-.5);log(s,[x,y+.03,-l+o+.12],[x,y,l*.72+o],r*(1-.1*i),C,i);}
   if(n>1)for(const z of [-.45,.35])ring(s,[-.135-r*.9,1.515+r*(n>2?1.6:1),z],r*2.1,r*(n>2?2:1.25),C,'z');s.ball([-.13,1.5,-.02],[.06,.02,.08],C,{n:s.n([9,6,4,4]),m:4,slot:S.sack,pat:PAT.wool});break;}
  case 'bundleBack':{const n=[c.pieces+5,c.pieces+3,Math.min(5,c.pieces+1),3][s.q],R=.1+.055*f;for(let i=0;i<n;i++){const a=i*2.4,d=R*Math.sqrt(i/n),r=.024+.017*rand(i+3),l=.42+.12*rand(i);log(s,[-l+.08*(rand(i+9)-.5),1.2+Math.sin(a)*d,-.27+Math.cos(a)*d],[l,1.2+Math.sin(a)*d+.02*(rand(i+5)-.5),-.27+Math.cos(a)*d],r*(s.q>1?1.5:1),C,i);}for(const x of [-.2,.2])ring(s,[x,1.2,-.27],R*1.18,R*1.18,C,'x');loops(s,1.24,-.16);break;}
  case 'tumplineBasket':{const h=.42,y=.98,z=-.3;basket(s,[0,y,z],.15,.225,h,C);fill(s,[0,y+h*.9,z],.2,c.kind,f,C);
   if(s.q<3){s.tube([[.17,y+h*.8,z+.1],[.12,1.52,-.13],[.092,1.67,-.06],[.075,1.705,.045],[0,1.712,.102],[-.075,1.705,.045],[-.092,1.67,-.06],[-.12,1.52,-.13],[-.17,y+h*.8,z+.1]],.014,(i:number):W=>i===0||i===8?C:i===1||i===7?[J.chest,.5,J.head,.5]:H,{n:4,slot:S.hide,pat:PAT.weave,flat:.35});}break;}
  case 'headLoad':{const y=1.768;s.loft([[-.012,.075],[.0,.1],[.016,.098],[.026,.07]].map(([dy,r])=>({c:[0,y+dy,-.008] as V3,x:r,f:r,w:H})),{n:s.n([14,9,6,5]),slot:S.sack,pat:PAT.weave,capA:true,capB:true});
   if(c.kind==='food'&&v<.5)s.loft([[0,.06],[.05,.13],[.14,.17],[.23,.145],[.29,.075],[.33,.06],[.36,.078]].map(([dy,r],i)=>({c:[0,y+.02+dy,-.008] as V3,x:r,f:r,w:H,q:(i===1||i===5?1:3) as Q})),{n:s.n([18,12,8,5]),slot:S.clay,pat:PAT.plain,capA:true,capB:true});
   else{basket(s,[0,y+.02,-.008],.15,.235,.17,H);fill(s,[0,y+.17,-.008],.21,c.kind,f,H);}break;}
  case 'yoke':{s.tube([[-.78,1.475,-.03],[-.4,1.505,-.035],[0,1.51,-.05],[.4,1.505,-.035],[.78,1.475,-.03]],[.013,.018,.024,.018,.013],C,{n:s.n([7,5,4,3]),slot:S.wood,pat:PAT.wood});
   for(const sd of [1,-1]){const x=sd*.74;if(s.q<3)for(const [dx,dz] of [[.16,0],[-.08,.14],[-.08,-.14]])s.tube([[x,1.47,-.03],[x+dx,.86,-.03+dz]],.005,C,{n:3,slot:S.cord});if(c.kind==='wood')for(let i=0;i<4;i++)log(s,[x+.05*(i%2),.52+.03*i,-.3+.06*(i>>1)],[x+.05*(i%2),.55+.03*i,.28+.06*(i>>1)],.036,C,i);else{basket(s,[x,.62,-.03],.13,.18,.22,C);fill(s,[x,.62+.2,-.03],.16,c.kind,f,C);}}break;}
  case 'sackBack':{sack(s,[.02,.98,-.27],.17+.05*f,.5+.08*f,C,c.kind!=='food'||v>.55);if(s.q<3)s.tube([[.0,1.42,-.23],[-.09,1.5,-.1],[-.11,1.497,-.01],[-.105,1.4,.1],[-.09,1.31,.18]],.013,C,{n:4,slot:S.hide,pat:PAT.hide,flat:.5});break;}
  case 'stoneFrame':{for(const x of [-1,1])s.tube([[x*.15,.92,-.15],[x*.13,1.5,-.15]],.016,C,{n:s.n([6,5,4,3]),slot:S.wood,pat:PAT.wood});if(s.q<3)for(const y of [1.0,1.2,1.4])s.tube([[-.16,y,-.15],[.16,y,-.15]],.012,C,{n:4,slot:S.wood,pat:PAT.wood});s.box([0,.95,-.27],[.36,.025,.24],C,{slot:S.wood,pat:PAT.wood});
   const n=c.pieces;for(let i=0;i<n;i++)s.box([(i%2?-.02:.03)+(n>3&&i<2?(i?-.1:.1):0),.975+Math.floor(n>3?(i<2?0:i-1):i)*.135,-.27],[.2+.05*rand(i),.13,.19],C,{slot:c.kind==='stone'?S.pale:c.kind==='copper'?S.clay:S.ore,pat:PAT.wool,rot:[0,.3*(rand(i+4)-.5),0],top:[.92,.92]});loops(s,1.3,-.15);break;}
 }
}
export const loadKey=(c:CarryChoice)=>`load:${c.style}|${c.kind}|${c.load}|${c.pieces}|${c.variety.toFixed(3)}`;
export function loadFromKey(k:string):CarryChoice{const [a,kind,l,p,v]=k.slice(5).split('|');return {style:a as CarryChoice['style'],kind:kind as CarryChoice['kind'],load:+l,mass:+l,pieces:+p,variety:+v};}
