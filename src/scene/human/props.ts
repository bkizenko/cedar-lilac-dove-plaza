/** THE THINGS OF THE WORK (people v3): what stands before a person or goes with the hands. Pure data, no three.js.
 *  Origin: a thing that stands has it on the ground beneath; a thing in the hands has it in the fist (or midway between both), shaft along +Y, face along +Z. */
import type {V3} from './skeleton';
import {PAT,SLOT,Surface,bump,lerp,type Pat,type Ring,type Slot,type W} from './mesh';

export type PropId='seedCloth'|'handful'|'armBasket'|'sheaves'|'tray'|'quern'|'handstone'|'quernLower'|'quernUpper'|'mortar'|'pestle'|'beam'|'twoHandScraper'|'tub'|'spindle'|'distaff'|'loom'|'shuttle'|'lapCloth'|'basketWork'|'board'|'dough'|'stoneSeat'|'core'|'hammerstone'|'anvil'|'hotBar'|'block'|'pot'|'hanging'|'shears'|'pail'|'rope'|'bowl'|'infant'|'digstick'|'paddle'|'stick'|'peel'|'sling'|'club'|'javelin'|'arrow'|'warbow';
const W0:W=[0,1];
/** Colours of things, by slot. */
export const PROP_TINTS:Record<number,string>={0:'#d3a277',1:'#3b2a1e',2:'#c9b78f',3:'#8f8a7d',4:'#efe7d2',5:'#a98d5c',6:'#a34d32',7:'#7a5638',8:'#6e7277',9:'#b89a76',10:'#a39d8f',11:'#6d675c',12:'#96703f',13:'#d6b45c',14:'#ef8a3c',15:'#a9684a',16:'#c9b78f'};
const S={flesh:SLOT.skin,dark:SLOT.hair,cloth:SLOT.cloth,stone:SLOT.cloth2,flour:SLOT.under,cord:SLOT.trim,red:SLOT.accent,hide:SLOT.leather,metal:SLOT.metal,wool:SLOT.fur,pale:SLOT.legs,deep:SLOT.sleeve,wood:SLOT.wood,straw:SLOT.apron,glow:SLOT.eye,clay:SLOT.flag} as const;
/** Turned shape: [height, radius]... */
const turned=(s:Surface,c:V3,r:readonly (readonly [number,number])[],slot:Slot,pat:Pat,o:{open?:boolean;sx?:number;sz?:number;n?:readonly [number,number,number,number];k?:(a:number)=>number;rot?:readonly [number,number]}={})=>s.loft(r.map(([y,x])=>({c:[c[0],c[1]+y,c[2]] as V3,x:x*(o.sx??1),f:x*(o.sz??1),w:W0,k:o.k,tilt:o.rot} as Ring)),{n:s.n(o.n??[18,12,8,5]),slot,pat,capA:true,capB:!o.open,both:o.open&&s.q<3});
const rod=(s:Surface,a:V3,b:V3,r0:number,r1:number,slot:Slot,pat:Pat=PAT.wood,n:readonly [number,number,number,number]=[8,6,4,3])=>s.tube([a,[lerp(a[0],b[0],.5),lerp(a[1],b[1],.5),lerp(a[2],b[2],.5)],b],[r0,(r0+r1)/2,r1],W0,{n:s.n(n),slot,pat});
const heap=(s:Surface,c:V3,r:number,h:number,slot:Slot)=>s.loft([[0,r],[h*.35,r*.72],[h*.75,r*.32],[h,.01]].map(([y,x])=>({c:[c[0],c[1]+y,c[2]] as V3,x,f:x,w:W0})),{n:s.n([16,10,7,5]),slot,capB:true});
const basket=(s:Surface,c:V3,b:number,t:number,h:number,fill?:Slot,sx=1)=>{turned(s,c,[[0,b],[h*.5,lerp(b,t,.62)],[h,t],[h*1.03,t*1.04]],S.straw,PAT.wicker,{open:true,sx});if(s.q<3)s.tube(Array.from({length:s.q<2?17:9},(_,i,)=>{const a=i/(s.q<2?16:8)*Math.PI*2;return [c[0]+Math.sin(a)*t*1.03*sx,c[1]+h*1.02,c[2]+Math.cos(a)*t*1.03] as V3;}),.011,W0,{n:4,slot:S.cord,pat:PAT.wicker});if(fill!==undefined)heap(s,[c[0],c[1]+h*.82,c[2]],t*.95*Math.min(1,sx+.2),h*.4,fill);};
export const PROPS:Record<PropId,(s:Surface)=>void>={
 seedCloth:s=>{s.loft([[-.2,.05],[-.17,.1],[-.08,.13],[0,.115],[.03,.1]].map(([y,r],i)=>({c:[0,y,.03] as V3,x:r,f:r*.85,w:W0,k:(a:number)=>1+.05*Math.sin(a*5+i)})),{n:s.n([14,9,6,4]),slot:S.cloth,pat:PAT.weave,capA:true});heap(s,[0,.0,.03],.09,.03,S.straw);},
 handful:s=>{const n=[13,8,5,3][s.q];for(let i=0;i<n;i++){const a=i*2.4,r=.006+.012*Math.sqrt(i/n),x=Math.cos(a)*r,z=Math.sin(a)*r;s.tube([[x*1.2,-.3,z*1.2],[x,0,z],[x*3.4,.34,z*3.4],[x*5+.02,.47,z*5]],[.0035,.0035,.003,.009],W0,{n:3,slot:S.straw,pat:PAT.hair});}},
 armBasket:s=>{basket(s,[.03,-.3,.02],.1,.15,.17,S.red,.8);s.tube([[.03,-.13,.16],[.03,-.02,.1],[.02,.02,.0],[.03,-.02,-.09],[.03,-.13,-.13]],.009,W0,{n:4,slot:S.cord,pat:PAT.wicker});},
 sheaves:s=>{turned(s,[0,0,0],[[0,.62],[.02,.6]],S.straw,PAT.feather,{sx:1.1});for(const [x,z,r] of [[-.12,-.05,.3],[.14,.08,-.5]])s.loft([-.42,-.2,0,.2,.42].map((t,i)=>({c:[x+Math.sin(r)*t,.08,z+Math.cos(r)*t] as V3,x:[.1,.075,.05,.09,.13][i],f:[.07,.06,.045,.06,.07][i],w:W0,tilt:[Math.PI/2,0] as [number,number]})),{n:s.n([10,7,5,4]),slot:S.straw,pat:PAT.feather,capA:true,capB:true});},
 tray:s=>{s.loft([[-.02,.18],[-.012,.25],[.045,.29]].map(([y,r])=>({c:[0,y,0] as V3,x:r,f:r*.95,w:W0})),{n:s.n([20,13,8,6]),slot:S.straw,pat:PAT.wicker,capA:true,both:true});heap(s,[0,-.01,.02],.19,.035,S.flour);},
 quern:s=>{ // dished stone on a cloth, flour running off the far end, grain waiting at the side
  s.loft([[-.36,.1,.12],[-.3,.17,.15],[-.1,.185,.125],[.12,.185,.115],[.3,.17,.12],[.36,.1,.09]].map(([z,x,h])=>({c:[0,h/2,z] as V3,x,f:h/2,b:h/2,sq:3.4,w:W0,tilt:[-Math.PI/2,0] as [number,number]})),{n:s.n([14,10,7,5]),slot:S.stone,pat:PAT.wool,capA:true,capB:true});
  s.loft([[-.2,.135],[.05,.142],[.3,.12]].map(([z,x])=>({c:[0,.121-(z>.2?.004:0),z] as V3,x,f:.008,w:W0,tilt:[-Math.PI/2,0] as [number,number]})),{n:s.n([8,6,4,4]),slot:S.flour,capA:true,capB:true});
  s.loft([[.001,.27],[.009,.26]].map(([y,r])=>({c:[0,y,.5] as V3,x:r,f:r*.8,w:W0,k:(a:number)=>1+.05*Math.sin(a*5)})),{n:s.n([16,10,7,5]),slot:S.cloth,pat:PAT.weave,capB:true});heap(s,[0,.005,.47],.16,.075,S.flour);basket(s,[.36,0,-.02],.09,.13,.12,S.straw);},
 handstone:s=>{s.loft([-.19,-.15,0,.15,.19].map((x,i)=>({c:[x,-.045,0] as V3,x:.03,f:[.02,.036,.042,.036,.02][i],b:[.02,.036,.042,.036,.02][i],w:W0,tilt:[0,Math.PI/2] as [number,number]})),{n:s.n([10,7,5,4]),slot:S.pale,pat:PAT.wool,capA:true,capB:true});},
 quernLower:s=>{turned(s,[0,0,0],[[0,.42],[.008,.41]],S.cloth,PAT.weave);turned(s,[0,.005,0],[[0,.31],[.03,.27]],S.flour,PAT.plain);turned(s,[0,0,0],[[0,.24],[.1,.245],[.13,.22]],S.stone,PAT.wool);basket(s,[.42,0,-.1],.09,.13,.12,S.straw);},
 quernUpper:s=>{turned(s,[0,0,0],[[0,.235],[.07,.235],[.1,.2],[.104,.06],[.09,.045]],S.pale,PAT.wool);rod(s,[0,.08,.13],[0,.23,.13],.017,.014,S.wood);},
 mortar:s=>{turned(s,[0,0,0],[[0,.17],[.05,.16],[.2,.11],[.34,.15],[.52,.19],[.56,.185]],S.wood,PAT.wood,{});turned(s,[0,.545,0],[[0,.15],[.02,.14]],S.flour,PAT.plain);},
 pestle:s=>{rod(s,[0,-.5,0],[0,-.22,0],.04,.03,S.wood);rod(s,[0,-.22,0],[0,.35,0],.022,.022,S.wood);rod(s,[0,.35,0],[0,.6,0],.03,.036,S.wood);},
 beam:s=>{s.loft([[0,.2,1.16],[0,.62,.72],[0,1.0,.34]].map(p=>({c:p as V3,x:.11,f:.1,w:W0,tilt:[-.85,0] as [number,number]})),{n:s.n([12,8,6,4]),slot:S.wood,pat:PAT.wood,capA:true,capB:true});for(const x of [-1,1])rod(s,[x*.2,0,.36],[x*.05,.93,.42],.024,.02,S.wood);
  s.loft([[.13,1.24,.19],[.62,.73,.2],[.96,.38,.17]].map(([y,z,x],i)=>({c:[0,y+.012,z+.01] as V3,x:x*(i===1?1.12:1),f:.122,b:.02,w:W0,tilt:[-.85,0] as [number,number]})),{n:s.n([14,9,6,5]),slot:S.wool,pat:PAT.hide,arc:[-Math.PI/2,Math.PI/2],both:true});},
 twoHandScraper:s=>{rod(s,[-.24,0,0],[.24,0,0],.014,.014,S.wood);s.box([0,-.05,.012],[.26,.055,.008],W0,{slot:S.metal,pat:PAT.metal,rot:[-.5,0,0]});},
 tub:s=>{turned(s,[0,0,0],[[0,.26],[.12,.31],[.24,.34],[.25,.35]],S.wood,PAT.wood,{open:true});turned(s,[0,.19,0],[[0,.3],[.005,.29]],S.deep,PAT.metal);for(let i=0;i<(s.q<2?3:1);i++)s.ball([.06-.07*i,.215,-.03+.05*i],[.09,.035,.07],W0,{n:s.n([10,7,5,4]),slot:S.wool,pat:PAT.wool});},
 spindle:s=>{rod(s,[0,.36,0],[0,.1,0],.0016,.0016,S.flour,PAT.plain,[3,3,3,3]);rod(s,[0,-.12,0],[0,.13,0],.004,.0055,S.wood);turned(s,[0,-.09,0],[[0,.03],[.018,.03]],S.clay,PAT.plain);turned(s,[0,-.07,0],[[0,.008],[.05,.024],[.11,.008]],S.flour,PAT.wool);},
 distaff:s=>{rod(s,[0,-.5,0],[0,.34,0],.009,.008,S.wood);turned(s,[0,.08,0],[[0,.014],[.07,.05],[.16,.055],[.26,.02]],S.flour,PAT.wool);if(s.q<2)turned(s,[0,.16,0],[[0,.056],[.012,.057]],S.red,PAT.weave);},
 loom:s=>{for(const x of [-1,1])rod(s,[x*.62,0,.12],[x*.62,1.78,-.05],.032,.028,S.wood);rod(s,[-.7,1.72,-.04],[.7,1.72,-.04],.034,.034,S.wood);rod(s,[-.66,.86,.05],[.66,.86,.05],.016,.016,S.wood);
  const n=s.n([14,10,5,1]);s.grid([1.7,1.22].map((y,j)=>Array.from({length:n+1},(_,i)=>({p:[-.5+i/n,y,-.02+.03*j] as V3,w:W0,slot:S.red,pat:PAT.stripe as Pat,shade:1,u:i/n,v:y}))),{both:true});
  if(s.q<3){const m=s.n([26,16,9,0]);for(let i=0;i<=m;i++){const x=-.5+i/m;s.tube([[x,1.22,.01],[x,.3+.03*(i%2),.08+.05*(i%2)]],.0022,W0,{n:3,slot:S.flour});if(i%2===0)turned(s,[x,.22,.09],[[0,.022],[.05,.024]],S.clay,PAT.plain,{n:[7,5,4,3]});}}},
 shuttle:s=>{s.loft([-.12,-.06,0,.06,.12].map((x,i)=>({c:[x,0,0] as V3,x:[.003,.012,.014,.012,.003][i],f:[.004,.016,.02,.016,.004][i],w:W0,tilt:[0,Math.PI/2] as [number,number]})),{n:s.n([8,6,4,3]),slot:S.wood,pat:PAT.wood,capA:true,capB:true});},
 lapCloth:s=>{const n=s.n([10,7,4,2]);s.grid(Array.from({length:n+1},(_,j)=>Array.from({length:n+1},(_,i)=>{const x=i/n*2-1,z=j/n*2-1;return {p:[x*.3,.11*Math.max(0,1-x*x*.9)-.1*Math.max(0,z)+.012*Math.sin(x*9+z*4)+.03,z*.27] as V3,w:W0,slot:S.cloth,pat:PAT.weave as Pat,shade:.95+.08*Math.sin(x*9+z*4),u:x*.3,v:z*.3};})),{both:true});},
 basketWork:s=>{basket(s,[0,0,0],.13,.17,.2);if(s.q<2)for(let i=0;i<14;i++){const a=i/14*Math.PI*2;s.tube([[Math.sin(a)*.17,.2,Math.cos(a)*.17],[Math.sin(a)*.2,.34+.05*(i%3),Math.cos(a)*.2],[Math.sin(a)*.27,.44+.06*(i%2),Math.cos(a)*.27]],.004,W0,{n:3,slot:S.straw,pat:PAT.wicker});}},
 board:s=>{s.box([0,.02,0],[.56,.06,.4],W0,{slot:S.wood,pat:PAT.wood});s.box([0,.08,0],[.5,.004,.34],W0,{slot:S.flour});},
 dough:s=>{s.ball([0,0,0],[.12,.05,.09],W0,{n:s.n([14,9,6,5]),slot:S.flour,pat:PAT.plain});},
 stoneSeat:s=>{s.loft([[0,.21],[.1,.23],[.2,.21],[.25,.13]].map(([y,r],i)=>({c:[0,y,0] as V3,x:r,f:r*.82,w:W0,k:(a:number)=>1+.08*Math.sin(a*3+i)})),{n:s.n([12,8,6,5]),slot:S.stone,pat:PAT.wool,capB:true});},
 core:s=>{s.loft([[-.055,.02],[-.02,.05],[.02,.052],[.05,.03]].map(([y,r],i)=>({c:[0,y,.03] as V3,x:r,f:r,w:W0,k:(a:number)=>1+.16*Math.sin(a*4+i*2)})),{n:s.n([8,6,5,4]),slot:S.deep,pat:PAT.metal,capA:true,capB:true});},
 hammerstone:s=>{s.ball([0,-.02,.0],[.034,.042,.034],W0,{n:s.n([9,7,5,4]),slot:S.pale,pat:PAT.wool});},
 anvil:s=>{turned(s,[0,0,0],[[0,.23],[.3,.2],[.52,.2],[.54,.19]],S.wood,PAT.wood);s.box([0,.53,0],[.3,.06,.18],W0,{slot:S.metal,pat:PAT.metal,top:[.7,.8]});s.box([0,.59,0],[.4,.12,.16],W0,{slot:S.metal,pat:PAT.metal,top:[1.12,1.05]});},
 hotBar:s=>{rod(s,[0,-.1,0],[0,.24,0],.012,.012,S.metal,PAT.metal);s.box([0,.24,0],[.03,.2,.018],W0,{slot:S.glow,shade:1.25});},
 block:s=>{s.box([0,-.12,0],[.34,.24,.26],W0,{slot:S.pale,pat:PAT.wool,top:[.95,.94]});},
 pot:s=>{turned(s,[0,.12,0],[[0,.08],[.06,.2],[.17,.255],[.3,.2],[.35,.17],[.39,.2],[.385,.17]],S.clay,PAT.plain,{open:true});turned(s,[0,.4,0],[[0,.18],[.01,.17]],S.wool,PAT.plain);for(let i=0;i<3;i++){const a=i*2.1+.4;s.ball([Math.sin(a)*.17,.06,Math.cos(a)*.17],[.075,.075,.07],W0,{n:s.n([8,6,5,4]),slot:S.stone,pat:PAT.wool});}},
 hanging:s=>{const n=s.n([8,6,3,2]);s.grid([0,.3,.6,1].map(t=>Array.from({length:n+1},(_,i)=>({p:[(i/n-.5)*.44,.02-.5*t,.02+.02*Math.sin(i*1.7+t*3)] as V3,w:W0,slot:S.wool,pat:PAT.hide as Pat,shade:1-.08*t,u:i*.05,v:t*.5}))),{both:true});},
 shears:s=>{for(const x of [-1,1])s.loft([[0,.0],[.1,.014],[.22,.008],[.3,.002]].map(([y,r],i)=>({c:[x*(.012+.012*Math.sin(i)),y-.03,0] as V3,x:.003,f:Math.max(.003,r),w:W0})),{n:4,slot:S.metal,pat:PAT.metal,capB:true});},
 pail:s=>{turned(s,[0,0,0],[[0,.11],[.15,.135],[.25,.15]],S.wood,PAT.wood,{open:true});turned(s,[0,.17,0],[[0,.13],[.005,.125]],S.flour,PAT.plain);},
 rope:s=>{rod(s,[0,-.9,.02],[0,.95,.02],.011,.011,S.cord,PAT.weave,[6,5,4,3]);},
 bowl:s=>{turned(s,[-.05,-.03,.03],[[0,.035],[.025,.075],[.06,.1],[.062,.092]],S.wood,PAT.wood,{open:true});turned(s,[-.05,.01,.03],[[0,.082],[.006,.075]],S.wool,PAT.plain);},
 infant:s=>{s.loft([[-.17,.045],[-.1,.075],[.05,.085],[.13,.06]].map(([x,r])=>({c:[x,.02,0] as V3,x:r,f:r*.9,w:W0,tilt:[0,Math.PI/2] as [number,number]})),{n:s.n([12,8,6,4]),slot:S.cloth,pat:PAT.weave,capA:true,capB:true});s.ball([.18,.05,0],[.062,.066,.066],W0,{n:s.n([12,8,6,4]),slot:S.flesh,pat:PAT.skin});},
 digstick:s=>{rod(s,[0,-.28,0],[0,.42,0],.013,.014,S.wood);s.box([0,.4,0],[.026,.09,.012],W0,{slot:S.dark,top:[.5,.3]});},
 paddle:s=>{rod(s,[0,-.4,0],[0,.62,0],.014,.013,S.wood);s.box([0,.55,0],[.075,.22,.014],W0,{slot:S.wood,pat:PAT.wood,top:[1.1,.6]});},
 stick:s=>{rod(s,[0,-.12,0],[0,.62,0],.011,.007,S.wood);if(s.q<2)s.ball([0,.62,0],[.01,.014,.01],W0,{n:5,slot:S.glow});},
 peel:s=>{rod(s,[0,-.5,0],[0,.72,0],.015,.014,S.wood);s.box([0,.7,0],[.28,.34,.014],W0,{slot:S.wood,pat:PAT.wood,top:[.86,.6]});s.ball([0,.88,.03],[.1,.1,.035],W0,{n:s.n([12,8,6,4]),slot:S.wool,pat:PAT.plain});},
 sling:s=>{for(const x of [-1,1])s.tube([[x*.004,0,0],[x*.02,.3,-.03],[x*.012,.56,0]],.0035,W0,{n:3,slot:S.hide});s.ball([0,.59,0],[.03,.034,.03],W0,{n:s.n([8,6,4,4]),slot:S.stone});},
 club:s=>{s.loft([[-.16,.014],[-.05,.016],[.2,.019],[.42,.034],[.56,.043],[.62,.028]].map(([y,r],i)=>({c:[0,y,0] as V3,x:r,f:r,w:W0,k:(a:number)=>1+(i>2?.1:.03)*Math.sin(a*3+i*2)})),{n:s.n([10,7,5,4]),slot:S.wood,pat:PAT.wood,capA:true,capB:true});},
 javelin:s=>{rod(s,[0,-.62,0],[0,.74,0],.009,.011,S.wood);s.loft([[.72,.014,.012],[.78,.006,.022],[.9,.002,.002]].map(([y,x,f])=>({c:[0,y,0] as V3,x,f,w:W0})),{n:6,slot:S.metal,pat:PAT.metal,capB:true});},
 /** The string's middle hangs on the second joint: the drawing hand. */
 warbow:s=>{const limb=(k:1|-1)=>s.tube([[0,k*.07,0],[0,k*.3,.035],[0,k*.55,.01],[0,k*.72,-.07],[0,k*.78,-.13]],[.016,.014,.012,.009,.006],W0,{n:s.n([7,5,4,3]),slot:S.wood,pat:PAT.wood});limb(1);limb(-1);s.tube([[0,-.075,0],[0,.075,0]],.019,W0,{n:s.n([8,6,4,3]),slot:S.hide,pat:PAT.hide});s.tube([[0,.77,-.125],[0,0,-.125],[0,-.77,-.125]],.0028,(i:number):W=>i===1?[1,1]:W0,{n:3,slot:S.flour,caps:false});},
 arrow:s=>{rod(s,[0,-.02,0],[0,.74,0],.004,.004,S.wood,PAT.wood,[4,4,3,3]);s.box([0,.73,0],[.016,.05,.004],W0,{slot:S.metal,top:[.1,.5]});if(s.q<2)for(const r of [0,2.1,4.2])s.box([Math.sin(r)*.009,.03,Math.cos(r)*.009],[.002,.1,.018],W0,{slot:S.flour,pat:PAT.feather,rot:[0,r,0]});},
};
void bump;
