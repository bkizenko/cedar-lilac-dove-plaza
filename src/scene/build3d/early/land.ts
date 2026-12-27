/** Work and places on the land: landing stage, quarry, wood camp, snare, hen house, cairn, grove, frontier post. */
import {wob,type Build,type V3} from '../shell';
import {rect,wall} from '../walls';
import {gable} from '../roofs';
import {banner,basket,bench,hangRack,hearthRing,jar,put,stones,woodpile} from '../props';
import {cover,type RoofKind} from './plans';
import {MAKE,shelter} from './shelters';
import type {WorkCtx} from './works';

const eraOf=(c:WorkCtx)=>Math.min(3,Math.max(0,c.S.era)),kit=(c:WorkCtx)=>{const k=MAKE[c.civ][eraOf(c)];return k.kind==='cone'?{...k,kind:'gable' as const}:k;},flip=(b:Build)=>b.pick('flip',[-1,1]);
const TURN:Record<string,number>={'+z':0,'+x':Math.PI/2,'-z':Math.PI,'-x':-Math.PI/2};
/** Small boat: a hollowed log, a bundle boat with upturned ends, or a planked one. Lies along Z. */
function boat(b:Build,x:number,z:number,len:number,yaw:number,kind:'log'|'reed'|'plank'|'hide',y=0){put(b,x,y,z,yaw,m=>{
 const s=m(kind==='reed'?'b.reed':kind==='hide'?'b.hide':kind==='log'?'b.logs':'b.plank'),N=b.n(6,4,2),hw=len*(kind==='log'?.13:.17),rise=kind==='reed'?.6:kind==='plank'?.3:.12,at=(t:number,u:number):V3=>{const e=1-Math.pow(Math.abs(t),kind==='log'?6:2.4);return [u*hw*Math.max(.06,e),(u===0?.02:.4)+rise*t*t*t*t,t*len/2];};
 for(let i=0;i<N;i++){const a=-1+2*i/N,c=-1+2*(i+1)/N;for(const k of [-1,1]){s.quad(at(a,0),at(c,0),at(c,k),at(a,k),[k,-.5,0],[.8,.8,1.05,1.05]);s.quad(at(a,0),at(c,0),at(c,k*.92),at(a,k*.92),[-k,.6,0],.62);}}
 if(b.near)for(const t of [-.35,.3])m('b.timber').box(0,.3,t*len/2,hw*1.8,.05,.16);if(b.near)m('b.timber').log([hw*.3,.42,-len*.3],[hw*.5,.46,len*.34],.025,.025,4);});}
function dock(c:WorkCtx){const {b,S}=c,yaw=TURN[c.waterSide??'+z']??0,side=c.waterSide?.[1]==='x',w=side?S.d:S.w,d=side?S.w:S.d,e=eraOf(c),f=flip(b),Y=.62,x0=-f*w*.06,half=.8,z0=-d*.16,z1=d/2-.12,L=z1-z0,k=kit(c);b.entry={x:side?0:x0,z:side?0:-d*.3,width:1.4};
 b.frame(0,0,yaw,()=>{
  const head=e>=1?1.5:half;
  b.step(.05,()=>{const n=b.n(4,3,1);for(let i=0;i<n;i++)for(const s of [-1,1]){const z=n<2?z1-.4:z0+.25+(L-.5)*i/(n-1),last=i===n-1,X=x0+s*(last?head:half)*.92;b.m('b.timber').log([X,0,z],[X+s*.02,Y+(last?.65:b.near&&i%2?.4:.02),z],.13,.11,b.n(6,4,4),{cap:b.small,capTone:1.3});}});
  b.step(.35,()=>{const n=b.near?11:1;for(let i=0;i<n;i++){const z=z0+L*(i+.5)/n,h=e>=1&&z>z1-1.35?head:half;b.m('b.plank').box(x0+(b.near?.05*wob(i,1,2):0),Y,z,h*2,.1,L/n-(b.near?.04:0),{tone:.88+.24*((i*5)%7)/6,bottom:b.small});}if(!b.near&&e>=1)b.m('b.plank').box(x0,Y+.01,z1-.65,head*2,.1,1.3,{bottom:b.small});
   if(b.near)for(const s of [-1,1])b.m('b.timber').log([x0+s*half*.8,Y-.08,z0],[x0+s*half*.8,Y-.08,z1],.08,.08,4,{cap:false});
   if(b.small)b.m('b.stone').box(x0,0,z0-.35,half*2.1,Y*.7,.8,{taper:.9});});
  b.step(.8,()=>{boat(b,x0+f*(head+.55),z0+L*.55,Math.min(3.1,L*.92),.06*f,c.civ==='tigrane'||c.civ==='nilemark'||c.civ==='quillan'?'reed':c.civ==='steppan'?'hide':e>=2?'plank':'log',.05);
   if(b.near)b.m('b.pale').log([x0+f*head*.9,Y+.4,z1-.3],[x0+f*(head+.5),.5,z1-.7],.018,.018,3,{cap:false});});
  if(e>=1)b.step(.4,()=>shelter(b,k,{x:-f*(w/2-1.35),z:-d/2+1.15,w:2.4,d:1.9,h:1.95,walls:['back']}));
  if(b.small)b.step(.9,()=>{hangRack(b,[f*w*.27,-d*.3],1.7,1.5,'fish',1,2);if(e>=1){basket(b,[-f*w*.3,-d*.02],.24,.26,'b.pale');jar(b,[-f*w*.42,-d*.05],.17,.45);}
   if(b.small)b.m('b.pale').lathe(x0-f*(w*.27),0,z0+.25,[[.42,0],[.3,.14],[0,.24]],b.n(7,5),{smooth:false,squash:.7}); // net in a heap
   if(e===3){const X=x0-f*head*.7,Z=z1-.6;b.m('b.timber').log([X,Y,Z],[X,Y+2.3,Z],.11,.09,b.n(6,4));b.m('b.timber').log([X-f*.3,Y+1.95,Z],[X+f*1.5,Y+2.5,Z],.08,.06,b.n(5,4));if(b.small){b.m('b.pale').log([X+f*1.45,Y+2.45,Z],[X+f*1.45,Y+.75,Z],.02,.02,3,{cap:false});b.m('b.plank').box(X+f*1.45,Y+.35,Z,.42,.4,.42,{bottom:true});}}});
 });}
const rock=(b:Build,x:number,z:number,w:number,h:number,d:number,o:{yaw?:number;tone?:number;mat?:string;taper?:number;y?:number}={})=>b.m(o.mat??'b.stone').box(x,o.y??0,z,w,h,d,{yaw:o.yaw,tone:o.tone,taper:o.taper??.9});
function quarry(c:WorkCtx){const {b,S}=c,e=eraOf(c),f=flip(b),{w,d}=S;b.entry={x:0,z:d/2,width:2};
 // the living rock at the back, taken down in steps with square corners where blocks have come out
 b.step(0,()=>{const cols=b.n(5,3,1),H=[2.5,1.55,.7];for(let j=0;j<3;j++)for(let i=0;i<cols;i++){const x=-w/2+.2+(w-.4)*(i+.5)/cols,gone=b.small&&(i*2+j*3+(f>0?1:0))%5===0,h=H[j]*(gone?.62:1)+.12*wob(i,j,3);rock(b,x,-d/2+.65+j*.95,(w-.4)/cols*1.01,h,1.25-j*.1,{tone:.86+.24*((i*3+j*2)%5)/4,taper:j?.97:.9});
   if(b.near&&!gone)for(let k=0;k<3;k++)b.m('recess').quad([x-.3+k*.25,h*.74,-d/2+1.29+j*.92],[x-.25+k*.25,h*.74,-d/2+1.29+j*.92],[x-.25+k*.25,h*.86,-d/2+1.28+j*.92],[x-.3+k*.25,h*.86,-d/2+1.28+j*.9],[0,0,1]);}});
 b.step(.5,()=>{const m=e>=1?'b.block':'b.stone',z=d*.24;for(let i=0;i<b.n(5,3,1);i++)rock(b,f*(w*.36-(i%3)*.95),z+(i%2)*.12,.8,.46,.52,{y:i>2?.46:0,mat:m,yaw:.12*wob(i,2,2),taper:.98,tone:.94+.12*(i%2)});
  if(b.near)for(let i=0;i<8;i++)b.m('b.stone').lathe(-w*.4+w*.8*((i*37)%11)/11,0,d*(.12+.05*wob(i,1,1)),[[.2,0],[.16,.14],[0,.2]],5,{smooth:false,tone:.85+.05*(i%5)});
  // sledge with a block, on rollers
  if(b.small){const x=-f*w*.2,q=d*.3;for(const s of [-1,1])b.m('b.timber').log([x-.9,.16,q+s*.32],[x+1,.22,q+s*.32],.08,.07,b.n(5,4));rock(b,x,q,.95,.55,.6,{y:.24,mat:m,taper:1});if(b.near)for(let i=0;i<3;i++)b.m('b.timber').log([x-.7+i*.7,.07,q-.55],[x-.7+i*.7,.07,q+.55],.07,.07,5);}});
 b.step(.75,()=>{const x=f*w*.12,z=d*.02;for(const [a,q] of [[-.8,.35],[.8,.35],[0,-.75]])b.m('b.timber').log([x+a,.2,z+q],[x,3.3,z],.08,.065,b.n(6,4,3),{cap:b.near});if(b.far)return;b.m('b.pale').log([x,3.15,z],[x,1.55,z],.025,.025,3,{cap:false});rock(b,x,z,.7,.42,.5,{y:1.12,mat:e>=1?'b.block':'b.stone',taper:1});});
 if(e>=1&&b.small)b.step(.6,()=>shelter(b,kit(c),{x:-f*(w/2-1.05),z:d/2-1.15,w:1.9,d:1.5,h:1.9,walls:[]}));}
function lumber(c:WorkCtx){const {b,S,lit}=c,e=eraOf(c),f=flip(b),{w,d}=S;b.entry={x:0,z:d/2,width:1.6};
 shelter(b,kit(c),{x:-f*w*.16,z:-d*.24,w:w*.6,d:d*.42,h:2.2,walls:e?['back']:[]});
 b.step(.4,()=>{const n=b.near?[4,3,2]:b.far?[2,1]:[3,2],r=b.near?.2:b.far?.38:.27,x=f*w*.33;n.forEach((m,j)=>{for(let i=0;i<m;i++)b.m('b.logs').log([x+(i-(m-1)/2)*r*2,r+j*r*1.75,-d*.42],[x+(i-(m-1)/2)*r*2,r+j*r*1.75,d*.2],r,r*.92,b.n(7,5,4),{capTone:1.7,tone:.9+.05*((i+j)%4)});});if(b.near)for(const z of [-d*.3,d*.08])for(const s of [-1,1])b.m('b.timber').log([x+s*.86,0,z],[x+s*.9,1,z],.05,.045,4);});
 b.step(.85,()=>{const x=-f*w*.2,z=d*.22;if(b.small){for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([x+s*.62-q*.3,0,z],[x+s*.62+q*.22,.95,z],.05,.045,4);b.m('b.logs').log([x-1.25,.82,z],[x+1.2,.82,z],.17,.15,b.n(7,5),{capTone:1.7});}
  b.m('b.logs').lathe(f*w*.05,0,d*.34,[[.32,0],[.28,.5],[0,.52]],b.n(8,5,4),{smooth:false,grain:true});if(b.near){b.m('b.timber').log([f*w*.05+.05,.52,d*.34],[f*w*.05+.45,1.15,d*.34],.03,.025,4);b.m(e>=2?'b.metal':'b.stone').box(f*w*.05-.02,.5,d*.34,.24,.13,.07);}
  if(b.near)for(let i=0;i<8;i++){const a=i*2.4,r=.45+.07*i;b.m('b.straw').box(f*w*.05+Math.cos(a)*r,0,d*.34+Math.sin(a)*r*.5,.16,.04,.08,{yaw:a});}
  if(e>=1&&b.small)for(let i=0;i<b.n(5,2);i++)b.m('b.plank').box(-f*w*.34,.05+i*(b.near?.1:.24),-d*.2,.62,b.near?.08:.2,1.8,{yaw:.03*wob(i,1,1),tone:.95+.08*(i%2)});woodpile(b,[-f*w*.4,d*.34],1.1,.6,2);void lit;});}
function snare(c:WorkCtx){const {b,S}=c,f=flip(b),{w,d}=S;b.entry={x:0,z:d/2,width:1};
 b.step(.1,()=>{const n=b.n(6,4,2);for(const s of [-1,1])for(let i=0;i<n;i++){const t=(i+.5)/n;b.m('b.brush').lathe(s*(.32+t*w*.34),0,d*.36-t*d*.62+(t>.5?.2:0),[[.24,0],[.28,.22],[0,.62+.12*wob(i,s,2)]],b.n(5,4),{smooth:false,tone:.85+.25*((i*3)%4)/3});}});
 b.step(.6,()=>{let p:V3=[f*w*.3,0,-d*.3];const N=b.n(6,3,2);for(let i=1;i<=N;i++){const t=i/N,q:V3=[f*w*.3*(1-t*t),1.75*Math.sin(t*2.1),-d*.3+t*d*.42];b.m('b.timber').log(p,q,.055*(1.1-t*.6),.055*(1.1-t*.6)-.004,b.n(5,3),{cap:false});p=q;}if(b.small){b.m('b.pale').log(p,[0,.62,d*.12],.014,.014,3,{cap:false});const M=b.n(8,5);for(let i=0;i<M;i++){const a=i/M*6.283,q=(i+1)/M*6.283;b.m('b.pale').log([Math.cos(a)*.2,.38+Math.sin(a)*.24,d*.12],[Math.cos(q)*.2,.38+Math.sin(q)*.24,d*.12],.016,.016,3,{cap:false});}for(const s of [-1,1])b.m('b.timber').log([s*.27,0,d*.12],[s*.25,.62,d*.12],.03,.02,4);}});
 b.step(.9,()=>{if(b.near)basket(b,[-f*w*.3,-d*.3],.2,.24,'b.straw');});}
/** A pit under brushwood, its stakes just showing at the lip. */
function stakePit(c:WorkCtx){const {b,S}=c,{w,d}=S;b.entry={x:0,z:d/2,width:1};
 b.step(0,()=>{b.m('recess').quad([-w*.36,.03,d*.36],[w*.36,.03,d*.36],[w*.36,.03,-d*.36],[-w*.36,.03,-d*.36],[0,1,0]);const n=b.n(10,7,5);for(let i=0;i<n;i++){const a=i/n*6.283;b.m('b.daub').lathe(Math.cos(a)*w*.44,0,Math.sin(a)*d*.44,[[.24,0],[.15,.09],[0,.13]],b.n(5,4),{smooth:false,tone:.8+.2*wob(i,1,3)});}});
 b.step(.4,()=>{const n=b.n(7,5,3);for(let i=0;i<n;i++){const a=i*2.4,r=.14+.09*i,x=Math.cos(a)*r*w*.45,z=Math.sin(a)*r*d*.45;b.m('b.pale').log([x,0,z],[x*1.15,.34+.1*wob(i,2,1),z*1.15],.04,.006,4,{cap:false});}});
 b.step(.8,()=>{const n=b.n(9,5,2);for(let i=0;i<n;i++){const t=(i+.5)/n-.5;b.m('b.brush').log([-w*.4,.07+.03*(i%2),t*d*.72],[w*.4,.08+.03*((i+1)%2),t*d*.72+.18*wob(i,1,2)],.025,.018,3,{cap:false});}if(b.small)for(let i=0;i<b.n(8,4);i++){const a=i*2.1,r=.2+.08*i;b.m('b.leaf').box(Math.cos(a)*r*w*.4,.1,Math.sin(a)*r*d*.4,.3,.03,.18,{yaw:a});}});}
/** Rows of low mounds with a stone at the head, and one tall marker of the people. */
function graves(c:WorkCtx){const {b,S}=c,e=eraOf(c),{w,d}=S,cols=4;b.entry={x:0,z:d/2,width:1.2};
 for(let r=0;r<2;r++)for(let i=0;i<cols;i++){const x=-w/2+.95+i*(w-1.9)/(cols-1),z=-d*.2+r*d*.42,k=r*cols+i;b.step(.05+k*.08,()=>{b.m('b.turf').box(x,0,z,.92,.2,1.5,{taper:.86,tone:.84+.2*wob(k,1,2)});b.m('b.turf').box(x,.2,z,.72,.16,1.26,{taper:.6,tone:.95+.15*wob(k,1,2)});
  if(e>=2)b.m('b.block').box(x,0,z-.72,.5,.78+.14*wob(k,2,1),.14,{taper:.86,yaw:.06*wob(k,3,1)});else rock(b,x,z-.68,.42,.3,.62+.2*wob(k,2,1),{taper:.7});
  if(b.near&&k%3===0)jar(b,[x+.36,0,z+.1],.09,.16);});}
 b.step(.85,()=>{if(e>=2){b.m('b.block').box(0,0,-d*.44,.9,.3,.6);b.m('b.block').box(0,.3,-d*.44,.46,1.7,.3,{taper:.82});}else{b.m('b.timber').log([0,0,-d*.44],[0,2.3,-d*.44],.12,.09,b.n(6,4,3));if(b.small)for(const y of [1.2,1.7])b.m('b.paint').box(0,y,-d*.44,.3,.12,.3);}});}
function henhouse(c:WorkCtx){const {b,S}=c,f=flip(b),{w,d}=S,k=kit(c),hw=w*.56,hd=d*.44,y=.5,z=-d*.22,x=-f*w*.12,h=.95,mat=k.wall==='daub'||k.wall==='mudbrick'||k.wall==='lime'||k.wall==='brick'||k.wall==='block'?'b.daub':'b.weave',rk=cover(k.kind==='flat'?'reed':k.roof as RoofKind,b);b.entry={x:f*w*.2,z:d/2,width:.9};b.ground.raised=true;
 b.step(0,()=>{for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([x+s*hw*.44,0,z+q*hd*.42],[x+s*hw*.44,y,z+q*hd*.42],.06,.055,b.n(5,4),{cap:false});});
 b.step(.3,()=>{const l=rect(hw,hd,x,z);wall(b,l,{mat,y0:y,h,under:0});if(b.small){b.m('b.plank').box(x,y-.07,z,hw+.14,.08,hd+.14,{bottom:true});const X=x+f*.18,Z=z+hd/2+.012;b.m('recess').quad([X-.17,y+.05,Z],[X+.17,y+.05,Z],[X+.15,y+.5,Z],[X-.15,y+.5,Z],[0,0,1]);}});
 b.step(.7,()=>{const g=gable(b,{...rk,axis:'x',len:hw,span:hd,y:y+h-.02,rise:hd*.42,eave:.18,verge:.12,cx:x,cz:z,ridge:rk.ridge,seed:3});for(const s of [-1,1])b.m(mat).tri([x+s*(hw/2-.02),y+h-.04,z-hd/2],[x+s*(hw/2-.02),y+h-.04,z+hd/2],[x+s*(hw/2-.02),y+h+hd*.36,z],[s,0,0],[s,0,0],[s,0,0],[0,0],[hd,0],[hd/2,.4]);void g;});
 b.step(.85,()=>{if(b.small){const X=x+f*.18;b.m('b.plank').quad([X-.13,.02,z+hd/2+.95],[X+.13,.02,z+hd/2+.95],[X+.13,y,z+hd/2+.03],[X-.13,y,z+hd/2+.03],[0,1,1]);if(b.near)for(let i=1;i<5;i++)b.m('b.timber').box(X,.02+i*.1,z+hd/2+.95-i*.19,.26,.03,.04);}
  // low hurdle round the run
  const X0=-w/2+.1,X1=w/2-.1,Z0=-d/2+.1,Z1=d/2-.1,run:[number,number,number,number][]=[[X0,Z1,f*w*.2-.45,Z1],[f*w*.2+.45,Z1,X1,Z1],[X1,Z1,X1,Z0],[X0,Z0,X0,Z1]];for(const [a,q,e,g] of run){const L=Math.hypot(e-a,g-q);if(L<.2)continue;const o:V3=Math.abs(e-a)>.1?[0,0,1]:[1,0,0],T:number=.62;for(const s of [-1,1])b.m('b.weave').quad([a,.04,q],[e,.04,g],[e,T,g],[a,T,q],[o[0]*s,0,o[2]*s],s>0?1:.8);if(b.near){const n=Math.max(2,Math.round(L/.6));for(let i=0;i<=n;i++)b.m('b.timber').log([a+(e-a)*i/n,0,q+(g-q)*i/n],[a+(e-a)*i/n,T+.16,q+(g-q)*i/n],.03,.022,4);}}
  if(b.near){basket(b,[x-f*hw*.2,z+hd/2+.35],.17,.16,'b.straw');b.m('b.timber').box(w*.24*f,0,d*.12,.7,.14,.24);}});}
function cairn(c:WorkCtx){const {b,S}=c,e=eraOf(c),R=Math.min(S.w,S.d)/2-.12;b.entry={x:0,z:R,width:.9};b.ground.round=true;
 const cut=e>=2;b.step(0,()=>{const n=b.n(13,9,6);
  if(!cut){b.m('b.stone').lathe(0,0,0,[[R*.98,0],[R*.9,.55],[R*.72,1.15],[R*.42,1.7],[0,1.95]],n,{smooth:false,tone:.96});b.m('b.turf').lathe(0,1.02,0,[[R*.78,0],[R*.46,.7],[0,.98]],n,{smooth:false});}
  else for(let i=0;i<3;i++)b.m(i?'b.block':'b.stone').box(0,i*.42,0,R*2*(1-i*.24),.42,R*2*(1-i*.24),{taper:.96});});
 if(!cut){b.step(.3,()=>{const n=b.n(16,8,0);for(let i=0;i<n;i++){const a=(i+.5)/n*6.283;if(Math.sin(a)>.93)continue;b.m('b.stone').box(Math.cos(a)*(R-.16),0,Math.sin(a)*(R-.16),R*6.283/n*.82,.5+.3*wob(i,1,4),.3,{yaw:-a+Math.PI/2,taper:.8,tone:.84+.3*((i*5)%7)/6});}
   for(const s of [-1,1])b.m('b.stone').box(s*.5,0,R-.34,.36,1.15,.5,{taper:.86});b.m('b.stone').box(0,1.12,R-.36,1.6,.34,.62,{taper:.92,bottom:true,tone:1.1});b.m('recess').quad([-.34,0,R-.3],[.34,0,R-.3],[.34,1.12,R-.3],[-.34,1.12,R-.3],[0,0,1]);});
  b.step(.75,()=>{b.m('b.stone').box(.04,1.8,0,.58,1.7,.36,{taper:.68,yaw:b.one('t',-.4,.4),tone:1.06});if(b.near)for(let i=0;i<4;i++)b.m('b.stone').lathe(-.6+i*.4,1.6-.1*(i%2),.55,[[.2,0],[.17,.16],[0,.24]],5,{smooth:false});});}
 else b.step(.5,()=>{b.m('b.block').box(0,1.26,0,.95,.5,.95,{taper:.92});b.m('b.block').box(0,1.76,0,.62,2.3,.42,{taper:.84});if(b.small){b.m('b.paint').box(0,3.3,0,.6,.13,.41,{});b.m('b.block').box(0,4.02,0,.72,.18,.52,{bottom:true});if(b.near)for(let i=0;i<4;i++)b.m('recess').quad([-.17,2.15+i*.24,.212],[.17-.06*(i%2),2.15+i*.24,.212],[.17-.06*(i%2),2.2+i*.24,.21],[-.17,2.2+i*.24,.21],[0,0,1]);jar(b,[-.75,.95,0,.84],.13,.32);}});
 if(b.small)b.step(.9,()=>{for(let i=0;i<b.n(3,1);i++){const a=.9+i*1.9,x=Math.cos(a)*(R-.1),z=Math.sin(a)*(R-.1);b.m('b.timber').log([x*.97,0,z*.97],[x*.97,1.5,z*.97],.035,.03,4);b.m(i%2?'b.cloth':'b.cloth2').box(x*.97+.1,.95,z*.97,.22,.5,.03);}});}
function grove(c:WorkCtx){const {b,S,lit}=c,half=Math.min(S.w,S.d)/2,g=c.people.ground,n=6,ring=half-.95;b.entry={x:0,z:half-.2,width:1.6};
 for(let i=0;i<n;i++){const a=Math.PI/2+(i+.5)/n*6.283+.12*wob(i,1,5),x=Math.cos(a)*ring,z=Math.sin(a)*ring,H=2.6+.7*b.one('h'+i),r=.78+.14*b.one('r'+i),t=.9+.2*((i*3)%5)/4;if(Math.sin(a)>.8)continue;b.step(i*.09,()=>{
  b.m('b.logs').log([x,0,z],[x+.08*wob(i,3,1),H*.62,z],.17,.11,b.n(6,4,3),{cap:false});
  if(g==='cold'){for(let k=0;k<b.n(3,2,1);k++)b.m('b.leaf').lathe(x,H*(.26+k*.27),z,[[r*(1.02-k*.25),0],[0,H*(b.far?1:.52)]],b.n(6,5,4),{smooth:false,tone:t+.06*k});}
  else if(g==='arid'){b.m('b.leaf').lathe(x,H*.5,z,[[r*.5,0],[r*.98,.34],[r*.7,.8],[0,1.02]],b.n(7,5,4),{smooth:false,tone:t});if(b.near)b.m('b.leaf').lathe(x+.4,H*.42,z+.2,[[.22,0],[.42,.2],[0,.55]],6,{smooth:false,tone:t*.9});}
  else {b.m('b.leaf').lathe(x,H*.42,z,[[r*.55,0],[r*1.05,.55],[r*.82,1.15],[0,1.6]],b.n(7,5,4),{smooth:false,tone:t});if(b.near)b.m('b.leaf').lathe(x-.35,H*.38,z+.25,[[.24,0],[.46,.3],[0,.75]],6,{smooth:false,tone:t*.88});}
  if(b.near&&i%2){b.m('b.pale').log([x*.72,H*.62,z*.72],[x*.72,1.2,z*.72],.012,.012,3,{cap:false});b.m(i%4===1?'b.paint':'b.cloth').box(x*.72,.95,z*.72,.16,.34,.03);}});}
 b.step(.7,()=>{b.m('b.stone').box(0,0,0,.95,.5,.6,{taper:.92});b.m('b.stone').box(0,.5,0,1.2,.16,.8,{tone:1.1,bottom:b.small});if(b.small){jar(b,[.3,0,0,.66],.12,.22);if(lit)b.m('fire').lathe(-.22,.66,0,[[.12,0],[.09,.12],[0,.34]],5,{smooth:false});}
  for(const s of [-1,1]){const x=s*.95,z=half-.3;b.m('b.timber').log([x,0,z],[x,1.9,z],.12,.1,b.n(6,4,3));if(b.small)b.m('b.trim').lathe(x,1.86,z,[[.14,0],[.17,.18],[0,.36]],b.n(6,4),{smooth:false});}if(b.near){stones(b,[-1.05,.35],4,.4,.13);bench(b,[1.1,.3],1);}});}
function outpost(c:WorkCtx){const {b,S,lit}=c,e=eraOf(c),R=Math.min(S.w,S.d)/2-.15,k=kit(c),earth=k.kind==='flat'&&e>=1;b.entry={x:0,z:S.d/2,width:.9};
 const F=e?2.6:1.7,W=R*1.35;
 b.step(0,()=>b.m('b.stone').box(0,0,0,R*2,.32,R*2,{taper:.94}));
 b.step(.15,()=>{if(earth)b.m('b.daub').box(0,.3,0,W,F-.3,W,{taper:.86});else for(const s of [-1,1])for(const q of [-1,1])b.m('b.timber').log([s*W*.52,.2,q*W*.52],[s*W*.44,F+(b.far?0:.85),q*W*.44],.12,.1,b.n(6,4,4),{cap:b.small});
  if(!earth&&b.small)for(const [x,z,X,Z] of [[-1,-1,1,-1],[1,-1,1,1],[-1,1,-1,-1]])b.m('b.timber').log([x*W*.51,.45,z*W*.51],[X*W*.45,F-.1,Z*W*.45],.05,.05,4,{cap:false});});
 b.step(.5,()=>{b.m(earth?'b.daub':'b.plank').box(0,F,0,W+.25,.14,W+.25,{bottom:true});if(b.small){const o=W/2+.06;for(const [x,z,w,d] of [[0,o,W+.2,.08],[0,-o,W+.2,.08],[o,0,.08,W+.2],[-o,0,.08,W+.2]])b.m(earth?'b.daub':e>=2?'b.plank':'b.weave').box(x,F+.14,z,w,.6,d);}
  if(b.near){const n=6;for(const s of [-1,1])b.m('b.timber').log([s*.24,.05,W/2+.62],[s*.22,F+.35,W/2+.14],.045,.04,4);for(let i=1;i<=n;i++){const t=i/(n+1);b.m('b.timber').log([-.25,.05+t*(F+.2),W/2+.62-t*.46],[.25,.05+t*(F+.2),W/2+.62-t*.46],.03,.03,4,{cap:false});}}
  else if(b.small)b.m('b.timber').quad([-.24,.05,W/2+.62],[.24,.05,W/2+.62],[.22,F+.2,W/2+.16],[-.22,F+.2,W/2+.16],[0,.2,1]);});
 b.step(.8,()=>{b.m('b.timber').log([-W*.3,F,-W*.3],[-W*.3,F+3.3,-W*.3],.07,.05,b.n(5,4,4));if(c.mourning)return;const y=F+3.2,x=-W*.3,z=-W*.3;for(const s of [-1,1])b.m('b.cloth').quad([x,y-1.25,z],[x+1.35,y-1.12,z+(b.small?.12:0)],[x+1.35,y-.1,z+(b.small?.12:0)],[x,y,z],[0,0,s],s>0?1:.82);
  if(b.small){b.m(e>=2?'b.metal':'b.stone').lathe(W*.22,F+.14,W*.1,[[.1,0],[.1,.35],[.3,.5],[.3,.58]],b.n(7,5));b.m(lit?'fire':'b.char').lathe(W*.22,F+.66,W*.1,[[.24,0],[.17,lit?.26:.06],[0,lit?.62:.08]],b.n(6,4),{smooth:false});}});void hearthRing;void banner;}
export const LAND:Record<string,(c:WorkCtx)=>void>={dock,quarry,lumber,snare,stakePit,graves,henhouse,cairn,grove,cornerstone:outpost};
