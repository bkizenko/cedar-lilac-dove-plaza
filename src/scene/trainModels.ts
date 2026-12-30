/** Rolling stock, piece by piece: an express engine of the first railways with her tender, a streamlined diesel, a high-speed set, their coaches and wagons, the track, a country halt.
 *  y=0 is the top of the rail, +z the front. What wears the people's colour is a shape of its own ("paint"), so that brass stays brass. */
import * as THREE from 'three';
import {kit} from './vehicles';
import type {Kit} from './shipKit';
const IRON='#2c2e30',STEEL='#8f969a',BRASS='#b8923c',WOOD='#8a6238',DARK='#1f1d1c',GLASS='#2c4048',RED='#9c3a2a',CREAM='#e6dcc0',WHITE='#ffffff',COAL='#17161a',LAMP='#ffe7a8',ALU='#c3cacd',CANVAS='#cdbf9a',STONE='#8d877c',ROOF='#4b4f52';
const disc=(k:Kit,x:number,y:number,z:number,r:number,w:number,c:string,n=16)=>k.bar([x-w/2,y,z],[x+w/2,y,z],r,c,n);
/** a wheel pair about its own axle at y=0, so it can be turned */
const wheels=(r:number,spokes:number,rim:string,hub:string)=>kit(k=>{for(const s of [-1,1]){const x=s*.72;for(let i=0;i<20;i++){const a=i/20*Math.PI*2,l=2*Math.PI*r/20;k.box(.12,.07,l*1.04,x,Math.cos(a)*(r-.03),Math.sin(a)*(r-.03),rim,{rx:a});k.box(.04,.05,l*1.05,x-s*.07,Math.cos(a)*(r+.02),Math.sin(a)*(r+.02),STEEL,{rx:a});}
 for(let i=0;i<spokes;i++){const a=i/spokes*Math.PI*2;k.bar([x,0,0],[x,Math.cos(a)*(r-.05),Math.sin(a)*(r-.05)],.032,rim,5);}disc(k,x,0,0,r*.2,.16,hub,10);if(spokes>8){k.box(.1,r*.5,r*.7,x,-r*.62,0,rim);disc(k,x+s*.1,r*.42,0,.06,.16,STEEL,8);}}k.bar([-.7,0,0],[.7,0,0],.06,IRON,8);});
const bogie=(k:Kit,z:number)=>{for(const s of [-1,1]){k.box(.09,.2,2,s*.9,.44,z,IRON);for(const q of [-.68,.68]){k.box(.14,.2,.24,s*.93,.4,z+q,DARK);k.cyl(.07,.07,.16,s*.93,.5,z+q,STEEL,6);}}k.box(1.7,.16,.4,0,.58,z,IRON);};
/** A body drawn over cross-sections: where along the train, how wide, from what height to what height, how square. `a0..a1` is the part of the way round that is made (0 the right side, a quarter the roof). */
export type Section=readonly [z:number,w:number,y0:number,y1:number,square?:number];
export function loft(k:Kit,secs:readonly Section[],c:string,a0=0,a1=1,n=28,out=0,caps=true,/** seen from within */inside=false){
 const at=(q:Section,t:number)=>{const a=t*Math.PI*2,e=2/(q[4]??5),C=Math.cos(a),S=Math.sin(a);return[Math.sign(C)*Math.pow(Math.abs(C),e)*(q[1]/2+out),(q[2]+q[3])/2+Math.sign(S)*Math.pow(Math.abs(S),e)*((q[3]-q[2])/2+out),q[0]];},pos:number[]=[],tri=(a:number[],b:number[],d:number[])=>pos.push(...a,...b,...d);
 for(let i=0;i+1<secs.length;i++)for(let j=0;j<n;j++){const t=a0+(a1-a0)*j/n,u=a0+(a1-a0)*(j+1)/n,A=at(secs[i],t),B=at(secs[i],u),D=at(secs[i+1],t),F=at(secs[i+1],u);if(inside){tri(A,F,B);tri(A,D,F);}else{tri(A,B,F);tri(A,F,D);}}
 if(caps&&a1-a0>=1)for(const [q,f] of [[secs[0],1],[secs[secs.length-1],-1]] as const){const m=[0,(q[2]+q[3])/2,q[0]];for(let j=0;j<n;j++){const A=at(q,j/n),B=at(q,(j+1)/n);if(f>0)tri(m,B,A);else tri(m,A,B);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();k.solid(g,c);
}
export const between=(secs:readonly Section[],z0:number,z1:number,n=6):Section[]=>Array.from({length:n+1},(_,i)=>{const z=z0+(z1-z0)*i/n;let j=0;while(j<secs.length-2&&secs[j+1][0]<z)j++;const a=secs[j],b=secs[j+1],t=(z-a[0])/(b[0]-a[0]||1),m=(x:number,y:number)=>x+(y-x)*t;return[z,m(a[1],b[1]),m(a[2],b[2]),m(a[3],b[3]),m(a[4]??5,b[4]??5)] as const;});
const ease=(z0:number,z1:number,n:number,f:(t:number)=>readonly [number,number,number,number]):Section[]=>Array.from({length:n+1},(_,i)=>{const t=i/n,[w,y0,y1,q]=f(t);return[z0+(z1-z0)*t,w,y0,y1,q] as const;});
/** the round-nosed diesel: a high cab with a raked windscreen over a bulging nose */
const DIESEL:readonly Section[]=[[-6.7,2.36,1.08,3.62,6],[2.9,2.36,1.08,3.62,6],[3.3,2.35,1.08,3.57,5.4],...ease(3.55,4.5,4,t=>[2.34-.04*t,1.06,3.46-.72*t,5-1.4*t]),...ease(4.75,6.42,9,t=>[2.3*Math.sqrt(1-Math.pow(t*.965,3)),.96+.34*t*t*t,2.66-.06*t-.98*Math.pow(t,3.2),3.4-.9*t])];
/** the fast one: one long falling line from the roof to the tip */
const FAST:readonly Section[]=[[-6.9,2.5,.98,3.62,5],[1.5,2.5,.98,3.62,5],...ease(1.9,7.15,16,t=>[2.5*Math.pow(1-Math.pow(t*.985,2.7),.56),.86+.22*t*t,3.62-2.2*Math.pow(t,1.5)-.12*Math.pow(t,6),5-2.6*t])];
const buffers=(k:Kit,z:number,w=1)=>{k.box(2.1,.24,.12,0,.92,z,RED);for(const s of [-1,1]){k.bar([s*.72,.92,z],[s*.72,.92,z+w*.3],.07,IRON,8);k.bar([s*.72,.92,z+w*.3],[s*.72,.92,z+w*.36],.17,STEEL,10);}k.box(.12,.12,.34,0,.86,z+w*.16,IRON);};
/** a round plate looking along the train */
const disc3=(k:Kit,x:number,y:number,z:number,r:number,c:string)=>k.bar([x,y,z-.012],[x,y,z+.012],r,c,18);
/** What is within is drawn as it is lit, so that it is no black hole under its roof: shaded by which way a face looks. */
const lit=(make:()=>THREE.BufferGeometry)=>()=>{const g=make(),n=g.getAttribute('normal'),c=g.getAttribute('color'),p=g.getAttribute('position');for(let i=0;i<c.count;i++){const y=n.getY(i),x=Math.abs(n.getX(i)),f=(y>.5?1:y<-.5?.72:x>.5?.86:.78)*(.86+.14*Math.min(1,Math.max(0,(p.getY(i)-1.1)/1.2)));c.setXYZ(i,c.getX(i)*f,c.getY(i)*f,c.getZ(i)*f);}return g;};
/** the places in a carriage: five rows, the middle one in the middle, so they fit whichever way she runs */
const ROWS=[-2.6,-1.3,0,1.3,2.6];
const PLUSH='#8c2f35',PLUSH2='#a54046',OAK='#9a6a3a',OAK2='#7c5129',IVORY='#eadfc4',CURTAIN='#6d2530',NAVY='#2f4a6b',NAVY2='#3f6088',SHELL='#e9ecec',GREY='#aab4b8';
export const trainShapes={
 driver:wheels(.78,14,RED,BRASS),wheel:wheels(.4,6,IRON,STEEL),
 steelWheel:kit(k=>{for(const s of [-1,1]){disc(k,s*.72,0,0,.4,.12,STEEL,22);disc(k,s*.65,0,0,.44,.03,STEEL,22);disc(k,s*.79,0,0,.3,.02,IRON,18);disc(k,s*.8,0,0,.1,.08,STEEL,10);for(let i=0;i<4;i++)k.box(.03,.07,.07,s*.8,Math.cos(i*1.571)*.2,Math.sin(i*1.571)*.2,STEEL);}k.bar([-.7,0,0],[.7,0,0],.07,IRON,8);}),
 /** the coupling rods, carried round by the crank pins */
 rod:kit(k=>{for(const s of [-1,1]){k.box(.06,.12,2.0,s*.9,0,0,STEEL);for(const z of [-.95,.95])disc(k,s*.92,0,z,.11,.1,STEEL,8);}}),
 /** 8.6 m over the buffers, her middle at z=0: drivers at -.95 and -2.85, leading wheels at 1.6 and 2.7 */
 steam:kit(k=>{
  for(const s of [-1,1]){k.box(.1,.3,7.4,s*.56,.98,-.1,IRON);k.box(.34,.05,5.6,s*1,1.5,.6,IRON);k.box(.03,.12,5.6,s*1.17,1.46,.6,BRASS);}
  // cylinders, slide bars, piston rods
  for(const s of [-1,1]){k.bar([s*.95,.82,1.75],[s*.95,.82,2.65],.24,IRON,14);for(const z of [1.74,2.64])k.bar([s*.95,.82,z],[s*.95,.82,z+.03],.26,BRASS,14);k.box(.32,.26,.8,s*.9,1.14,2.2,IRON);k.box(.05,.05,1.1,s*.95,.96,1.15,STEEL);k.box(.05,.05,1.1,s*.95,.68,1.15,STEEL);k.bar([s*.95,.82,1.7],[s*.95,.82,.6],.035,STEEL,6);}
  // boiler in its bands, smokebox, door
  k.bar([0,1.98,-1.6],[0,1.98,2.1],.62,'#33383a',20);for(const z of [-1.45,-.55,.35,1.25,2.05])k.bar([0,1.98,z-.03],[0,1.98,z+.03],.638,BRASS,20);k.bar([0,1.98,2.1],[0,1.98,3.05],.66,IRON,20);k.bar([0,1.98,3.05],[0,1.98,3.12],.6,DARK,18);disc(k,0,1.98,3.14,.05,.3,STEEL,6);k.bar([0,1.98,3.1],[0,1.98,3.2],.1,BRASS,8);for(let i=0;i<8;i++){const a=i/8*6.283;k.box(.07,.07,.05,Math.cos(a)*.52,1.98+Math.sin(a)*.52,3.14,STEEL);}
  k.block(.7,.6,.7,0,.98,2.6,IRON);k.taper(1.5,1.7,1.36,1.7,1.0,0,1.04,-2.2,IRON);
  // the tall balloon chimney, bell, sand box, steam dome, whistle
  k.cyl(.2,.2,.62,0,2.55,2.6,IRON,12);k.cyl(.22,.55,.52,0,3.1,2.6,IRON,14);k.cyl(.55,.4,.2,0,3.62,2.6,IRON,14);k.cyl(.41,.41,.05,0,3.8,2.6,BRASS,14);
  k.pair(.05,.42,.06,.2,2.82,1.72,BRASS);k.cyl(.17,.09,.24,0,2.76,1.72,BRASS,10);k.box(.44,.05,.05,0,3.05,1.72,BRASS);
  k.cyl(.33,.33,.14,0,2.52,.95,BRASS,14);k.cyl(.27,.27,.42,0,2.62,.95,IRON,14);k.cyl(.28,.1,.16,0,3.04,.95,BRASS,14);k.cyl(.36,.36,.14,0,2.52,-.75,BRASS,14);k.cyl(.3,.3,.56,0,2.62,-.75,BRASS,14);k.cyl(.3,.08,.2,0,3.18,-.75,BRASS,14);k.cyl(.04,.05,.28,.12,3.3,-.75,BRASS,6);
  // handrails, lamp, the pilot that sweeps the track
  for(const s of [-1,1]){k.bar([s*.7,2.28,-1.4],[s*.7,2.28,2.9],.022,BRASS,5);for(const z of [-1,.2,1.4,2.7])k.bar([s*.62,2.2,z],[s*.7,2.28,z],.02,BRASS,4);}
  k.block(.5,.56,.42,0,2.86,3.0,RED);k.box(.38,.38,.03,0,3.14,3.225,LAMP);k.box(.44,.05,.05,0,3.36,3.22,BRASS);k.box(.6,.08,.55,0,2.82,3.0,IRON);
  k.box(2.1,.26,.14,0,.98,3.35,RED);for(let i=0;i<11;i++){const x=-.95+i*.19;k.bar([x,.92,3.42],[x*.55,.16,4.25-Math.abs(x)*.42],.035,RED,5);}k.bar([-.9,.2,3.72],[0,.14,4.28],.05,IRON,5);k.bar([.9,.2,3.72],[0,.14,4.28],.05,IRON,5);
  // running gear seen from the side: splashers, steps, pipes
  for(const s of [-1,1]){for(const z of [-.95,-2.85]){for(let i=0;i<7;i++){const a=-1.15+i*.383;k.box(.3,.04,.36,s*.86,.78+Math.cos(a)*.9,z+Math.sin(a)*.9,IRON,{rx:a});}}k.bar([s*.8,1.34,1.9],[s*.5,1.6,2.3],.06,STEEL,6);k.box(.36,.05,.3,s*1.02,.5,-3.75,IRON);k.box(.05,.62,.05,s*1.15,.78,-3.75,IRON);}
  // the cab: floor, firebox front, driver's and fireman's seats, roof
  k.box(2.3,.08,1.75,0,1.36,-3.35,WOOD);k.block(1.2,1.1,.1,0,1.4,-2.55,DARK);disc(k,0,1.75,-2.62,.02,.02,BRASS,5);k.box(.42,.34,.04,0,1.7,-2.62,'#d9772c');for(const s of [-1,1])k.box(.4,.08,.42,s*.82,1.9,-3.6,WOOD);
  k.taper(2.75,2.3,1.9,2.3,.2,0,3.36,-3.35,ROOF);k.block(1.2,.12,1.2,0,3.55,-3.35,ROOF);for(const s of [-1,1])for(const z of [-2.55,-4.12])k.block(.09,1.98,.09,s*1.1,1.4,z,WOOD);}),
 steamPaint:kit(k=>{for(const s of [-1,1]){k.box(.06,.78,1.6,s*1.12,1.78,-3.35,WHITE);k.box(.06,.2,1.6,s*1.12,3.26,-3.35,WHITE);k.box(.06,1.1,.24,s*1.12,2.7,-2.66,WHITE);k.box(.06,1.1,.2,s*1.12,2.7,-4.06,WHITE);}k.box(.66,.86,.05,.78,2.86,-2.54,WHITE);k.box(.66,.86,.05,-.78,2.86,-2.54,WHITE);k.box(2.2,.2,.05,0,3.26,-2.54,WHITE);}),
 tender:kit(k=>{bogie(k,1.35);bogie(k,-1.35);k.box(2.1,.22,5,0,.98,0,IRON);buffers(k,-2.5,-1);k.box(2.24,.05,4.9,0,1.1,0,BRASS);
  k.taper(1.9,2.6,1.2,1.7,.55,0,2.2,.5,COAL);for(let i=0;i<34;i++){const a=i*2.4,r=.2+(i%7)*.13;k.box(.24+(i%3)*.07,.18,.24,Math.cos(a)*r,2.58+(1-r)*.3-(i%4)*.04,.5+Math.sin(a)*r*1.3,i%3?COAL:'#26242a',{rx:i,ry:i*1.7});}
  k.cyl(.26,.26,.1,0,2.24,-1.85,BRASS,12);k.block(.34,.3,.3,.8,2.2,-2.1,RED);k.box(.05,.05,1,-.95,2.32,-1.6,WOOD);}),
 tenderPaint:kit(k=>{k.box(2.1,1.08,.07,0,1.66,-2.36,WHITE);for(const s of [-1,1]){k.box(.07,1.08,4.75,s*1.05,1.66,0,WHITE);k.box(.16,.06,4.75,s*1.1,2.22,0,WHITE);}k.box(2.04,.05,1.35,0,2.18,-1.65,WHITE);k.box(1.5,.7,.06,0,1.5,2.36,WHITE);}),
 coach:kit(k=>{bogie(k,2.8);bogie(k,-2.8);k.box(2.2,.16,8.5,0,.94,0,IRON);k.box(2.3,.07,8.5,0,1.06,0,WOOD);for(const s of [-1,1]){k.bar([s*.5,.86,2],[s*.5,.5,.6],.04,IRON,5);k.bar([s*.5,.5,.6],[s*.5,.5,-.6],.04,IRON,5);k.bar([s*.5,.5,-.6],[s*.5,.86,-2],.04,IRON,5);}
  for(const s of [-1,1]){for(let i=0;i<=8;i++)k.box(.08,1.02,.12,s*1.16,2.3,-3.4+i*.85,WOOD);k.box(.1,.05,6.9,s*1.17,1.84,0,BRASS);k.box(.1,.05,6.9,s*1.17,2.82,0,BRASS);}
  // open platforms with their railings, steps, brake wheels; the raised lantern roof
  for(const e of [-1,1]){const z=e*4.18;for(const s of [-1,1]){k.box(.05,.95,.05,s*1.05,1.55,z,IRON);k.box(.05,.95,.05,s*.45,1.55,z,IRON);k.box(.62,.05,.05,s*.75,2.02,z,BRASS);k.box(.36,.05,.55,s*1.12,.62,e*3.95,WOOD);k.box(.36,.05,.55,s*1.2,.34,e*3.95,WOOD);k.box(.09,2.05,.09,s*1.1,2.1,e*3.6,WOOD);}k.bar([.3,1.1,z],[.3,2.2,z],.025,IRON,5);k.cyl(.17,.17,.03,.3,2.2,z,IRON,10);buffers(k,e*4.24,e);}
  k.taper(2.62,8.7,2.2,8.5,.16,0,3.1,0,ROOF);k.block(1.1,.24,7.3,0,3.24,0,CREAM);for(let i=0;i<8;i++)for(const s of [-1,1])k.box(.03,.13,.5,s*.56,3.37,-3.1+i*.89,GLASS);k.taper(1.4,7.6,1,7.3,.1,0,3.48,0,ROOF);for(const z of [-2.3,0,2.3])k.cyl(.08,.13,.2,0,3.56,z,IRON,8);}),
 coachPaint:kit(k=>{for(const s of [-1,1]){k.box(.09,.76,7,s*1.16,1.46,0,WHITE);k.box(.09,.24,7,s*1.16,2.96,0,WHITE);k.box(.1,.08,7,s*1.17,1.12,0,WHITE);}for(const e of [-1,1]){for(const s of [-1,1])k.box(.76,2,.08,s*.78,2.08,e*3.5,WHITE);k.box(.82,.24,.08,0,2.96,e*3.5,WHITE);}}),
 /** The inside of the old carriage: panelled oak, plush benches, racks with what people brought, curtains, oil lamps, a stove at the end. Aisle half a metre wide. */
 coachRoom:lit(kit(k=>{
  for(let i=0;i<9;i++)k.box(.235,.012,6.9,-.96+i*.24,1.103,0,i%2?'#80572f':'#8d6237');k.box(.42,.014,6.7,0,1.11,0,'#6b2a2c');for(const s of [-1,1])k.box(.03,.016,6.7,s*.17,1.112,0,'#c39a4a');
  // dado with its panels, the frieze over the windows, the painted ceiling between oak ribs
  for(const s of [-1,1]){k.box(.03,.74,6.95,s*1.095,1.47,0,OAK2);k.box(.05,.06,6.95,s*1.08,1.85,0,OAK);k.box(.05,.09,6.95,s*1.08,1.15,0,OAK2);k.box(.03,.26,6.95,s*1.095,2.95,0,OAK);for(let i=0;i<8;i++){const z=-2.975+i*.85;k.box(.02,.46,.62,s*1.075,1.5,z,OAK);k.box(.02,.34,.5,s*1.065,1.5,z,'#a87845');}
   for(let i=0;i<=8;i++){const z=-3.4+i*.85;k.box(.05,.98,.14,s*1.09,2.33,z,OAK);if(i>0&&i<8)for(const q of [-1,1]){k.box(.05,.42,.1,s*1.05,2.6,z+q*.11,CURTAIN);k.box(.05,.4,.06,s*1.055,2.2,z+q*.095,CURTAIN);k.box(.055,.04,.09,s*1.05,2.39,z+q*.1,'#c39a4a');}}
   k.bar([s*1.04,2.82,-3.4],[s*1.04,2.82,3.4],.012,BRASS,5);}
  k.box(2.2,.03,6.95,0,3.085,0,IVORY);for(let i=0;i<=8;i++)k.box(2.2,.05,.07,0,3.06,-3.4+i*.85,OAK);for(const s of [-1,1])k.box(.05,.05,6.95,s*.55,3.06,0,OAK);
  for(const z of [-1.95,.65]){k.cyl(.05,.05,.07,0,2.99,z,BRASS,8);k.cyl(.1,.07,.03,0,2.97,z,BRASS,10);k.cyl(.05,.075,.12,0,2.85,z,'#fff2c4',10);k.cyl(.04,.05,.02,0,2.83,z,BRASS,8);}
  // benches: iron feet, a sprung seat, a buttoned back in an oak frame, a brass grip at the corner
  for(const row of ROWS)for(const s of [-1,1]){const z=row-.08;const x=s*.69;for(const q of [-.3,.3])k.box(.04,.26,.36,x+q,1.24,z,IRON);k.box(.76,.05,.46,x,1.375,z,OAK2);k.box(.72,.07,.44,x,1.425,z+.01,PLUSH);k.bar([x-.36,1.42,z+.22],[x+.36,1.42,z+.22],.04,PLUSH2,8);
   k.box(.78,.86,.05,x,1.62,z-.27,OAK2);k.box(.7,.52,.05,x,1.72,z-.235,PLUSH);k.box(.7,.52,.03,x,1.72,z-.305,OAK);for(let i=0;i<4;i++)for(let j=0;j<2;j++)k.box(.025,.025,.02,x-.24+i*.16,1.63+j*.18,z-.205,'#d8b36a');k.bar([x-.39,2.06,z-.27],[x+.39,2.06,z-.27],.035,OAK,8);
   k.bar([s*.31,1.98,z-.27],[s*.31,2.13,z-.27],.018,BRASS,6);k.cyl(.03,.03,.03,s*.31,2.12,z-.27,BRASS,8);k.box(.04,.04,.4,s*.33,1.64,z-.05,OAK);k.box(.03,.26,.03,s*.33,1.5,z+.12,IRON);}
  // the racks, and what was put up there
  for(const s of [-1,1]){for(const x of [.78,.9,1.02])k.bar([s*x,2.74,-3.3],[s*x,2.74,3.3],.01,BRASS,4);for(let i=0;i<5;i++){const z=-2.98+i*1.49;k.bar([s*1.06,2.6,z],[s*.77,2.74,z],.013,BRASS,4);}}
  for(const [x,z,w,h,d,c] of [[-.91,-2.5,.26,.2,.52,'#7a4a2a'],[-.9,-.7,.24,.16,.4,'#5a6b4a'],[.91,-1.5,.26,.18,.5,'#8d6a3e'],[.9,1.7,.25,.2,.46,'#6a3a2c'],[-.9,1.9,.26,.17,.44,'#a08455']] as const){k.box(w,h,d,x,2.755+h/2,z,c);for(const q of [-1,1])k.box(w+.012,h+.012,.03,x,2.755+h/2,z+q*d*.3,'#3c2a1c');}
  k.cyl(.17,.17,.015,-.9,2.755,.35,'#26282b',12);k.cyl(.1,.09,.12,-.9,2.765,.35,'#26282b',12);k.cyl(.19,.19,.015,.9,2.755,.2,'#d9c48c',12);k.cyl(.1,.08,.09,.9,2.765,.2,'#d9c48c',12);
  // the ends: a door frame, a map of the line, a clock, the stove, the water jar
  for(const e of [-1,1]){const z=e*3.45;for(const s of [-1,1]){k.box(.66,1.97,.03,s*.77,2.08,z,OAK2);k.box(.5,.6,.02,s*.77,1.52,z-e*.02,OAK);k.box(.07,1.98,.08,s*.43,2.08,z,OAK);}k.box(.93,.09,.08,0,2.95,z,OAK);k.box(2.2,.16,.03,0,3,z,OAK2);}
  k.box(.44,.34,.02,-.78,2.24,-3.42,'#d8caa2');k.box(.48,.03,.03,-.78,2.42,-3.41,BRASS);k.box(.48,.03,.03,-.78,2.06,-3.41,BRASS);k.bar([-.95,2.14,-3.405],[-.76,2.28,-3.405],.008,'#9c3a2a',4);k.bar([-.76,2.28,-3.405],[-.62,2.2,-3.405],.008,'#9c3a2a',4);
  disc3(k,.78,2.3,-3.42,.15,BRASS);disc3(k,.78,2.3,-3.405,.125,'#f4efdf');k.box(.012,.09,.01,.78,2.34,-3.39,DARK);k.box(.07,.012,.01,.81,2.3,-3.39,DARK);
  k.cyl(.17,.2,.05,-.83,1.11,3.18,IRON,10);k.cyl(.19,.16,.55,-.83,1.18,3.18,'#2b2c2e',10);k.box(.16,.13,.02,-.83,1.4,2.99,'#d9772c');k.box(.2,.17,.015,-.83,1.4,3.0,IRON);k.cyl(.2,.2,.03,-.83,1.73,3.18,IRON,10);k.cyl(.055,.055,1.32,-.83,1.75,3.18,IRON,8);
  k.box(.3,.5,.3,.86,1.36,3.22,OAK);k.cyl(.11,.13,.26,.86,1.61,3.22,'#c9d4d4',10);k.cyl(.05,.05,.05,.86,1.87,3.22,BRASS,8);})),
 /** The inside of the fast one: pale shells, blue seats with wings to lean on, tables, racks of glass, two lines of light. */
 fastCoachRoom:lit(kit(k=>{
  k.box(2.36,.014,8.6,0,1.1,0,'#39464f');k.box(.46,.016,8.6,0,1.104,0,'#4c5d69');for(const s of [-1,1])k.box(.018,.02,8.6,s*.24,1.108,0,'#8fd4e6');
  for(const s of [-1,1]){k.box(.03,.92,8.7,s*1.165,1.55,0,SHELL);k.box(.07,.05,8.7,s*1.14,2.0,0,GREY);k.box(.03,.3,8.7,s*1.165,2.95,0,SHELL);for(let i=0;i<=6;i++)k.box(.03,.8,.24,s*1.16,2.42,-3.3+i*1.1,SHELL);k.box(.05,.09,8.7,s*1.13,1.17,0,GREY);k.box(.03,.8,.55,s*1.16,2.42,4.02,SHELL);k.box(.03,.8,.55,s*1.16,2.42,-4.02,SHELL);
   // ceiling falling to the sides, light along it, the glass rack with its lit edge
   k.box(.5,.03,8.7,s*.98,3.02,0,SHELL,{rz:-s*.32});k.box(.09,.025,8.4,s*.56,3.04,0,'#fffdf2');k.box(.34,.018,7.6,s*1,2.8,0,'#b9d4da');k.box(.02,.035,7.6,s*.83,2.8,0,'#8fd4e6');for(let i=0;i<6;i++)k.box(.32,.05,.03,s*1,2.78,-3.75+i*1.5,GREY);}
  k.box(1.7,.02,8.7,0,3.062,0,'#f5f6f4');
  for(const row of ROWS)for(const s of [-1,1]){const z=row-.08;const x=s*.72;k.box(.12,.24,.3,x,1.23,z-.02,GREY);k.box(.76,.06,.46,x,1.365,z,GREY);k.box(.7,.08,.46,x,1.42,z+.01,NAVY);k.bar([x-.33,1.42,z+.23],[x+.33,1.42,z+.23],.042,NAVY2,8);
   k.box(.74,.82,.05,x,1.8,z-.3,GREY,{rx:-.1});k.box(.66,.6,.07,x,1.72,z-.255,NAVY,{rx:-.1});k.box(.5,.2,.08,x,2.12,z-.29,NAVY2,{rx:-.1});for(const q of [-1,1])k.box(.06,.26,.14,x+q*.31,2.1,z-.24,NAVY2);k.box(.06,.05,.4,x-s*.38,1.64,z-.02,'#2c3338');k.box(.05,.26,.06,x-s*.38,1.5,z-.12,GREY);
   k.box(.44,.03,.22,x,1.74,z-.42,'#d5dbdc',{rx:.05});k.box(.3,.2,.012,x,1.98,z-.352,'#1c3a4a',{rx:-.1});k.box(.26,.02,.014,x,1.93,z-.362,'#8fd4e6',{rx:-.1});}
  for(const [x,z,w,h,d,c] of [[-1,-2,.28,.17,.5,'#3a4a58'],[1,-.4,.28,.16,.42,'#b8583c'],[-1,1.4,.28,.15,.36,'#6d7f5a'],[1,2.6,.28,.18,.5,'#2e3338']] as const){k.box(w,h,d,x,2.81+h/2,z,c);k.box(w*.3,.025,d*.4,x,2.82+h,z,'#20262a');}
  for(const e of [-1,1]){const z=e*4.29;for(const s of [-1,1]){k.box(.7,2,.03,s*.82,2.08,z,SHELL);k.box(.05,2,.1,s*.47,2.08,z,GREY);k.box(.03,1.4,.5,s*.5,1.9,z+e*.02,'#bcd3d9');}k.box(1,.18,.1,0,3.02,z,GREY);k.box(.62,.13,.03,0,2.99,z-e*.06,'#14262f');for(let i=0;i<6;i++)k.box(.05,.05,.01,-.22+i*.088,2.99,z-e*.08,i%3?'#8fe3f2':'#ffd36a');}
  k.box(.36,.62,.3,.93,1.42,4.12,GREY);k.box(.3,.03,.06,.93,1.7,3.97,DARK);})),
 wagon:kit(k=>{bogie(k,2.8);bogie(k,-2.8);k.box(2.2,.18,8.5,0,.94,0,IRON);k.box(2.3,.08,8.4,0,1.07,0,WOOD);for(const s of [-1,1]){for(const y of [1.26,1.5,1.74])k.box(.07,.21,8.2,s*1.12,y,0,y===1.5?'#7a5630':WOOD);for(let i=0;i<8;i++)k.box(.06,.86,.12,s*1.18,1.5,-3.9+i*1.114,IRON);}for(const e of [-1,1]){for(const y of [1.26,1.5,1.74])k.box(2.2,.21,.07,0,y,e*4.12,WOOD);buffers(k,e*4.24,e);}k.bar([.95,1.1,4.2],[.95,2.2,4.2],.025,IRON,5);k.cyl(.17,.17,.03,.95,2.2,4.2,IRON,10);}),
 crate:kit(k=>{k.block(.86,.74,.86,0,0,0,WOOD);for(const s of [-1,1]){k.box(.06,.76,.1,s*.42,.37,.4,'#6d4c2a');k.box(.06,.76,.1,s*.42,.37,-.4,'#6d4c2a');}k.box(.92,.08,.12,0,.72,.3,'#6d4c2a');k.box(.92,.08,.12,0,.72,-.3,'#6d4c2a');}),
 sack:kit(k=>{for(const [x,y,z,r] of [[-.22,.0,-.2,.1],[.22,0,.2,.8],[0,.34,0,.4]] as const){k.cyl(.27,.22,.3,x,y,z,CANVAS,9);k.cyl(.22,.08,.14,x,y+.3,z,CANVAS,9);k.box(.12,.08,.12,x,y+.46,z,'#a8966c',{ry:r});}}),
 /** 13.6 m, round-nosed, two sets of wheels, the engine room behind the cab */
 diesel:kit(k=>{bogie(k,4.2);bogie(k,-4.2);k.box(2.2,.2,12.6,0,1,-.3,IRON);k.block(1.3,.42,3.4,0,.42,0,IRON);for(const s of [-1,1])k.bar([s*.55,.66,1.4],[s*.55,.66,-1.4],.24,STEEL,10);
  loft(k,[[-6.72,2.36,1.08,3.62,6],[2.7,2.36,1.08,3.62,6]],ROOF,.155,.345,14,.02);for(const z of [-4.6,-2.6,-.6]){k.cyl(.5,.5,.1,0,3.62,z,IRON,16);k.cyl(.44,.44,.02,0,3.72,z,DARK,16);k.box(.9,.03,.06,0,3.75,z,STEEL);k.box(.06,.03,.9,0,3.75,z,STEEL);}for(const x of [-.35,.35])k.block(.22,.2,.5,x,3.6,1.3,DARK);for(const x of [-.14,.14])k.bar([x,3.76,2.2],[x,3.8,2.9],.05,BRASS,8,.1);
  // windscreen in two panes, cab side windows, portholes, grilles, handrails, doors
  loft(k,between(DIESEL,3.52,4.42),GLASS,.115,.243,10,.018);loft(k,between(DIESEL,3.52,4.42),GLASS,.257,.385,10,.018);
  for(const s of [-1,1]){k.box(.05,.5,.78,s*1.17,2.76,2.95,GLASS);k.box(.06,.06,.9,s*1.18,3.04,2.95,STEEL);for(let i=0;i<3;i++){k.bar([s*1.15,2.58,-5+i*1.8],[s*1.2,2.58,-5+i*1.8],.27,STEEL,18);k.bar([s*1.16,2.58,-5+i*1.8],[s*1.212,2.58,-5+i*1.8],.21,GLASS,18);}
   k.box(.05,.72,2.3,s*1.17,2.74,.95,IRON);for(let i=0;i<9;i++)k.box(.03,.035,2.2,s*1.2,2.44+i*.076,.95,STEEL);k.box(.04,1.86,.06,s*1.21,2.1,2.32,STEEL);k.box(.04,1.86,.06,s*1.21,2.1,1.98,DARK);k.box(.04,1.6,.05,s*1.21,2.1,-6.45,STEEL);for(let i=0;i<3;i++)k.box(.26,.05,.42,s*1.08,.42+i*.26,2.15,IRON);}
  k.bar([0,2.5,5.2],[0,2.42,6.0],.25,STEEL,18);k.bar([0,2.42,5.99],[0,2.418,6.02],.21,LAMP,18);for(const s of [-1,1]){k.bar([s*.66,1.74,5.7],[s*.68,1.72,6.2],.12,STEEL,14);k.bar([s*.68,1.72,6.19],[s*.68,1.72,6.22],.095,LAMP,14);k.box(.3,.16,.05,s*.98,2.3,5.2,LAMP,{ry:s*.9});}
  k.taper(2.1,.9,1.8,.5,.4,0,.34,5.75,STEEL,-.2);k.box(.24,.24,.4,0,.86,6.3,IRON);buffers(k,-6.6,-1);}),
 dieselPaint:kit(k=>loft(k,DIESEL,WHITE,0,1,40)),
 /** the bright band that sweeps down to a point on the nose */
 dieselTrim:kit(k=>{for(const [a,b] of [[-.022,.03],[.47,.522]] as const)loft(k,[...between(DIESEL,-6.68,3.3,3),...between(DIESEL,3.4,6.3,14)],CREAM,a,b,3,.014);for(const [a,b] of [[-.04,-.033],[.533,.54]] as const)loft(k,[...between(DIESEL,-6.68,3.3,3),...between(DIESEL,3.4,6.2,14)],CREAM,a,b,1,.014);}),
 fast:kit(k=>{bogie(k,4);bogie(k,-4.4);k.box(2.2,.24,11.6,0,.92,-.7,ROOF);loft(k,between(FAST,2.1,3.9,8),'#1b262c',.13,.37,16,.012);
  for(const s of [-1,1]){k.box(.03,.5,6.6,s*1.245,2.55,-3.1,'#1b262c');for(let i=0;i<6;i++)k.box(.035,.5,.09,s*1.248,2.55,-6+i*1.16,ALU);k.box(.03,1.86,.84,s*1.247,2,.95,ALU);k.box(.035,.5,.4,s*1.25,2.55,.95,'#1b262c');}
  for(const [a,b] of [[.045,.085],[.415,.455]] as const)loft(k,between(FAST,5.3,6.2,5),LAMP,a,b,3,.012);for(const [a,b] of [[-.03,.004],[.496,.53]] as const)loft(k,[...between(FAST,-6.88,1.5,3),...between(FAST,1.6,6.6,14)],ALU,a,b,3,.012);
  k.box(1.2,.1,2.8,0,3.66,-3.6,STEEL);k.bar([0,3.7,-3],[0,4.2,-3.75],.035,STEEL,6);k.bar([0,4.2,-3.75],[0,4.72,-3.05],.03,STEEL,6);k.box(1.6,.04,.1,0,4.73,-3.05,DARK);for(const s of [-1,1])k.bar([s*.8,4.73,-3.05],[s*.98,4.58,-3.05],.025,DARK,5);}),
 fastPaint:kit(k=>loft(k,FAST,WHITE,0,1,44)),
 fastCoach:kit(k=>{bogie(k,3);bogie(k,-3);k.box(2.3,.26,9,0,.9,0,ROOF);k.box(2.4,.06,9,0,1.06,0,'#5b6468');for(const s of [-1,1]){for(let i=0;i<=6;i++)k.box(.08,.78,.16,s*1.21,2.42,-3.3+i*1.1,ALU);k.box(.06,1.8,.75,s*1.24,1.98,-4.05,ALU);k.box(.06,1.8,.75,s*1.24,1.98,4.05,ALU);}for(const e of [-1,1]){for(const q of [-1,1])k.box(.34,2,.3,q*.64,2.06,e*4.46,DARK);k.box(1.62,.2,.3,0,3.14,e*4.46,DARK);k.box(1.62,.06,.3,0,1.03,e*4.46,'#5b6468');}}),
 fastCoachPaint:kit(k=>{for(const s of [-1,1]){k.box(.08,.98,8.98,s*1.22,1.52,0,WHITE);k.box(.08,.3,8.98,s*1.22,2.95,0,WHITE);}k.taper(2.5,8.98,1.7,8.9,.44,0,3.08,0,WHITE);for(const e of [-1,1])for(const s of [-1,1])k.box(.42,2.1,.08,s*1,2.05,e*4.45,WHITE);}),
 /** three metres of line: bed, sleepers, chairs, two rails */
 track:kit(k=>{k.taper(3.3,3.04,2.5,3.04,.17,0,-.34,0,'#7c766b');for(let i=0;i<5;i++){const z=-1.2+i*.6;k.box(2.3,.12,.24,0,-.16,z,i%2?'#5d4430':'#6a4e36');k.pair(.24,.05,.18,.72,-.09,z,IRON);}for(let i=0;i<16;i++)k.box(.16,.1,.15,((i*37)%23)/23*2.7-1.35,-.17,((i*53)%29)/29*2.9-1.45,i%3?'#8a8478':'#6b665d',{ry:i});for(const s of [-1,1]){k.box(.05,.13,3.04,s*.72,-.085,0,'#6f6a66');k.box(.09,.035,3.04,s*.72,-.018,0,STEEL);}}),
 /** what carries the line over water and hollows: a timber bent one metre high, to be stretched */
 bent:kit(k=>{for(const s of [-1,1]){k.bar([s*.8,0,0],[s*1.35,-1,0],.13,WOOD,6);k.bar([s*.35,0,0],[s*.5,-1,0],.12,WOOD,6);}k.box(2.5,.05,.3,0,-.02,0,'#6d4c2a');k.bar([-1.05,-.45,.12],[1.05,-.45,.12],.06,'#6d4c2a',5);}),
 /** the end of the line */
 stop:kit(k=>{for(const s of [-1,1]){k.block(.16,1.25,.16,s*.72,-.1,0,IRON);k.bar([s*.72,1,0],[s*.72,-.1,-1.1],.06,IRON,6);k.bar([s*.72,.92,0],[s*.72,.92,.26],.13,STEEL,10);}k.box(2.3,.34,.2,0,.98,0,RED);for(let i=0;i<4;i++)k.box(.28,.35,.02,-.86+i*.57,.98,.11,CREAM);}),
 /** beside the track, its long side along z, the rails towards -x */
 halt:kit(k=>{k.block(2.6,.16,17,0,-.3,0,STONE);k.block(2.5,.05,16.8,0,-.15,0,WOOD);k.box(.16,.06,17,-1.24,-.08,0,CREAM);
  for(const z of [-4.2,-1.4,1.4,4.2]){k.block(.16,2.7,.16,.9,-.1,z,WOOD);k.bar([.9,1.9,z],[-.4,2.62,z],.05,WOOD,5);}k.box(3,.1,10.2,.1,2.78,0,ROOF,{rz:-.14});k.box(.06,.26,10.2,-1.36,2.54,0,CREAM);for(let i=0;i<26;i++)k.box(.07,.12,.2,-1.36,2.36,-4.98+i*.4,CREAM);
  k.block(.12,1.9,8.4,1.12,-.1,0,CREAM);for(const z of [-2.7,2.7]){k.box(.16,.7,1.1,1.12,1.25,z,GLASS);k.box(.18,.06,1.2,1.12,1.62,z,WOOD);}for(const z of [-2.7,0,2.7]){k.box(.46,.06,1.7,.72,.36,z,WOOD);k.box(.06,.4,1.7,.96,.62,z,WOOD);for(const q of [-.7,.7])k.block(.4,.44,.07,.74,-.1,z+q,IRON);}
  for(const z of [-7.2,7.2]){k.block(.1,2.9,.1,.7,-.1,z,IRON);k.block(.26,.36,.26,.7,2.8,z,LAMP);k.taper(.4,.4,.1,.1,.16,.7,3.16,z,IRON);}
  k.pair(.08,1.5,.08,.85,.65,5.7,IRON);k.block(.62,.5,.62,.6,-.1,-5.9,'#7a5630');k.block(.5,.42,.5,.62,.4,-5.85,WOOD);k.cyl(.24,.2,.5,.1,-.1,-6.3,CANVAS,9);k.cyl(.3,.3,.7,.8,-.1,6.3,WOOD,10);}),
 haltPaint:kit(k=>{k.box(.08,.5,2.6,.75,2.3,0,WHITE);k.box(.05,.16,10.2,-1.38,2.72,0,WHITE);k.box(.14,.5,8.4,1.12,.2,0,WHITE);}),
 /** The mouth of a bore: courses of stone round an arch, a cornice, walls that hold the banks. +z goes into the hill; y=0 is the top of the rail. */
 portal:kit(k=>{const W=4.8,R=2.35,Y=2.35,H=7,tone=['#958f83','#8a8478','#9f998c'];
  for(let r=0,y=-.55;y<H-.4;r++,y+=.5){const m=y+.25,o=m<Y?R:Math.sqrt(Math.max(0,(R+.3)**2-(m-Y)**2)),n=3;if(m-Y>R+.3){for(let i=0;i<7;i++)k.box(2*W/7-.03,.47,.7,-W+2*W*(i+.5)/7+(r%2?.12:-.12),m,0,tone[(i+r)%3]);continue;}for(const s of [-1,1]){const w=(W-o)/n;for(let i=0;i<n;i++)k.box(w-.03,.47,.7,s*(o+w*(i+.5)),m,0,tone[(i+r+(s>0?1:0))%3]);}}
  for(let i=0;i<13;i++){const a=(i+.5)/13*Math.PI;k.box(.62,.6,.95,Math.cos(a)*(R+.3),Y+Math.sin(a)*(R+.3),-.08,i===6?'#c2bba9':i%2?'#b3ac9c':'#a7a091',{rz:a-Math.PI/2});}for(const s of [-1,1])for(let i=0;i<6;i++)k.box(i%2?.78:.6,.46,.95,s*(R+(i%2?.36:.28)),-.3+i*.49,-.08,i%2?'#b3ac9c':'#a7a091');
  k.box(2*W+.5,.26,1.05,0,H-.2,-.06,'#b8b1a1');k.box(2*W+.2,.42,.8,0,H+.12,0,'#a09a8d');for(const s of [-1,1]){k.box(.9,H+.9,1,s*(W-.35),H/2-.2,-.05,'#928c80');k.block(1.1,.3,1.15,s*(W-.35),H+.25,-.05,'#b8b1a1');k.dome(.34,s*(W-.35),H+.55,-.05,'#a7a091');
   // the banks before it are held by walls that step down
   for(let i=0;i<5;i++){const h=5.6-i*1.02;k.box(.5,h,1.02,s*(W-.75+i*.12),h/2-.55,-.85-i,tone[i%3]);k.box(.66,.14,1.06,s*(W-.75+i*.12),h-.5,-.85-i,'#b8b1a1');}}
  // what covers the open earth behind the face
  k.box(2*R+1.6,.4,4.6,0,Y+R+.75,2.4,'#6d675d');for(const s of [-1,1])k.box(.5,Y+R+1.2,4.6,s*(R+.5),(Y+R)/2,2.4,'#6d675d');}),
 /** three metres of the lining, seen from within */
 bore:kit(k=>{const R=2.35,Y=2.35,n=9;for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI,l=Math.PI*R/n*1.12;k.box(l,.12,2.98,Math.cos(a)*(R+.06),Y+Math.sin(a)*(R+.06),0,i%2?'#4c463e':'#453f38',{rz:a-Math.PI/2});}for(const s of [-1,1]){k.box(.12,Y+.6,2.98,s*(R+.06),Y/2-.3,0,'#4a443c');k.box(.05,.05,3,s*(R-.04),1.9,0,DARK);}
  k.box(.24,.14,.24,R-.2,3.1,0,LAMP);k.box(.3,.05,.3,R-.2,3.2,0,IRON);k.box(2*R,.1,3,0,-.5,0,'#3a352f');for(const a of [.02,Math.PI*.5,Math.PI*.98])k.box(.3,.2,.3,Math.cos(a)*(R-.05),Y+Math.sin(a)*(R-.05),1.45,'#5a5348',{rz:a});}),
};
export type TrainShape=keyof typeof trainShapes;
