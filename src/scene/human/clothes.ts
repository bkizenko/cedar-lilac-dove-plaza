/** CLOTHES (people v3): every piece is a smooth skin cut around the same body, so that pieces combine freely: trunk, sleeves, legs, mantle, belt, shoes,
 *  headwear. Colours are slots filled per person; cuts follow finds and pictures (see docs/PEOPLE_SOURCES.md). Pure data, no three.js. */
import {J,type V3} from './skeleton';
import {PAT,SLOT,Surface,bump,clamp01,lerp,skirtW,smooth,trunkW,type Pat,type Q,type Ring,type Slot,type W} from './mesh';
import {shoulderW,ARM_X,ARM_Z,FOOT,LEG_X,armAt,armRing,footLoft,headPoint,legRing,shell,torsoAt,torsoRing} from './body';

export type Zone={from:number;to:number;slot:Slot;pat:Pat};
/** Loft with colour bands: rings are doubled where a band begins, so that its edge is sharp. `ys` are [height, coarsest detail]. */
function zoned(s:Surface,ys:readonly (readonly [number,Q])[],at:(y:number)=>Ring,slot:Slot,pat:Pat,zones:readonly Zone[],o:{n:number;capA?:boolean;capB?:boolean;arc?:readonly [number,number];both?:boolean}){
 const Z=s.q===3?[]:zones,list:{y:number;q:Q}[]=ys.map(([y,q])=>({y,q})),lo=Math.min(ys[0][0],ys[ys.length-1][0]),hi=Math.max(ys[0][0],ys[ys.length-1][0]);
 for(const z of Z)for(const y of [z.from,z.to])if(y>lo+.002&&y<hi-.002&&!list.some(l=>Math.abs(l.y-y)<.002))list.push({y,q:2});
 list.sort((a,b)=>a.y-b.y);const rings:Ring[]=[],zoneOf=(y:number)=>Z.find(z=>y>z.from&&y<z.to);
 list.forEach((l,i)=>{const r=at(l.y),below=i?zoneOf((l.y+list[i-1].y)/2):undefined,above=i<list.length-1?zoneOf((l.y+list[i+1].y)/2):below,mk=(z?:Zone):Ring=>({...r,q:l.q,slot:z?.slot??slot,pat:z?.pat??pat,v:l.y});
  if(i&&i<list.length-1&&below!==above){rings.push(mk(below),{...mk(above)});if(l.q<2)rings.slice(-2).forEach(x=>{x.q=2;});}else rings.push(mk(i?below:above));});
 s.loft(rings,{...o,slot,pat});
}
const TN=[24,14,8,6] as const;
export type Gown={/** hem above the ground */hem:number;/** how far the hem stands out */flare:number;off?:number;slot?:Slot;pat?:Pat;/** 0 smooth .. 1 deep folds */folds?:number;/** number of folds */n?:number;/** neck: round at the throat, wide, or high collar */neck?:'round'|'wide'|'high';hemBand?:number;neckBand?:boolean;/** a front that crosses over: the edge band runs from the neck to the far hip */cross?:boolean;/** open down the front */open?:boolean;band?:Slot;bandPat?:Pat;belted?:number;/** uneven hem (hides) */ragged?:number;to?:number;from?:number};
/** Tunic, gown, robe, coat: trunk and skirt in one. */
export function gown(s:Surface,g:Gown){
 const off=g.off??.014,slot=g.slot??SLOT.cloth,pat=g.pat??PAT.weave,band=g.band??SLOT.trim,bp=g.bandPat??PAT.motif,F=(g.folds??.5)*.075,N=g.n??9,waist=1.06,topY=g.to??(g.neck==='high'?1.505:g.neck==='wide'?1.452:1.478);
 // few sides cut the corners of a round body: stand off by what they cut
 const wide=1+.75*(1/Math.cos(Math.PI/s.n(TN))-1);
 const at=(y:number):Ring=>{const R=at0(y),k=lerp(1,wide,smooth(1.25,1.0,y));R.x*=k;R.f*=k;R.b=(R.b??R.f)*k;return R;};
 const at0=(y:number):Ring=>{
  const under=.93;
  if(y>=under){const bl=smooth(waist+.11,waist+.03,y)*smooth(under,waist-.02,y),R=torsoRing(y,off+(1-bl)*(g.belted?.007+g.belted*.012:.004)+(y>1.4?-.004:0));
   // cloth bags a little over the belt
   const pl=g.belted?bump(y,waist+.055,.03)*.012*g.belted:0;R.x+=pl;R.f+=pl;R.b=(R.b??R.f)+pl;const fk=R.k!,m=F*.55*(1-smooth(waist,1.3,y));R.k=a=>fk(a)*(1+m*Math.cos(a*N+1.3));const w:W|((a:number)=>W)=y<waist?(a=>skirtW(a,y)):shoulderW(y);return {...R,w,shade:a=>1-.1*bl+m*1.6*Math.cos(a*N+1.3)};}
  const t=clamp01((under-y)/Math.max(.05,under-g.hem)),H=torsoAt(under),e=Math.pow(t,.85),x=H.x+off+g.flare*e,f=H.f+off+g.flare*.72*e,b=H.b+off+g.flare*.72*e,m=F*(.55+.45*t);
  return {c:[0,y,lerp(H.z,.004,t)],x,f,b,sq:lerp(2.35,2.1,t),w:a=>skirtW(a,y),k:a=>1+m*Math.cos(a*N+1.3+t*.35),d:g.ragged?a=>[0,g.ragged!*t*(Math.sin(a*5+.7)*.6+Math.sin(a*11)*.4),0]:undefined,shade:a=>(1-.12*t)+m*2.1*Math.cos(a*N+1.3+t*.35),fem:{x:H.wx*(1-t*.4),f:H.wf,b:H.wb*(1-t*.4)}};
 };
 const ys:[number,Q][]=[];for(const [y,q] of [[g.hem,3],[lerp(g.hem,.93,.3),1],[lerp(g.hem,.93,.6),2],[.93,1],[.99,3],[1.035,1],[waist,2],[1.1,1],[1.16,1],[1.215,2],[1.28,1],[1.335,3],[1.385,1],[1.42,2],[1.445,1],[topY-.012,1],[topY,3]] as [number,Q][])if(y>=(g.from??0)-.001&&y<=topY+.001&&!ys.some(k=>Math.abs(k[0]-y)<.012))ys.push([y,q]);
 const zones:Zone[]=[];if(g.hemBand)zones.push({from:g.hem,to:g.hem+g.hemBand,slot:band,pat:bp});if(g.neckBand)zones.push({from:topY-.034,to:topY,slot:band,pat:bp});
 zoned(s,ys,at,slot,pat,zones,{n:s.n(TN),...(g.open?{arc:[.17,Math.PI*2-.17] as const,both:s.q<2}:{})});
 if(s.q<=2&&(g.cross||g.open)){
  // the edge of the cloth down the front
  const front=(x:number,y:number):V3=>{const r=at(y),e=2/(r.sq??2),q=Math.min(1,Math.abs(x)/(r.x||.1))**(1/e),a=Math.asin(q)*Math.sign(x),k=r.k?.(a)??1;return [x,y,r.c[2]+Math.cos(a)**e*r.f*k+.0065];};
  const line=(pts:[number,number][],w:number)=>{const n=pts.length-1,row=(d:number)=>Array.from({length:n+1},(_,i)=>{const p=front(pts[i][0]+d,pts[i][1]);return {p,w:pts[i][1]<waist?skirtW(Math.asin(clamp01(Math.abs(p[0])/.2))*Math.sign(p[0]),pts[i][1]):trunkW(pts[i][1]),slot:band,pat:bp,shade:1,u:d,v:pts[i][1]};});s.grid([row(-w/2),row(w/2)],{both:true});};
  if(g.cross)line([[-.052,topY-.01],[-.03,1.38],[.01,1.29],[.055,1.2],[.098,1.1],[.112,1.0],[.115,.85],[.118,lerp(g.hem,.85,.5)],[.119,lerp(g.hem,.85,.25)],[.12,g.hem+.004]].filter(p=>p[1]>=g.hem) as [number,number][],.034);
  else for(const sd of [1,-1])line([topY-.006,1.36,1.24,1.12,1,.86,lerp(g.hem,.86,.5),g.hem+.004].map(y=>[sd*(y>1.4?.045:.034),y]) as [number,number][],.03);
 }
}
/** Skirt, kilt, wrap: from the waist down. */
export function skirt(s:Surface,g:{hem:number;flare:number;slot?:Slot;pat?:Pat;folds?:number;n?:number;hemBand?:number;waistY?:number;ragged?:number;band?:Slot}){
 const w=g.waistY??1.07;gown(s,{hem:g.hem,flare:g.flare,slot:g.slot,pat:g.pat,folds:g.folds,n:g.n,hemBand:g.hemBand,ragged:g.ragged,band:g.band,off:.011,to:w});
}
/** Chest band or bodice between two heights. */
export function chestWrap(s:Surface,o:{from:number;to:number;slot?:Slot;pat?:Pat;off?:number;strap?:boolean}){
 const n=s.n(TN);zoned(s,([[o.from,3],[lerp(o.from,o.to,.35),1],[lerp(o.from,o.to,.7),2],[o.to,3]] as [number,Q][]),y=>torsoRing(y,(o.off??.01)-(y===o.to?.007:0),{shade:a=>.98+.05*Math.sin(y*90+a*2)}),o.slot??SLOT.cloth,o.pat??PAT.weave,[],{n});
 if(o.strap&&s.q<=2)drape(s,{slot:o.slot??SLOT.cloth,pat:o.pat??PAT.weave,width:.05,tail:false});
}
/** Cloth over one shoulder, across the chest and back (sari end, exomis, toga, hide over the shoulder). `sd` the shoulder it lies on. */
export function drape(s:Surface,o:{slot:Slot;pat:Pat;width:number;tail?:boolean;sd?:1|-1;off?:number;hang?:number}){
 const sd=o.sd??1,off=o.off??.02,cols=s.n([7,5,3,2]),N=s.n([20,14,8,6]),pt=(t:number,d:number):{p:V3;w:W}=>{
  // t 0..1 round the body: front hip on the far side, over the shoulder, down the back to the far hip
  const a=lerp(-1.25,Math.PI+1.25,t),y=lerp(1.0,1.462,Math.pow(Math.sin(t*Math.PI),.72)),yy=y+d*(1-bump(t,.5,.22)),r=torsoAt(Math.min(1.45,yy)),top=bump(t,.5,.13),xx=sd*(Math.sin(a)*(r.x+off)*(1-top)+top*(.105+d*.8)),zz=Math.cos(a)*((Math.cos(a)>0?r.f:r.b)+off)*(1-top*.0)+r.z;
  return {p:[xx,yy+top*.012,zz],w:trunkW(yy)};};
 s.grid(Array.from({length:cols},(_,j)=>Array.from({length:N+1},(_,i)=>{const d=(j/(cols-1)-.5)*o.width,q=pt(i/N,d),f=Math.sin(j*2.4+i*.35)*.005*(s.q<2?1:0);return {p:[q.p[0]+(q.p[0]>0?f:-f),q.p[1],q.p[2]+(q.p[2]>0?f:-f)] as V3,w:q.w,slot:o.slot,pat:o.pat,shade:.95+f*22,u:d,v:i/N};})),{both:true});
 if(o.tail&&s.q<=2){const L=o.hang??.5;s.grid([0,.33,.66,1].map(t=>[0,.5,1].map(u=>({p:[sd*(.07+u*.09),1.452-L*t,-.112-.03*Math.sin(t*2.6)-(u===.5?.008:0)] as V3,w:[J.chest,1-t*.6,J.cape,t*.6] as W,slot:o.slot,pat:o.pat,shade:.95-.08*t,u,v:t}))),{both:true});}
}
/** Sleeves. `len` where they end, `wide` how far the end stands out. */
export function sleeves(s:Surface,o:{end:number;wide?:number;off?:number;slot?:Slot;pat?:Pat;cuff?:number;band?:Slot;puff?:number}){
 const off=o.off??.011,W0=o.wide??0;
 for(const sd of [1,-1] as const){const ys=([[1.445,3],[1.434,1],[1.4,3],[1.35,1],[1.26,2],[1.165,1],[1.125,3],[1.085,1],[.99,2],[.92,1]] as [number,Q][]).filter(([y])=>y>o.end+.02);ys.push([o.end,3]);
  const at=(y:number):Ring=>{const t=clamp01((1.3-y)/Math.max(.05,1.3-o.end)),k=W0*Math.pow(t,1.6),pf=(o.puff??0)*bump(y,1.33,.09),top=y>1.44,R=top?armRing(sd,1.434,0,{}):armRing(sd,y,off+pf);if(top){R.c=[sd*ARM_X,1.438+off*.6,ARM_Z];R.x=R.f=R.b=.016;}return {...R,c:[R.c[0],top?R.c[1]:y,R.c[2]-k*.55],x:R.x+k*.55,f:R.f+k*.35,b:(R.b??R.f)+k*1.25,shade:a=>1-.05*t+.05*Math.sin(y*70+a*2.5)*(W0>0?1:.6)};};
  zoned(s,[...ys].reverse(),at,o.slot??SLOT.cloth,o.pat??PAT.weave,o.cuff?[{from:o.end,to:o.end+o.cuff,slot:o.band??SLOT.trim,pat:PAT.motif}]:[],{n:s.n([13,8,6,4]),capB:true});}
}
/** Trousers, hose, leggings, wraps. */
export function trousers(s:Surface,o:{to:number;off?:number;loose?:number;gather?:boolean;slot?:Slot;pat?:Pat;hips?:boolean;legsOnly?:boolean}){
 const off=o.off??.009,slot=o.slot??SLOT.legs,pat=o.pat??PAT.weave;
 if(!o.legsOnly)s.loft([torsoRing(.832,off,{q:3,x:.075,f:.05,b:.055,w:a=>skirtW(a,.9)}),torsoRing(.87,off,{q:1,w:a=>hipW(a,.87)}),torsoRing(.925,off,{q:3,w:a=>hipW(a,.925)}),torsoRing(.985,off,{q:2}),torsoRing(1.055,off*.8,{q:3})],{n:s.n([18,11,7,5]),slot,pat,capA:true});
 for(const sd of [1,-1] as const){const ys=([[.965,3],[.94,1],[.88,3],[.79,1],[.69,2],[.6,1],[.54,1],[.5,3],[.45,1],[.38,2],[.28,1],[.18,2],[.12,1]] as [number,Q][]).filter(([y])=>y>o.to+.015);ys.push([o.to,3]);
  s.loft(ys.map(([y,q],i)=>{const l=(o.loose??0)*smooth(.95,.6,y)*(o.gather?smooth(o.to,o.to+.13,y):1);return legRing(sd,y,off+l,{q,shade:a=>1-.06*smooth(.6,.2,y)+.05*Math.sin(y*62+a*2)*(o.loose?1:.5),...(i===ys.length-1&&o.gather?{x:.045,f:.05,b:.05}:{})});}),{n:s.n([14,9,6,4]),slot,pat,capA:true});}
}
const hipW=(a:number,y:number):W=>{const t=smooth(.95,.84,y)*.55,l=smooth(-.5,.5,Math.sin(a));return [J.pelvis,1-t,J.thighL,t*l,J.thighR,t*(1-l)];};
/** Loincloth: a band and two flaps. */
export function loincloth(s:Surface,slot:Slot,pat:Pat){
 s.loft([torsoRing(.835,.008,{q:3}),torsoRing(.88,.01,{q:2,w:a=>hipW(a,.88)}),torsoRing(.95,.01,{q:3}),torsoRing(1.02,.009,{q:3})],{n:s.n([16,10,7,5]),slot,pat,capA:true});
 if(s.q<3)for(const f of [1,-1]){const Z=f>0?.112:-.13;s.grid([0,.3,.65,1].map(t=>[-1,-.35,.35,1].map(u=>({p:[u*lerp(.075,.095,t),lerp(1.0,.6,t)+Math.abs(u)*.012*t,Z+f*(.012+.03*Math.sin(t*2))+(Math.abs(u)<.5?.006*f:0)] as V3,w:[J.pelvis,1-t*.75,J.thighL,t*.375,J.thighR,t*.375] as W,slot,pat,shade:1-.1*t+(Math.abs(u)<.5?.05:-.03),u:u*.09,v:t*.4}))),{both:true});}
}
/** Belt, sash or cord. */
export function belt(s:Surface,kind:'cord'|'sash'|'wide'){
 const y=1.06,h=kind==='cord'?.012:kind==='sash'?.045:.032,slot=kind==='wide'?SLOT.leather:SLOT.accent,pat=kind==='wide'?PAT.hide:PAT.weave,off=.026;
 s.loft([y-h,y-h*.7,y+h*.7,y+h].map((v,i)=>torsoRing(v,off+(i===0||i===3?-.006:.004),{q:i===1||i===2?3:1,k:()=>1,shade:kind==='sash'?a=>.96+.07*Math.sin(v*260+a*3):1})),{n:s.n([20,12,8,6]),slot,pat});
 if(s.q>1)return;const z=torsoAt(y).f+off+.004;
 if(kind==='wide'){s.loft([-.024,.024].map(x=>({c:[x,y,z+.003] as V3,x:.024,f:.005,w:trunkW(y),tilt:[0,Math.PI/2] as [number,number]})),{n:4,slot:SLOT.metal,pat:PAT.metal,capA:true,capB:true});
  s.loft([[1.05,.03],[1.0,.037],[.955,.034]].map(([yy,x])=>({c:[-.15,yy,.045] as V3,x:.022,f:x,w:[J.pelvis,.8,J.thighR,.2] as W})),{n:7,slot:SLOT.leather,pat:PAT.hide,capA:true,capB:true});}
 else for(const [dx,l] of [[.03,.24],[.055,.18]])s.tube([[dx,y,z],[dx+.008,y-l*.5,z+.016],[dx+.012,y-l,z+.006]],kind==='sash'?[.014,.022,.024]:.0065,(i:number):W=>i?[J.pelvis,.5,J.thighL,.5]:[J.pelvis,1],{n:4,slot,pat,flat:kind==='sash'?.3:1});
}
/** Work apron over whatever is worn. */
export function apron(s:Surface,bib:boolean){
 const slot=SLOT.apron,rows=[...(bib?[1.36,1.22]:[]),1.08,1.065,.93,.78,.64,.6],n=s.n([7,5,3,3]);
 s.grid(rows.map(y=>Array.from({length:n},(_,i)=>{const u=i/(n-1)*2-1,half=y>1.1?.085:lerp(.13,.17,(1.08-y)/.48),r=torsoAt(Math.max(.93,y)),x=u*half,a=Math.asin(clamp01(Math.abs(x)/(r.x+.05))),z=r.f*Math.cos(a)+.04+(y<.98?(.98-y)*.3:0);return {p:[x,y,z+.004*Math.cos(i*3)] as V3,w:y<1.06?skirtW(u*.8,y):trunkW(y),slot:(y<.61||Math.abs(y-1.08)<.01)&&s.q<3?SLOT.trim:slot,pat:PAT.wool as Pat,shade:(1.06-.14*(1.08-y)*(y<1.08?1:0))+.06*Math.cos(i*3),u:x,v:y};})),{both:s.q<2});
 if(bib&&s.q<2)for(const sd of [1,-1])s.tube([[sd*.075,1.355,torsoAt(1.35).f+.02],[sd*.075,1.44,.045],[sd*.05,1.478,-.03],[0,1.47,-.09]],.007,[J.chest,1],{n:4,slot,pat:PAT.weave});
}
// ---------------------------------------------------------------- over the shoulders
const capeW=(t:number,side:number):W=>[J.chest,1-t,J.cape,t*(1-side*.25),side<0?J.armR:J.armL,0];
export type Mantle='cape'|'fur'|'shawl'|'blanket'|'feather'|'capelet'|'poncho'|'cloakFront';
export function mantle(s:Surface,id:Mantle){
 const q=s.q,n=s.n([20,12,8,6]);
 if(id==='poncho'){const pw=1+.7*(1/Math.cos(Math.PI/s.n([26,16,10,7]))-1);
  s.loft(([[1.0,.292,.198,3,1],[1.045,.293,.197,2,1],[1.045,.293,.197,2],[1.14,.29,.185,1],[1.27,.282,.168,2],[1.36,.262,.143,1],[1.42,.2,.112,2],[1.458,.118,.082,1],[1.482,.07,.064,3]] as [number,number,number,Q,number?][]).map(([y,x,f,k,band])=>({c:[0,y,-.01] as V3,x:x*pw,f:f*pw,b:f*1.03*pw,q:k,v:y,slot:q<3&&band?SLOT.trim:SLOT.cloth2,pat:q<3&&band?PAT.motif:PAT.stripe,sq:2.1,
   d:(a:number)=>[0,-.12*Math.pow(Math.abs(Math.cos(a)),1.5)*smooth(1.25,1.0,y),0] as V3,k:(a:number)=>1+.03*Math.cos(a*8)*smooth(1.35,1,y),shade:(a:number)=>1+.08*Math.cos(a*8)*smooth(1.35,1,y),
   w:(a:number):W=>{const S=Math.sin(a),t=smooth(.35,.95,Math.abs(S))*smooth(1.46,1.3,y)*.62,k2=smooth(1.25,1.05,y)*(1-Math.abs(S))*.5;return [J.chest,1-t-k2,S>0?J.armL:J.armR,t,J.spine,k2];}})),{n:s.n([26,16,10,7]),slot:SLOT.cloth2,pat:PAT.stripe});return;
 }
 if(id==='capelet'||id==='feather'){
  const slot=id==='feather'?SLOT.accent:SLOT.cloth2,pat=id==='feather'?PAT.feather:PAT.wool,lo=id==='feather'?1.2:1.17;
  s.loft(([[lo,.276,.182,3],[1.27,.276,.17,1],[1.36,.262,.146,2],[1.42,.2,.112,1],[1.458,.118,.082,2],[1.484,.072,.066,3]] as [number,number,number,Q][]).map(([y,x,f,k])=>({c:[0,y,-.014] as V3,x,f,b:f*1.08,q:k,v:y,k:(a:number)=>1+(id==='feather'?.05*Math.sin(a*17):.025*Math.cos(a*9))*smooth(1.42,lo,y),d:(a:number)=>[0,(id==='feather'?.02*Math.sin(a*17):0)*smooth(1.35,lo,y),0] as V3,shade:(a:number)=>1+.07*Math.cos(a*9)*smooth(1.42,lo,y),
   w:(a:number):W=>{const S=Math.sin(a),t=smooth(.3,.95,Math.abs(S))*smooth(1.47,1.32,y)*.55;return [J.chest,1-t,S>0?J.armL:J.armR,t];}})),{n:s.n([24,15,10,7]),slot,pat});
  if(id==='feather'&&q<2)s.loft([torsoRing(1.455,.02),torsoRing(1.48,.02),torsoRing(1.5,.014)],{n:12,slot:SLOT.trim,pat:PAT.motif});return;
 }
 // hanging from the shoulders down the back
 const len=id==='fur'?.72:id==='blanket'?.62:id==='shawl'?.95:.42,slot=id==='fur'?SLOT.fur:SLOT.cloth2,pat=id==='fur'?PAT.fur:id==='blanket'?PAT.stripe:PAT.wool,hem=id==='cape'&&q<3,ys=[...(q===0?[0,.06,.14,.24,.36,.5,.66,.83]:q===1?[0,.1,.25,.45,.7]:q===2?[0,.2,.55]:[0,.3]),...(hem?[.955,.955]:[]),1];
 const span=id==='shawl'?2.3:id==='blanket'?2.1:1.95;
 s.grid(ys.map((t,j)=>Array.from({length:n+1},(_,i)=>{
  const u=i/n*2-1,a=Math.PI+u*span,y=lerp(1.468,len,t),fold=Math.cos(u*13+.4)*.013*smooth(.1,.7,t),sh=smooth(0,.16,t),y0=y-Math.cos(u*Math.PI*.5)*0+(id==='fur'?Math.sin(u*9+t*3)*.018*t:0);
  const wide=lerp(.088,lerp(.25,.278,t),sh),back=lerp(.075,lerp(.135,.2,t*t),sh),S=Math.sin(a),C=Math.cos(a),x=S*(wide+fold),z=C*(C>0?back*.92:back+fold)-.022,side=smooth(.45,1,Math.abs(S))*smooth(.02,.2,t)*(1-t*.45)*.55;
  return {p:[x,y0,z] as V3,w:[J.chest,Math.max(0,(1-smooth(.05,.55,t))*(1-side)),J.cape,smooth(.05,.55,t)*(1-side),S>0?J.armL:J.armR,side] as W,slot:hem&&j>=ys.length-2?SLOT.trim:slot,pat:hem&&j>=ys.length-2?PAT.motif:pat,shade:1-.1*t+fold*7,u:x*1.4,v:y0};})),{both:true});
 // collar roll, and what closes it
 if(id==='fur')s.loft([torsoRing(1.4,.05),torsoRing(1.45,.052),torsoRing(1.49,.034),torsoRing(1.5,.012)].map((r,i)=>({...r,k:(a:number)=>1+.05*Math.sin(a*11+i),q:(i===0||i===3?3:1) as Q})),{n:s.n([18,12,8,5]),slot:SLOT.fur,pat:PAT.fur});
 else if(q<3)s.loft([torsoRing(1.442,.026),torsoRing(1.468,.028),torsoRing(1.488,.01)],{n:s.n([16,10,7,5]),slot,pat});
 if(q<2&&id==='cape'){s.ball([.075,1.425,.075],[.017,.017,.008],[J.chest,1],{n:8,slot:SLOT.metal,pat:PAT.metal});}
 void capeW;
}
// ---------------------------------------------------------------- shoes
export type ShoeId='sandal'|'moccasin'|'boot'|'tallboot'|'wraps'|'clog'|'shoe';
export function shoes(s:Surface,id:ShoeId){
 const lea=SLOT.leather,hide=PAT.hide;
 if(id==='sandal'){
  // a bare foot on a sole, with straps
  footLoft(s,{off:0,slot:SLOT.skin,pat:PAT.skin,up:.008});for(const sd of [1,-1] as const){const j=sd>0?J.footL:J.footR,x=sd*LEG_X,w:W=[j,1];
   if(s.q<=2)s.loft([[-.085,.014],[-.06,.034],[.03,.04],[.13,.052],[.18,.038],[.196,.012]].map(([z,h])=>({c:[x+sd*z*.05,.004,z] as V3,x:h,f:.007,w,tilt:[-Math.PI/2,0] as [number,number]})),{n:s.n([6,4,4,3]),slot:lea,pat:hide,capA:true,capB:true});
   if(s.q<2){s.tube([[x-sd*.047,.02,.085],[x-sd*.02,.068,.06],[x+sd*.02,.07,.058],[x+sd*.052,.02,.085]],.006,w,{n:4,slot:lea,flat:.5});s.tube([[x-sd*.04,.03,-.02],[x-sd*.03,.1,.012],[x+sd*.03,.1,.012],[x+sd*.04,.03,-.02]],.005,w,{n:4,slot:lea,flat:.5});
    s.loft([.112,.126].map(y=>legRing(sd,y,.005)),{n:8,slot:lea,pat:hide});}}return;}
 const top={moccasin:.13,shoe:.1,boot:.27,tallboot:.42,wraps:.44,clog:.09}[id],loose={moccasin:.008,shoe:.006,boot:.012,tallboot:.016,wraps:.009,clog:.004}[id],slot:Slot=id==='wraps'?SLOT.legs:id==='clog'?SLOT.wood:lea;
 footLoft(s,{off:id==='clog'?.011:.008,slot:id==='wraps'?lea:slot,pat:id==='clog'?PAT.wood:hide,toe:id==='clog'?.012:id==='tallboot'?.014:.002,up:id==='tallboot'?.02:id==='clog'?.012:0});
 if(top<=.1)return;
 for(const sd of [1,-1] as const){const ys=[.075,.115,...(top>.2?[.17,.24]:[]),...(top>.3?[.33]:[]),top];
  s.loft(ys.map((y,i)=>legRing(sd,y,loose+(i===ys.length-1?.004:0),{q:i===0||i===ys.length-1?3:i===3?2:1,shade:id==='wraps'?a=>.92+.14*(((y*17+a*.16)%1+1)%1):a=>1+.05*Math.sin(y*80+a)})),{n:s.n([12,8,6,4]),slot,pat:id==='wraps'?PAT.wool:hide});
  if(id==='wraps'&&s.q<2){const P:V3[]=[];for(let i=0;i<=(s.q===0?26:14);i++){const t=i/(s.q===0?26:14),y=lerp(.12,.43,t),r=legRing(sd,y,loose+.003),a=t*13*sd;P.push([r.c[0]+Math.sin(a)*r.x,y,r.c[2]+Math.cos(a)*r.f]);}s.tube(P,.0055,(i:number):W=>[sd>0?J.shinL:J.shinR,1],{n:3,slot:SLOT.trim,flat:.6});}
  if((id==='boot'||id==='tallboot')&&s.q<2)s.loft([top-.03,top+.004].map(y=>legRing(sd,y,loose+.008)),{n:s.n([12,8,6,4]),slot:id==='tallboot'?SLOT.trim:SLOT.fur,pat:id==='tallboot'?PAT.motif:PAT.fur});
  if(id==='moccasin'&&s.q<2)s.loft([.105,.128].map(y=>legRing(sd,y,.015)),{n:s.n([12,8,6,4]),slot:SLOT.fur,pat:PAT.fur});}
 void FOOT;
}
// ---------------------------------------------------------------- on the head
export type HeadId='turban'|'headcloth'|'feltcap'|'furcap'|'flapcap'|'cone'|'widebrim'|'plume'|'circlet'|'hood'|'fillet'|'kerchief'|'veilwrap'|'coif'|'flatcap'|'tricorn'|'tophat'|'hardhat';
const HW:W=[J.head,1],ab=(a:number)=>Math.abs(a)>Math.PI?Math.PI*2-Math.abs(a):Math.abs(a);
/** Rings about the head: y, half width, extra depth. */
const hat=(s:Surface,rows:readonly (readonly [y:number,r:number,q?:Q,z?:number])[],slot:Slot,pat:Pat,o:{k?:(a:number,i:number)=>number;d?:(a:number,i:number)=>V3;shade?:(a:number,i:number)=>number;capB?:boolean;both?:boolean;n?:readonly [number,number,number,number]}={})=>s.loft(rows.map(([y,r,q,z],i)=>({c:[0,y,(z??0)-.012] as V3,x:r,f:r*1.17,b:r*1.24,q:q??3,w:HW,k:o.k?a=>o.k!(a,i):undefined,d:o.d?a=>o.d!(a,i):undefined,shade:o.shade?a=>o.shade!(a,i):1})),{n:s.n(o.n??[22,14,9,6]),slot,pat,capB:o.capB??true,both:o.both});
const veil=(s:Surface,slot:Slot,pat:Pat,to:number,face=1.3,off=.016)=>{ // cloth from the crown over the back and shoulders
 shell(s,{line:a=>ab(a)<face?1.7:lerp(1.7,1.56,smooth(face,face+.35,ab(a))),thick:(a,t)=>off+.004*Math.sin(a*7+t*5),slot,pat});
 const m=s.n([7,5,3,2]),n=s.n([16,10,7,4]);s.grid(Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{const t=j/m,u=i/n*2-1,a=Math.PI+u*1.75,y=lerp(1.66,to,t),h=headPoint(a,Math.max(1.6,y),off),k=smooth(1.62,1.44,y),R=.12+.1*smooth(1.55,1.3,y),x=lerp(h[0],Math.sin(a)*R*1.05,k),z=lerp(h[2],Math.cos(a)*(R*.62)-.035,k),f=Math.cos(u*14)*.006*k,b=smooth(1.52,1.36,y);return {p:[x*(1+f),y-(j===m?.03*Math.cos(u*1.5):0),z+f] as V3,w:[J.head,1-b,J.chest,b*.55,J.cape,b*.45] as W,slot,pat,shade:.97+f*9,u:u*.2,v:y};})),{both:true});};
export function headwear(s:Surface,id:HeadId){
 const {cloth,cloth2,under,trim,accent,fur,wood,metal,leather}=SLOT,q=s.q;
 switch(id){
  case 'turban':{hat(s,[[1.668,.083],[1.685,.099,1],[1.712,.106],[1.742,.1,1],[1.768,.077],[1.782,.035,2]],under,PAT.weave,{k:(a,i)=>1+.028*Math.sin(a*2+i*1.9)+.012*Math.sin(a*9+i*2.6),shade:(a,i)=>.95+.12*Math.sin(a*3+i*2.1)});if(q<2)for(let k=0;k<4;k++)s.tube(Array.from({length:13},(_,i)=>{const a=i/12*Math.PI*2,y=1.688+k*.02+.012*Math.sin(a+k*1.7),r=.1+.007*Math.sin(k*1.1)-.008*k*.5;return [Math.sin(a)*r,y,Math.cos(a)*r*1.2-.014] as V3;}),.0095,HW,{n:4,slot:k%2?under:cloth2,pat:PAT.weave,shade:.96});break;}
  case 'headcloth':veil(s,under,PAT.pleat,1.4,1.15);if(q<3)hat(s,[[1.69,.0885],[1.698,.092,1],[1.709,.0885]],trim,PAT.motif,{capB:false});break;
  case 'veilwrap':veil(s,cloth2,PAT.weave,1.3,1.0);if(q<3)s.grid([1.535,1.56,1.6].map((y,j)=>Array.from({length:9},(_,i)=>{const a=(i/8*2-1)*1.5;return {p:headPoint(a,y,.012+.004*(j%2)),w:HW,slot:cloth2,pat:PAT.weave as Pat,shade:.93+.05*j,u:a*.08,v:y};})),{both:true});hat(s,[[1.68,.09],[1.7,.1,1],[1.72,.096]],cloth,PAT.weave,{capB:false,k:(a,i)=>1+.02*Math.sin(a*3+i)});break;
  case 'feltcap':hat(s,[[1.672,.084],[1.69,.0885,1],[1.72,.084,1],[1.765,.062],[1.81,.034,1],[1.835,.012]],cloth2,PAT.wool,{});hat(s,[[1.668,.09],[1.69,.094,1],[1.706,.088]],trim,PAT.motif,{capB:false});break;
  case 'furcap':hat(s,[[1.662,.094],[1.685,.106,1],[1.715,.103],[1.728,.09]],fur,PAT.fur,{capB:false,k:(a,i)=>1+.03*Math.sin(a*13+i*2)});hat(s,[[1.71,.088],[1.75,.076,1],[1.785,.046],[1.797,.02,1]],cloth2,PAT.wool);break;
  case 'flapcap':shell(s,{line:a=>ab(a)<.75?1.695:lerp(1.695,1.555,smooth(.75,1.25,ab(a))),thick:(_a,t)=>.0135+.006*t,slot:cloth2,pat:PAT.stripe});hat(s,[[1.765,.03],[1.79,.018,1],[1.815,.004]],cloth2,PAT.wool);if(q<2)for(const sd of [1,-1])s.tube([[sd*.088,1.565,.0],[sd*.094,1.5,.01],[sd*.09,1.44,.03]],[.007,.005,.007],[J.head,1],{n:4,slot:accent,pat:PAT.wool});break;
  case 'cone':hat(s,[[1.672,.225],[1.682,.222,1],[1.745,.12],[1.805,.02],[1.812,.004]],wood,PAT.wicker,{both:true,capB:false});break;
  case 'widebrim':hat(s,[[1.685,.19],[1.692,.188,1],[1.7,.092],[1.735,.087,1],[1.778,.072],[1.786,.05,1]],wood,PAT.wicker,{both:q<2,d:(a,i)=>[0,i<2?-.014*Math.cos(a*2):0,0]});if(q<3)hat(s,[[1.701,.094],[1.72,.0925]],accent,PAT.weave,{capB:false});break;
  case 'plume':{hat(s,[[1.685,.0865],[1.697,.0905,1],[1.715,.087]],trim,PAT.motif,{capB:false});const n=[9,6,4,2][q];for(let i=0;i<n;i++){const u=n>1?i/(n-1)*2-1:0,a=Math.PI+u*1.25,p=headPoint(a,1.7,.012),l=.17-.05*u*u;s.grid([0,.35,.7,1].map((t,j)=>[-1,0,1].map(v=>({p:[p[0]*(1+t*.65)+v*Math.cos(a)*[.006,.015,.017,.003][j],1.695+l*t,p[2]-t*t*.05-v*Math.sin(a)*[.006,.015,.017,.003][j]] as V3,w:HW,slot:(i%2?accent:cloth2) as Slot,pat:PAT.feather as Pat,shade:v===0?.8:1.02,u:v,v:t}))),{both:true});}break;}
  case 'circlet':hat(s,[[1.688,.086],[1.697,.0885,1],[1.708,.0865]],metal,PAT.metal,{capB:false,both:q<2});if(q<2){for(const u of [-1,0,1]){const p=headPoint(u*.42,1.7,.012);s.ball([p[0],1.712+(u===0?.013:.004),p[2]+.002],[.0075,u===0?.017:.011,.005],HW,{n:6,slot:metal,pat:PAT.metal});}s.ball([0,1.7,headPoint(0,1.7,.014)[2]],[.007,.007,.005],HW,{n:6,slot:accent,pat:PAT.metal});}break;
  case 'fillet':hat(s,[[1.686,.0855],[1.695,.088,1],[1.704,.0855]],trim,PAT.motif,{capB:false});break;
  case 'kerchief':shell(s,{line:a=>ab(a)<.8?1.71:lerp(1.71,1.56,smooth(.8,2.2,ab(a))),thick:(a)=>.017+.003*Math.sin(a*6),slot:cloth2,pat:PAT.check});if(q<3)s.grid([0,.5,1].map(t=>[-1,0,1].map(u=>({p:[u*.055*(1-t*.75),lerp(1.6,1.47,t),-.128-.012*Math.sin(t*3)] as V3,w:[J.head,1-t*.5,J.cape,t*.5] as W,slot:cloth2,pat:PAT.check as Pat,shade:.95,u:u*.05,v:t*.13}))),{both:true});break;
  case 'coif':shell(s,{line:a=>ab(a)<.8?1.703:lerp(1.703,1.56,smooth(.8,1.3,ab(a))),thick:()=>.0125,slot:under,pat:PAT.weave});if(q<2)for(const sd of [1,-1])s.tube([[sd*.078,1.565,.0],[sd*.058,1.53,.045],[sd*.012,1.507,.066]],.004,HW,{n:3,slot:under});break;
  case 'hood':{shell(s,{line:a=>ab(a)<.95?1.712:lerp(1.712,1.54,smooth(.95,1.35,ab(a))),thick:(a,t)=>.021+.012*bump(ab(a),Math.PI,.8)*(1-t),slot:cloth2,pat:PAT.wool});
   s.loft(([[1.29,.225,.15,3],[1.36,.215,.135,1],[1.42,.165,.105,2],[1.47,.098,.088,1],[1.52,.08,.082,2],[1.57,.082,.085,3]] as [number,number,number,Q][]).map(([y,x,f,k])=>({c:[0,y,-.02] as V3,x,f:f*.92,b:f*1.15,q:k,w:((a:number):W=>{const S=Math.sin(a),t=smooth(.3,.95,Math.abs(S))*smooth(1.45,1.32,y)*.5,h=smooth(1.46,1.54,y);return [J.chest,(1-t)*(1-h),J.head,h,S>0?J.armL:J.armR,t*(1-h)];}),k:(a:number)=>1+.02*Math.cos(a*7),shade:(a:number)=>.97+.06*Math.cos(a*7)})),{n:s.n([20,12,8,6]),slot:cloth2,pat:PAT.wool,...(q<3?{arc:[.0,Math.PI*2] as const}:{})});if(q<3)s.tube([[0,1.7,-.12],[0,1.66,-.165],[0,1.57,-.19],[.01,1.48,-.185]],[.04,.028,.016,.007],(i:number):W=>i<2?HW:[J.head,.6,J.cape,.4],{n:s.n([8,5,4,3]),slot:cloth2,pat:PAT.wool});break;}
  case 'flatcap':hat(s,[[1.69,.088],[1.7,.1,1],[1.722,.112],[1.742,.1,1],[1.752,.05]],cloth2,PAT.wool,{d:(a,i)=>[0,i>1?-.008*Math.cos(a):0,.004*i]});if(q<3)s.grid([0,1].map(j=>Array.from({length:7},(_,i)=>{const a=(i/6*2-1)*1.0;const p=headPoint(a,1.69,.012+j*.05*Math.cos(a*1.4));return {p:[p[0],1.695-j*.012,p[2]] as V3,w:HW,slot:cloth2,pat:PAT.wool as Pat,shade:.85,u:a*.1,v:j*.05};})),{both:true});break;
  case 'tricorn':hat(s,[[1.688,.088],[1.72,.087,1],[1.765,.074],[1.775,.05,1]],leather,PAT.wool);hat(s,[[1.69,.09],[1.692,.13,1],[1.735,.155]],leather,PAT.wool,{both:true,capB:false,k:(a,i)=>i===2?1-.28*Math.max(0,-Math.cos(a*3))**1:1,d:(a,i)=>[0,i===2?.02*Math.cos(a*3+Math.PI):0,0]});if(q<2)s.tube(Array.from({length:19},(_,i)=>{const a=i/18*Math.PI*2,r=.155*(1-.28*Math.max(0,-Math.cos(a*3)));return [Math.sin(a)*r,1.737+.02*Math.cos(a*3+Math.PI),Math.cos(a)*r*1.17-.012] as V3;}),.0035,HW,{n:3,slot:trim});break;
  case 'tophat':hat(s,[[1.688,.135],[1.692,.133,1],[1.697,.09],[1.78,.086,1],[1.85,.093],[1.852,.05,1]],leather,PAT.wool,{both:q<2,d:(a,i)=>[0,i<2?.012*Math.sin(a)**2:0,0]});hat(s,[[1.699,.0925],[1.722,.09]],accent,PAT.weave,{capB:false});break;
  case 'hardhat':hat(s,[[1.68,.1],[1.686,.092,1],[1.72,.09],[1.76,.066,1],[1.783,.03]],trim,PAT.metal);if(q<3)s.grid([0,1].map(j=>Array.from({length:7},(_,i)=>{const a=(i/6*2-1)*.95,p=headPoint(a,1.685,.014+j*.04*Math.cos(a*1.5));return {p:[p[0],1.686-j*.006,p[2]] as V3,w:HW,slot:trim,pat:PAT.metal as Pat,shade:.92,u:0,v:0};})),{both:true});break;
 }
}
void armAt;
