/** CARTS, SLEDS, PACKS, SADDLES AND PLOUGH as blocks, of the same make as the people. Pure lists of blocks in metres of the game, +Z ahead.
 *  A cart's origin is on the ground under its bed; what an animal wears is cut in the animal's own standing frame, so that it fits every species. */
import {part,type Part} from '../buildingParts';
import type {RigPart} from '../characterRig';
import {QUADS,type QuadId} from '../animalSpecs';
import {anatomy} from '../beast/frame';

type V=[number,number,number];
const WOOD='#8a6238',DARK='#5e4128',PALE='#b48a58',ROPE='#b9a26e',HIDE='#7a4f30',IRON='#50535a';
const Q=(col:string,shape:Part['shape'],size:V,pos:V,rot?:V,sides?:number,taper?:[number,number]):RigPart=>({...part(shape,'cloth',size,pos,2,rot,sides),slot:'wood',col,...(taper?{taper}:{})});
/** A straight pole between two points. */
const pole=(col:string,a:V,b:V,t:number,sides=5):RigPart=>{const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),h=Math.hypot(d[0],d[2]);return Q(col,'cylinder',[t,l,t*.88],a,[Math.atan2(h,d[1]),Math.atan2(d[0],d[2]),0],sides);};
const rand=(n:number)=>{let h=Math.imul(n+11,2654435761)>>>0;h=Math.imul(h^h>>>15,2246822519)>>>0;return ((h^h>>>13)>>>0)/4294967296;};
export type Cargo='food'|'wood'|'stone'|'copper'|'iron';
export type Model={/** 0 what stands still, 1 what turns with the axle */joint:number;part:RigPart}[];
const put=(m:Model,joint:number,...p:RigPart[])=>{for(const q of p)m.push({joint,part:q});};
/** Axle height of a wheel: solid of three boards in the first ages, spokes from the Iron Age on. */
function wheels(m:Model,r:number,x:number,z:number,age:number){
 for(const s of [-1,1]){const X=s*x;
  if(age<2){put(m,1,Q(PALE,'cylinder',[2*r,.09,2*r],[X-.045,r,z],[0,0,-Math.PI/2],10));for(const k of [-1,1])put(m,1,Q(DARK,'box',[.13,.08,r*1.62],[X,r+k*r*.45-.04,z]),Q(DARK,'box',[.1,r*1.74,.025],[X,r*.13,z+k*r*.34]));}
  else{const n=10;for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2,l=2*r*Math.sin(Math.PI/n)*1.04;put(m,1,Q(age>5?IRON:DARK,'box',[.08,.1,l],[X,r+Math.cos(a)*(r-.05)-Math.cos(a)*.05,z+Math.sin(a)*(r-.05)-Math.sin(a)*.05],[a,0,0]));}
   for(let i=0;i<4;i++){const a=i/4*Math.PI;put(m,1,Q(WOOD,'box',[.045,r*1.84,.05],[X,r-Math.cos(a)*r*.92,z-Math.sin(a)*r*.92],[a,0,0]));}}
  put(m,1,Q(DARK,'cylinder',[.17,.2,.14],[X-.1,r,z],[0,0,-Math.PI/2],6));}
}
export type CartKind='cart'|'sled'|'ox';
export const CART={cart:{r:.42,axleZ:-.15,deck:.62,w:.86,l:1.5},ox:{r:.6,axleZ:0,deck:.86,w:1.2,l:2.3},sled:{r:0,axleZ:0,deck:.26,w:.8,l:1.7}} as const;
export function cart(kind:CartKind,age:number):Model{
 const m:Model=[],c=CART[kind],{w,l,deck:y}=c;
 for(let i=0;i<4;i++)put(m,0,Q(i%2?PALE:WOOD,'box',[w/4-.015,.06,l],[(i-1.5)*w/4,y,0]));
 for(const z of [-l*.4,l*.4])put(m,0,Q(DARK,'box',[w+.06,.08,.1],[0,y-.08,z]));
 if(kind==='sled'){for(const s of [-1,1]){put(m,0,Q(DARK,'box',[.1,.12,l*1.05],[s*w*.42,.02,-.05]),Q(DARK,'box',[.1,.12,.42],[s*w*.42,.05,l*.5+.12],[-.55,0,0]));for(const z of [-l*.32,l*.3])put(m,0,Q(WOOD,'box',[.08,.14,.1],[s*w*.42,.12,z]));put(m,0,pole(ROPE,[s*w*.42,.3,l*.5+.2],[s*.36,.92,2.0],.035,3));}return m;}
 put(m,0,Q(DARK,'cylinder',[.1,w+.34,.1],[-(w+.34)/2,c.r,c.axleZ],[0,0,-Math.PI/2],5));for(const s of [-1,1])put(m,0,Q(WOOD,'box',[.1,y-c.r-.02,.26],[s*w*.4,c.r,c.axleZ]));wheels(m,c.r,w/2+.13,c.axleZ,age);
 // sides: rails on posts, open behind
 for(const s of [-1,1]){for(const z of [-l*.45,0,l*.45])put(m,0,Q(DARK,'box',[.055,.36,.055],[s*w*.49,y,z]));put(m,0,Q(PALE,'box',[.035,.13,l],[s*w*.51,y+.1,0]),Q(WOOD,'box',[.05,.06,l*1.02],[s*w*.51,y+.31,0]));}
 put(m,0,Q(PALE,'box',[w,.24,.04],[0,y+.05,l*.48]));
 if(kind==='cart')for(const s of [-1,1])put(m,0,pole(WOOD,[s*.42,y-.03,-l*.3],[s*.43,.93,2.12],.075));
 // an ox cart: two shafts to a yoke before the withers
 else{for(const s of [-1,1])put(m,0,pole(WOOD,[s*.5,y-.05,-l*.3],[s*.47,1.16,3.72],.1));put(m,0,Q(DARK,'box',[1.16,.12,.14],[0,1.2,3.62]));}
 return m;
}
/** What lies on a bed of width w and length l; `fill` 1 to 4. */
export function cargo(kind:Cargo,fill:number,w:number,l:number,y:number,j=0):Model{
 const m:Model=[];
 if(kind==='wood'){const d=Math.min(.2,w/4.2),rows=[4,3,2,1].slice(0,fill);rows.forEach((n,r)=>{for(let i=0;i<n;i++){const x=(i-(n-1)/2)*d*1.02,L=l*(.96+.16*rand(r*7+i)),yy=y+d/2+r*d*.86;put(m,j,Q(['#6b4b2e','#7a5634','#5f4228'][(i+r)%3],'cylinder',[d*.96,L,d*.88],[x,yy,-L/2],[Math.PI/2,0,0],6),Q('#d2a96e','cylinder',[d*.78,.012,d*.78],[x,yy,L/2],[Math.PI/2,0,0],6),Q('#d2a96e','cylinder',[d*.8,.012,d*.8],[x,yy,-L/2-.012],[Math.PI/2,0,0],6));}});}
 else if(kind==='food'){const sp=[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]],n=Math.min(6,1+fill+(fill>2?1:0));for(let i=0;i<n;i++){const x=sp[i][0]*w*.24,z=sp[i][1]*l*.31,r=Math.min(w*.23,.24);if(i%3===1)put(m,j,Q('#c8a468','cylinder',[r*1.5,r*1.5,r*2],[x,y,z],undefined,8),Q('#8c6a38','cylinder',[r*2.08,.04,r*2.08],[x,y+r*1.42,z],undefined,8),Q('#dcc06a','cone',[r*1.8,r*.75,r*1.8],[x,y+r*1.45,z],undefined,8));
   else put(m,j,Q(i%2?'#cdb98f':'#bfa878','box',[r*1.9,r*1.7,r*1.75],[x,y,z],[0,.3*(rand(i)-.5),0],undefined,[.72,.7]),Q('#bfa878','box',[r*.55,r*.5,r*.55],[x,y+r*1.6,z],[0,.5,0],undefined,[1.5,1.5]),Q(ROPE,'box',[r*.62,.03,r*.62],[x,y+r*1.62,z],[0,.5,0]));}if(fill>3)put(m,j,Q('#cdb98f','box',[l*.3,.3,w*.42],[0,y+.36,0],[0,.4,0],undefined,[.7,.7]));}
 else if(kind==='stone'){const n=[2,4,5,7][fill-1];for(let i=0;i<n;i++){const top=i>=4,x=top?((i%2)-.5)*w*.3:((i%2)-.5)*w*.46,z=top?(i-5)*l*.26:((i>>1)-.5)*l*.46;put(m,j,Q(['#9b968a','#8a857a','#a7a297'][i%3],'box',[w*(.4+.06*rand(i)),.26,l*.4],[x,y+(top?.25:0),z],[0,.28*(rand(i+4)-.5),0],undefined,[.88,.86]));}}
 else{const ore=kind==='copper'?['#5f8f7a','#b06a3c']:['#8a5a44','#5b5250'];for(let k=0;k<Math.min(3,1+(fill>>1));k++){const z=(k-1)*l*.31,r=Math.min(w*.36,.3);put(m,j,Q('#b8935a','cylinder',[r*1.55,r*1.05,r*2],[0,y,z],undefined,8));for(let i=0;i<5;i++){const a=i*2.4,q=r*.5*Math.sqrt(i/4);put(m,j,Q(ore[i%2],'box',[r*.7,r*.6,r*.62],[Math.cos(a)*q,y+r*.85+(i?0:.09),z+Math.sin(a)*q],[.5*rand(i),i,.4],undefined,[.7,.7]));}}}
 return m;
}
/** Joints of what an animal wears: chest, head, neck; 3 and 4 are the reins, stretched from bit to hand. */
export const WORN={chest:0,head:1,neck:2} as const;
const topOf=(sp:QuadId,f:number)=>{const A=anatomy(QUADS[sp]),T=A.spec.T;let i=0;while(i<T.length-2&&f>T[i+1][0])i++;const t=Math.max(0,Math.min(1,(f-T[i][0])/(T[i+1][0]-T[i][0]))),k=(n:1|2|3)=>T[i][n]+(T[i+1][n]-T[i][n])*t;return {z:f*A.L,top:A.y0+k(1),low:A.y0+k(2),half:k(3)};};
/** Where a rider sits, in the animal's standing frame. */
export function seatOf(sp:QuadId){const b=topOf(sp,.06);return {y:b.top,z:b.z,half:b.half};}
/** A band round the trunk at one place. */
const band=(m:Model,sp:QuadId,f:number,col:string,w:number,over=.018)=>{
 const b=topOf(sp,f),H=(b.top-b.low)/2,y=(b.top+b.low)/2,N=8,at=(i:number):[number,number]=>{const a=(i+.5)/N*Math.PI*2,c=Math.cos(a),s=Math.sin(a),e=2/2.3;return [Math.sign(c)*Math.abs(c)**e*(b.half+over),y+Math.sign(s)*Math.abs(s)**e*(H+over)];};
 for(let i=0;i<N;i++){const p=at(i),q=at(i+1),d=[q[0]-p[0],q[1]-p[1]],l=Math.hypot(d[0],d[1]);put(m,0,Q(col,'box',[.02,l*1.04,w],[p[0],p[1],b.z],[0,0,Math.atan2(-d[0],d[1])]));}};
function bridle(m:Model,sp:QuadId,reins:boolean){
 const A=anatomy(QUADS[sp]),H=A.at[4],a=A.headAbs,S=A.spec.head,n=S.sec[Math.min(3,S.sec.length-2)],c=S.sec[1],p=(d:number,u:number,x:number):V=>[x,H[1]+Math.sin(a)*d+Math.cos(a)*u,H[2]+Math.cos(a)*d-Math.sin(a)*u];
 const e=.012,N:V[]=[p(n[0],n[1]+n[2]+e,-n[3]-e),p(n[0],n[1]+n[2]+e,n[3]+e),p(n[0],n[1]-n[2]-e,n[3]+e),p(n[0],n[1]-n[2]-e,-n[3]-e)];for(let i=0;i<4;i++)put(m,1,pole(HIDE,N[i],N[(i+1)%4],.022,3));
 for(const s of [-1,1]){const j=p(n[0],n[1],s*(n[3]+e)),k=p(c[0],c[1]+c[2]*.7,s*(c[3]+e));put(m,1,pole(HIDE,j,k,.022,3));if(reins)put(m,s>0?3:4,Q(HIDE,'box',[.02,1,.02],[0,0,0]));}
}
/** Both ends of the reins in the standing frame: the bit on the head, the rider's fist over the withers. */
export function reinsOf(sp:QuadId){const A=anatomy(QUADS[sp]),H=A.at[4],a=A.headAbs,S=A.spec.head,n=S.sec[Math.min(3,S.sec.length-2)],w=topOf(sp,.2);return [1,-1].map(s=>({bit:[s*(n[3]+.012),H[1]+Math.sin(a)*n[0]+Math.cos(a)*n[1],H[2]+Math.cos(a)*n[0]-Math.sin(a)*n[1]] as V,hand:[s*.03,w.top+.2,w.z] as V}));}
export type Gear={pack?:{kind:Cargo;fill:number}|null;ride?:'bare'|'cloth'|'saddle'|'barded'|'tower';plough?:boolean;yoke?:boolean;/** cloth of the people */cloth?:string;trim?:string;age?:number};
/** A war horse of a knight: a long cloth in the people's colours over neck and flanks, plates on head, neck and breast. */
function barding(m:Model,sp:QuadId,cloth:string,trim:string){
 const S='#a9b0b4',b=topOf(sp,.05),r=topOf(sp,-.38),c=topOf(sp,.34),A=anatomy(QUADS[sp]),x=b.half+.03,h=b.top-b.low;
 for(const [q,len] of[[r,.6],[c,.5]] as const)for(const s of[-1,1]){const w=q.half+.035;put(m,0,Q(cloth,'box',[.03,h*1.16,len],[s*w*1.06,q.top-h*1.18,q.z],[0,0,s*.07]),Q(trim,'box',[.036,.06,len*1.01],[s*w*1.15,q.top-h*1.19,q.z],[0,0,s*.07]));for(let i=0;i<3;i++)put(m,0,Q(cloth,'box',[.028,.13,len*.24],[s*w*1.16,q.top-h*1.29,q.z+(i-1)*len*.34],[0,0,s*.07]));}
 put(m,0,Q(cloth,'box',[r.half*2.1,.035,.66],[0,r.top-.01,r.z]),Q(cloth,'box',[r.half*1.9,h*.95,.035],[0,r.top-h,r.z-.33],[.1,0,0]),Q(S,'box',[c.half*1.8,h*.52,.06],[0,c.top-h*.72,c.z+.3],[-.16,0,0],undefined,[.86,1]),Q(trim,'box',[c.half*.5,.12,.03],[0,c.top-h*.4,c.z+.35]));void x;
 const N=A.at[4],a=A.headAbs,n=A.spec.head.sec[1];put(m,4,Q(S,'box',[n[3]*2.05,.05,Math.max(.3,n[0]*2.6)],[0,n[1]+n[2]*.9,n[0]*1.05],[0,0,0],undefined,[.6,1]),Q(trim,'cone',[.05,.2,.05],[0,n[1]+n[2]+.06,n[0]*.4],undefined,5));void N;void a;
}
/** What a war elephant carries: a long cloth with a border, broad girths, and a timber tower with shields hung on it, spears and a sheaf of arrows ready; bronze on the brow. */
function warTower(m:Model,sp:QuadId,cloth:string,trim:string){
 const b=topOf(sp,-.08),W=b.half,y=b.top,z=b.z,q=(c:string,s:[number,number,number],p:[number,number,number],r?:[number,number,number])=>put(m,0,Q(c,'box',s,p,r));
 for(const s of[-1,1]){q(cloth,[.05,1.3,1.9],[s*(W+.06),y-1.25,z]);q(trim,[.06,.1,1.92],[s*(W+.065),y-1.27,z]);for(let i=0;i<5;i++)q(trim,[.07,.16,.08],[s*(W+.065),y-1.42,z-.8+i*.4]);q(trim,[.07,.36,.36],[s*(W+.07),y-.75,z],[.78,0,0]);}q(cloth,[W*2.1,.06,1.9],[0,y+.02,z]);for(const o of[-.55,.55])band(m,sp,-.08+o/3.2,DARK,.12,.09);
 const h=.95,w=1.35,l=1.5;q('#7a5534',[w,.12,l],[0,y+.14,z]);for(const a of[-1,1])for(const c of[-1,1])q('#5d4028',[.12,h+.35,.12],[a*w/2,y+.2+h/2,z+c*l/2]);
 for(const a of[-1,1]){for(let i=0;i<4;i++){q(i%2?'#8a6238':'#7a5534',[.06,h*.24-.02,l],[a*w/2,y+.26+i*h*.24,z]);q(i%2?'#7a5534':'#8a6238',[w,h*.24-.02,.06],[0,y+.26+i*h*.24,z+a*l/2]);}for(const o of[-.38,.38]){put(m,0,Q(trim,'cylinder',[.56,.06,.56],[a*(w/2+.06),y+.62,z+o],[0,0,Math.PI/2],10),Q(cloth,'cylinder',[.4,.07,.4],[a*(w/2+.065),y+.62,z+o],[0,0,Math.PI/2],10),Q('#b98f3c','cylinder',[.14,.12,.14],[a*(w/2+.07),y+.62,z+o],[0,0,Math.PI/2],8));}
  q('#5d4028',[.1,.1,l+.1],[a*w/2,y+.2+h,z]);q('#5d4028',[w+.1,.1,.1],[0,y+.2+h,z+a*l/2]);}
 for(let i=0;i<3;i++){q('#a8845a',[.035,1.9,.035],[w*.36-i*.09,y+1.1,z-l*.4],[.12,0,.05*i]);q('#b9bfc2',[.07,.2,.03],[w*.36-i*.09-.05*i*.95,y+2.12,z-l*.4+.11]);}q('#8a5a38',[.2,.5,.2],[-w*.36,y+.6,z-l*.36]);q('#e9e2d0',[.18,.1,.18],[-w*.36,y+.9,z-l*.36]);
 // the head: wide ears, tusks shod with bronze, a plate on the brow (in the frame of the head: d along it to the mouth, u up from it, x to the side)
 const A=anatomy(QUADS[sp]),H=A.at[4],e=A.headAbs,P=(d:number,u:number,x:number):V=>[x,H[1]+Math.sin(e)*d+Math.cos(e)*u,H[2]+Math.cos(e)*d-Math.sin(e)*u],hq=(c:string,sz:[number,number,number],at:V,r:[number,number,number])=>put(m,1,Q(c,'box',sz,at,r));
 for(const s of[-1,1]){const x=s*.42;hq('#a19c95',[.7,.62,.06],P(.1,-.02,x+s*.32),[0,s*.62,s*-.12]);hq('#aaa59d',[.6,.5,.06],P(.42,-.24,x+s*.27),[0,s*.62,s*.18]);hq('#8f7f78',[.44,.5,.02],P(.2,-.1,x+s*.3),[0,s*.62,0]);
  let from=P(.72,-.02,s*.2);const pts=[P(.98,.12,s*.3),P(1.12,.42,s*.36),P(1.08,.78,s*.33)];pts.forEach((to,i)=>{put(m,1,pole(i>1?'#b98f3c':'#ece4cc',from,to,.12-.028*i,6));from=to;});}
 hq(trim,[.34,.05,.5],P(.3,.27,0),[-e,0,0]);hq('#b98f3c',[.2,.08,.2],P(.3,.3,0),[-e,.78,0]);
 q('#5d4028',[.05,2,.05],[-w*.45,y+1.4,z+l*.4]);q(cloth,[.03,.5,.75],[-w*.45,y+2.1,z+l*.4-.4]);q(trim,[.035,.1,.75],[-w*.45,y+1.88,z+l*.4-.4]);
}
/** Where one stands in the tower. */
export function towerOf(sp:QuadId){const b=topOf(sp,-.08);return{y:b.top+.2,z:b.z};}
export function worn(sp:QuadId,g:Gear):Model{
 const m:Model=[],cloth=g.cloth??'#8a4a34',trim=g.trim??'#d9c489';
 if(g.ride){bridle(m,sp,true);
  if(g.ride!=='bare'){const b=topOf(sp,.05),x=b.half+.016,h=(b.top-b.low)*.5;put(m,0,Q(cloth,'box',[x*1.34,.03,.56],[0,b.top-.012,b.z]));for(const s of [-1,1])put(m,0,Q(cloth,'box',[.026,h*.45,.56],[s*x*.98,b.top-h*.36,b.z],[0,0,s*.72]),Q(cloth,'box',[.026,h*.75,.56],[s*x*1.02,b.top-h*1.05,b.z]),Q(trim,'box',[.03,.035,.565],[s*x*1.03,b.top-h*1.05,b.z]));band(m,sp,.12,HIDE,.06,.034);
   if(g.ride==='tower')warTower(m,sp,cloth,trim);
   if(g.ride==='barded')barding(m,sp,cloth,trim);
   if(g.ride==='saddle'||g.ride==='barded')put(m,0,Q(HIDE,'box',[.3,.06,.44],[0,b.top+.015,b.z],undefined,undefined,[.8,.95]),Q(DARK,'box',[.24,.13,.06],[0,b.top+.03,b.z+.21],[.2,0,0],undefined,[.6,1]),Q(DARK,'box',[.32,.15,.06],[0,b.top+.03,b.z-.22],[-.25,0,0],undefined,[.7,1]));}}
 if(g.pack!==undefined){const b=topOf(sp,-.02),k=anatomy(QUADS[sp]).spec.real.shoulder/1.2,W=b.half;put(m,0,Q(cloth,'box',[W*1.9,.035,.62*k],[0,b.top-.02,b.z]));band(m,sp,.1,HIDE,.05,.02);
  for(const s of [-1,1])for(const z of [-.2,.2])put(m,0,pole(WOOD,[s*(W+.05),b.top-.16*k,b.z+z*k],[-s*.09,b.top+.2*k,b.z+z*k],.045*k,4));
  if(g.pack){const c=g.pack,L=.62*k,w=.3*k;for(const s of [-1,1]){const list=c.kind==='wood'?cargo('wood',Math.min(2,c.fill),.36*k,L*1.7,0):c.kind==='food'?[{joint:0,part:Q('#cdb98f','box',[w,.5*k,L*.92],[0,-.02,0],undefined,undefined,[.72,.8])},{joint:0,part:Q(ROPE,'box',[w*1.02,.03,L*.93],[0,.2*k,0],undefined,undefined,[.98,.98])},{joint:0,part:Q('#bfa878','box',[w*.5,.1,L*.3],[0,.46*k,0],undefined,undefined,[1.3,1.3])}] as Model:[{joint:0,part:Q('#b8935a','box',[w*.95,.36*k,L*.8],[0,0,0],undefined,undefined,[1.18,1.1])} as Model[number],...cargo(c.kind,1,w*1.05,L*.8,.31*k)];
     for(const q of list)put(m,0,{...q.part,pos:[q.part.pos[0]+s*(W+w*.55+.03),q.part.pos[1]+b.top-.44*k,q.part.pos[2]+b.z]});}
   if(c.fill>2)put(m,0,Q('#a9825a','box',[.4*k,.2*k,.55*k],[0,b.top+.1*k,b.z],undefined,undefined,[.82,.86]),Q(ROPE,'box',[.41*k,.21*k,.03],[0,b.top+.1*k,b.z+.13*k],undefined,undefined,[.82,1]),Q(ROPE,'box',[.41*k,.21*k,.03],[0,b.top+.1*k,b.z-.13*k],undefined,undefined,[.82,1]));}}
 if(g.yoke||g.plough){const b=topOf(sp,.36);put(m,0,Q(DARK,'box',[b.half*2.7,.1,.13],[0,b.top-.045,b.z+.08]),pole(ROPE,[-b.half*.9,b.top-.01,b.z+.1],[-b.half*.35,b.low+.02,b.z+.2],.04,4),pole(ROPE,[b.half*.9,b.top-.01,b.z+.1],[b.half*.35,b.low+.02,b.z+.2],.04,4));}
 return m;
}
/** The wooden ard behind its animal; origin on the ground under the animal. */
export function ard(back:number,withers:number,front:number):Model{
 const m:Model=[],z=-back-1.05;for(const s of [-1,1])put(m,0,pole(ROPE,[s*.36,withers,front],[s*.12,.42,-back-.2],.03,3));
 put(m,0,pole(WOOD,[0,.44,-back-.12],[0,.2,z],.1),Q(DARK,'box',[.13,.5,.12],[0,-.04,z-.02],[-.5,0,0]),Q(age0,'box',[.14,.05,.42],[0,-.03,z+.12],[.12,0,0],undefined,[.3,1]),pole(WOOD,[0,.12,z],[0,1.02,z-.62],.075),Q(WOOD,'box',[.5,.06,.07],[0,.98,z-.62]));return m;
}
const age0='#6b5a48';
