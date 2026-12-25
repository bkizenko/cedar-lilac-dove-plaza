/** Towers and halls that name a people from far away: one tall form for each, used by halls, sanctuaries, schools and bell towers in every later age. */
import type {CivId} from '../../civStyles';
import type {LateContext} from './index';
import type {Front,Mat} from './kit';
import {MAT as M,roofOn} from './homes';
import type {RoofKind} from './styles';
export type Top={y:number;top:number;w:number;d:number;rise:number;flat:boolean};
/** The people's own roof for a hall; gardens and canopies are for homes only. */
export const hallRoof=(c:LateContext):RoofKind=>{const r=c.s.roofKind.find(q=>q!=='garden'&&q!=='canopy'&&q!=='flat')??(c.civ==='sahelan'?'pinnacle':c.civ==='sandrill'||c.civ==='nilemark'?'crenel':c.civ==='hanrei'?'flare':c.civ==='tigrane'||c.civ==='vedara'||c.civ==='steppan'?'domes':c.civ==='kaaltun'?'flat':'hip');return r;};
/** A storeyed block in the people's manner. Returns what is on top. */
export function block(c:LateContext,w:number,d:number,x:number,z:number,o:{floors?:number;gh?:number;fh?:number;ground?:Front|null;win?:Front;sides?:Front|null;back?:Front|null;roof?:RoofKind|null;mat?:Mat;y?:number;base?:boolean;bands?:boolean}={}):Top{
 const {k,s}=c,n=o.floors??1,gh=o.gh??2.9,fh=o.fh??2.5,win=o.win??{k:s.win,bay:s.bay*1.1},m=o.mat??M.wall,y0=o.y??0,sides=o.sides===undefined?win:o.sides,back=o.back===undefined?win:o.back;
 if(o.base!==false&&!y0)k.box(M.base,w+.2,.34,d+.2,x,0,z,2);
 k.body(m,w,gh,d,x,y0,z,{f:o.ground===undefined?{k:s.ground,bay:1.7}:o.ground,b:back,sides},1);let y=y0+gh;
 if(n>1){k.body(s.upper?M.upper:m,w,fh*(n-1),d,x,y,z,{f:win,b:back,sides},n-1);if(o.bands!==false)k.box(M.trim,w+.12,.16,d+.12,x,y-.08,z,1);y+=fh*(n-1);}
 return o.roof===null?{y,top:y,w,d,rise:0,flat:true}:roofOn(k,s,o.roof??hallRoof(c),w,d,x,y,z,c.look,s.upper&&n>1?M.upper:m);
}
/** The people's tower. b = width at the foot, h = height of the shaft; the crown comes on top. */
export function tower(c:LateContext,x:number,z:number,b:number,h:number,o:{y?:number;clock?:boolean;open?:boolean;mat?:Mat}={}):number{
 const {k,s}=c,y=o.y??0,m=o.mat??M.wall,win:Front={k:s.win==='timberCross'?'pointed':s.win,n:1},bell:Front={k:'openArch',n:b>2?2:1},rows=Math.max(1,Math.round(h/3));
 const shaft=(w:number,hh:number,yy:number,f:Front=win,r=rows)=>k.body(m,w,hh,w,x,yy,z,{all:f},r);
 const face=(yy:number,w:number,r=.42)=>{if(o.clock)for(const [dx,dz,a] of [[0,1,0],[1,0,Math.PI/2]] as const)k.cyl(M.trim,r*2,.1,x+dx*(w/2+.0),yy,z+dz*(w/2+.0),1,12,r*2,[Math.PI/2,a,0]);};
 const kind:Record<CivId,()=>number>={
  aureline:()=>{shaft(b,h,y);k.box(M.trim,b+.25,.22,b+.25,x,y+h-.1,z);face(y+h-1.5,b);k.body(m,b*.94,1.9,b*.94,x,y+h+.1,z,{all:bell},1);k.box(M.trim,b+.25,.18,b+.25,x,y+h+2,z);k.shape('pyramid',M.roof,b+.3,b*.75,b+.3,x,y+h+2.15,z);return y+h+2.15+b*.75;},
  brythen:()=>{shaft(b,h,y);face(y+h-1.2,b);k.body(m,b,1.8,b,x,y+h,z,{all:{k:'pointedArch',n:b>1.8?2:1}},1);k.box(M.trim,b+.2,.2,b+.2,x,y+h+1.75,z);for(const sx of [-1,1])for(const sz of [-1,1])k.shape('cone',M.trim,.3,.9,.3,x+sx*b*.46,y+h+1.9,z+sz*b*.46,1,undefined,4);k.shape('pyramid',M.sheet,b*.96,b*2.1,b*.96,x,y+h+1.9,z);return y+h+1.9+b*2.1;},
  rusvolt:()=>{shaft(b,h,y);face(y+h-1.2,b);k.box(M.trim,b+.3,.24,b+.3,x,y+h-.1,z);k.shape('pyramid',M.roof,b*1.05,b*1.5,b*1.05,x,y+h+.1,z);const t=y+h+b*1.25;k.cyl(M.trim,b*.42,.55,x,t,z,2,8);k.lathe(M.accent,[[b*.18,0],[b*.36,b*.22],[b*.34,b*.42],[b*.12,b*.7],[0,b*.98]],x,t+.5,z,9);return t+.5+b;},
  skoldar:()=>{let w=b,yy=y,hh=h*.5;for(let i=0;i<3;i++){k.body(M.board,w,hh,w,x,yy,z,{all:i<2?{k:'slit',n:2}:{k:'openBay',n:1}},1);yy+=hh;k.box(M.roof,w*1.42,.5,w*1.42,x,yy-.08,z,2,undefined,[.62,.62]);yy+=.34;w*=.7;hh=h*.24;}k.shape('pyramid',M.roof,w*1.5,w*2.4,w*1.5,x,yy-.3,z);const tip=yy-.3+w*2.4;k.beam(M.trim,[x,tip-w*.45,z],[x+.1,tip+Math.max(.35,w*.5),z],.09,1);return tip+.3;},
  hanrei:()=>{let w=b,yy=y,n=Math.max(2,Math.round(h/2.6));const hh=h/n*.86;for(let i=0;i<n;i++){k.body(m,w,hh,w,x,yy,z,{all:{k:i?'paperScreen':s.ground==='shop'?'lattice':s.ground,n:2}},1);yy+=hh;k.box(M.timber,w*1.34,.1,w*1.34,x,yy-.06,z,1);k.box(M.roof,w*1.42,.42,w*1.42,x,yy+.02,z,2,undefined,[.62,.62]);yy+=.36;w*=.86;}k.shape('pyramid',M.roof,w*1.05,w*.7,w*1.05,x,yy,z);k.cyl(M.accent,.16,1.3,x,yy+w*.6,z,1,6,.04);return yy+w*.6+1.3;},
  vedara:()=>{shaft(b,h,y,{k:'jali',n:1});k.box(M.trim,b*1.3,.16,b*1.3,x,y+h-.1,z);const t=y+h+.05;for(const sx of [-1,1])for(const sz of [-1,1])k.box(m,.2,1.5,.2,x+sx*b*.4,t,z+sz*b*.4);k.box(M.trim,b*1.2,.16,b*1.2,x,t+1.5,z);const e=k.dome(M.roof,b*.98,x,t+1.64,z,1,2,.35);k.cyl(M.accent,.12,.6,x,e-.1,z,1,5,.03);return e+.5;},
  nilemark:()=>{shaft(b,h*.5,y,{k:'slit',n:1});k.box(M.trim,b*1.24,.2,b*1.24,x,y+h*.5-.05,z);k.cyl(m,b*.86,h*.36,x,y+h*.5+.1,z,2,8,b*.8);k.box(M.trim,b*1.04,.18,b*1.04,x,y+h*.86+.05,z,2);const t=y+h*.86+.2;k.cyl(m,b*.52,h*.14+.6,x,t,z,2,8);const e=k.dome(M.trim,b*.6,x,t+h*.14+.55,z,1.1,2,.4,9);return e;},
  tigrane:()=>{let w=b*1.15,yy=y;const n=4,hh=h/n;for(let i=0;i<n;i++){k.cyl(m,w,hh,x,yy,z,2,12,w*.94);k.cyl(M.trim,w*1.0,.14,x,yy+hh-.1,z,1,12);k.pane({k:'pointed',n:1},'f',w*.34,hh*.7,x,yy+hh*.12,z+w*.5,m,1);yy+=hh;w*=.8;}return k.dome(M.trim,w*1.1,x,yy,z,1,2,.3);},
  sahelan:()=>{k.box(m,b*1.1,h,b*1.1,x,y,z,2,undefined,[.7,.7]);for(let j=1;j<Math.max(2,Math.round(h/1.7));j++)for(let i=0;i<3;i++)k.cyl(M.timber,.1,b*1.5,x-b*.28+i*b*.28,y+j*1.6,z-b*.75,i===1?1:0,5,.1,[Math.PI/2,0,0]);k.shape('cone',m,b*.7,b*1.2,b*.7,x,y+h-.05,z,2,undefined,7);k.lathe(M.trim,[[.1,0],[.18,.16],[.12,.34],[0,.42]],x,y+h+b*1.1,z,7,1);return y+h+b*1.1+.4;},
  quillan:()=>{k.box(M.base,b*1.2,h*.6,b*1.2,x,y,z,2,undefined,[.88,.88]);k.pane({k:'trapezoid',n:1},'f',b*.6,1.9,x,y+h*.12,z+b*.56,M.base,1);k.body(m,b,h*.4,b,x,y+h*.6,z,{all:{k:'openArch',n:2}},1);k.box(M.trim,b*1.2,.18,b*1.2,x,y+h,z);k.shape('pyramid',M.roof,b*1.25,b*.8,b*1.25,x,y+h+.16,z);return y+h+.16+b*.8;},
  kaaltun:()=>{let w=b*1.5,yy=y;const n=4;for(let i=0;i<n;i++){k.box(M.base,w,h*.6/n,w,x,yy,z,2,undefined,[.93,.93]);yy+=h*.6/n;w*=.86;}k.body(m,w*.86,h*.4,w*.8,x,yy,z,{f:{k:'trapezoid',n:1},sides:{k:'slit',n:1}},1);yy+=h*.4;k.box(M.trim,w,.2,w*.94,x,yy-.02,z);k.box(M.accent,w*.8,b*.8,.34,x,yy+.15,z,2,undefined,[.7,1]);k.pane({k:'jali',n:3,ny:2},'f',w*.56,b*.6,x,yy+.22,z+.17,M.accent,1);return yy+.15+b*.8;},
  mekhari:()=>{let w=b,yy=y;const n=Math.max(2,Math.round(h/2.8)),hh=h/n*.8;for(let i=0;i<n;i++){k.body(i?M.board:m,w,hh,w,x,yy,z,{all:{k:i?'lattice':s.ground,n:1}},1);yy+=hh;const last=i===n-1;if(!last){k.box(M.roof,w*1.5,.55,w*1.5,x,yy-.06,z,2,undefined,[.56,.56]);yy+=.4;w*=.84;}}
   roofOn(k,{...s,win:'boards'},'saddle',w,w*1.35,x,yy,z,c.look,M.board);return yy+w;},
  steppan:()=>{shaft(b,h,y,{k:'lattice',n:1});k.box(M.trim,b*1.2,.3,b*1.2,x,y+h-.1,z);k.cyl(M.trim,b*.9,.4,x,y+h+.18,z,2,10);const e=k.dome(M.roof,b*1.06,x,y+h+.55,z,.95,2,.12);k.cyl(M.accent,.12,.7,x,e-.05,z,1,5,.03);return e+.6;},
  sandrill:()=>{const n=Math.max(2,Math.round(h/2.4));k.body(m,b*1.06,h*.5,b*1.06,x,y,z,{all:{k:'slit',n:1}},Math.ceil(n/2));k.body(s.upper?M.upper:m,b*.98,h*.5,b*.98,x,y+h*.5,z,{all:{k:'fanlight',n:b>1.8?2:1}},Math.ceil(n/2));for(let i=1;i<n;i++)k.box(M.trim,b*1.08,.13,b*1.08,x,y+i*h/n,z,i%2?1:2);const t=k.flat(M.trim,M.roof,b,b,x,y+h,z,.45);for(const sx of [-1,1])for(const sz of [-1,1])k.box(M.trim,.28,.45,.28,x+sx*b*.42,t+.15,z+sz*b*.42,1,undefined,[.4,.4]);return t+.6;},
 };
 return kind[c.civ]();
}
export const steps=(c:LateContext,w:number,z:number,n=3,x=0)=>{for(let i=0;i<n;i++)c.k.box(M.base,w-i*.0,.14*(n-i),.3,x,0,z+i*.28,i?1:2);};
/** Free-standing columns with a beam, or arches where the people builds arches. */
export function portico(c:LateContext,w:number,x:number,z:number,h:number,out:number,n:number,gable=true){
 const {k}=c,round=c.civ!=='hanrei'&&c.civ!=='mekhari'&&c.civ!=='skoldar'&&c.civ!=='steppan',m:Mat=round?M.trim:M.timber;
 k.box(M.base,w+.3,.3,out+.2,x,0,z+out/2,2);k.row(n,x-w/2+.2,x+w/2-.2,cx=>round?k.cyl(m,.36,h-.3,cx,.3,z+out-.2,2,8,.3):k.box(m,.24,h-.3,.24,cx,.3,z+out-.2,2));
 k.box(m,w+.2,.34,out+.1,x,h,z+out/2,2);if(gable)k.gable(M.roof,M.trim,w+.1,out,x,h+.32,z+out/2,'z',w*.2,.14,2,.1,.1);
}
