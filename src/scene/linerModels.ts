/** Airliners and what stands about an airport, piece by piece after real ones of the kind: a round silver twin on a tail wheel, a swept jet with its engines under the wings, a slender one of our own
 *  for the last age, a high-winged freighter with a ramp in its tail. y=0 is the ground under the wheels, +z the nose, the door at the left. The walls of the cabin are open where the windows are, and
 *  have an inside: people sit in there and look out. What wears the people's colour is a shape of its own. */
import * as THREE from 'three';
import {kit} from './vehicles';
import {between,loft,type Section} from './trainModels';
import type {Kit} from './shipKit';
import {CABIN,DOOR} from '../game/liners';
const ALU='#c9cfd2',DULL='#9aa2a6',DARK='#2a2c2d',RUBBER='#242322',GLASS='#26343c',WHITE='#ffffff',PALE='#eef0ee',CREAM='#e8dfc8',STEEL='#8f969a',RED='#a03c2c',BLUE='#3d5874',FLOOR='#6d6259',LAMP='#ffe7a8',WOOD='#8a6238',YELLOW='#d8ae3c';
const disc=(k:Kit,x:number,y:number,z:number,r:number,w:number,c:string,n=16)=>k.bar([x-w/2,y,z],[x+w/2,y,z],r,c,n);
/** Between two profiles, each given by its nose, its chord, its thickness. `up`: a fin instead of a wing. */
type Rib=readonly [x:number,y:number,z:number,chord:number,thick:number];
const FOIL=[[0,0],[.03,.42],[.12,.8],[.3,1],[.55,.8],[.8,.4],[1,.03],[.8,-.2],[.5,-.4],[.2,-.46],[.05,-.3]] as const;
function wing(k:Kit,ribs:readonly Rib[],c:string,up=false,mirror=true){
 for(const s of mirror?[1,-1]:[1]){const pos:number[]=[],at=(r:Rib,i:number)=>{const [u,v]=FOIL[(i+FOIL.length)%FOIL.length],t=v*r[4];return up?[(r[0]+t*.7)*s,r[1],r[2]-u*r[3]]:[r[0]*s,r[1]+t,r[2]-u*r[3]];},tri=(a:number[],b:number[],d:number[])=>{if(s>0!==up)pos.push(...a,...b,...d);else pos.push(...a,...d,...b);};
  for(let j=0;j+1<ribs.length;j++)for(let i=0;i<FOIL.length;i++){const A=at(ribs[j],i),B=at(ribs[j],i+1),C=at(ribs[j+1],i),D=at(ribs[j+1],i+1);tri(A,C,D);tri(A,D,B);}
  const e=ribs[ribs.length-1],m=at(e,0);for(let i=1;i+1<FOIL.length;i++)tri(m,at(e,i+1),at(e,i));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();k.solid(g,c);}
}
/** a fin that is the same on both sides */
const fin=(k:Kit,ribs:readonly Rib[],c:string)=>{wing(k,ribs,c,true);};
const ease=(z0:number,z1:number,n:number,f:(t:number)=>readonly [number,number,number,number]):Section[]=>Array.from({length:n+1},(_,i)=>{const t=i/n,[w,a,b,q]=f(t);return[z0+(z1-z0)*t,w,a,b,q] as const;});
type Body={secs:Section[];/** cabin from, to */a:number;b:number;/** the band of windows, parts of the way round from the left side up */lo:number;hi:number;every:number;wide:number;first:number;last:number};
const MID=2.4,R=1.2;
const part=(y:number,r=R)=>Math.asin(Math.max(-1,Math.min(1,(y-MID)/r)))/(2*Math.PI);
/** Skin outside, lining inside, windows left open, and a door at the left. */
function shell(k:Kit,b:Body,skin:string,lining:string,goods:boolean){
 const z0=b.secs[0][0],z1=b.secs[b.secs.length-1][0],door=[DOOR.z-.44,DOOR.z+.44] as const,dl=part(CABIN.floor-.02),dh=part(3.38);
 const put=(u:number,v:number,a0:number,a1:number,n:number,inner:boolean)=>{const s=between(b.secs,u,v,Math.max(1,Math.ceil((v-u)/1.2)));loft(k,s,skin,a0,a1,n,0,false);if(inner)loft(k,s,lining,a0,a1,n,-.045,false,true);};
 // nose and tail are closed
 loft(k,[...between(b.secs,b.b,z1,1).slice(0,1),...b.secs.filter(s=>s[0]>b.b)],skin,0,1,26);loft(k,[...b.secs.filter(s=>s[0]<b.a),...between(b.secs,b.a,b.b,1).slice(0,1)],skin,0,1,26);void z0;
 // the top, the bottom, the right side round the windows, the left side round the door
 put(b.a,b.b,b.hi,.5-b.hi,12,true);put(b.a,b.b,.5-b.lo,1+dl,14,true);for(const [u,v] of [[b.a,door[0]],[door[1],b.b]] as const)put(u,v,dl,b.lo,4,true);put(door[0],door[1],dh,b.hi>dh?b.hi:dh+.001,2,true);
 const holes:number[]=[];for(let z=b.first;z>=b.last;z-=b.every)holes.push(z);if(goods)holes.length=0;
 for(const side of [0,1]){let from=b.a;const cuts=[...holes].reverse().filter(z=>side===1||z+b.wide/2<door[0]-.05||z-b.wide/2>door[1]+.05),arc=(u:number,v:number)=>{if(v-u<.02)return;const [p,q]=side?[.5-b.hi,.5-b.lo]:[b.lo,b.hi];if(side===0&&u<door[1]&&v>door[0]){if(door[0]>u+.02)put(u,door[0],p,q,3,true);if(v>door[1]+.02)put(door[1],v,p,q,3,true);}else put(u,v,p,q,3,true);};for(const z of cuts){arc(from,z-b.wide/2);from=z+b.wide/2;}arc(from,b.b);
  // the frames of the windows
  for(const z of cuts){const s=side?-1:1,y0=MID+Math.sin(b.lo*6.283)*R,y1=MID+Math.sin(b.hi*6.283)*R,x0=Math.cos(b.lo*6.283)*R,x1=Math.cos(b.hi*6.283)*R;for(const e of [-1,1])k.bar([s*(x0+.0),y0,z+e*b.wide/2],[s*(x1+.0),y1,z+e*b.wide/2],.028,STEEL,4);k.bar([s*x0,y0,z-b.wide/2],[s*x0,y0,z+b.wide/2],.028,STEEL,4);k.bar([s*x1,y1,z-b.wide/2],[s*x1,y1,z+b.wide/2],.028,STEEL,4);}}
 // the floor, the bulkheads at either end
 k.box(1.6,.06,b.b-b.a,0,CABIN.floor-.05,(b.a+b.b)/2,FLOOR);for(const [z,e] of [[b.b,-1],[b.a,1]] as const){k.bar([0,MID,z+e*.0],[0,MID,z+e*.05],R-.05,lining,22);k.box(.62,1.62,.05,0,CABIN.floor+.8,z+e*.08,e<0?'#8d7a5c':'#7d8488');k.box(.05,.14,.05,.22,CABIN.floor+.82,z+e*.12,STEEL);}
 for(const e of [-1,1])k.bar([DOOR.x*0+Math.cos(part(CABIN.floor+.1)*6.283)*R,CABIN.floor,DOOR.z+e*.44],[Math.cos(dh*6.283)*R,3.36,DOOR.z+e*.44],.035,STEEL,5);
 if(!goods){for(let i=0;i<6;i++){const z=CABIN.from-i*CABIN.row;for(const s of [-1,1]){const x=s*CABIN.side;k.box(.5,.09,.46,x,CABIN.floor+.4,z,BLUE);k.box(.5,.66,.09,x,CABIN.floor+.74,z-.27,BLUE,{rx:-.14});k.box(.4,.16,.1,x,CABIN.floor+1.1,z-.32,CREAM,{rx:-.14});k.box(.05,.05,.4,x-s*.27,CABIN.floor+.6,z,STEEL);k.box(.36,.36,.05,x,CABIN.floor+.2,z-.12,DARK);}}
  for(const s of [-1,1])k.box(.3,.05,b.b-b.a-1.1,s*.69,CABIN.floor+1.72,.35,CREAM);for(let i=0;i<4;i++)k.box(.2,.03,.34,0,3.51,2.6-i*1.7,LAMP);}
 else for(let i=0;i<5;i++)k.bar([-.8,CABIN.floor+.02,3-i*1.4],[.8,CABIN.floor+.02,3-i*1.4],.03,STEEL,5);
}
const strut=(k:Kit,x:number,y:number,z:number,r:number,w=.22,twin=false)=>{k.bar([x,y,z],[x,r,z],.06,STEEL,7);k.bar([x,y-.1,z-.34],[x,r+.2,z],.04,STEEL,5);for(const o of twin?[-.17,.17]:[0]){disc(k,x+o,r,z,r,w*(twin?.7:1),RUBBER,18);disc(k,x+o,r,z,r*.52,w*(twin?.7:1)+.03,ALU,12);}};
/* ---------- the twin ---------- */
const TWIN:Section[]=[...ease(-7.5,-3.9,9,t=>[.16+(2.4-.16)*Math.sin(t*1.5708)**.86,2.6-1.4*Math.sin(t*1.5708)**1.1,2.96+.64*Math.sin(t*1.5708),2]),[3.9,2.4,1.2,3.6,2],...ease(4.2,6.75,10,t=>[2.38*Math.sqrt(Math.max(.004,1-t**2.5)),1.22+.68*t**2.2,3.57-1.1*t**1.5-.1*t**5,2])];
const twinBody:Body={secs:TWIN,a:-3.9,b:3.9,lo:part(2.5),hi:part(3.02),every:1.02,wide:.6,first:3.1,last:-2.1};
/** a round engine in its cowling: the mouth, the ring of cylinders, the exhaust */
const cowl=(k:Kit,x:number,y:number,z:number,skin:string)=>{const s=(d:number,w:number):Section=>[z+d,w,y-w/2,y+w/2,2];const at=(f:(q:Kit)=>void)=>{const n=k.parts.length;f(k);for(const p of k.parts.slice(n))p.translate(x,0,0);};
 at(k=>{loft(k,[s(-3.3,.12),s(-2.4,.62),s(-1.4,.96),s(-.95,1.06)],skin,0,1,18);loft(k,[s(-1,1.16),s(-.2,1.2),s(.02,1.1),s(.06,.96)],skin,0,1,20,0,false);loft(k,[s(-.7,.94),s(.06,.96)],DARK,0,1,18,0,false,true);k.bar([0,y,z-.6],[0,y,z-.58],.5,DARK,18);k.bar([0,y,z-.5],[0,y,z-.02],.17,STEEL,12);for(let i=0;i<9;i++){const a=i/9*6.283;k.bar([Math.cos(a)*.16,y+Math.sin(a)*.16,z-.26],[Math.cos(a)*.44,y+Math.sin(a)*.44,z-.26],.085,DULL,7);}k.bar([.42,y-.36,z-1.1],[.46,y-.4,z-1.7],.07,'#6d5a48',7);});};
const twin=(goods:boolean)=>kit(k=>{
 shell(k,twinBody,ALU,CREAM,goods);
 // the wing under the floor, in its two parts: straight in the middle, tapering outside with a swept edge
 wing(k,[[.3,1.26,2.2,3.1,.2],[2.55,1.32,2.2,3.0,.19],[6.5,1.86,.75,1.15,.07],[6.85,1.93,.4,.6,.03]],ALU);wing(k,[[.1,2.72,-5.7,1.55,.08],[2.35,2.76,-6.15,.95,.05],[2.55,2.76,-6.35,.5,.03]],ALU);
 for(const s of [-1,1]){cowl(k,s*2.3,1.66,3.45,ALU);for(let i=0;i<3;i++)k.box(1.9,.012,.03,s*4.2,1.75+.0,1.0-i*.4,DULL,{rz:s*.135});k.box(.1,.08,.2,s*6.8,1.96,.3,s>0?RED:'#3c8a5a');}
 // windscreen in two panes, brow, door handles, aerial, belly joints
 loft(k,between(TWIN,4.95,5.75,5),GLASS,.075,.238,8,.02);loft(k,between(TWIN,4.95,5.75,5),GLASS,.262,.425,8,.02);loft(k,between(TWIN,4.3,4.85,3),GLASS,.05,.12,3,.02);loft(k,between(TWIN,4.3,4.85,3),GLASS,.38,.45,3,.02);
 for(const z of [-5.4,-4.5,4.05])loft(k,between(TWIN,z,z+.03,1),DULL,0,1,24,.006,false);k.bar([0,3.56,2.6],[0,4.1,2.4],.025,STEEL,5);k.bar([0,4.1,2.4],[0,4.5,-6.2],.01,DARK,3);
 if(goods){for(const z of [DOOR.z+.5,DOOR.z+1.5])k.box(.02,1.5,.05,1.04,2.2,z,DULL);}
 k.bar([0,2.0,-6.1],[0,1.12,-6.45],.05,STEEL,6);disc(k,0,1.0,-6.5,.2,.14,RUBBER,14);});
/* ---------- the jet ---------- */
const JET:Section[]=[...ease(-8.6,-3.9,10,t=>[.3+(2.4-.3)*Math.sin(t*1.5708)**.8,2.62-1.42*Math.sin(t*1.5708)**.95,3.05+.55*Math.sin(t*1.5708),2]),[4.1,2.4,1.2,3.6,2],...ease(4.5,7.5,12,t=>[2.39*Math.sqrt(Math.max(.003,1-t**2.2)),1.21+.56*t**2.4,3.59-1.34*t**1.9,2])];
const jetBody:Body={secs:JET,a:-3.9,b:4.1,lo:part(2.56),hi:part(2.98),every:.51,wide:.27,first:3.45,last:-2.15};
const pod=(k:Kit,x:number,y:number,z:number,r:number,skin:string)=>{const n=k.parts.length,s=(d:number,w:number):Section=>[z+d,w,y-w/2,y+w/2,2];loft(k,[s(-2.3,r*.9),s(-1.6,r*1.5),s(-.9,r*2),s(-.1,r*2.06),s(.06,r*1.86)],skin,0,1,20,0,false);loft(k,[s(-.5,r*1.72),s(.06,r*1.86)],ALU,0,1,18,0,false,true);k.bar([0,y,z-.42],[0,y,z-.4],r*.86,DARK,18);for(let i=0;i<14;i++){const a=i/14*6.283;k.box(.05,r*.62,.02,Math.sin(a)*r*.52,y+Math.cos(a)*r*.52,z-.36,STEEL,{rz:-a,ry:.4});}k.bar([0,y,z-.4],[0,y,z-.12],r*.26,STEEL,12,.02);k.bar([0,y,z-2.3],[0,y,z-2.75],r*.42,DARK,12,.05);for(const p of k.parts.slice(n))p.translate(x,0,0);};
const jet=kit(k=>{
 shell(k,jetBody,PALE,'#e9e7e0',false);
 wing(k,[[.3,1.3,2.9,4.1,.2],[2.4,1.4,1.5,2.7,.16],[6.6,1.92,-1.5,1.05,.05],[6.95,2.5,-2.15,.5,.03]],ALU);wing(k,[[.1,2.75,-6.6,1.7,.08],[2.6,2.95,-8.0,.75,.04]],ALU);
 for(const s of [-1,1]){pod(k,s*2.45,1.0,3.05,.44,PALE);k.taper(.1,1.8,.08,1.2,.5,s*2.45,1.2,1.8,ALU);for(let i=0;i<3;i++)k.box(.09,.12,.9,s*(3.2+i*1.1),1.46+i*.13,-1.25-i*.62,DULL);k.box(.08,.06,.16,s*6.95,2.5,-2.1,s>0?RED:'#3c8a5a');}
 loft(k,between(JET,5.75,6.45,5),GLASS,.06,.24,9,.016);loft(k,between(JET,5.75,6.45,5),GLASS,.26,.44,9,.016);
 for(const z of [-5.6,-4.2,4.6])loft(k,between(JET,z,z+.025,1),'#c9cdcb',0,1,24,.005,false);k.taper(.05,.4,.03,.2,.26,0,3.35,1.5,PALE);k.bar([0,2.9,-8.5],[0,2.88,-8.75],.16,DARK,12);});
/* ---------- ours: long thin wings, two open fans at the tail ---------- */
const SKY:Section[]=[...ease(-8.2,-3.9,10,t=>[.5+(2.42-.5)*Math.sin(t*1.5708)**.9,2.4-1.2*Math.sin(t*1.5708),2.85+.75*Math.sin(t*1.5708),2]),[3.9,2.42,1.2,3.6,2],...ease(4.2,7.9,14,t=>[2.41*Math.sqrt(Math.max(.002,1-t**1.9)),1.21+.64*t**2,3.59-1.52*t**1.7,2])];
const skyBody:Body={secs:SKY,a:-3.9,b:3.9,lo:part(2.42),hi:part(3.06),every:1.02,wide:.78,first:3.1,last:-2.1};
const sky=kit(k=>{
 shell(k,skyBody,'#f4f5f3','#f1f1ee',false);
 wing(k,[[.2,1.35,3.4,4.6,.22],[1.5,1.44,1.5,2.4,.17],[5.2,1.72,.35,1.2,.08],[7.2,2.0,-.5,.7,.045],[7.75,2.55,-1.05,.36,.03]],'#eef0ee');
 for(let i=0;i<7;i++)for(const s of [-1,1])k.box(.42,.012,.62-.05*i,s*(2+i*.62),1.665+i*.03-(i<1?.0:.02),.6-i*.12,'#27405a',{rz:s*.075});
 for(const s of [-1,1]){const x=s*1.6;k.bar([s*.8,2.7,-5.3],[x,2.95,-5.4],.13,'#dfe3e2',8,.09);k.bar([x,3,-6.3],[x,3,-4.5],.24,'#dfe3e2',14,.3);k.bar([x,3,-4.5],[x,3,-4.1],.3,'#dfe3e2',14,.06);k.box(.08,.06,.16,s*7.75,2.56,-1.1,s>0?RED:'#3c8a5a');}
 loft(k,between(SKY,4.9,6.4,8),'#1d2a33',.07,.43,18,.014);});
/* ---------- the freighter ---------- */
const HAUL:Section[]=[...ease(-7.4,-3.6,8,t=>[1.1+1.7*Math.sin(t*1.5708),3.05-1.95*t**1.15,3.65+.0*t,3.2]),[4,2.8,1.05,3.65,3.4],...ease(4.3,6.9,10,t=>[2.76*Math.sqrt(Math.max(.02,1-t**2.4)),1.07+.6*t**2.2,3.62-1.2*t**2.1,3.2-.9*t])];
const hauler=kit(k=>{
 const s=between(HAUL,-3.6,4,6);loft(k,s,'#b9beb9',0,1,30,0,false);loft(k,s,'#8c938c',0,1,30,-.05,false,true);loft(k,HAUL.filter(q=>q[0]>=4),'#b9beb9',0,1,30);loft(k,[...HAUL.filter(q=>q[0]<=-3.6)],'#b9beb9',.03,.47,18,0,false);loft(k,[...HAUL.filter(q=>q[0]<=-3.6)],'#8c938c',.03,.47,18,-.04,false,true);
 for(const e of [-1,1])loft(k,HAUL.filter(q=>q[0]<=-3.6),'#aeb4ae',e>0?-.1:.47,e>0?.03:.6,5,0,false);
 k.box(2.5,.07,7.6,0,1.17,.2,'#6b6f68');for(let i=0;i<8;i++)k.box(2.3,.02,.06,0,1.215,-3.2+i,'#8f938a');for(let i=0;i<6;i++)for(const e of [-1,1])k.box(.05,1.7,.1,e*1.31,2.4,-3+i*1.3,'#767d76');k.box(2.6,2.3,.06,0,2.3,3.95,'#7f867f');k.box(.6,1.6,.03,-.7,2.0,3.9,'#5f665f');
 // the wing over the back, four engines on it
 wing(k,[[.2,3.78,2.1,2.5,.2],[2.9,3.8,2.1,2.4,.18],[7.1,3.92,1.55,1.35,.09],[7.35,3.93,1.35,.9,.04]],'#aeb4ae');k.taper(1.9,3.1,1.4,2.4,.34,0,3.55,.9,'#b9beb9');
 for(const x of [-4.6,-2.2,2.2,4.6]){const n=k.parts.length,y=3.62,z=3.5,q=(d:number,w:number,h=w):Section=>[z+d,w,y-h/2,y+h/2,2.4];loft(k,[q(-3,.2),q(-2,.5,.6),q(-1,.62,.78),q(-.1,.52,.62),q(.0,.4,.46)],'#aeb4ae',0,1,14);k.box(.3,.16,.1,0,y-.3,z-.02,DARK);k.bar([0,y+.1,z-2.6],[0,y+.14,z-3.1],.12,DARK,8);for(const p of k.parts.slice(n))p.translate(x,0,0);}
 wing(k,[[.1,3.62,-5.6,1.9,.09],[3.1,3.7,-6.2,1.0,.05]],'#aeb4ae');for(const e of [-1,1]){k.taper(.55,3.4,.4,2.6,.72,e*1.36,.62,.2,'#a9afa9');k.box(.08,.06,.16,e*7.35,3.95,1.1,e>0?RED:'#3c8a5a');for(const z of [2.4,.4,-1.4])k.bar([e*1.36,2.75,z],[e*1.43,2.75,z],.17,GLASS,14);}
 loft(k,between(HAUL,5.35,6.0,5),GLASS,.05,.235,9,.016);loft(k,between(HAUL,5.35,6.0,5),GLASS,.265,.45,9,.016);for(const e of [-1,1])k.box(.03,.3,.5,e*1.27,2.5,4.95,GLASS,{ry:-e*.16});k.bar([0,1.75,6.8],[0,1.72,7.05],.42,DARK,16,.18);});
export const linerShapes={
 twin:twin(false),twinGoods:twin(true),jet,sky,hauler,
 twinPaint:kit(k=>{for(const [a,b] of [[-.02,.012],[.488,.52]] as const)loft(k,between(TWIN,-6.8,4.9,14),WHITE,a,b,2,.014,false);fin(k,[[0,2.9,-5.0,2.5,.09],[0,3.7,-5.6,2.05,.08],[0,4.7,-6.35,1.2,.06],[0,4.95,-6.6,.7,.03]],WHITE);k.taper(.05,1.9,.03,.3,.5,0,2.95,-4.5,WHITE,-.6);}),
 jetPaint:kit(k=>{for(const [a,b] of [[-.035,.005],[.495,.535]] as const)loft(k,between(JET,-8.3,5.5,16),WHITE,a,b,2,.012,false);fin(k,[[0,3.0,-5.3,3.1,.1],[0,4.0,-6.4,2.3,.08],[0,5.6,-7.8,1.25,.05]],WHITE);for(const s of [-1,1])for(const p of [-2.0])k.bar([s*2.45,1.0,3.05+p*.3],[s*2.45,1.0,3.05+p*.3-.3],.462,WHITE,20);}),
 skyPaint:kit(k=>{for(const s of [-1,1])wing(k,[[.2,2.7,-6.4,1.7,.08],[1.9,4.5,-7.7,.7,.04]],WHITE,false,s===1);for(const [a,b] of [[-.06,-.02],[.52,.56]] as const)loft(k,between(SKY,-7.6,5.6,18),WHITE,a,b,2,.012,false);}),
 haulerPaint:kit(k=>{fin(k,[[0,3.6,-4.4,3.0,.11],[0,4.6,-5.2,2.35,.1],[0,6.4,-6.0,1.5,.06],[0,6.6,-6.3,1.0,.03]],WHITE);for(const [a,b] of [[.028,.05],[.45,.472]] as const)loft(k,between(HAUL,-3.6,5.2,10),WHITE,a,b,2,.012,false);}),
 door:kit(k=>loft(k,between(TWIN,DOOR.z-.42,DOOR.z+.42,1),ALU,part(CABIN.floor),part(3.36),6,.004,false)),
 twinGear:kit(k=>{for(const s of [-1,1])strut(k,s*2.3,1.4,1.5,.42,.3);}),
 jetGear:kit(k=>{for(const s of [-1,1])strut(k,s*1.25,1.3,-.5,.34,.24,true);strut(k,0,1.4,5.2,.27,.2,true);}),
 haulerGear:kit(k=>{for(const s of [-1,1])for(const z of [.9,-.3]){disc(k,s*1.5,.4,z,.4,.34,RUBBER,18);disc(k,s*1.5,.4,z,.2,.37,ALU,12);}strut(k,0,1.2,5.1,.3,.2,true);}),
 ramp:kit(k=>{k.box(2.3,.08,2.9,0,.62,-4.95,'#7d837b',{rx:-.38});for(let i=0;i<6;i++)k.box(2.2,.03,.05,0,.7-.18*(i-2.4)*.9,-4.95-(i-2.4)*.46,'#a9aea5',{rx:-.38});}),
 rampShut:kit(k=>k.box(2.2,.08,3.7,0,2.05,-5.35,'#aeb4ae',{rx:.5})),
 prop:kit(k=>{for(let i=0;i<3;i++){const a=i/3*6.283;k.box(.17,.72,.05,Math.sin(a)*.62,Math.cos(a)*.62,0,DARK,{rz:-a,ry:.35});k.box(.17,.14,.052,Math.sin(a)*.96,Math.cos(a)*.96,0,YELLOW,{rz:-a,ry:.35});}k.bar([0,0,-.1],[0,0,.24],.15,STEEL,12,.03);}),
 fan:kit(k=>{for(let i=0;i<8;i++){const a=i/8*6.283;k.box(.2,.8,.035,Math.sin(a)*.6,Math.cos(a)*.6,0,'#3a4046',{rz:-a-.25,ry:.5});}k.bar([0,0,-.3],[0,0,.1],.05,'#dfe3e2',12,.26);}),
 /** five treads one metre up, against the left side: to be stretched to the sill */
 steps:kit(k=>{for(let i=0;i<5;i++){k.box(.26,.06,.8,1.35+i*.26,.92-i*.2,DOOR.z,DULL);}for(const e of [-1,1]){k.bar([1.2,.95,DOOR.z+e*.42],[2.5,0,DOOR.z+e*.42],.04,WHITE,6);k.bar([1.15,1.75,DOOR.z+e*.42],[2.5,.8,DOOR.z+e*.42],.025,STEEL,6);k.bar([2.5,.8,DOOR.z+e*.42],[2.5,0,DOOR.z+e*.42],.025,STEEL,6);k.bar([1.15,1.75,DOOR.z+e*.42],[1.15,0,DOOR.z+e*.42],.035,STEEL,6);disc(k,1.4,.12,DOOR.z+e*.5,.12,.08,RUBBER,10);}}),
 crate:kit(k=>{k.block(.92,.8,.92,0,0,0,WOOD);for(const s of [-1,1]){k.box(.06,.82,.1,s*.45,.4,.42,'#6d4c2a');k.box(.06,.82,.1,s*.45,.4,-.42,'#6d4c2a');k.box(.98,.07,.1,0,.76,s*.4,'#6d4c2a');}}),
 cart:kit(k=>{k.box(1.1,.08,2,0,.42,0,YELLOW);for(const s of [-1,1])for(const z of [-.7,.7])disc(k,s*.5,.2,z,.2,.12,RUBBER,12);k.bar([0,.4,1],[0,.25,1.8],.03,DARK,5);k.box(.6,.34,.7,-.1,.63,.5,'#7d4a34');k.box(.5,.3,.5,.2,.6,-.3,'#38506a');k.box(.66,.26,.5,0,.58,-.75,'#4c4a44');k.box(.4,.24,.5,0,.92,.4,'#a8936a');}),
 /** a lamp beside the runway */
 lamp:kit(k=>{k.cyl(.05,.05,.3,0,0,0,YELLOW,6);k.cyl(.1,.07,.12,0,.3,0,LAMP,8);}),
 sock:kit(k=>{k.bar([0,0,0],[0,4.4,0],.05,PALE,6);for(let i=0;i<5;i++)k.bar([0,4.2-i*.05,.1+i*.36],[0,4.15-i*.07,.46+i*.36],.3-i*.035,i%2?PALE:'#d8662e',9,.265-i*.035);}),
};
export type LinerShape=keyof typeof linerShapes;
export type LinerKind='twin'|'jet'|'sky'|'hauler';
/** Which one flies, by age and by what it carries; where its propellers sit; how far it leans back on its tail wheel. */
export const linerKind=(age:number,goods?:boolean):LinerKind=>goods?(age>=8?'hauler':'twin'):age>=10?'sky':age>=8?'jet':'twin';
export const LINER_PROPS:Readonly<Record<LinerKind,{shape:'prop'|'fan';at:readonly (readonly [number,number,number,number])[]}>>={twin:{shape:'prop',at:[[-2.3,1.66,3.56,1],[2.3,1.66,3.56,1]]},jet:{shape:'fan',at:[]},sky:{shape:'fan',at:[[-1.6,3,-6.45,1],[1.6,3,-6.45,1]]},hauler:{shape:'prop',at:[-4.6,-2.2,2.2,4.6].map(x=>[x,3.62,3.56,1.12] as const)}};
