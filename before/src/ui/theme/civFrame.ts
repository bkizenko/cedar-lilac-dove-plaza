/** A people's own interface: every panel edge is made from what they build with, their pattern, their colours and the outline of their work.
 * Pure numbers in, pixels out (RGBA), so any generated people has its own and nothing is drawn by hand. Presentation only. */
import type {Motif} from '@/scene/cultureGrammar';
export type FrameStuff='wood'|'stone'|'cloth'|'plaster';
export type FrameOutline='rect'|'log'|'step'|'round';
export type FrameDress={stuff:FrameStuff;motif:Motif;outline:FrameOutline;/** the stuff itself */base:string;/** raised pattern */raised:string;/** ground behind the pattern */ground:string;/** where text stands */field:string;/** fine lines */metal:string;/** pattern painted flat on its ground, or carved out of the stuff */painted:boolean;relief:number;fringe:boolean};
export type FrameShape={width:number;height:number;/** pattern band width */band:number;sides:'all'|'top'|'bottom'|'both'|'none';seed?:number;scale?:number;/** 0 = full colours, 1 = pattern and lines sink into the stuff they are cut from; everyday panels stay quiet */calm?:number};
type Fn=(u:number,v:number)=>number;
const clamp=(x:number,a=0,b=1)=>x<a?a:x>b?b:x,mix=(a:number,b:number,t:number)=>a+(b-a)*t,ss=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const frac=(x:number)=>x-Math.floor(x),tri=(x:number)=>Math.abs(frac(x)-.5)*2,TAU=Math.PI*2,stroke=(d:number,w=.13)=>1-ss(w,w+.07,Math.abs(d));
const rgb=(h:string)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function rnd(x:number,y:number,s:number){let h=(x*374761393+y*668265263+s*1274126177)|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x:number,y:number,s:number){const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(rnd(i,j,s),rnd(i+1,j,s),a),mix(rnd(i,j+1,s),rnd(i+1,j+1,s),a),b);}
const fbm=(x:number,y:number,s:number)=>noise(x,y,s)*.55+noise(x*2.1,y*2.1,s+1)*.28+noise(x*4.3,y*4.3,s+2)*.17;
const spiral=(x:number,y:number,turns:number,r:number)=>{const d=Math.hypot(x,y),a=frac(Math.atan2(y,x)/TAU),k=d/r*turns;return d>r?0:stroke((frac(k-a)-.5)*.42,.10);};
/** One tile per band-width along the edge: u along, v across 0..1, raised height 0..1. */
export const PATTERN:Record<Motif,Fn>={
 zigzag:(u,v)=>stroke(v-(.18+.64*tri(u))),
 radiate:(u,v)=>ss(-.05,.05,(1-tri(u))*.86-(v-.1))*ss(.05,.12,v),
 knot:(u,v)=>{let h=0;for(const p of [0,.5]){const c=.5+.27*Math.sin((u+p)*TAU),d=Math.abs(v-c),over=.6+.4*Math.cos((u+p)*TAU);h=Math.max(h,(1-ss(.1,.2,d))*over*Math.sqrt(clamp(1-(d/.2)**2)));}return h;},
 meander:(u,v)=>{const x=frac(u),on=(a:number,b:number,c:number,d:number)=>x>=a&&x<b&&v>=c&&v<d;return on(0,.14,.14,.86)||on(0,.86,.14,.28)||on(.72,.86,.14,.72)||on(.3,.86,.58,.72)||on(.3,.44,.42,.72)||on(0,1,.8,.92)?1:0;},
 stepped:(u,v)=>{const q=Math.floor((1-tri(u))*4)/4;return v>.86-.7*q&&v<.88?1:0;},
 wave:(u,v)=>Math.max(stroke(v-(.5+.2*Math.sin(u*TAU)),.07),stroke(Math.hypot(frac(u+.25)-.5,(v-.42)*.9),.06)),
 spiral:(u,v)=>Math.max(spiral(frac(u)-.5,v-.5,2,.42),stroke(v-.93,.03)),
 scroll:(u,v)=>{const up=Math.floor(u)&1,y=up?1-v:v;return Math.max(spiral(frac(u)-.5,y-.44,1.6,.36),stroke(y-(.5+.36*Math.sin(frac(u)*Math.PI)),.05));},
 lozenge:(u,v)=>{const d=Math.abs(frac(u)-.5)+Math.abs(v-.5);return Math.max(stroke(d-.38,.055),1-ss(.10,.15,d));},
 dots:(u,v)=>Math.max(1-ss(.2,.26,Math.hypot(frac(u)-.5,v-.5)),1-ss(.06,.10,Math.hypot(frac(u+.5)-.5,v-.24)),1-ss(.06,.10,Math.hypot(frac(u+.5)-.5,v-.76))),
 comb:(u,v)=>Math.max(stroke(v-.2,.05),v>.2&&v<.84?stroke((frac(u*3)-.5)/3,.05):0),
 lattice:(u,v)=>Math.max(stroke(frac(u+v)-.5,.06),stroke(frac(u-v)-.5,.06)),
 chevron:(u,v)=>stroke(frac(u*1.5+Math.abs(v-.5)*1.1)-.5,.14)*ss(.06,.1,v)*(1-ss(.9,.94,v)),
 cloud:(u,v)=>{let d=9;for(const [x,y,r] of [[.24,.6,.17],[.5,.44,.23],[.76,.6,.17]])d=Math.min(d,Math.abs(Math.hypot(frac(u)-x,v-y)-r));return Math.max(stroke(d,.035)*(v<.78?1:0),stroke(v-.78,.035));},
 reed:(u,v)=>{const x=frac(u*3)-.5,tie=Math.abs(v-.5)<.1;return tie?.95:Math.sqrt(clamp(1-(x*2.1)**2))*(v>.06&&v<.94?1:0);},
 feather:(u,v)=>{const x=frac(u)-.5,w=.42*Math.sqrt(clamp((v-.06)/.88))*(1-ss(.8,.96,v));return Math.abs(x)<w?.45+.55*Math.max(stroke(x,.02),stroke(frac((v+Math.abs(x)*.7)*7)-.5,.18)):0;},
};
const rosette:Fn=(u,v)=>{const x=u-.5,y=v-.5,r=Math.hypot(x,y),a=Math.atan2(y,x);return Math.max(1-ss(.08,.12,r),r>.15?1-ss(0,.1,r-(.24+.13*Math.cos(a*8))):0);};
/** Distance from the outline in pixels; positive is inside. */
function within(x:number,y:number,w:number,h:number,outline:FrameOutline,b:number){
 const nx=Math.min(x,w-1-x),ny=Math.min(y,h-1-y),d=Math.min(nx,ny);
 if(outline==='log'&&nx<b){const lane=h/Math.max(2,Math.round(h/(b*1.5))),r=((y%lane)-lane/2)/(lane/2),k=b*.42;return Math.min(d,nx-k*Math.abs(r)**3,(1-Math.abs(r))*lane*.5+(nx>k?1:0));}
 if(outline==='step'){const s=b*.45;return Math.min(d,Math.max(nx-s*2,ny-s*2,Math.min(nx-s,ny-s)));}
 if(outline==='round'){const r=b*.9;if(nx<r&&ny<r)return r-Math.hypot(r-nx,r-ny);}
 return d;
}
/** RGBA pixels for one panel. About 40 ns a pixel; callers keep the result (civTheme.ts). */
export function paintFrame(dress:FrameDress,shape:FrameShape):{width:number;height:number;data:Uint8ClampedArray<ArrayBuffer>}{
 const s=shape.scale??1,W=Math.max(8,Math.round(shape.width*s)),H=Math.max(8,Math.round(shape.height*s)),b=shape.band*s,lip=5*s,line=3*s,seed=shape.seed??1,D=new Uint8ClampedArray(W*H*4);
 const calm=clamp(shape.calm??0),base=rgb(dress.base),sink=(h:string,k:number)=>rgb(h).map((c,i)=>mix(c,base[i],calm*k)),raised=sink(dress.raised,.62),ground=sink(dress.ground,.45),field=rgb(dress.field),metal=sink(dress.metal,.5),Z=new Float32Array(W*H),T=new Uint8Array(W*H),M=new Float32Array(W*H),I=new Float32Array(W*H),motif=PATTERN[dress.motif]??PATTERN.zigzag,stuff=dress.stuff,sides=shape.sides,corner0=Math.max(b,12*s);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x,d=within(x,y,W,H,dress.outline,corner0);I[i]=d;if(d<0)continue;
  let z=Math.min(d,lip)/lip*3.2*s,t=0;const l=x,r=W-1-x,u=y,q=H-1-y,lr=Math.min(l,r),tb=Math.min(u,q),m=Math.min(lr,tb),flat=tb<=lr,along=flat?x-W/2:y-H/2,bi=lip+line,be=bi+b;
  const has=sides==='all'||flat&&(sides==='both'||sides==='bottom'&&q<u||sides==='top'&&u<q);
  if(m>=lip&&m<bi){t=3;z+=1.3*s*Math.sin(Math.PI*(m-lip)/line);}
  else if(has&&m>=bi&&m<be){t=1;const k=lr<be&&tb<be?rosette((lr-bi)/b,(tb-bi)/b):motif(along/b,(m-bi)/b);M[i]=k;z+=k*dress.relief*s-(k<.05?.6*s:0);}
  else if(has&&m>=be&&m<be+line){t=3;z+=1.2*s*Math.sin(Math.PI*(m-be)/line);}
  else if(m>=bi){t=2;z-=2.4*s*ss(0,5*s,m-(has?be+line:bi));}
  if(stuff==='wood'){const a=flat||t===2?y:x,n=flat||t===2?x:y;z+=(fbm(n*.006/s,a*.22/s,seed)-.5)*(t===2?1.1:2)*s+(noise(n*.02/s,a*.9/s,seed+7)-.5)*.7*s;}
  else if(stuff==='stone')z+=(fbm(x*.09/s,y*.09/s,seed)-.5)*1.8*s+(rnd(x,y,seed)-.5)*.5*s-(noise(x*.35/s,y*.35/s,seed+4)>.8?.9*s:0);
  else if(stuff==='cloth'){const p=2.6*s;z+=(((Math.floor(x/p)+Math.floor(y/p))&1)?Math.sin(frac(x/p)*Math.PI):Math.sin(frac(y/p)*Math.PI))*.75*s+(fbm(x*.02/s,y*.02/s,seed)-.5)*2*s;}
  else z+=(fbm(x*.03/s,y*.05/s,seed)-.5)*2.2*s+(rnd(x,y,seed)-.5)*.25*s;
  Z[i]=z;T[i]=t;
 }
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const i=y*W+x;if(I[i]<=0)continue;const zx=Z[x<W-1?i+1:i]-Z[x?i-1:i],zy=Z[y<H-1?i+W:i]-Z[y?i-W:i];let nx=-zx*.55/s,ny=-zy*.55/s;const n=1/Math.hypot(nx,ny,1);nx*=n;ny*=n;
  const light=clamp(nx*-.48+ny*-.62+n*.62,0,1.3),shine=Math.max(0,nx*-.32+ny*-.42+n*.85),t=T[i],k=M[i],isMetal=t===3;
  const vary=stuff==='wood'?.72+.55*fbm(x*.008/s,y*.16/s,seed+3):stuff==='stone'?.8+.36*fbm(x*.02/s,y*.05/s,seed+3):.86+.26*fbm(x*.02/s,y*.02/s,seed+3);
  const own=1-.35*calm;const lit=(isMetal?.38+.72*light:.22+1.02*light)*(isMetal?1:vary)*(t===2?.78+.22*ss(0,14*s,I[i]-(b+lip+line*2)):1),gloss=isMetal?shine**26*170:shine**(stuff==='cloth'?4:12)*(stuff==='wood'?20:stuff==='cloth'?6:12),e=dress.painted?ss(.25,.55,k):ss(.2,.6,k);
  for(let j=0;j<3;j++){const c=t===3?metal[j]:t===1?mix(dress.painted?ground[j]:base[j]*.55,raised[j],e):t===2?field[j]:base[j];D[i*4+j]=t===2?c*lit+gloss:c*lit*own+gloss*own;}
  D[i*4+3]=clamp(I[i]/1.2)*255;
 }
 return {width:W,height:H,data:D};
}
