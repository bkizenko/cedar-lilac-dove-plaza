/** What stands on each hull, built after photographs and drawings of real ships of the kind (Essex, Iowa and Fletcher classes, HMS Devastation and Victory, the trireme Olympias, the Bremen cog, the Skuldelev ships). Our own designs, not copies: no names, no numbers. Metres of the recipe; decks in game/ships/decks.ts must agree. */
import {Kit,type V} from './shipKit';
const GREY='#828d93',PALE='#97a1a5',DARK='#3c4347',BLACK='#1d2022',DECKBLUE='#4e5a61',TEAK='#a08258',WHITE='#e4e2d8',BRASS='#c29a4a',GLASS='#22303a',WOOD='#7a5534',OAK='#5f4129',PLANK='#b08c5c',ROPE='#3a3026',RED='#8a3a2a',OCHRE='#c69a45',CANVAS='#b9ae93',YELLOW='#d3b04a',STEELY='#4b555b',G2='#828d93';
/** a carrier's aircraft with the wings folded back; 1 = wings spread */
function plane(k:Kit,x:number,y:number,z:number,yaw:number,spread:boolean,c='#36506a',belly='#a9b4ba'){
 const f=(px:number,py:number,pz:number):V=>[x+px*Math.cos(yaw)+pz*Math.sin(yaw),y+py,z-px*Math.sin(yaw)+pz*Math.cos(yaw)];
 k.bar(f(0,.34,.62),f(0,.36,.1),.15,c,7,.17);k.bar(f(0,.36,.1),f(0,.34,-.85),.17,c,7,.05);k.bar(f(0,.34,.7),f(0,.34,.62),.13,'#d9b23c',7,.15);k.box(.05,.62,.02,...f(0,.34,.73),BLACK,{ry:yaw,rz:.5});k.box(.13,.13,.36,...f(0,.53,.06),GLASS,{ry:yaw});
 if(spread)k.box(2.1,.05,.42,...f(0,.27,.2),c,{ry:yaw});else{k.box(.62,.05,.42,...f(0,.27,.2),c,{ry:yaw});for(const s of[-1,1])k.box(.05,.36,.95,...f(s*.31,.42,-.28),s>0?c:belly,{ry:yaw});}
 k.box(.72,.035,.2,...f(0,.38,-.78),c,{ry:yaw});k.box(.035,.34,.22,...f(0,.54,-.8),c,{ry:yaw});for(const s of[-.24,.24])k.box(.04,.26,.09,...f(s,.13,.3),BLACK,{ry:yaw});
}
function crane(k:Kit,x:number,y:number,z:number,l:number,yaw:number,c:string){const e:V=[x+Math.sin(yaw)*l,y+l*.75,z+Math.cos(yaw)*l];k.cyl(.12,.1,.5,x,y,z,c,6);k.bar([x,y+.4,z],e,.045,c,4);k.bar([x,y+.75,z],e,.03,c,3);k.bar(e,[e[0],y+l*.3,e[2]],.012,BLACK,3);}
function lattice(k:Kit,x:number,y:number,z:number,h:number,c:string){for(const [a,b] of[[-.2,-.2],[.2,-.2],[0,.26]] as const)k.bar([x+a,y,z+b],[x+a*.3,y+h,z+b*.3],.032,c,4);for(let i=1;i<4;i++){const t=i/4,s=1-.7*t;k.bar([x-.2*s,y+h*t,z-.2*s],[x+.2*s,y+h*t,z-.2*s],.02,c,3);k.bar([x+.2*s,y+h*t,z-.2*s],[x,y+h*t,z+.26*s],.02,c,3);}k.box(1.1,.04,.04,x,y+h*.86,z,c);k.box(.7,.3,.05,x,y+h+.18,z,c,{rx:.15});k.box(.5,.04,.35,x,y+h,z,c);}
export const SHIPYARD:Readonly<Record<string,(k:Kit)=>void>>={
 carrier(k){
  const top=3.33,H=.17,edge=(z:number)=>k.h.side(z);
  // the flight deck: wide, square ended, a little narrower at the round-down and the bow
  k.plate([[-3.7,-18.9],[3.6,-18.9],[4.3,-17.6],[4.6,-9],[4.9,-4],[4.9,6.2],[4.4,9.5],[3.4,18.3],[2.9,18.8],[-2.9,18.8],[-3.4,18.3],[-4.4,8],[-4.9,2],[-4.9,-12],[-4.3,-17.6]],top-H,H,DECKBLUE);
  for(const z of[-16.2,-15.1,-14,-12.9,-11.8])k.box(8.4,.03,.05,0,top+.02,z,BLACK);// arresting wires
  for(let i=0;i<13;i++)k.box(.12,.012,1.3,0,top+.008,-14.5+i*2.4,WHITE);for(const x of[-2.9,2.9])k.box(.07,.012,34,x*.98,top+.008,-.4,WHITE);
  for(const z of[11.4,-3.1]){k.box(3.4,.014,3.1,0,top+.004,z,'#465158');k.pair(.05,.02,3.1,1.7,top+.012,z,BLACK);for(const s of[-1.55,1.55])k.box(3.4,.02,.05,0,top+.012,z+s,BLACK);}
  k.box(1.9,.12,2.7,-5.75,top-.1,1.2,'#465158');k.bar([-4.6,top-1.3,.3],[-6.4,top-.16,.3],.05,GREY,4);k.bar([-4.6,top-1.3,2.1],[-6.4,top-.16,2.1],.05,GREY,4);// the lift at the deck's edge
  for(const x of[-1.35,1.35])k.box(.1,.012,8,x,top+.008,13.6,'#8d979b');// catapults
  // hangar sides open under the deck: a dark gallery with girders, curtains and boats
  k.block(7.1,.72,33.5,0,2.42,-1,BLACK);for(let i=0;i<20;i++){const z=-16.6+i*1.68,x=Math.max(2.6,Math.min(edge(z)+.1,3.95));k.pair(.12,.75,.16,x,2.8,z,GREY);if(i%3===1)k.pair(.05,.62,1.45,x-.05,2.8,z+.84,PALE);}
  k.box(7.4,.7,.3,0,2.8,-17.7,GREY);k.taper(6.6,.6,5.6,.3,.75,0,2.44,17.2,GREY);
  // gun galleries along both edges
  for(const [z,n] of[[13.2,3],[6.4,3],[-9.6,4]] as const)for(const s of[-1,1]){if(s>0&&z===6.4)continue;const x=s*(z===13.2?4.35:5.15);k.box(1,.08,n*1.05,x,top-.46,z,GREY);for(let i=0;i<n;i++)k.flak(x+s*.05,top-.42,z+(i-(n-1)/2)*1.02,.82,s*1.5,GREY,DARK);k.box(.05,.3,n*1.05,x+s*.48,top-.3,z,PALE);}
  for(const [z,s] of[[15.6,-1],[15.2,-1],[-15.8,-1]] as const)k.turret(s*4.75,top-.6,z,.62,1,1.1,s*1.1,GREY,DARK,.1);
  // the island
  const ix=4.05;k.block(1.5,1.05,7.4,ix,top,2.3,GREY);k.box(1.55,.05,7.5,ix,top+1.07,2.3,DARK);k.taper(1.45,4.4,1.3,3.8,.85,ix,top+1.05,2.7,GREY);k.block(1.95,.07,3.2,ix,top+1.9,3.4,DARK);
  k.taper(1.35,2.3,1.25,1.9,.75,ix,top+1.95,3.5,GREY);k.box(1.3,.17,1.97,ix,top+2.42,3.53,GLASS);k.block(1.8,.06,2.5,ix,top+2.7,3.5,DARK);k.block(1,.55,1.2,ix,top+2.76,3.3,GREY);k.cyl(.3,.26,.35,ix,top+3.3,3.4,DARK,8);k.box(1,.13,.14,ix,top+3.52,3.4,GREY);
  for(let i=0;i<8;i++)k.box(.03,.1,.1,ix-.765,top+.62,-.9+i*.9,GLASS);k.box(.03,.42,.24,ix-.765,top+.24,1.2,DARK);
  k.funnel(ix,top+1.05,.35,1,2.1,2.35,.12,GREY,DARK);for(let i=0;i<3;i++)k.box(1.08,.05,2.2,ix,top+1.5+i*.5,.3-i*.05,DARK);
  lattice(k,ix,top+3.2,2.35,2.5,DARK);k.bar([ix,top+5.4,2.35],[ix,top+7,2.35],.03,DARK,4);k.bar([ix,top+5.9,2.35],[ix-.05,top+4.2,-1.4],.01,BLACK,3);k.box(.9,.62,.05,ix,top+4.1,-.5,DARK,{ry:.4});k.cyl(.06,.05,1.2,ix,top+3,-.5,DARK,5);
  for(const z of[7.1,-2.3]){k.turret(ix+.1,top,z,.78,2,1.25,z>0?0:Math.PI,GREY,DARK,.06);}for(const z of[5.6,-.95])k.flak(ix,top+1.08,z,.78,z>0?.9:2.4,GREY,DARK);
  k.box(.8,.5,.02,ix,top+5.1,1.7,'#3d6fa3',{ry:Math.PI/2});
  crane(k,4.6,top-.3,-6.4,2.1,2.7,GREY);
  for(let i=0;i<4;i++){const z=-17.4+i*1.9;plane(k,-3.1,top,z,.35,false);plane(k,-1.35,top,z+.4,.35,false);plane(k,.45,top,z,.35,false);if(i<3)plane(k,2.4,top,z+.5,.35,false);}
  plane(k,-1.35,top,12.6,0,true);plane(k,1.35,top,9.6,0,true);
  for(const z of[-16.5,-6,16.5])k.bar([-4.7,top-.1,z],[-6.3,top+1.3,z],.025,DARK,3);// aerials swung out
  k.block(.5,.6,.5,0,.2,-18.6,GREY);k.lay(.12,.34,.34,1.9,15.2,BLACK);for(const y of[.85,1.55])for(let i=0;i<14;i++)k.lay(.03,.09,.09,y,-13+i*2,BLACK);
 },
 battleship(k){
  const d=(z:number)=>k.h.deck(z);
  k.turret(0,d(10.7),10.7,2.15,3,4.6,0,PALE,DARK,.22);k.turret(0,d(6.9),6.9,2.15,3,4.6,0,PALE,DARK,1.35);k.turret(0,d(-11.2),-11.2,2.15,3,4.6,Math.PI,PALE,DARK,.22);
  const y=d(0);k.taper(5.4,10.6,5.2,10.2,1.15,0,y,-1.6,GREY);k.box(5.5,.07,10.5,0,y+1.17,-1.6,TEAK);k.taper(3.6,8,3.3,7.4,.85,0,y+1.2,-1,GREY);k.box(3.7,.06,7.8,0,y+2.07,-1,DARK);
  // the tower: armoured pilot house, bridges, fire control
  k.cyl(.95,.95,1.5,0,y+1.2,4,GREY,10);k.box(1.72,.12,.1,0,y+2.35,4.78,BLACK);k.taper(2.7,2.7,2.3,2.3,1.35,0,y+2.05,2,GREY);k.block(3.5,.07,2.9,0,y+3.4,2.1,DARK);k.taper(2.2,2,2,1.7,.72,0,y+3.45,2.1,GREY);k.box(2.06,.18,1.8,0,y+3.86,2.12,GLASS);k.block(2.9,.06,2.3,0,y+4.17,2.05,DARK);k.taper(1.35,1.4,1,1,2,0,y+4.2,1.8,GREY);k.block(1.9,.06,1.6,0,y+5.35,1.8,DARK);
  k.cyl(.55,.5,.55,0,y+6.2,1.8,PALE,10);k.box(2.1,.22,.3,0,y+6.5,1.9,GREY);k.box(.9,.7,.06,0,y+7.15,1.7,DARK,{rx:.12});k.bar([0,y+6.7,1.8],[0,y+9.4,1.6],.05,DARK,5);k.box(1.7,.05,.05,0,y+8.2,1.7,DARK);
  k.funnel(0,y+2.05,-.55,1.35,1.75,2.9,.1,GREY,BLACK);k.funnel(0,y+2.05,-4.1,1.35,1.75,2.6,.1,GREY,BLACK);k.taper(1.3,1.2,.9,.9,2.2,0,y+2.05,-6,GREY);k.cyl(.45,.42,.45,0,y+4.25,-6,PALE,10);k.box(1.7,.18,.24,0,y+4.5,-6.1,GREY);k.bar([0,y+4.6,-5.7],[0,y+8.4,-5.9],.045,DARK,5);k.box(1.3,.04,.04,0,y+7.2,-5.85,DARK);k.bar([0,y+8.2,1.65],[0,y+8.1,-5.9],.012,BLACK,3);k.bar([0,y+9,1.6],[0,d(15.8)+.3,15.8],.012,BLACK,3);
  // five gun houses a side, on two levels
  for(const s of[-1,1]){for(const [z,up] of[[1.6,1.2],[-.6,.04],[-2.8,1.2],[-5,.04]] as const)k.turret(s*(up>1?2.25:3.05),y+up,z,.86,2,1.35,s*1.35,PALE,DARK,.1);
   for(const [x,z,u] of[[2.1,3.5,1.24],[1.3,-2.4,2.1],[1.35,.9,2.1],[2,-6.2,1.24],[2.4,8.6,0],[2.7,-8.2,0]] as const)k.flak(s*x,(u?y+u:d(z)),z,.8,s*1.2,GREY,DARK);
   for(const [z,l] of[[-7.6,1.7]] as const)k.boat(l,s*1.7,y+1.22,z+1.2,PALE);k.bar([s*1.5,y+1.2,-4.8],[s*2.4,y+2.9,-5.6],.04,DARK,4);}
  for(const [x,z] of[[1.1,14.2],[.55,15.2]] as const){k.pair(.09,.03,3-(z-14)*.6,x*.5,d(z)+.04,z,BLACK);}k.pair(.35,.3,.35,.7,d(13.4)+.15,13.4,DARK);k.lay(.1,.42,.34,1.7,14.6,BLACK);
  k.flak(-.8,d(-15),-15,.8,-2.6,GREY,DARK);k.flak(.8,d(-15),-15,.8,2.6,GREY,DARK);crane(k,0,d(-16.2),-16.2,1.8,Math.PI,DARK);k.rails(-16.4,16.4,24,.32,PALE);
  for(const y of[.75,1.3])for(let i=0;i<16;i++)k.lay(.03,.09,.09,y,-13+i*1.75,BLACK);k.bar([0,d(16.6),16.6],[0,d(16.6)+1.1,16.8],.02,PALE,3);
 },
 destroyer(k){
  const d=(z:number)=>k.h.deck(z),y=d(3.4);
  k.turret(0,d(8.2),8.2,.95,1,1.6,0,PALE,DARK,.05);k.turret(0,d(6.5),6.5,.95,1,1.6,0,PALE,DARK,.72);k.turret(0,d(-4.7),-4.7,.95,1,1.6,Math.PI,PALE,DARK,.75);k.turret(0,d(-6.5),-6.5,.95,1,1.6,Math.PI,PALE,DARK,.66);k.turret(0,d(-8.3),-8.3,.95,1,1.6,Math.PI,PALE,DARK,.05);
  k.taper(2.7,4,2.5,3.6,.78,0,y,4.2,GREY);k.box(2.8,.05,4.1,0,y+.8,4.1,DARK);k.taper(2.1,2.4,2,2,.8,0,y+.8,3.7,GREY);k.box(2.02,.17,2.06,0,y+1.32,3.73,GLASS);k.box(2.9,.05,2.5,0,y+1.63,3.7,DARK);for(const s of[-1,1])k.box(.04,.3,2.3,s*1.42,y+1.8,3.7,GREY);k.box(2.7,.3,.04,0,y+1.8,4.92,GREY);
  k.taper(.8,.8,.65,.65,.75,0,y+1.65,3.3,GREY);k.cyl(.35,.35,.36,0,y+2.4,3.3,PALE,8);k.box(1.1,.13,.16,0,y+2.6,3.36,GREY);k.bar([0,y+1.6,2.4],[0,y+5.6,2.2],.055,DARK,5,.03);k.bar([-.4,y+1,2],[0,y+3.8,2.3],.03,DARK,4);k.bar([.4,y+1,2],[0,y+3.8,2.3],.03,DARK,4);k.box(1.5,.04,.04,0,y+4.1,2.3,DARK);k.box(.6,.4,.05,0,y+4.75,2.3,DARK,{rx:.15});
  k.block(2,.72,6.8,0,y,-.7,GREY);k.box(2.1,.05,6.9,0,y+.74,-.7,DARK);k.funnel(0,y+.72,1.25,.75,1.15,2,.18,GREY,BLACK);k.funnel(0,y+.72,-1.55,.75,1.15,1.9,.18,GREY,BLACK);
  for(const z of[-.15,-3]){k.cyl(.42,.42,.14,0,y+.74,z,DARK,10);for(let i=0;i<5;i++)k.bar([(-.32+i*.16)+.9,y+1.02,z+(-.32+i*.16)*.2],[(-.32+i*.16)-.9,y+1.02,z+(-.32+i*.16)*.2+.02],.066,PALE,6);k.box(.5,.32,.5,.1,y+1.2,z+.02,GREY);}
  for(const s of[-1,1]){k.flak(s*.95,y+.76,2.1,.68,s*1.3,GREY,DARK);k.flak(s*1.1,y+.02,-3.6,.68,s*1.6,GREY,DARK);k.boat(1.35,s*1.55,y+.35,1.1,PALE);k.bar([s*1.35,y,.7],[s*1.7,y+1.05,.7],.025,DARK,3);k.bar([s*1.35,y,1.55],[s*1.7,y+1.05,1.55],.025,DARK,3);k.box(.42,.16,.7,s*1.35,y+.2,-2,RED);k.box(.34,.26,1.7,s*.62,d(-10.3)+.13,-10.3,DARK);for(let i=0;i<4;i++)k.bar([s*.42,d(-10)+.32,-9.6-i*.42],[s*.82,d(-10)+.32,-9.6-i*.42],.12,BLACK,6);}
  k.rails(-10.6,10.6,20,.3,PALE,.08);k.bar([0,y+5.2,2.2],[0,y+2.6,-1.8],.01,BLACK,3);k.bar([0,y+5.2,2.2],[0,d(10.8)+.3,10.8],.01,BLACK,3);k.lay(.07,.3,.24,1.1,9.5,BLACK);k.block(.34,.22,.34,0,d(9.7),9.7,DARK);for(let i=0;i<9;i++)k.lay(.02,.07,.07,.72,-8+i*1.9,BLACK);
 },
 ironclad(k){
  const d=k.h.deck(0),big=(z:number,yaw:number)=>{// a round armoured turret with two short heavy guns
   k.cyl(1.62,1.62,.95,0,d,z,'#5a6166',18);k.cyl(1.66,1.66,.09,0,d+.95,z,BLACK,18);k.box(1.1,.05,1.1,0,d+1.06,z,DARK);k.tub(.36,.3,0,d+1.02,z-Math.cos(yaw)*.7,GREY,8);
   for(const o of[-.5,.5]){const s=Math.cos(yaw);k.bar([o,d+.58,z+s*1.5],[o,d+.6,z+s*2.2],.27,BLACK,9,.23);k.bar([o,d+.6,z+s*2.2],[o,d+.64,z+s*3.5],.2,BLACK,9,.16);k.box(.62,.5,.08,o,d+.55,z+s*1.6,DARK);}for(let i=0;i<14;i++){const a=i/14*Math.PI*2;k.box(.05,.05,.05,Math.sin(a)*1.63,d+.82,z+Math.cos(a)*1.63,'#8a9196');}};
  big(5.4,0);big(-5.6,Math.PI);
  k.block(3.6,1.15,5.2,0,d,0,'#565d62');k.box(3.75,.07,5.4,0,d+1.18,0,TEAK);k.block(1.7,.9,2.8,0,d+1.2,.2,OCHRE);k.box(4.6,.07,3.4,0,d+2.14,.6,TEAK);k.block(1.3,.75,1,0,d+2.17,1.5,WHITE);k.box(1.34,.22,1.04,0,d+2.62,1.5,GLASS);k.box(1.6,.06,1.3,0,d+2.95,1.5,DARK);
  k.funnel(0,d+1.2,.35,.95,1.15,3.3,0,OCHRE,BLACK);k.funnel(0,d+1.2,-1.75,.95,1.15,3,0,OCHRE,BLACK);k.bar([0,d+2.1,2.5],[0,d+7.4,2.4],.1,OCHRE,7,.05);k.tub(.42,.36,0,d+4.9,2.45,WHITE,9);k.box(2.4,.06,.06,0,d+6.3,2.45,WOOD);k.both([1.5,d+1.2,1.9],[.05,d+5,2.45],.012,BLACK,3);k.both([1.5,d+1.2,2.6],[.05,d+5,2.45],.012,BLACK,3);k.bar([0,d+7,2.45],[0,d+1.4,8.7],.01,BLACK,3);
  for(const s of[-1,1]){k.boat(1.9,s*1.75,d+2.2,-.3,WHITE);k.boat(1.5,s*1.3,d+1.22,-1.7,WHITE);for(const z of[-1,.6])k.bar([s*1.7,d+1.2,z],[s*2.25,d+2.9,z],.03,DARK,3);k.cyl(.17,.17,.9,s*1.15,d+1.2,-2.2,WHITE,7);k.box(.36,.24,.12,s*1.15,d+2.15,-2.1,RED);k.bar([s*1.6,d+1.35,2.2],[s*2.3,d+1.5,2.5],.05,BLACK,5);}
  k.rails(-9.6,9.4,20,.34,'#a9aca8',.1);k.block(.5,.34,.5,0,k.h.deck(8.6),8.6,DARK);k.bar([0,k.h.deck(9.2),9.1],[0,k.h.deck(9.2)+1.2,9.3],.03,WOOD,4);k.bar([0,k.h.deck(-9.8),-9.8],[0,k.h.deck(-9.8)+1.5,-10],.03,WOOD,4);k.bar([0,-.1,9.2],[0,-.15,10.45],.42,'#5a2f26',7,.03);
  for(let i=0;i<12;i++)k.lay(.03,.14,.14,.55,-8.4+i*1.5,OCHRE);
 },
 submarine(k){
  const d=k.h.deck(1),C='#3f484c',D='#2b3235';k.taper(.95,3.4,.75,2.9,1.25,0,d,1.3,C);k.box(1.35,.06,2.3,0,d+1.27,.9,D);k.tub(.5,.42,0,d+1.25,1.8,C,9);k.box(.5,.13,.03,0,d+1.55,2.28,GLASS);
  k.bar([0,d+1.2,1.05],[0,d+3.6,1.05],.055,GREY,6);k.bar([0,d+1.2,.55],[0,d+3.1,.55],.045,GREY,6);k.box(.1,.14,.13,0,d+3.62,1.08,BLACK);k.bar([0,d+1.2,.1],[0,d+2.6,.1],.03,GREY,4);k.box(.62,.3,.04,0,d+2.7,.1,GREY);
  k.flak(0,d+1.28,-.3,.62,Math.PI,C,D);const z=4.7,y=k.h.deck(z);k.cyl(.3,.24,.3,0,y,z,D,8);k.bar([0,y+.42,z-.3],[0,y+.55,z+1.7],.075,D,7,.05);k.box(.5,.36,.07,0,y+.45,z+.15,C);
  k.box(.95,.03,15.2,0,d-.01,0,D);for(let i=0;i<18;i++)k.lay(.02,.06,.42,.24,-6.6+i*.75,BLACK);k.rails(-5.6,7,13,.36,GREY,.34,.012);
  k.bar([0,k.h.deck(8.4),8.6],[0,d+1.9,1.9],.01,BLACK,3);k.bar([0,k.h.deck(-7.4),-7.6],[0,d+1.7,.2],.01,BLACK,3);k.box(2.9,.06,.5,0,-.1,7,C);k.box(2.5,.06,.6,0,-.3,-7.6,C);k.box(.06,.95,.75,0,-.1,-8.6,C);
  k.bar([0,k.h.deck(8.2),8.2],[0,k.h.deck(8.2)+.5,8.5],.03,D,4);k.box(.42,.03,.42,0,k.h.deck(3)+.03,3.1,C);k.box(.42,.03,.42,0,k.h.deck(-2)+.03,-2,C);
 },
 trimaran(k){
  const d=(z:number)=>k.h.deck(z),y=d(-1),W=4.3,G='#8b969c',L='#d8fbff';// outriggers under a wide wing of deck
  for(const s of[-1,1]){k.taper(.5,13.5,.9,14.6,1.5,s*3.75,-.55,-5,G);k.taper(.02,.5,.9,1.4,1.5,s*3.75,-.55,2.6,G,.3);k.box(.52,.12,13.6,s*3.75,.06,-5,BLACK);k.box(.06,.05,13,s*4.24,1.02,-5,L);}
  k.plate([[-W,-12.3],[W,-12.3],[W,-1.5],[2.5,3.6],[-2.5,3.6],[-W,-1.5]],y-.2,.24,DECKBLUE);k.plate([[-W+.05,-12.2],[W-.05,-12.2],[W-.05,-1.5],[2.4,3.4],[-2.4,3.4],[-W+.05,-1.5]],y-.62,.42,G);
  k.taper(2.9,10.6,2,9,1.7,0,y,-1.1,G,-.1);k.taper(2.2,4.2,1.3,2.7,1.35,0,y+1.7,1.2,G,-.25);k.box(1.95,.24,.05,0,y+2.42,2.88,GLASS,{rx:-.45});for(const s of[-1,1])k.box(.05,.24,2.4,s*.92,y+2.44,1.45,GLASS,{rz:s*.32});k.taper(1.2,1.7,.5,.7,1.9,0,y+3.05,.3,G,-.1);k.box(1.25,1,.05,0,y+3.9,1.02,DARK,{rx:-.2});for(const s of[-1,1])k.box(.05,1,.9,s*.53,y+3.9,.35,DARK,{rz:s*.18});k.bar([0,y+4.9,.2],[0,y+6.1,.1],.03,DARK,5);
  for(const [z,u] of[[6.4,0],[-5.6,1.7]] as const){const b=u?y+u:d(z);k.cyl(.8,.72,.26,0,b,z,G,14);k.taper(1.05,1.3,.7,.8,.62,0,b+.26,z,PALE);const f=u?-1:1;k.bar([0,b+.62,z+f*.35],[0,b+.72,z+f*2],.16,DARK,10,.13);for(let i=0;i<4;i++)k.bar([0,b+.65+i*.02,z+f*(.75+i*.32)],[0,b+.655+i*.02,z+f*(.83+i*.32)],.2,L,10);k.bar([0,b+.72,z+f*2],[0,b+.725,z+f*2.06],.12,L,10);}
  for(const s of[-1,1])for(let i=0;i<4;i++){k.box(.52,.05,.52,s*.55,y+1.73,-2.6-i*.62,DARK);k.box(.4,.02,.4,s*.55,y+1.765,-2.6-i*.62,G);}k.box(5.6,.03,3.2,0,y+.06,-10,'#46525a');for(let i=0;i<14;i++){const a=i/14*Math.PI*2;k.box(.36,.02,.07,Math.sin(a)*1.2,y+.085,-10+Math.cos(a)*1.2,WHITE,{ry:a});}k.box(.6,.02,.09,0,y+.085,-10,WHITE);for(const s of[-1,1])k.box(.09,.02,.8,s*.3,y+.085,-10,WHITE);// a drone at rest
  k.box(.5,.16,.7,0,y+.26,-10,DARK);for(const s of[-1,1])for(const e of[-1,1]){k.bar([0,y+.3,-10],[s*.75,y+.34,-10+e*.75],.035,DARK,4);k.cyl(.34,.34,.02,s*.75,y+.38,-10+e*.75,PALE,12);}
  for(const s of[-1,1])k.boat(2.2,s*3.2,y+.12,-6.6,'#3c464b','#22292d');k.rails(6.5,12.2,7,.36,G,.1);for(let i=0;i<5;i++)k.box(1.6,.03,.42,0,y+1.72,-6.9+0*i-.0,'#2a3b52');for(const s of[-1,1])for(let i=0;i<5;i++)k.box(.55,.03,.78,s*3.5,y+.07,-1.9-i*.84,'#27405e');
 },
 stealth(k){
  const d=(z:number)=>k.h.deck(z),y=d(-2),G='#6f7d86',L='#d8fbff';k.taper(5.8,11.4,3.6,8.6,2.3,0,y,-2,G);k.taper(3.4,6,2,3.8,1.95,0,y+2.3,-.6,G,-.1);k.box(2.55,.3,.05,0,y+3.5,1.95,GLASS,{rx:-.42});for(const s of[-1,1])k.box(.05,.3,3.7,s*1.34,y+3.52,-.4,GLASS,{rz:s*.34});k.taper(1.8,2.6,.7,1,2.6,0,y+4.25,-.9,G);for(const s of[-1,1])k.box(.05,1.3,1.2,s*.72,y+5.3,-.85,DARK,{rz:s*.2});k.box(1.1,1.3,.05,0,y+5.3,.12,DARK,{rx:-.3});k.bar([0,y+6.8,-1],[0,y+8.3,-1.1],.035,DARK,5);
  const rail=(z:number,f:1|-1)=>{const b=d(z);k.cyl(1.35,1.2,.3,0,b,z,G,16);k.taper(2.1,2.7,1.3,1.6,.95,0,b+.3,z,PALE,f*-.15);for(const s of[-1,1]){k.box(.16,.26,4.6,s*.27,b+.98,z+f*3.1,DARK,{rx:-f*.03});k.box(.05,.06,4.2,s*.16,b+1,z+f*3,L,{rx:-f*.03});}for(let i=0;i<7;i++)k.box(.86,.42,.13,0,b+.98,z+f*(1.25+i*.6),STEELY,{rx:-f*.03});k.box(.5,.2,.5,.5,b+1.25,z-f*.4,G);};rail(8.6,1);rail(-10.6,-1);
  for(const s of[-1,1]){for(let i=0;i<8;i++){k.box(.56,.05,.56,s*(.4+.62*(i%2)),y+2.33,-3.6-Math.floor(i/2)*.62,DARK);k.box(.44,.02,.44,s*(.4+.62*(i%2)),y+2.365,-3.6-Math.floor(i/2)*.62,G);}k.taper(.9,1.1,.5,.6,.6,s*2.1,y+1.2,2.6,G);k.bar([s*2.1,y+1.6,2.8],[s*2.2,y+1.95,3.7],.07,DARK,8);k.dome(.32,s*1.2,y+2.3,1.7,GLASS);for(let i=0;i<6;i++)k.box(.04,.05,1.5,s*(k.h.on(-8+i*3,.95)+.01),.95,-8+i*3,L);}
  k.box(4.6,.03,4,0,d(-15)+.04,-14.8,'#46525a');for(let i=0;i<16;i++){const a=i/16*Math.PI*2;k.box(.42,.02,.08,Math.sin(a)*1.5,d(-15)+.07,-14.8+Math.cos(a)*1.5,WHITE,{ry:a});}k.box(.9,.02,.1,0,d(-15)+.07,-14.8,WHITE);for(const s of[-1,1])k.box(.1,.02,1.1,s*.4,d(-15)+.07,-14.8,WHITE);k.box(.1,1.1,.3,0,d(12)+.1,12.4,DARK,{rx:.3});
 },
 deepSub(k){
  const d=k.h.deck(3),C='#22292d',D='#161b1e',L='#d8fbff';k.taper(.95,3.4,.6,2.4,1.85,0,d-.05,3.9,C,-.15);k.box(2.7,.09,.95,0,d+1.1,4,C);k.box(.64,.05,.05,0,d+1.6,5.1,L);for(const [x,z,h] of[[0,3.7,1.5],[.12,3.2,1.1],[-.1,2.9,.8]] as const)k.bar([x,d+1.75,z],[x,d+1.8+h,z],.05,G2,6);k.box(.12,.16,.12,0,d+3.3,3.72,D);
  for(let i=0;i<6;i++)for(const s of[-1,1]){const z=.6-i*1.05;k.cyl(.3,.3,.035,s*.42,k.h.deck(z)-.01,z,D,12);k.cyl(.22,.22,.02,s*.42,k.h.deck(z)+.02,z,C,12);}k.box(.05,.03,18,0,d+.0,-1,D);
  k.box(4.1,.09,1,0,-.35,-11.6,C);k.box(.09,2.6,1.1,0,-.2,-11.9,C);k.bar([0,-.5,-13],[0,-.5,-13.7],.75,D,16);k.bar([0,-.5,-13.7],[0,-.5,-13.72],.5,'#8a6f3a',12);for(const s of[-1,1]){for(let i=0;i<3;i++)k.lay(.03,.34,1.6,-.15,8.5-i*2.6,'#2c363b');k.lay(.02,.04,8,.15,2,L);}k.dome(.26,0,k.h.deck(10)-.05,10.4,GLASS);
 },
 freighter(k){
  const d=(z:number)=>k.h.deck(z),y=d(-7);k.block(5.4,1.2,5.6,0,y,-7.4,WHITE);k.box(5.7,.07,5.9,0,y+1.22,-7.4,TEAK);k.block(4.6,1.05,4.4,0,y+1.25,-7,WHITE);k.box(5.6,.07,4.8,0,y+2.33,-7,TEAK);k.block(3.8,.95,2.3,0,y+2.36,-6,WHITE);k.box(3.84,.3,2.34,0,y+2.95,-6,GLASS);k.box(6.2,.07,2.5,0,y+3.33,-6,WOOD);k.block(1.4,.4,1.2,0,y+3.36,-6.2,WHITE);
  for(let i=0;i<5;i++){k.pair(.03,.18,.18,2.72,y+.72,-9.5+i*1.05,GLASS);k.pair(.03,.18,.18,2.32,y+1.85,-8.6+i*.8,GLASS);}for(let i=0;i<4;i++)k.box(.3,.26,.03,-1.5+i,y+1.8,-4.78,GLASS);
  k.funnel(0,y+2.36,-8.4,1.05,1.45,2.6,.1,BLACK,BLACK);k.box(1.1,.5,1.5,0,y+3.9,-8.55,OCHRE);for(const s of[-1,1]){k.cyl(.17,.17,.9,s*1.3,y+2.35,-7.8,WHITE,7);k.box(.34,.3,.16,s*1.3,y+3.3,-7.68,RED);k.boat(1.9,s*2.35,y+2.65,-8.4,WHITE);for(const z of[-9.1,-7.7])k.bar([s*2.1,y+2.35,z],[s*2.75,y+3.5,z],.035,WHITE,4);}
  for(const [z,l] of[[-2.7,3],[1.5,3],[6.4,3.4]] as const){k.block(4.2,.42,l,0,d(z),z,'#5e4a3a');k.box(4.35,.07,l+.15,0,d(z)+.45,z,CANVAS);for(let i=0;i<4;i++)k.box(4.4,.03,.06,0,d(z)+.5,z-l/2+.4+i*(l-.8)/3,DARK);}
  for(const z of[-.6,3.9]){k.bar([0,d(z),z],[0,d(z)+6.4,z],.16,OCHRE,8,.09);k.box(2.6,.09,.09,0,d(z)+4.9,z,OCHRE);for(const s of[-1,1]){k.bar([s*.55,d(z)+.6,z],[s*1.3,d(z)+4.9,z+(z>3?2.6:-2.1)],.06,OCHRE,5,.04);k.bar([s*1.3,d(z)+4.9,z+(z>3?2.6:-2.1)],[0,d(z)+6.2,z],.012,BLACK,3);k.bar([s*(k.h.side(z)-.1),d(z)+.3,z-.7],[0,d(z)+6,z],.014,BLACK,3);k.block(.5,.45,.5,s*.85,d(z),z,DARK);}}
  k.block(3.2,.75,2.2,0,d(10.7),10.7,'#9a4f3c');k.box(3.4,.07,2.5,0,d(10.7)+.78,10.7,TEAK);k.block(.9,.3,.5,0,d(10.7)+.8,11,DARK);k.rails(-12.3,12.3,26,.42,WHITE,.1);k.lay(.1,.42,.34,2.2,10.8,BLACK);k.bar([0,d(12)+.6,12],[0,d(12)+2.2,12.1],.03,WHITE,4);k.box(.14,.9,.7,0,.35,-12.8,'#6d2f25');
 },
 steamship(k){
  const d=(z:number)=>k.h.deck(z),y=d(-1.4);for(const s of[-1,1]){// the paddle wheels in their boxes
   const g=s*2.62;for(let i=0;i<14;i++){const a=i/14*Math.PI*2,c=Math.cos(a),q=Math.sin(a);k.box(.62,.1,.36,g,.9+q*1.55,-.4+c*1.55,RED,{rx:-a});k.bar([g,.9,-.4],[g,.9+q*1.5,-.4+c*1.5],.03,DARK,3);}
   for(let i=0;i<9;i++){const a=(i+.5)/9*Math.PI;k.box(.85,.1,.72,g,1+Math.sin(a)*1.98,-.4+Math.cos(a)*1.98,WHITE,{rx:-a+Math.PI/2});}for(let i=0;i<7;i++){const a=(i+.5)/7*Math.PI;k.bar([s*3.02,1.05,-.4],[s*3.02,1+Math.sin(a)*1.9,-.4+Math.cos(a)*1.9],.05,OCHRE,4);}k.box(.9,.16,4.3,g,1,-.4,BLACK);k.box(1,.09,5.4,s*2.5,1.62,-.4,TEAK);}
  k.block(3,1.4,5.7,0,y,-1.4,WHITE);k.box(3.4,.1,5.9,0,y+1.55,-1.4,TEAK);for(let i=0;i<7;i++){k.pair(.03,.34,.36,1.51,y+.8,-3.8+i*.8,GLASS);k.pair(.05,1.4,.08,1.52,y+.7,-4.2+i*.8,PALE);}
  k.block(1.6,.95,1.3,0,y+1.6,-3.1,WHITE);k.box(1.64,.3,1.34,0,y+2.2,-3.1,GLASS);k.box(1.95,.07,1.65,0,y+2.58,-3.1,DARK);k.bar([0,y+1.5,.3],[0,y+6.1,.05],.42,BLACK,10,.38);k.bar([0,y+5.9,.06],[0,y+6.25,.04],.47,BLACK,10,.5);k.bar([0,y+4.6,.13],[0,y+5.2,.1],.4,RED,10,.4);k.block(.95,.35,1.4,0,y+1.6,-1,GLASS);
  for(const s of[-1,1]){k.bar([s*1.5,y+1.6,.7],[0,y+5.3,.1],.012,BLACK,3);k.bar([s*1.5,y+1.6,-.6],[0,y+5.3,.1],.012,BLACK,3);k.boat(1.6,s*1.7,d(-6.4)+.6,-6.2,WHITE);k.bar([s*1.6,d(-6),-6.8],[s*2,d(-6)+1.3,-6.8],.03,DARK,3);k.bar([s*1.6,d(-6),-5.6],[s*2,d(-6)+1.3,-5.6],.03,DARK,3);}
  k.rigged(6,7.2,.14,WOOD,{n:3,top:.7});k.bar([-2,d(6)+5.4,6],[2,d(6)+5.4,6],.07,WOOD,5);k.rigged(-6.6,6.2,.12,WOOD,{n:3,top:.7});k.bar([0,d(-6.6)+1.4,-6.6],[0,d(-6.6)+2.2,-9.6],.06,WOOD,5);k.bar([0,d(-6.6)+5.4,-6.6],[0,d(-6.6)+3.8,-8.9],.05,WOOD,5);
  k.bar([0,d(9.2)+.2,8.4],[0,d(9.2)+1.2,11],.11,WOOD,7,.05);k.bar([0,d(6)+6.8,6],[0,d(9.2)+1.2,11],.014,ROPE,3);k.bar([0,d(6)+6.8,6],[0,d(-6.6)+6,-6.6],.012,ROPE,3);k.block(2,.4,2,0,d(4.2),4.2,WOOD);k.box(2.1,.06,2.1,0,d(4.2)+.42,4.2,CANVAS);k.block(1,.45,.45,0,d(7.8),7.8,WOOD);
  k.rails(-9,9.2,20,.44,WHITE,.1);for(let i=0;i<13;i++){const z=-8.2+i*1.35;if(Math.abs(z+.4)>2.6)k.lay(.03,.2,.3,.97,z,BLACK);}k.box(3,.9,.08,0,1.05,-9.75,OCHRE);for(let i=0;i<5;i++)k.box(.36,.42,.05,-1.1+i*.55,1.1,-9.82,GLASS);k.box(.12,1.6,.7,0,.1,-10,BLACK);
 },
 shipOfLine(k){
  const d=(z:number)=>k.h.deck(z),s0=(z:number)=>k.h.side(z);
  // two gun decks: lids up, black muzzles out
  for(const [n,z0,z1,y] of[[11,-7,6.6,.62],[11,-6.4,6,1.42]] as const)for(let i=0;i<n;i++){const z=z0+(z1-z0)*i/(n-1),x=k.h.on(z,y);k.pair(.05,.4,.46,x,y,z,BLACK);k.pair(.05,.34,.46,x+.16,y+.36,z,RED,{rz:.9});k.both([x-.1,y-.03,z],[x+.55,y-.02,z],.085,BLACK,6,.065);}
  k.block(3.8,1.75,4.4,0,d(-7.8),-7.95,'#8a6237');k.box(4,.12,4,0,d(-7.8)+1.85,-7.8,PLANK);k.block(3.6,.55,1.7,0,d(-6)-.2,8,WOOD);k.box(3.7,.09,1.8,0,d(8)+.3,8,PLANK);
  for(const z of[-6.8,-7.9,-9])k.pair(.05,.36,.42,1.96,d(-7.8)+1,z,BLACK);
  // the stern: three rows of windows between gilded rails, lanterns above
  for(let r=0;r<3;r++){const y=1.5+r*.82,w=3.2-r*.1;k.box(w+.35,.1,.24,0,y-.34,-10.3-r*.05,OCHRE);for(let i=0;i<7;i++){k.box(.33,.46,.06,-w/2+.23+i*(w-.46)/6,y+.05,-10.32-r*.05,GLASS);k.box(.05,.56,.1,-w/2+i*w/7,y+.04,-10.33-r*.05,OCHRE);}}k.box(3.5,.14,.3,0,3.98,-10.45,OCHRE);k.taper(3.3,.2,2,.2,.5,0,4.02,-10.45,'#8a6237');k.dome(.2,0,4.52,-10.45,OCHRE);for(const x of[-1.2,0,1.2]){k.cyl(.12,.16,.34,x,x?4.2:4.62,-10.5,BRASS,6);}
  for(const s of[-1,1])for(let r=0;r<3;r++){k.block(.4,.72,1.7,s*(2-r*.06),1.2+r*.82,-9.3,'#6f4c2a');for(let i=0;i<3;i++)k.box(.05,.4,.38,s*(2.17-r*.06),1.6+r*.82,-9.85+i*.55,GLASS);k.box(.46,.07,1.85,s*(2-r*.06),1.18+r*.82,-9.3,OCHRE);}
  // beak head, figure and bowsprit
  k.both([.5,1.4,9.2],[.06,2.05,10.2],.07,OCHRE,5);k.both([.65,2,9],[.08,2.3,10.15],.06,OCHRE,5);k.bar([0,1.5,9.7],[0,2.35,10.25],.16,BRASS,6,.1);k.dome(.13,0,2.4,10.2,BRASS);k.bar([0,2.5,8.4],[0,4.4,13.2],.2,WOOD,8,.1);k.bar([0,4.2,12.6],[0,5.1,15],.09,WOOD,6,.05);
  for(const [z,h,w] of[[-5,8.9,3.9],[.3,11.6,5.8],[5.4,10.3,5.2]] as const){const y=d(z);k.rigged(z,h,.23,WOOD,{n:5,top:.42,rungs:7});k.box(1.15,.08,.9,0,y+h*.43,z,PLANK);k.box(.55,.06,.45,0,y+h*.74,z,PLANK);for(const [f,l] of[[.36,1],[.68,.78],[.92,.52]] as const)k.bar([-w*l/2,y+h*f,z+.22],[w*l/2,y+h*f,z+.22],.075,OAK,6);k.both([s0(z)-.02,k.h.rail(z),z-.9],[.04,y+h*.96,z],.012,ROPE,3);k.both([.5,y+h*.44,z],[.03,y+h*.74,z],.012,ROPE,3);k.bar([0,y+h,z],[0,y+h+.5,z],.025,WOOD,3);}
  k.bar([0,d(5.4)+10,5.4],[0,5.1,15],.016,ROPE,3);k.bar([0,d(5.4)+7,5.4],[0,4.4,13.2],.016,ROPE,3);k.bar([0,d(5.4)+4.2,5.4],[0,3.9,12],.02,ROPE,3);k.bar([0,d(.3)+11.2,.3],[0,d(5.4)+4.4,5.4],.014,ROPE,3);k.bar([0,d(-5)+8.5,-5],[0,d(.3)+5,.3],.014,ROPE,3);k.bar([0,d(-5)+1.9,-5.2],[0,d(-5)+3.4,-10.8],.09,WOOD,6);
  k.block(2.2,.12,2.4,0,d(2.8)+.03,2.8,WOOD);for(let i=0;i<6;i++){k.box(2.1,.05,.06,0,d(2.8)+.17,1.8+i*.4,OAK);k.box(.06,.05,2.3,-.9+i*.36,d(2.8)+.17,2.8,OAK);}k.boat(2.3,.55,d(2.8)+.35,2.8,'#d8cda9');k.boat(2,-.6,d(2.8)+.35,2.8,OCHRE);
  for(let i=0;i<4;i++){const z=-3.4+i*1.9;k.both([s0(z)-1,d(0)+.22,z],[s0(z)-.35,d(0)+.24,z],.13,BLACK,7,.09);k.pair(.5,.16,.3,s0(z)-.95,d(0)+.09,z,RED);}k.cyl(.32,.26,.5,0,d(-1.6),-1.6,WOOD,8);k.lay(.1,.12,.8,1.85,8,BLACK,.05);k.lay(.08,.5,.1,1.7,8.2,BLACK,.06);k.box(.14,2,.7,0,.2,-10.1,OAK);
 },
 oceanShip(k){
  const d=(z:number)=>k.h.deck(z),s0=(z:number)=>k.h.side(z);k.block(3.5,1.4,3.5,0,d(-6.6),-6.6,'#8b6238');k.box(3.7,.1,3.7,0,d(-6.6)+1.5,-6.6,PLANK);k.block(2.5,.62,2.2,0,d(6.3)-.05,6.3,'#8b6238');k.box(2.7,.09,2.4,0,d(6.3)+.68,6.3,PLANK);
  for(let i=0;i<7;i++)k.pair(.08,.45,.08,1.78,d(-6.6)+1.75,-8.3+i*.57,OCHRE);k.pair(.08,.07,3.6,1.78,d(-6.6)+2,-6.6,WOOD);for(let i=0;i<4;i++)k.pair(.07,.4,.07,1.25,d(6.3)+.9,5.3+i*.66,WOOD);k.pair(.07,.06,2.2,1.25,d(6.3)+1.1,6.3,WOOD);
  for(let r=0;r<2;r++){for(let i=0;i<4;i++)k.box(.36,.4,.05,-.96+i*.64,1.9+r*.85,-8.98,GLASS);k.box(3.2,.09,.18,0,1.6+r*.85,-9,OCHRE);}k.cyl(.13,.17,.34,0,d(-8.3)+1.95,-8.6,BRASS,6);
  for(const z of[-3.2,-1.6,0,1.6,3.2]){k.lay(.05,.32,.36,.86,z,BLACK);const x=k.h.on(z,.85);k.both([x-.1,.84,z],[x+.38,.85,z],.065,BLACK,6);k.pair(.05,.28,.36,x+.13,1.16,z,RED,{rz:.9});}for(let i=0;i<9;i++)k.rib(-4.7+i*1.17,1.25,1.72,.05,OAK);k.wale(-7.6,7.4,1.24,.07,OAK);k.wale(-7.6,7.2,.5,.06,OAK);
  k.bar([0,d(7.6)+.4,7],[0,d(7.6)+2.5,12],.15,WOOD,7,.07);
  for(const [z,h,w] of[[-4.2,7,3.6],[.4,9.8,5.4],[4.6,8.4,4.6]] as const){const y=d(z);k.rigged(z,h,.18,WOOD,{n:4,top:.6,rungs:6});if(z>-4){for(const [f,l] of[[.55,1],[.92,.66]] as const)k.bar([-w*l/2,y+h*f,z+.18],[w*l/2,y+h*f,z+.18],.07,OAK,6);k.tub(.42,.42,0,y+h*.62,z,WOOD,8);}else k.bar([0,y+h*.45,z+2.2],[0,y+h*1.02,z-2.2],.06,OAK,5);k.box(.02,.22,.8,0,y+h+.1,z-.4,RED);k.bar([0,y+h,z],[0,y+h+.28,z],.02,WOOD,3);}
  k.bar([0,d(4.6)+7.9,4.6],[0,d(7.6)+2.5,12],.014,ROPE,3);k.bar([0,d(.4)+9.4,.4],[0,d(4.6)+5,4.6],.014,ROPE,3);k.block(1.8,.2,2,0,d(2.4),2.4,WOOD);k.box(1.9,.05,2.1,0,d(2.4)+.22,2.4,'#6b4a2c');k.boat(2.1,0,d(-1.6)+.05,-1.6,PLANK);k.cyl(.26,.22,.5,0,d(-3.3),-3.3,WOOD,8);k.lay(.08,.1,.6,1.5,7,BLACK,.05);k.lay(.07,.4,.08,1.36,7.1,BLACK,.05);k.box(.12,1.9,.62,0,.15,-8.95,OAK);
  for(const [x,z] of[[1.3,3.7],[-1.35,3.3],[1.4,.9]] as const)k.cyl(.26,.26,.55,x,d(z),z,PLANK,8);
 },
 sunCog(k){
  const d=(z:number)=>k.h.deck(z),s0=(z:number)=>k.h.side(z);// tall clinker ship with a railed castle aft, one great mast, a straight stem and a stern rudder
  const y=d(-3.7);for(const [x,z] of[[1.35,-2.5],[1.4,-3.7],[1.2,-4.9]] as const)k.pair(.16,1.9,.16,x,y+.95,z,OAK);k.box(3.4,.14,2.9,0,y+2,-3.7,PLANK);k.box(3.1,1.5,.1,0,y+1,-5,'#8f6a43');for(const s of[-1,1])for(let i=0;i<7;i++)k.box(.09,.55,.28,s*1.68,y+2.32,-4.95+i*.42,i%2?'#8f6a43':'#a57c4e');for(let i=0;i<8;i++)k.box(.3,.55,.09,-1.45+i*.415,y+2.32,-5.1,i%2?'#8f6a43':'#a57c4e');k.box(3,1,.08,0,y+2.05,-2.28,OAK,{rx:0});k.pair(.12,.08,3,1.68,y+2.62,-3.7,OAK);k.box(3.4,.08,.12,0,y+2.62,-5.1,OAK);
  const f=d(4.2);k.box(2.7,.1,1.9,0,f+1.12,4.2,PLANK);for(const [x,z] of[[1.2,3.4],[.95,5]] as const)k.pair(.14,1.1,.14,x,f+.55,z,OAK);for(const s of[-1,1])for(let i=0;i<4;i++)k.box(.08,.45,.32,s*(1.32-i*.05),f+1.38,3.45+i*.48,i%2?'#8f6a43':'#a57c4e');for(let i=0;i<5;i++)k.box(.36,.45,.08,-.86+i*.43,f+1.38,5.12,i%2?'#8f6a43':'#a57c4e');
  k.rigged(.6,6.9,.2,WOOD,{n:4,top:.88,rungs:9});k.bar([-2.1,d(.6)+5.7,.85],[2.1,d(.6)+5.7,.85],.1,OAK,6);k.tub(.5,.5,0,d(.6)+6.1,.6,WOOD,9);k.box(.02,.3,1.1,0,d(.6)+7,.05,'#a8402e');k.bar([0,d(.6)+6.3,.6],[0,d(5.2)+.7,5.4],.02,ROPE,3);k.bar([0,d(.6)+6.3,.6],[0,y+2.6,-4.9],.02,ROPE,3);
  for(let i=0;i<8;i++)k.rib(-3.5+i*1.02,.4,1.15,.04,OAK);k.wale(-4.6,4.6,.8,.045,OAK);for(const z of[-1.8,2.3])k.pair(.4,.17,.17,k.h.on(z,1.1)-.15,1.1,z,OAK);
  k.block(1.7,.2,1.9,0,d(2.1),2.1,OAK);k.box(1.6,.05,1.8,0,d(2.1)+.22,2.1,PLANK);k.bar([-1.3,d(-1.3)+.45,-1.3],[1.3,d(-1.3)+.45,-1.3],.17,WOOD,8);k.pair(.12,.8,.3,1.25,d(-1.3)+.4,-1.3,OAK);
  for(const [x,z] of[[1.2,-.4],[1.35,.2],[-1.3,.2],[-1.25,3]] as const)k.cyl(.26,.26,.55,x,d(z),z,'#a87c4a',8);k.box(.5,.3,.42,-1.2,d(-.6)+.15,-.55,CANVAS);k.box(.14,2,.66,0,.35,-5.36,OAK);k.bar([0,1.55,-5.45],[0,y+.9,-3.9],.05,WOOD,4);k.box(.18,2.1,.2,0,.8,5.36,OAK,{rx:.25});
 },
 galley(k){warGalley(k,{L:7.4,low:.2,top:1.15,z0:-2.95,z1:2.35,half:1.02,n:8,ram:.9,main:[.45,3.3,2.3],fore:[2.35,2.2,1.3]});},
 greatGalley(k){warGalley(k,{L:13,low:.22,top:1.35,z0:-5.3,z1:4.6,half:1.36,n:8,ram:1.5,main:[-.6,5,2.9],fore:[3.5,3.6,2.2],tower:true});},
 longship(k){
  const d=(z:number)=>k.h.deck(z),s0=(z:number)=>k.h.side(z),r=(z:number)=>k.h.rail(z);
  for(const e of[1,-1]){// stem and stern sweep up into a carved head
   let a:V=[0,.05,e*3.05],w=.085;for(let i=1;i<=8;i++){const t=i/8,b:V=[0,a[1]+.17+.018*i,e*(3.05+.1*Math.sin(t*2.2)-.2*t**3)];k.bar(a,b,w,WOOD,6,w*.9);a=b;w*=.9;}
   if(e>0){k.taper(.12,.34,.09,.2,.17,0,a[1]-.04,a[2]+.09,WOOD,-.05);k.box(.07,.05,.2,0,a[1]-.08,a[2]+.12,OAK,{rx:.22});k.pair(.03,.05,.05,.055,a[1]+.07,a[2]+.09,BRASS);k.both([.04,a[1]+.1,a[2]-.04],[.07,a[1]+.28,a[2]-.14],.022,OAK,4,.008);for(let i=0;i<4;i++)k.box(.02,.1,.06,0,a[1]-.12-i*.17,a[2]-.07+i*.02,BRASS);}else{k.bar(a,[0,a[1]+.1,a[2]+.16],.04,WOOD,5,.03);k.bar([0,a[1]+.1,a[2]+.16],[0,a[1]-.02,a[2]+.28],.03,WOOD,4);k.bar([0,a[1]-.02,a[2]+.28],[0,a[1]-.12,a[2]+.18],.025,WOOD,4);}}
  const C=['#a8452f','#d8b45a','#3f6a86','#d9d2bd','#4d6a45'];for(let i=0;i<10;i++){const z=-2+i*.43;for(const s of[-1,1]){const g=s*(s0(z)+.05),y=r(z)-.02;k.bar([g-s*.02,y,z],[g+s*.03,y,z],.24,C[(i+(s>0?0:2))%5],10,.23);k.bar([g+s*.03,y,z],[g+s*.075,y,z],.07,'#9a9d9b',6,.04);}}
  for(let i=0;i<6;i++){const z=-1.95+i*.76;k.box(s0(z)*1.75,.05,.17,0,d(z)+.18,z,PLANK);}for(let i=0;i<14;i++){const z=-2.1+i*.33;k.box(s0(z)*1.7,.018,.02,0,d(z)+.012,z,OAK);}
  k.rigged(.2,4,.085,WOOD,{n:2,top:.86,rungs:0,aft:.5});k.bar([-1.16,d(.2)+3.45,.32],[1.16,d(.2)+3.45,.32],.055,OAK,6);k.box(.4,.14,.75,0,d(.2)+.07,.2,OAK);k.box(.015,.18,.55,0,d(.2)+4,-.08,'#a8452f');k.bar([0,d(.2)+3.8,.2],[0,r(2.8)+.35,2.9],.013,ROPE,3);k.bar([0,d(.2)+3.8,.2],[0,r(-2.8)+.35,-2.9],.013,ROPE,3);
  const x=s0(-2.1)+.12;k.bar([x,r(-2.1)+.5,-2],[x+.05,-.15,-2.3],.035,WOOD,5);k.box(.04,.75,.26,x+.05,-.05,-2.32,WOOD);k.bar([x,r(-2.1)+.45,-2],[x-.55,r(-2.1)+.4,-1.95],.025,WOOD,4);k.box(.34,.2,.24,.3,d(-1.5)+.1,-1.5,'#8d6438');k.cyl(.12,.12,.26,-.35,d(1.7),1.7,'#a87c4a',7);
 },
 knarr(k){
  const d=(z:number)=>k.h.deck(z),s0=(z:number)=>k.h.side(z),r=(z:number)=>k.h.rail(z);for(const e of[1,-1]){k.bar([0,-.1,e*3.12],[0,r(e*2.95)+.1,e*3.2],.08,WOOD,6,.08);k.bar([0,r(e*2.95)+.1,e*3.2],[0,r(e*2.95)+.5,e*3.14],.08,WOOD,6,.05);k.box(s0(e*2.2)*1.7,.06,1.1,0,r(e*2.2)-.12,e*2.1,PLANK);}
  k.rigged(.4,4.2,.11,WOOD,{n:3,top:.86,rungs:0,aft:.4});k.bar([-1.4,d(.4)+3.6,.55],[1.4,d(.4)+3.6,.55],.065,OAK,6);k.bar([0,d(.4)+4,.4],[0,r(2.9)+.35,3.05],.015,ROPE,3);k.bar([0,d(.4)+4,.4],[0,r(-2.9)+.35,-3.05],.015,ROPE,3);
  for(const [x,z] of[[.4,-1.05],[-.35,-1.1],[.05,-.55],[.7,-.5],[-.75,1.15],[.45,1.25]] as const){k.cyl(.23,.23,.5,x,d(z),z,'#a87c4a',8);k.cyl(.24,.24,.04,x,d(z)+.12,z,DARK,8);k.cyl(.24,.24,.04,x,d(z)+.36,z,DARK,8);}for(const [x,z,q] of[[-.75,-.45,.2],[-.6,.75,0],[-.1,1.2,.5],[.85,.8,.1]] as const)k.box(.5,.3,.38,x,d(z)+.15,z,q>.15?'#c4b48e':'#8f7a55',{ry:q});
  for(let i=0;i<6;i++)k.pair(.05,.42,.06,s0(-1.6+i*.65)-.15,r(-1.6+i*.65)-.23,-1.6+i*.65,OAK);for(const z of[-1.5,1.65])k.box(s0(z)*2.02,.1,.14,0,r(z)-.1,z,OAK);const x=s0(-2)+.1;k.bar([x,r(-2)+.55,-2],[x+.04,-.2,-2.3],.04,WOOD,5);k.box(.05,.8,.3,x+.04,-.05,-2.3,WOOD);k.bar([x,r(-2)+.5,-2],[x-.7,r(-2)+.45,-1.9],.03,WOOD,4);
 },
 warCanoe(k){
  const d=(z:number)=>k.h.deck(z),s0=(z:number)=>k.h.side(z),r=(z:number)=>k.h.rail(z);for(let i=0;i<6;i++){const z=-1.75+i*.68;k.box(s0(z)*1.86,.045,.16,0,r(z)-.1,z,PLANK);}
  k.taper(.2,.5,.1,.2,.75,0,r(2.3)-.15,2.32,'#7a4a2c',.12);k.box(.06,.12,.3,0,r(2.3)+.55,2.44,'#7a4a2c');k.pair(.02,.07,.07,.07,r(2.3)+.42,2.42,WHITE);k.pair(.02,.05,.3,.09,r(2.3)+.15,2.32,'#a8452f');k.taper(.16,.4,.08,.18,.85,0,r(-2.3)-.12,-2.36,'#7a4a2c',-.08);k.box(.02,.24,.12,0,r(-2.3)+.78,-2.42,WHITE);k.box(.02,.2,.1,.05,r(-2.3)+.74,-2.4,'#a8452f');
  for(let i=0;i<11;i++){const z=-1.95+i*.39,x=s0(z)+.012;k.lay(.02,.09,.16,r(z)-.12,z,i%2?'#a8452f':WHITE,.012);}for(let i=0;i<9;i++)k.box(.03,.03,.03,(i%2?.32:-.32),d(-1+i*.3)+.02,-1+i*.3,OAK);
  for(const [x,z,q] of[[.26,.5,.05],[-.28,-.4,-.04]] as const){k.bar([x,d(z)+.05,z-.6],[x+q,d(z)+.07,z+.6],.018,WOOD,4);k.box(.13,.02,.3,x+q,d(z)+.07,z+.7,WOOD);}k.box(.32,.18,.28,0,d(-1.5)+.09,-1.45,'#8f7a55');k.cyl(.1,.12,.2,.2,d(1.55),1.55,'#a5633f',7);
 },
};
type G={L:number;/** the rowers' floor and the fighting deck, over the water */low:number;top:number;z0:number;z1:number;half:number;n:number;ram:number;main:readonly [number,number,number];fore:readonly [number,number,number];tower?:boolean};
/** Oared warship after the Olympias: rowers sit low behind the oar frame, a light deck on posts runs over them for the fighters, the stern curls up over the helmsman, eyes and a bronze ram at the bow. */
function warGalley(k:Kit,q:G){
 const r=(z:number)=>k.h.rail(z),W=q.half,mid=(q.z0+q.z1)/2,len=q.z1-q.z0,wide=(z:number)=>Math.min(W,k.h.side(z)+.32);
 const o:[number,number][]=[];for(let i=0;i<=8;i++){const z=q.z0+len*i/8;o.push([wide(z)*.8,z]);}for(let i=8;i>=0;i--){const z=q.z0+len*i/8;o.push([-wide(z)*.8,z]);}
 k.plate(o,q.top-.06,.06,'#a9835a');for(let i=1;i<len/.42;i++){const z=q.z0+i*.42;k.box(wide(z)*1.58,.008,.025,0,q.top+.004,z,OAK);}
 const posts=Math.round(len/.62);for(let i=0;i<=posts;i++){const z=q.z0+len*i/posts,x=wide(z);k.both([x*.98,r(z)-.02,z],[x*.79,q.top-.05,z],.028,WOOD,4);k.both([k.h.side(z)-.02,r(z)-.14,z],[x,r(z)+.02,z],.03,OAK,4);}
 // the oar frame: two long timbers with ports between
 let a:V|undefined,b:V|undefined;for(let i=0;i<=10;i++){const z=q.z0+len*i/10,x=wide(z),p:V=[x,r(z)+.02,z],u:V=[x*.95,r(z)+.24,z];if(a&&b){k.both(a,p,.045,OAK,4);k.both(b,u,.035,WOOD,4);}a=p;b=u;}
 for(let i=0;i<=len/.5;i++){const z=q.z0+i*.5;k.pair(.05,.24,.05,wide(z)*.975,r(z)+.13,z,OAK);}
 // planked over from the hull out to the frame, so that no water shows between, and a floor under the benches
 {const at=(z:number):readonly [V,V]=>[[k.h.on(z,r(z)-.16)-.01,r(z)-.16,z],[wide(z)+.02,r(z)+.05,z]],n=12,L:[V,V][]=[],F:[V,V][]=[];for(let i=0;i<=n;i++){const z=q.z0-.05+(len+.1)*i/n,p=at(z);L.push([p[0],p[1]]);F.push([[0,q.low+.015,z],[k.h.side(z)+.02,q.low+.015,z]]);}k.skin(L,'#7a5a3c');k.skin(F,'#6b4f34');}
 // benches below, and the planks between them
 for(let i=0;i<q.n;i++){const z=q.z0+.35+(len-.7)*i/(q.n-1);k.pair(.42,.05,.16,k.h.side(z)*.58,q.low+.24,z,PLANK);}k.box(.22,.05,len*.96,0,q.low+.05,mid,PLANK);
 // stern: planks swept up and over into a fan, a seat under it, two great steering oars
 const s=q.L/7.4;for(const x of[-.16,-.05,.05,.16]){let p:V=[x*s*1.6,r(-q.L*.46)-.1,-q.L*.47];for(let i=1;i<=7;i++){const t=i/7,n:V=[x*s*(1.6-t*.4)*(i>5?1.6:1),r(-q.L*.46)+s*(1.55*Math.sin(t*1.75)),-q.L*.47-s*.32*Math.sin(t*2.6)+s*.85*t**2.4];k.bar(p,n,.05*s*(1-t*.5),WOOD,4,.045*s*(1-t*.55));p=n;}}
 k.block(.55*s,.5*s,.5*s,0,q.top-.05,q.z0+.45*s,OAK);k.box(.6*s,.45*s,.07,0,q.top+.6*s,q.z0+.2*s,WOOD,{rx:-.15});
 for(const e of[-1,1]){const x=e*(k.h.side(-q.L*.38)+.14);k.bar([x*.8,q.top+.42*s,-q.L*.36],[x*1.1,-.18,-q.L*.43],.04*s,WOOD,5);k.box(.05,.85*s,.24*s,x*1.08,.02,-q.L*.427,WOOD,{rx:.22});}
 // bow: upright post, box over the oars' end, eyes, the ram in three blades
 const f=q.L/2-q.ram;k.bar([0,r(f-.3)-.1,f-.25],[0,r(f)+.85*s,f+.02],.07*s,WOOD,6,.05*s);k.bar([0,r(f)+.85*s,f+.02],[0,r(f)+1.05*s,f-.22*s],.05*s,WOOD,5,.03*s);k.both([wide(q.z1)*.96,r(q.z1)+.12,q.z1],[.08,r(f)+.1,f-.1],.05*s,OAK,5);{const y=r(f-.5)-.15,z=f-.5*s;k.lay(.05,.14*s,.26*s,y,z,WHITE,.01);k.lay(.06,.08*s,.09*s,y,z+.02,'#20435e',.015);}
 k.taper(.3*s,.42*s,.2*s,.3*s,.34*s,0,-.12,f-.02,BRASS);for(const y of[-.04,.09,.22])k.taper(.26*s,q.ram*1.1,.2*s,q.ram*1.06,.055*s,0,y*s,f+q.ram*.42,BRASS);k.box(.05*s,.36*s,q.ram*.92,0,.07*s,f+q.ram*.45,BRASS);k.wale(q.z0,q.z1+.3,.2,.022,'#a8452f',7);k.wale(q.z0,q.z1+.4,.34,.026,OAK,7);
 // masts with their yards and stays
 for(const [z,h,w] of[q.main,q.fore]){k.cyl(.075*s,.04*s,h,0,q.top-.6,z,WOOD,7);k.bar([-w/2,q.top-.6+h*.9,z+.1],[w/2,q.top-.6+h*.9,z+.1],.045*s,OAK,5,.035*s);k.both([W*.78,q.top,z-.5],[.03,q.top-.6+h*.88,z],.012,ROPE,3);k.bar([0,q.top-.6+h*.95,z],[0,r(f)+.8*s,f],.011,ROPE,3);k.bar([0,q.top-.6+h*.95,z],[0,q.top+.4,q.z0+.3],.011,ROPE,3);}
 for(let i=0;i<=6;i++){const z=q.z0+len*(.12+.76*i/6),x=wide(z)*.78;k.pair(.025,.3,.025,x,q.top+.15,z,WOOD);}k.pair(.03,.03,len*.78,W*.78,q.top+.3,mid,ROPE);
 if(q.tower){const z=2.2;k.block(1.25,.85,1.15,0,q.top,z,'#8f6a43');for(const x of[-.55,-.18,.18,.55])for(const e of[-1,1])k.box(.22,.22,.07,x,q.top+.96,z+e*.54,'#a57c4e');k.box(1.35,.07,1.25,0,q.top+.86,z,PLANK);for(const x of[-.85,.85]){k.block(.3,.32,.5,x*.8,q.top,.4,OAK);k.box(1,.06,.08,x*.8,q.top+.42,.62,WOOD);k.bar([x*.8,q.top+.4,.1],[x*.8,q.top+.44,.85],.03,WOOD,4);}}
}
