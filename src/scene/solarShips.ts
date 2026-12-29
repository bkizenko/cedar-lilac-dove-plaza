/** The ships of the last age: a frigate on three hulls, a cruiser whose sides lean in, and a hunter that stays down for months. Looked at beside the US Navy's own pictures of trimarans, stealth destroyers and nuclear submarines; the designs are ours. */
import type {Kit,V} from './shipKit';
import {beamGun,bitts,body,both,cell,door,drawn,drone,fence,frame,glass,globe,groundTackle,hatch,landing,louvre,plates,rafts,railMount,rungs,shade,size,slab,strakes,tiles,whip,type Face,type Ring} from './shipFine';
const G='#8d989e',PALE='#a9b3b7',D='#2a3135',DECK='#4b565c',L='#d8fbff',C='#59c7de',ORANGE='#c3542f';
/** what faces where: 'ahead' | 'astern' | 'side' | 'corner' */
const look=(f:Face)=>{const dx=f[1][0]-f[0][0],dz=f[1][2]-f[0][2],l=Math.hypot(dx,dz)||1,nx=-dz/l,nz=dx/l;return nz>.9?'ahead':nz<-.9?'astern':Math.abs(nx)>.9?'side':'corner';};
/** a mast in one piece with flat radars on its faces */
function mast(k:Kit,z:number,y:number,w:number,h:number,c:string){
 const low=both([[w*.3,z+w*.55],[w*.55,z+w*.3],[w*.55,z-w*.45],[w*.3,z-w*.65]]),high=drawn(low,.56,.56,-w*.06,z);const f=body(k,low,high,y,y+h,c);
 for(const s of f){const at=look(s);if(at==='corner'){plates(k,s,c,{w:.3,h:.5,seed:3});continue;}tiles(k,s,.16,.84,.3,.78,at==='side'?6:5);louvre(k,s,.2,.8,.05,.2,4,shade(c,.8));slab(k,s,.1,.9,.84,.9,.05,C);}
 const t=y+h,q=drawn(low,.64,.64,-w*.06,z);body(k,q,q,t,t+.1,D);const u=drawn(low,.42,.42,-w*.06,z);for(const s of body(k,u,drawn(low,.3,.3,-w*.06,z),t+.1,t+.75,shade(c,.92)))plates(k,s,c,{w:.25,h:.3});
 globe(k,-w*.3,t+.1,z-w*.06,.13);globe(k,w*.3,t+.1,z-w*.06,.13);const m=z-w*.06;k.cyl(.06,.04,1.3,0,t+.75,m,D,8);for(const [a,b] of[[.35,.5],[.75,.34]] as const){k.box(b*2,.035,.05,0,t+.75+a,m,D);for(const e of[-1,1]){k.cyl(.02,.02,.22,e*b*.95,t+.76+a,m,PALE,5);k.box(.07,.07,.07,e*b*.5,t+.8+a,m,e>0?'#3f9a5a':'#b0392c');}}
 for(let i=0;i<3;i++)k.cyl(.14-.02*i,.14-.02*i,.035,0,t+1.72+i*.09,m,i%2?D:PALE,10);k.bar([0,t+2.05,m],[0,t+2.6,m],.012,D,4);for(const e of[-1,1])whip(k,e*w*.34,t+.1,z-w*.3,1.5,e*.12);
}
/** guards of net at the edge of a landing deck, folded out */
function nets(k:Kit,x:number,y:number,z0:number,z1:number,n:number){for(let i=0;i<n;i++){const a=z0+(z1-z0)*i/n+.04,b=z0+(z1-z0)*(i+1)/n-.04;for(const s of[-1,1]){k.bar([s*x,y,a],[s*(x+.62),y+.08,a],.02,D,4);k.bar([s*x,y,b],[s*(x+.62),y+.08,b],.02,D,4);k.bar([s*(x+.62),y+.08,a],[s*(x+.62),y+.08,b],.02,D,4);for(let j=1;j<4;j++)k.bar([s*(x+.62*j/4),y+.08*j/4,a],[s*(x+.62*j/4),y+.08*j/4,b],.008,'#6d777b',3);}}}
/** a small fast boat in its cradle */
function tender(k:Kit,x:number,y:number,z:number,l:number){const o=(w:number,e:number):Ring=>[[x,z+l*.5*e],[x+w*.8,z+l*.24*e],[x+w,z-l*.1],[x+w*.92,z-l*.48*e],[x-w*.92,z-l*.48*e],[x-w,z-l*.1],[x-w*.8,z+l*.24*e]];for(const s of[-.28,.28]){k.box(.7,.09,.08,x,y+.05,z+s*l,D);}
 body(k,o(.16,.8),o(.4,1),y+.09,y+.42,'#2b3236');body(k,o(.4,1),o(.4,1),y+.42,y+.5,ORANGE);body(k,o(.32,.9),o(.32,.9),y+.5,y+.505,'#59636a');const f=body(k,[[x-.22,z-.32],[x+.22,z-.32],[x+.22,z+.32],[x-.22,z+.32]],[[x-.18,z-.3],[x+.18,z-.3],[x+.18,z+.12],[x-.18,z+.12]],y+.5,y+.84,PALE);for(const s of f)glass(k,s,.12,.88,.4,.86,2);k.box(.3,.24,.16,x,y+.62,z-l*.44,'#17191b');}
export const SOLAR_SHIPS:Readonly<Record<string,(k:Kit)=>void>>={
 trimaran(k){
  const d=k.h.deck,y=d(-2),W=4.35;
  strakes(k,-13.2,11.6,[.14,.55,.95,1.3,1.75],G,1.35,.016,z=>k.h.rail(z)-.06);k.wale(-13.2,13.2,.12,.022,C,16);
  // the outer hulls: sharp, with a knuckle, plated, and a glowing line
  for(const s of[-1,1]){const at=(half:Ring):Ring=>both(half).map(([x,z])=>[s*3.78+x,z] as const),low=at([[.03,3.2],[.2,1],[.3,-3],[.28,-11.6]]),mid=at([[.03,4],[.36,1],[.5,-3],[.46,-12]]),top=at([[.03,3.4],[.3,.8],[.42,-3],[.4,-12]]);body(k,low,mid,-.55,.42,'#3a4246');for(const f of body(k,mid,top,.42,1.02,G)){const [w]=size(f);if(w>1){plates(k,f,G,{w:1.1,h:.3,seed:s+5});slab(k,f,.02,.98,.02,.08,.05,C);}}for(let i=0;i<4;i++){const z=-1.5-i*3;body(k,[[s*3.4,z+.3],[s*2,z+.45],[s*2,z-.45],[s*3.4,z-.3]],[[s*3.5,z+.4],[s*1.9,z+.6],[s*1.9,z-.6],[s*3.5,z-.4]],.5,1.14,shade(G,.8));}}
  // the wide deck
  const edge=both([[.9,5.4],[2.5,3.7],[W,-.9],[W,-13]]),lip=both([[.8,5.2],[2.3,3.5],[W-.35,-1.1],[W-.35,-12.9]]);for(const f of body(k,lip,edge,y-.62,y-.16,shade(G,.8)))if(size(f)[0]>2)plates(k,f,shade(G,.88),{w:1,h:.4,seed:2});for(const f of body(k,edge,edge,y-.16,y+.03,G))slab(k,f,.01,.99,.3,.62,.03,D);
  for(let i=0;i<9;i++)for(let j=0;j<6;j++){const z=-1.7-i*1.34,x=(j-2.5)*1.42;k.box(1.38,.014,1.3,x,y+.035,z,shade(DECK,.92+((i*7+j*5)%6)*.03));}
  // foredeck: anchor gear, breakwater, hatches, rails, the first light gun
  groundTackle(k,9.7,.42,1.5);for(const s of[-1,1]){k.box(1.35,.34,.05,s*.62,d(8.7)+.17,8.65,G,{ry:s*.42,rx:-.25});for(let i=0;i<3;i++)k.bar([s*(.25+i*.42),d(8.4)+.02,8.42-i*.19],[s*(.25+i*.42),d(8.6)+.26,8.74-i*.19],.025,D,4);bitts(k,s*(k.h.side(10.8)-.26),d(10.8),10.8);bitts(k,s*(k.h.side(5)-.3),d(5),5);}
  {const at=(z:number,s:number):V=>[s*Math.max(.06,k.h.side(z)-.08),k.h.rail(z),z];for(const s of[-1,1])fence(k,[13,11.6,10,8.4,6.8,5.4].map(z=>at(z,s)),.72,PALE);k.bar(at(13,1),at(13,-1),.02,PALE,4);k.bar([0,d(13),13],[0,d(13)+1.1,13.05],.022,D,5);}
  beamGun(k,0,d(6.5),6.5,.86,1,G);hatch(k,-.5,d(8.05),8,.42,PALE);
  // the house: a long body in steps, plated all round
  const base=both([[.75,4.3],[1.5,3.3],[1.62,.8],[1.62,-6.2],[1.2,-6.7]]),up1=both([[.62,3.5],[1.26,2.75],[1.4,.7],[1.4,-6.2],[1.05,-6.6]]);
  body(k,base,up1,y,y+1.55,G).forEach((f,i)=>{const at=look(f),[w]=size(f);if(at==='side'&&w>4){plates(k,f,G,{w:.78,h:.5,seed:i,skip:(u,v)=>v<.9&&(Math.abs(u-.14)<.07||Math.abs(u-.5)<.12&&v>.2)});door(k,f,.14,.03,G);louvre(k,f,.4,.6,.28,.84,6,shade(G,.9));for(let j=0;j<4;j++)slab(k,f,.7+j*.07,.74+j*.07,.6,.76,.05,'#17252f');}else if(at==='astern'){plates(k,f,G,{w:.5,h:.5,skip:()=>false});slab(k,f,.14,.86,.02,.9,.07,D);for(let j=0;j<9;j++)slab(k,f,.17,.83,.05+j*.092,.13+j*.092,.1,PALE,.07);frame(k,f,.14,.86,.02,.9,.13,'#d3b04a',.05);}else plates(k,f,G,{w:.6,h:.5,seed:i});});
  // catwalk round the top of it
  const walk=both([[.72,3.65],[1.42,2.85],[1.56,.7],[1.56,-6.3],[1.15,-6.75]]);body(k,walk,walk,y+1.55,y+1.6,shade(DECK,1.1));{const p=walk.map(([x,z]):V=>[x*.97,y+1.6,z]);fence(k,p.filter(q=>q[0]>0),.62,PALE,.8);fence(k,p.filter(q=>q[0]<0),.62,PALE,.8);}
  // the bridge, windows all round, with wings
  const bl=both([[.6,3.1],[1.08,2.45],[1.12,.6],[.9,.1]]),bm=both([[.66,3.24],[1.16,2.5],[1.18,.55],[.95,.05]]),bh=both([[.52,2.7],[.94,2.15],[.98,.6],[.8,.2]]);body(k,bl,bm,y+1.6,y+2.35,G).forEach((f,i)=>plates(k,f,G,{w:.5,h:.4,seed:i+9}));body(k,bm,bh,y+2.35,y+3.15,G).forEach(f=>{const at=look(f);if(at!=='astern')glass(k,f,.04,.96,.12,.82,at==='side'?5:at==='ahead'?3:2);else door(k,f,.5,.02,G,.75,.4);});
  const roof=both([[.6,2.86],[1.04,2.24],[1.06,.56],[.86,.12]]);body(k,roof,drawn(roof,.94,.96,0,1.4),y+3.15,y+3.27,shade(G,.9));for(const s of[-1,1]){k.box(.86,.07,.8,s*1.5,y+2.02,1.6,D);fence(k,[[s*1.15,y+2.05,2],[s*1.92,y+2.05,2],[s*1.92,y+2.05,1.2],[s*1.15,y+2.05,1.2]],.55,PALE,.45);k.cyl(.05,.05,.62,s*1.72,y+2.05,1.75,D,6);k.bar([s*1.72,y+2.72,1.6],[s*1.72,y+2.78,1.95],.09,PALE,8);globe(k,s*.72,y+3.27,.75,.2);k.box(.22,.09,.12,s*.4,y+3.32,2.4,PALE);k.box(.16,.05,.02,s*.4,y+3.33,2.47,L);}
  mast(k,-.55,y+1.6,1.5,3.1,G);
  // behind it: launch cells, cooling ribs, rafts, boats, the second gun
  for(let i=0;i<4;i++)for(const x of[-.78,-.26,.26,.78])cell(k,x,y+1.6,-2.5-i*.52,.48,PALE);beamGun(k,0,y+1.6,-5.55,.7,-1,G);
  for(const s of[-1,1]){tender(k,s*2.75,y+.03,.55,2.5);k.bar([s*1.75,y,1.4],[s*2.2,y+1.35,1.4],.05,PALE,5);k.bar([s*2.2,y+1.35,1.4],[s*2.95,y+1.45,1.4],.045,PALE,5);k.bar([s*2.2,y,-.4],[s*2.2,y+1.35,-.4],.05,PALE,5);k.bar([s*2.2,y+1.35,-.4],[s*2.95,y+1.45,-.4],.045,PALE,5);rafts(k,s*2.35,y+.03,-2.4,3);for(let i=0;i<4;i++){k.box(1.15,.05,.92,s*3.35,y+.07,-1.9-i*1.02,'#8b969b');for(let a=0;a<3;a++)for(let b=0;b<2;b++)k.box(.35,.02,.42,s*(2.98+a*.37),y+.105,-2.12-i*1.02+b*.45,'#1d3350');}hatch(k,s*2.35,y+.03,-5.3,.5,PALE);bitts(k,s*4.1,y+.03,-7);bitts(k,s*4.1,y+.03,-12.4);fence(k,[[s*2.35,y+.03,3.6],[s*4.2,y+.03,-1],[s*4.2,y+.03,-6.6]],.72,PALE);}
  // the landing deck
  landing(k,0,y+.05,-10,1.75);nets(k,W,y-.02,-12.8,-7.2,5);for(const s of[-1,1])for(let i=0;i<6;i++)k.box(.09,.03,.09,s*3.9,y+.05,-7.4-i*1.05,i%2?L:'#59d07a');drone(k,0,y+.04,-10,.95,.3);drone(k,2.9,y+.04,-8.1,.6,-.5);for(let i=0;i<7;i++)k.box(.5,.012,.1,-3+i,y+.05,-12.7,'#d3b04a');k.bar([0,y+.03,-12.85],[0,y+1.5,-13.1],.025,D,5);
 },
 stealth(k){
  const d=k.h.deck,y=d(-2),S='#74828b';
  strakes(k,-17.4,15.4,[.2,.7,1.15,1.6,2.1],S,1.7,.018,z=>k.h.rail(z)-.05);k.wale(-17.4,17.2,.16,.026,C,18);for(const s of[-1,1])for(let i=0;i<5;i++){const z=-13+i*3.4,x=s*(k.h.on(z,1.15)+.02);k.box(.05,.34,1.25,x,1.18,z,shade(S,.78));for(let j=0;j<4;j++)k.box(.07,.04,1.15,x,1.06+j*.08,z,shade(S,1.05));}
  for(let i=0;i<19;i++){const z=-16.4+i*1.6,w=k.h.side(z)-.25;for(let j=0;j<5;j++){const x=(j-2)*w*.4;k.box(w*.39,.014,1.55,x,d(z)+.012,z,shade(DECK,.9+((i*5+j*3)%7)*.03),{rx:-(d(z+.7)-d(z-.7))/1.4});}}
  {const at=(z:number,s:number):V=>[s*Math.max(.06,k.h.side(z)-.1),k.h.rail(z),z];for(const s of[-1,1]){fence(k,[17.2,15.8,14,12,10.2].map(z=>at(z,s)),.75,PALE);fence(k,[-6.4,-8.5,-11,-13].map(z=>at(z,s)),.75,PALE);bitts(k,s*(k.h.side(14)-.35),d(14),14);bitts(k,s*(k.h.side(-16.6)-.35),d(-16.6),-16.6);}k.bar([0,d(17),17.2],[0,d(17)+1.3,17.3],.025,D,5);}
  groundTackle(k,13.2,.5,1.9);for(const s of[-1,1])k.box(1.9,.42,.06,s*.86,d(11.7)+.2,11.75,S,{ry:s*.4,rx:-.25});hatch(k,0,d(12.4),12.4,.5,PALE);
  railMount(k,0,d(8.8),8.8,1.12,1,5.1,S);
  // the great house: three steps, each leaning in
  const a0=both([[1.5,5],[2.7,3.4],[2.95,.5],[2.95,-6.6],[2.2,-7.7]]),a1=both([[1.15,4],[2.15,2.7],[2.35,.4],[2.35,-6.5],[1.8,-7.4]]);
  body(k,a0,a1,y,y+2.2,S).forEach((f,i)=>{const at=look(f),[w]=size(f);if(at==='side'&&w>5){plates(k,f,S,{w:.85,h:.55,seed:i,skip:(u,v)=>v<.72&&(Math.abs(u-.1)<.06||Math.abs(u-.9)<.05)||u>.3&&u<.66&&v>.12&&v<.8});door(k,f,.1,.02,S,1.4,.65);door(k,f,.9,.02,S,1.4,.65);slab(k,f,.31,.65,.14,.78,.05,D);for(let j=0;j<9;j++)slab(k,f,.32,.64,.17+j*.066,.21+j*.066,.09,shade(S,.9));frame(k,f,.31,.65,.14,.78,.11,PALE,.05);for(let j=0;j<4;j++)slab(k,f,.7+j*.04,.725+j*.04,.62,.72,.05,'#17252f');}else if(w>.9){plates(k,f,S,{w:.7,h:.55,seed:i});if(at==='ahead')slab(k,f,.2,.8,.72,.78,.05,C);if(at==='astern'){slab(k,f,.14,.86,.02,.84,.07,D);for(let j=0;j<10;j++)slab(k,f,.17,.83,.04+j*.079,.105+j*.079,.1,PALE,.07);frame(k,f,.14,.86,.02,.84,.13,'#d3b04a',.06);}}else plates(k,f,S,{w:.5,h:.55,seed:i});});
  {const p=drawn(a1,.97,.98).map(([x,z]):V=>[x,y+2.2,z]);fence(k,p.filter(q=>q[0]>0),.66,PALE,.9);fence(k,p.filter(q=>q[0]<0),.66,PALE,.9);}
  const b0=both([[.95,3.1],[1.62,2.1],[1.72,-.6],[1.35,-3.3]]),b1=both([[1,3.2],[1.7,2.15],[1.78,-.65],[1.4,-3.35]]),b2=both([[.8,2.55],[1.4,1.65],[1.5,-.6],[1.2,-3]]);
  body(k,b0,b1,y+2.2,y+3.05,S).forEach((f,i)=>plates(k,f,S,{w:.55,h:.42,seed:i+4}));body(k,b1,b2,y+3.05,y+3.95,S).forEach(f=>{const at=look(f);if(at==='astern')door(k,f,.5,.02,S,.8,.42);else glass(k,f,.03,.97,.14,.84,at==='ahead'?5:size(f)[0]>2?7:4);});const r=both([[.9,2.75],[1.5,1.75],[1.58,-.6],[1.26,-3.1]]);body(k,r,drawn(r,.94,.96),y+3.95,y+4.1,shade(S,.88));
  mast(k,-1.1,y+4.1,2,3.1,S);for(const s of[-1,1]){globe(k,s*1.05,y+4.1,1.15,.26);k.box(1,.08,1,s*2.15,y+2.75,.9,D);fence(k,[[s*1.75,y+2.79,1.4],[s*2.62,y+2.79,1.4],[s*2.62,y+2.79,.4],[s*1.75,y+2.79,.4]],.58,PALE,.5);k.cyl(.05,.05,.6,s*2.4,y+2.79,1.1,D,6);k.bar([s*2.4,y+3.44,.95],[s*2.4,y+3.5,1.35],.1,PALE,8);whip(k,s*1.3,y+4.1,-2.6,2,s*.2);k.box(.3,.12,.14,s*.55,y+4.16,2.3,PALE);k.box(.22,.07,.02,s*.55,y+4.17,2.38,L);
   beamGun(k,s*1.75,y+2.2,-1.9,.42,s>0?1:1,S);rafts(k,s*3.35,y,2.6,2);rafts(k,s*3.4,y,-5.9,2);hatch(k,s*3.2,y,4.6,.5,PALE);}
  for(let i=0;i<4;i++)for(let j=0;j<6;j++)cell(k,(j-2.5)*.54,y+2.2,-4-i*.55,.5,PALE);louvreBox(k,0,y+4.1,-2.55,1.3,.5,.75,S);
  railMount(k,0,d(-9.7),-9.7,.92,-1,3,S);landing(k,0,d(-15.6)+.05,-15.4,1.4);drone(k,0,d(-15.4)+.04,-15.4,.85,2.8);k.bar([0,d(-17.6),-17.6],[0,d(-17.6)+1.7,-17.9],.028,D,5);
 },
 deepSub(k){
  const d=k.h.deck,H='#252c30',W='#7b868b';
  strakes(k,-9.6,12.2,[-.36,-.06,.24,.5],H,.62,.02,z=>k.h.rail(z)-.02);k.wale(-9.5,12.4,.02,.018,C,18);
  for(let i=0;i<30;i++){const z=-9.4+i*.72,w=Math.max(.15,k.h.side(z)-.12);for(const s of[-1,1])for(const [a,b] of[[.17,.5],[.52,.96]] as const)k.box(w*(b-a),.02,.68,s*w*(a+b)/2,d(z)-.005-(b>.9?.03:0),z,shade(H,.86+((i*5+(b>.9?3:1))%5)*.07),{rz:-s*(b>.9?.16:.04)});}
  // walking strip, eyes for lines, hatches, a towing cleat
  for(let i=0;i<38;i++)k.box(.3,.012,.26,0,d(-9+i*.56)+.018,-9+i*.56,i%2?'#3a4347':'#30383c');for(const z of[8.6,-7.6]){k.cyl(.36,.36,.07,0,d(z),z,W,14);k.cyl(.28,.26,.06,0,d(z)+.07,z,shade(H,1.5),14);k.tub(.12,.04,0,d(z)+.13,z,D,8);for(const s of[-1,1])k.box(.07,.05,.18,s*.32,d(z)+.09,z,D);}for(const z of[10.6,6.6,-4.6,-8.9])for(const s of[-1,1]){const x=s*Math.max(.2,k.h.side(z)*.55);k.cyl(.05,.05,.12,x,d(z)-.05,z,W,6);k.cyl(.08,.08,.025,x,d(z)+.07,z,W,6);}
  // launch lids in two rows, raised on a low casing
  for(const f of body(k,both([[.66,1.7],[.8,1.2],[.8,-5.6],[.5,-6.5]]),both([[.52,1.5],[.68,1.1],[.68,-5.5],[.42,-6.2]]),d(-2)-.12,d(-2)+.2,H))if(size(f)[0]>1)plates(k,f,H,{w:.6,h:.3,seed:4});for(let i=0;i<8;i++)for(const s of[-1,1]){const z=.7-i*.8;k.cyl(.3,.3,.04,s*.34,d(-2)+.2,z,'#14191b',16);k.cyl(.25,.24,.035,s*.34,d(-2)+.235,z,shade(H,1.55),16);k.box(.3,.03,.035,s*.34,d(-2)+.28,z,'#14191b');k.box(.1,.05,.1,s*.62,d(-2)+.23,z,W);}
  // the sail: faired at its foot, a wide window-less face, planes, and a crowd of masts
  const oval=(w:number,f:number,a:number,z:number,n=16):Ring=>Array.from({length:n},(_,i)=>{const t=i/n*Math.PI*2,c=Math.cos(t);return[Math.sin(t)*w*(c<0?1-.35*c*c:1),z+(c>0?c*f:c*a)] as const;}),y=d(3.9)-.1;
  body(k,oval(.98,2.3,2.5,3.7),oval(.6,1.75,1.9,3.7),y,y+.42,H);const s0=oval(.6,1.75,1.9,3.7),s1=oval(.44,1.4,1.65,3.55),sail=body(k,s0,s1,y+.42,y+2.05,H);sail.forEach((f,i)=>plates(k,f,H,{w:.5,h:.42,seed:i,gap:.014,out:.014}));body(k,oval(.44,1.4,1.65,3.55),oval(.34,1.2,1.5,3.5),y+2.05,y+2.16,shade(H,1.25));
  const t=y+2.05;k.tub(.27,.2,0,t+.06,4.15,D,12);k.box(.4,.18,.03,0,t+.36,4.42,GLASSY,{rx:-.3});rungs(k,sail[4]??sail[0],.5,.02,.9,W);for(const s of[-1,1]){body(k,[[s*.5,4.25],[s*1.95,4],[s*1.95,3.62],[s*.5,3.35]],[[s*.5,4.2],[s*1.9,3.97],[s*1.9,3.65],[s*.5,3.4]],y+1.1,y+1.2,H);k.box(.04,.2,.5,s*1.95,y+1.15,3.8,H);k.box(.08,.08,.1,s*.46,y+1.75,4.2,s>0?'#3f9a5a':'#b0392c');}
  for(const [x,z,h,r,kind] of[[0,3.45,1.75,.065,1],[.16,3.05,1.35,.05,2],[-.16,3.05,1.2,.05,3],[.1,2.65,.95,.07,4],[-.12,2.6,.7,.06,2]] as const){k.cyl(r*1.6,r*1.6,.06,x,t+.1,z,W,8);k.cyl(r,r*.85,h,x,t+.1,z,'#5d686d',8);const e=t+.1+h;if(kind===1){k.cyl(r*1.5,r*1.4,.24,x,e,z,D,8);k.box(.07,.08,.03,x,e+.13,z+r*1.4,C);}else if(kind===2)k.dome(r*2,x,e,z,PALE);else if(kind===3){k.box(.34,.1,.07,x,e+.06,z,D);k.box(.3,.03,.09,x,e+.06,z,W);}else{k.cyl(r*1.5,r*1.5,.12,x,e,z,D,8);k.bar([x,e+.1,z],[x,e+.5,z],.012,D,4);}}
  fence(k,[[.34,t+.1,2.35],[.4,t+.1,3.2],[.34,t+.1,4.5],[-.34,t+.1,4.5],[-.4,t+.1,3.2],[-.34,t+.1,2.35]],.42,W,.5,.013);
  // tail: a cross of fins and a shrouded pump
  for(const [w,h] of[[2.35,.09],[.09,1.75]] as const){if(w>1)for(const s of[-1,1])body(k,[[s*.2,-10.4],[s*w,-11.35],[s*w,-12],[s*.2,-12.1]],[[s*.2,-10.5],[s*w*.98,-11.4],[s*w*.98,-11.95],[s*.2,-12]],-.4,-.31,H);else for(const s of[-1,1])k.taper(.12,1.6,.08,.75,h,0,s>0?-.4:-.4-h,-11.4,H,-.25);}for(const s of[-1,1]){k.box(.07,.9,.75,s*2.35,-.3,-11.7,H);k.box(.3,.03,.5,s*2.1,-.3,-11.75,ORANGE);}k.box(.1,.35,.5,0,1.2,-11.75,ORANGE);
  k.bar([0,-.45,-12.4],[0,-.45,-13.5],.82,H,20,.74);k.bar([0,-.45,-13.5],[0,-.45,-13.52],.66,'#0d1011',20);for(let i=0;i<9;i++){const a=i/9*Math.PI*2;k.bar([Math.cos(a)*.12,-.45+Math.sin(a)*.12,-13.5],[Math.cos(a+.3)*.62,-.45+Math.sin(a+.3)*.62,-13.54],.06,'#a5834a',4,.09);}k.dome(.16,0,-.5,-13.5,'#a5834a');
  for(const s of[-1,1])for(let i=0;i<4;i++){const z=9.4-i*3.3,x=s*(k.h.on(z,-.1)+.02);k.box(.05,.26,1.9,x,-.12,z,'#323b40');for(let j=0;j<6;j++)k.box(.07,.2,.04,x,-.12,z-.8+j*.32,D);}k.box(.05,.02,.6,0,d(11.7)+.02,11.7,L);
 },
};
const GLASSY='#22303a';
function louvreBox(k:Kit,x:number,y:number,z:number,w:number,l:number,h:number,c:string){for(const f of body(k,[[x-w/2,z-l/2],[x+w/2,z-l/2],[x+w/2,z+l/2],[x-w/2,z+l/2]],[[x-w*.42,z-l*.4],[x+w*.42,z-l*.4],[x+w*.42,z+l*.4],[x-w*.42,z+l*.4]],y,y+h,c))louvre(k,f,.1,.9,.15,.85,5,shade(c,.85));}
