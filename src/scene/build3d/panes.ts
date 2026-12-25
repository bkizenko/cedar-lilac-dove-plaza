/** Whole house fronts in one flat quad. A pane is two triangles; the building shader draws the windows on it: frames, bars, arches, shutters,
 *  shop fronts, half-timbering, screens, ribbed metal, solar cells. Every window has its own number, so at night some are lit and some are dark,
 *  on every distance level, with no lamp and no extra triangles. Pure data and maths: the game shader (paneGLSL) and the picture tool
 *  (samplePane) read the same table, so a row added here shows in both. */
export type PaneKind=keyof typeof PANE_KINDS;
export type PaneFrame=keyof typeof PANE_FRAMES;
/** On a Part: which front, how many windows across and up, the colour of its joinery. */
export type PaneSpec={kind:PaneKind;nx:number;ny:number;frame?:PaneFrame};
/** Joinery colours: frames, bars, shutters. */
export const PANE_FRAMES={white:'#e9e6dc',cream:'#d8c9a0',green:'#2f5a45',brown:'#5b3c24',black:'#23211f',blue:'#3b6a8f',red:'#8c3a2a',bronze:'#7d6a4c'} as const;
type Row={/** 0 window in a wall, 1 timber frame, 2 solar cells, 3 ribbed sheet, 4 glass wall, 5 pierced screen, 6 slats, 7 open arch, 8 shop front, 9 bands, 10 cushions, 11 big doors, 12 boards, 13 porthole */t:number;
 /** window width and height as a share of its bay, and where its sill stands */w:number;h:number;y:number;
 /** head: 0 flat, 1 round, 2 pointed, 3 narrower at the top, 4 low curve */a:number;/** bars across and up */mx:number;my:number;
 /** frame and stone surround, metres */f:number;s:number;/** shutters or side boards, metres (0 none) */sh:number;/** share of windows lit at night, and how white the light is */lit:number;tone:number;/** what closes the opening: 0 glass, 1 nothing (dark), 2 oiled cloth, 3 wooden lattice, 4 board shutters, some shut, 5 paper or thin alabaster */fill:number};
const K=(t:number,w:number,h:number,y:number,a:number,mx:number,my:number,f:number,s:number,sh=0,lit=.45,tone=.15,fill=0):Row=>({t,w,h,y,a,mx,my,f,s,sh,lit,tone,fill});
export const PANE_KINDS={
 slit:K(0,.16,.42,.34,0,1,1,.03,.05,0,.35,.0,1),
 smallShuttered:K(0,.32,.38,.34,0,1,1,.04,.04,.0,.45,.0,4),
 darkArch:K(0,.30,.48,.30,1,1,1,.04,.09,0,.45,.0,1),
 oiled:K(0,.32,.38,.34,0,2,2,.045,.04,0,.55,.0,2),
 leaded:K(0,.40,.44,.30,0,5,6,.045,.06,0,.55,.05,0),
 alabaster:K(0,.44,.62,.22,1,3,4,.03,.10,0,.6,.0,5),
 casement:K(0,.40,.46,.30,0,2,3,.045,.06,0,.5,.05),
 lattice:K(0,.50,.42,.31,0,1,1,.045,.05,0,.5,.0,3),
 arched:K(0,.42,.62,.22,1,2,3,.05,.09,0,.5,.05),
 pointed:K(0,.36,.66,.20,2,2,3,.05,.09,0,.45,.05),
 fanlight:K(0,.46,.68,.20,1,3,4,.03,.10,0,.55,.0),
 trapezoid:K(0,.34,.46,.28,3,1,1,.04,.10,0,.4,.0,1),
 sash:K(0,.42,.56,.24,0,2,4,.045,.07,0,.55,.15),
 sashShuttered:K(0,.36,.58,.22,0,2,4,.045,.05,.22,.55,.1),
 louvred:K(0,.42,.64,.18,4,2,2,.05,.07,.24,.5,.1),
 french:K(0,.44,.74,.10,0,2,4,.05,.06,.2,.55,.15),
 lunetteTall:K(0,.50,.76,.12,4,2,4,.05,.10,0,.55,.15),
 paperScreen:K(0,.76,.56,.22,0,5,3,.035,.05,0,.7,.0,5),
 roshanScreen:K(5,.86,.80,.10,0,9,9,.05,.03,0,.6,.0),
 jali:K(5,.62,.66,.18,1,7,8,.05,.08,0,.5,.0),
 factorySash:K(0,.68,.66,.18,4,5,6,.035,.05,0,.7,.35),
 ribbon:K(0,.96,.44,.32,0,2,1,.05,.0,0,.6,.45),
 steelWindow:K(0,.66,.52,.26,0,3,3,.035,.0,0,.6,.35),
 slabWindow:K(0,.62,.46,.30,0,2,1,.05,.02,0,.6,.35),
 loggia:K(7,.80,.74,.06,0,2,1,.05,.0,0,.55,.3),
 glassWall:K(4,1,1,0,0,1,2,.05,.0,0,.6,.6),
 officeGrid:K(4,1,1,0,0,2,1,.09,.0,0,.75,.7),
 garden:K(4,1,1,0,0,2,2,.06,.0,0,.6,.3),
 deepReveal:K(0,.44,.60,.20,0,1,1,.03,.12,0,.55,.35),
 fins:K(6,.92,.86,.08,0,7,1,.05,.0,0,.5,.4),
 slats:K(6,1,1,0,0,1,9,.05,.0,0,.0,.0),
 timberCross:K(1,.34,.34,.40,0,2,3,.045,.0,0,.5,.0,2),
 timberLeaded:K(1,.42,.42,.36,0,2,3,.045,.0,0,.55,.05,0),
 timberBrace:K(1,.0,.0,.36,0,1,1,.045,.0,0,.0,.0),
 openArch:K(7,.74,.86,.0,1,1,1,.06,.06,0,.5,.1),
 pointedArch:K(7,.74,.88,.0,2,1,1,.06,.06,0,.5,.1),
 openBay:K(7,.86,.84,.0,0,1,1,.08,.0,0,.6,.1),
 shop:K(8,.90,.86,.0,0,3,2,.05,.0,0,.8,.35),
 tradeCounter:K(8,.84,.80,.0,0,2,1,.07,.0,0,.7,.0),
 bigDoors:K(11,.86,.90,.0,0,2,1,.07,.05,0,.0,.0),
 bayDoor:K(11,.86,.86,.0,0,1,8,.05,.0,0,.0,.0),
 solar:K(2,.96,.94,.03,0,6,10,.03,.0,0,.0,.0),
 ribbed:K(3,1,1,0,0,1,1,.0,.0,0,.0,.0),
 boards:K(12,1,1,0,0,1,1,.0,.0,0,.0,.0),
 bands:K(9,1,1,0,0,1,1,.0,.0,0,.0,.0),
 cushion:K(10,1,1,0,0,1,1,.07,.0,0,.8,.45),
 porthole:K(13,.5,.5,.3,1,1,1,.06,.04,0,.7,.5),
 /** no windows: just the wall or roof itself, in two triangles */plain:K(14,1,1,0,0,1,1,0,0,0,0,0),
 vents:K(6,.7,.5,.3,0,1,6,.05,.05,0,.0,.0),
 /** an opening with nothing in it yet, or nothing left in it: never a lamp */bareHole:K(0,.40,.50,.28,0,1,1,.03,.05,0,.0,.0,1),
 bareArch:K(7,.74,.84,.0,0,1,1,.06,.0,0,.0,.0),
} as const satisfies Record<string,Row>;
export const PANE_KIND_IDS=Object.keys(PANE_KINDS) as PaneKind[];
export const PANE_FRAME_IDS=Object.keys(PANE_FRAMES) as PaneFrame[];
const KIND_INDEX=new Map(PANE_KIND_IDS.map((k,i)=>[k,i])),FRAME_INDEX=new Map(PANE_FRAME_IDS.map((k,i)=>[k,i]));
/** Bay sizes travel in steps of 10 cm, up to 12.7 m. They only size frames, bars and the wall texture; the windows themselves are placed by the
 *  bay count in the texture coordinates, so rounding never shifts a window. */
const STEP=.1,size=(m:number)=>Math.max(1,Math.min(127,Math.round(m/STEP)));
/** Codes start here; smaller values of the attribute stay wood grain. The largest code is under 2^24, so a float holds it exactly. */
export const PANE_BASE=1024;
/** One whole number that says everything about the front except its bay count. */
/** `fine` = the wall is laid in small bricks. Bay height keeps 6 bits (0.2 m steps), the freed bit says fine. */
export function paneCode(spec:PaneSpec,w:number,h:number,fine=false){
 const k=KIND_INDEX.get(spec.kind)!,f=FRAME_INDEX.get(spec.frame??'white')!;
 return PANE_BASE+((k*8+f)*128+size(w/Math.max(1,spec.nx)))*128+Math.max(1,Math.min(63,Math.round(h/(spec.ny||1)/(2*STEP))))*2+(fine?1:0);
}
export function paneDecode(code:number){const v=Math.round(code)-PANE_BASE,a=Math.floor(v/128),b=Math.floor(a/128);return {kind:Math.floor(b/8),frame:b%8,bw:a%128*STEP,bh:Math.floor(v%128/2)*2*STEP,fine:v%2===1};}

const rgb=(hex:string):[number,number,number]=>{const n=parseInt(hex.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255].map(c=>c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)) as [number,number,number];};
const FIELDS=['t','w','h','y','a','mx','my','f','s','sh','lit','tone','fill'] as const,ROWS=PANE_KIND_IDS.map(k=>FIELDS.map(f=>PANE_KINDS[k][f])),FRAMES=PANE_FRAME_IDS.map(f=>rgb(PANE_FRAMES[f]));

/** A window never grows past the size it has in a bay this wide: a wall with few windows has more wall, not bigger glass. */
const WIDE=1.7;
/* The same drawing twice: once in GLSL for the game, once in TypeScript for the picture tool. Keep them line for line.
 * q = place in the bay in metres from its lower left corner, b = bay size, px = size of one screen pixel in metres.
 * e = metres inside the opening (negative outside). */
const cl=(v:number,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a:number,b:number,t:number)=>a+(b-a)*t,fr=(v:number)=>v-Math.floor(v);
const cover=(e:number,px:number)=>cl(e/Math.max(px,1e-4)+.5),line=(d:number,w:number,px:number)=>cl((w-d)/Math.max(px,1e-4)+.5)*Math.min(1,2*w/Math.max(px,1e-4));
const hash2=(x:number,y:number)=>fr(Math.sin(x*127.1+y*311.7)*43758.5453);
export type PaneSample={r:number;g:number;b:number;/** 0 dull wall .. 1 glass */gloss:number;/** light given off at night, 0..1 */glow:number;tone:number};
/** The dark of a window: sky in the pane, shade under its head, a drawn blind here and there, and whether a lamp burns behind it. */
function glass(up:number,fromLeft:number,y01:number,id:number,on:number,px:number,inside:number):{c:[number,number,number];l:number}{
 const shade=1-Math.min(.8,cl(1-up/.22)*.6+cl(1-fromLeft/.12)*.35),sky=.09+.17*id+.14*cl(y01),blind=fr(id*7.3)>.62?cl((y01-.35-.4*fr(id*3.1))*8):0;
 return {c:[mix(sky*.62,.42,blind*.55)*shade,mix(sky*.82,.37,blind*.55)*shade,mix(sky,.28,blind*.55)*shade],l:on*(.62+.38*fr(id*5.7))*(1-.45*blind)*cover(inside,px)};
}
/** Before cheap glass: cloth, paper, lattice, boards or just the dark. Returns the colour and how much lamplight comes through. */
function filled(fill:number,x:number,y:number,id:number,F:readonly number[],px:number):{c:[number,number,number];l:number}{
 if(fill===2||fill===5){const k=(fill===2?.78:.96)*(.82+.18*id);return {c:fill===2?[.50*k,.40*k,.23*k]:[.66*k,.60*k,.47*k],l:.8};}
 if(fill===4&&fr(id*9.7)>.5){const k=.72+.2*fr(Math.floor(x/.17)*.37)-.35*line(Math.abs(fr(x/.17)-.5)*.17,.012,px);return {c:[F[0]*k,F[1]*k,F[2]*k],l:0};}
 if(fill===3){const g=Math.max(line(Math.abs(fr((x+y)/.2)-.5)*.2,.028,px),line(Math.abs(fr((x-y)/.2)-.5)*.2,.028,px)),k=g*.8;return {c:[mix(.03,F[0],k),mix(.026,F[1],k),mix(.022,F[2],k)],l:.75*(1-g)};}
 return {c:[.03,.026,.022],l:.6};
}
/** u,v in bays; base is the wall colour already textured (linear). */
export function samplePane(code:number,u:number,v:number,seed:number,base:readonly [number,number,number],px:number):PaneSample{
 const d=paneDecode(code),[t,w,h,y,a,mx,my,f,s,sh,lit,tone,fill]=ROWS[d.kind],bw=d.bw,bh=d.bh,cx=Math.floor(u),cy=Math.floor(v),X=fr(u)*bw,Y=fr(v)*bh,id=hash2(cx+seed*57,cy+seed*131);
 const on=hash2(cx*3.7+seed*91+1.3,cy*5.1+seed*17)<lit?1:0,F=FRAMES[d.frame],out:PaneSample={r:base[0],g:base[1],b:base[2],gloss:0,glow:0,tone};
 const paint=(c:readonly number[],k:number)=>{out.r=mix(out.r,c[0],k);out.g=mix(out.g,c[1],k);out.b=mix(out.b,c[2],k);};
 if(t===14)return out;
 if(t===3){const k=.78+.22*Math.sin(u*bw*21);paint([base[0]*k,base[1]*k,base[2]*k],Math.min(1,.12/Math.max(px,1e-4)*.8));out.gloss=.25;return out;}
 if(t===9){const k=fr(v*bh/.62)<.5?1:.62;paint([base[0]*k,base[1]*k*(k<1?.86:1),base[2]*k*(k<1?.74:1)],1);return out;}
 if(t===12){const k=1-.38*line(Math.abs(fr(u*bw/.24)-.5)*.24,.016,px);paint([base[0]*k,base[1]*k,base[2]*k],1);return out;}
 if(t===2){const gx=fr(u*mx),gy=fr(v*my),l=Math.max(line(Math.min(gx,1-gx)*bw/mx,.012,px),line(Math.min(gy,1-gy)*bh/my,.012,px)),e=Math.min(Math.min(X,bw-X),Math.min(Y,bh-Y));
  paint([.025+.02*id,.055+.02*id,.15+.03*id],1);paint([.22,.27,.36],l*.7);paint([.55,.57,.6],1-cover(e-.045,px));out.gloss=.8;return out;}
 if(t===10){const e=Math.min(Math.min(X/bw,1-X/bw),Math.min(Y/bh,1-Y/bh)),k=.72+.9*e;paint([.62*k,.72*k,.76*k],.9);paint(F,1-cover(e*bw-f,px));out.gloss=.6;out.glow=(id<lit?.55:0)*cover(e*bw-f,px);return out;}
 if(t===6&&s===0){const k=fr(v*my);paint([base[0]*.35,base[1]*.35,base[2]*.38],k>.55?.85:0);return out;}
 // timber frame: posts at the bay edges, rails at floor, breast and head, a brace in the bays without a window
 if(t===1){const brown:[number,number,number]=[F[0]*.9,F[1]*.9,F[2]*.9],p=.085;let k=Math.max(line(Math.min(X,bw-X),p,px),Math.max(line(Math.min(Y,bh-Y),p,px),line(Math.abs(Y-bh*.36),p*.8,px)));
  const brace=w===0||id>.62;if(brace){const q=Y/bh;k=Math.max(k,line(Math.abs(X-bw*(cx%2===0?q:1-q))*.72,p*.8,px));}
  else{const hx=w*Math.min(bw,WIDE)/2,hy=h*bh/2,e=Math.min(hx-Math.abs(X-bw/2),hy-Math.abs(Y-(y*bh+hy)));const g=glass(hy-(Y-(y*bh+hy)),X-bw/2+hx,(Y-y*bh)/(2*hy),id,on,px,e-f*.5);const c=cover(e,px);if(fill){const q=filled(fill,X,Y,id,F,px);paint(q.c,c);out.glow=g.l*q.l;}else{paint(g.c,c);out.gloss=c;out.glow=g.l;}}
  paint(brown,k);out.glow*=1-k;out.gloss*=1-k;return out;}
 const ww=t===0||t===5?Math.min(bw,WIDE):bw,hx=t===13?w*Math.min(bw,bh)/2:w*ww/2,hy=t===13?hx:h*bh/2,dx=Math.abs(X-bw/2),dy=Y-(y*bh+hy);
 let e=Math.min(hx-dx,hy-Math.abs(dy));
 if(a===1){const sy=hy-hx;if(dy>sy)e=hx-Math.hypot(dx,dy-sy);}
 else if(a===2){const R=hx*1.7,sy=hy-Math.sqrt(R*R-(R-hx)*(R-hx));if(dy>sy)e=Math.min(e,R-Math.hypot(dx+R-hx,dy-sy));}
 else if(a===3)e=Math.min(hx*(1-.22*(dy/hy*.5+.5))-dx,hy-Math.abs(dy));
 else if(a===4){const rise=hx*.35;e=Math.min(hx-dx,Math.min(dy+hy,hy-rise*(dx/hx)*(dx/hx)-dy));}
 if(t===4){const m=Math.min(Math.min(X,bw-X),Math.min(Y,bh-Y));let bar=line(m,f*.5,px);if(mx>1)bar=Math.max(bar,line(Math.abs(X-bw/2),f*.3,px));if(my>1)bar=Math.max(bar,line(Math.abs(Y-bh*.32),f*.3,px));
  const g=glass(1,1,Y/bh,id,on,px,1);paint(g.c,1);out.gloss=1-bar;out.glow=g.l*(1-bar);paint(F,bar);return out;}
 // stone surround and shutters stand outside the opening
 if(s>0){const k=cover(e+s,px)*(1-cover(e,px));paint([mix(base[0],.78,.45),mix(base[1],.75,.45),mix(base[2],.68,.45)],k*.85);}
 if(sh>0){const sd=Math.min(Math.min(dx-hx-.02,hx+.02+sh*ww-dx),hy-Math.abs(dy)),k=cover(sd,px),sl=.8+.2*(fr(Y/.09)<.5?1:0)*Math.min(1,.05/Math.max(px,1e-4));paint([F[0]*sl,F[1]*sl,F[2]*sl],k);}
 const inn=cover(e,px);if(inn<=0)return out;
 if(t===5){const gx=fr((X-bw/2+hx)/(2*hx)*mx),gy=fr((dy+hy)/(2*hy)*my),hole=cover((.34-Math.hypot(gx-.5,gy-.5))*2*hx/mx,px),far=cl(px/(hx/mx));
  const m=mix(hole,.42,far);paint([F[0]*.95,F[1]*.95,F[2]*.95],inn);paint([.03,.028,.03],inn*m*.9);out.glow=(id<lit?.7:0)*inn*m;return out;}
 if(t===7||t===6){const g=glass(hy-dy,X-bw/2+hx,dy/hy*.5+.5,id,on,px,e-f*.5);paint([.035,.03,.028],inn*.96);const back=cl((.55-Math.abs(dy/hy))*2)*.35;paint([base[0]*.3,base[1]*.3,base[2]*.3],inn*back);out.glow=g.l*inn*.35;
  if(t===6)paint(F,inn*line(Math.abs(fr(X/bw*mx)-.5)*bw/mx,.05,px));if(f>0)paint(F,(1-cover(e-f,px))*inn*.7);return out;}
 if(t===11){const gx=fr((X-bw/2+hx)/(2*hx)*mx),gy=fr((dy+hy)/(2*hy)*my),l=Math.max(line(Math.min(gx,1-gx)*2*hx/mx,.03,px),line(Math.min(gy,1-gy)*2*hy/my,.02,px)),pl=.86+.14*(fr(X/.2)<.12?0:1);
  paint([F[0]*pl,F[1]*pl,F[2]*pl],inn);paint([F[0]*.35,F[1]*.35,F[2]*.35],inn*l);return out;}
 const g=glass(hy-dy,X-bw/2+hx,dy/hy*.5+.5,id,on,px,e-f*.5);
 if(t===8){const low=.2*bh,sign=bh*.80;paint(F,inn);const ge=Math.min(Math.min(hx-dx-f,Y-low),sign-Y),k=cover(ge,px);paint(g.c,k);
  const goods=cl((low+.42-Y)/.1)*hash2(Math.floor(X/.22)+cx*9,cy+seed*7);paint([.5*id+.2,.34,.16],k*goods*.8);out.gloss=k*.8;out.glow=g.l*k;
  const gx=fr((X-bw/2+hx)/(2*hx)*mx),bar=line(Math.min(gx,1-gx)*2*hx/mx,f*.4,px);paint(F,bar*inn);out.glow*=1-bar;return out;}
 if(fill){const q=filled(fill,X,Y,id,F,px);paint(q.c,inn);out.glow=g.l*q.l*inn;}else{paint(g.c,inn);out.gloss=inn;out.glow=g.l*inn;}
 let bar=1-cover(e-f,px);
 if(mx>1){const gx=fr((X-bw/2+hx)/(2*hx)*mx);bar=Math.max(bar,line(Math.min(gx,1-gx)*2*hx/mx,mx>3?.013:.02,px));}
 if(my>1){const gy=fr((dy+hy)/(2*hy)*my);bar=Math.max(bar,line(Math.min(gy,1-gy)*2*hy/my,my>3?.013:.02,px));}
 bar*=inn;paint(F,bar);out.gloss*=1-bar;out.glow*=1-bar;return out;
}

const f3=(v:number)=>v.toFixed(3),vec=(c:readonly number[])=>`vec3(${c.map(v=>v.toFixed(4)).join(',')})`;
/** The same drawing for the graphics card. `paneDraw` changes the wall colour in place and returns (glass, light, whiteness of the light). */
export const paneGLSL=`
uniform float uBldNight;
flat varying float vPane;
flat varying float vPaneSeed;
varying float vBuilt;
float paneGloss=0.0,paneGlow=0.0,paneTone=0.0;
const int PANE_N=${PANE_KIND_IDS.length};
const vec4 PANE_A[${PANE_KIND_IDS.length}]=vec4[${PANE_KIND_IDS.length}](${ROWS.map(r=>`vec4(${r.slice(0,4).map(f3).join(',')})`).join(',')});
const vec4 PANE_B[${PANE_KIND_IDS.length}]=vec4[${PANE_KIND_IDS.length}](${ROWS.map(r=>`vec4(${r.slice(4,8).map(f3).join(',')})`).join(',')});
const vec4 PANE_C[${PANE_KIND_IDS.length}]=vec4[${PANE_KIND_IDS.length}](${ROWS.map(r=>`vec4(${r.slice(8,12).map(f3).join(',')})`).join(',')});
const float PANE_D[${PANE_KIND_IDS.length}]=float[${PANE_KIND_IDS.length}](${ROWS.map(r=>f3(r[12])).join(',')});
const vec3 PANE_F[8]=vec3[8](${FRAMES.map(vec).join(',')});
float pCover(float e,float px){return clamp(e/max(px,1e-4)+0.5,0.0,1.0);}
float pLine(float d,float w,float px){return clamp((w-d)/max(px,1e-4)+0.5,0.0,1.0)*min(1.0,2.0*w/max(px,1e-4));}
float pHash(float x,float y){return fract(sin(x*127.1+y*311.7)*43758.5453);}
float pEdge(float g,float n,float size,float w,float px){float f=fract(g*n);return pLine(min(f,1.0-f)*size/n,w,px);}
vec4 pGlass(float up,float fromLeft,float y01,float id,float on,float px,float inside){
 float shade=1.0-min(0.8,clamp(1.0-up/0.22,0.0,1.0)*0.6+clamp(1.0-fromLeft/0.12,0.0,1.0)*0.35),sky=0.09+0.17*id+0.14*clamp(y01,0.0,1.0),blind=fract(id*7.3)>0.62?clamp((y01-0.35-0.4*fract(id*3.1))*8.0,0.0,1.0):0.0;
 return vec4(mix(vec3(sky*0.62,sky*0.82,sky),vec3(0.42,0.37,0.28),blind*0.55)*shade,on*(0.62+0.38*fract(id*5.7))*(1.0-0.45*blind)*pCover(inside,px));
}
vec4 pFill(float fill,float x,float y,float id,vec3 F,float px){
 if(fill==2.0||fill==5.0){float k=(fill==2.0?0.78:0.96)*(0.82+0.18*id);return vec4((fill==2.0?vec3(0.50,0.40,0.23):vec3(0.66,0.60,0.47))*k,0.8);}
 if(fill==4.0&&fract(id*9.7)>0.5){float k=0.72+0.2*fract(floor(x/0.17)*0.37)-0.35*pLine(abs(fract(x/0.17)-0.5)*0.17,0.012,px);return vec4(F*k,0.0);}
 if(fill==3.0){float g=max(pLine(abs(fract((x+y)/0.2)-0.5)*0.2,0.028,px),pLine(abs(fract((x-y)/0.2)-0.5)*0.2,0.028,px));return vec4(mix(vec3(0.03,0.026,0.022),F,g*0.8),0.75*(1.0-g));}
 return vec4(0.03,0.026,0.022,0.6);
}
void paneDraw(inout vec3 col,vec2 uv,float code,float seed){
 float v=code-${PANE_BASE.toFixed(1)},a1=floor(v/128.0),b1=floor(a1/128.0),bh=floor(mod(v,128.0)/2.0)*${f3(2*STEP)},bw=mod(a1,128.0)*${f3(STEP)};
 int kind=int(floor(b1/8.0));vec3 F=PANE_F[int(mod(b1,8.0))],base=col;vec4 A=PANE_A[kind],B=PANE_B[kind],C=PANE_C[kind];
 float fill=PANE_D[kind],t=A.x,w=A.y,h=A.z,y=A.w,a=B.x,mx=B.y,my=B.z,f=B.w,s=C.x,sh=C.y,lit=C.z;paneTone=C.w;
 vec2 cell=floor(uv),fw=fwidth(uv)*vec2(bw,bh);float px=max(max(fw.x,fw.y),0.002),X=fract(uv.x)*bw,Y=fract(uv.y)*bh,id=pHash(cell.x+seed*57.0,cell.y+seed*131.0),on=pHash(cell.x*3.7+seed*91.0+1.3,cell.y*5.1+seed*17.0)<lit?1.0:0.0;
 if(t==14.0)return;
 if(t==3.0){float k=0.78+0.22*sin(uv.x*bw*21.0);col=mix(col,base*k,min(1.0,0.096/px));paneGloss=0.25;return;}
 if(t==9.0){if(fract(uv.y*bh/0.62)>=0.5)col=base*vec3(0.62,0.533,0.459);return;}
 if(t==12.0){col=base*(1.0-0.38*pLine(abs(fract(uv.x*bw/0.24)-0.5)*0.24,0.016,px));return;}
 if(t==2.0){float l=max(pEdge(uv.x,mx,bw,0.012,px),pEdge(uv.y,my,bh,0.012,px)),e=min(min(X,bw-X),min(Y,bh-Y));col=vec3(0.025+0.02*id,0.055+0.02*id,0.15+0.03*id);col=mix(col,vec3(0.22,0.27,0.36),l*0.7);col=mix(col,vec3(0.55,0.57,0.6),1.0-pCover(e-0.045,px));paneGloss=0.8;return;}
 if(t==10.0){float e=min(min(X/bw,1.0-X/bw),min(Y/bh,1.0-Y/bh)),k=0.72+0.9*e,c=pCover(e*bw-f,px);col=mix(col,vec3(0.62,0.72,0.76)*k,0.9);col=mix(col,F,1.0-c);paneGloss=0.6;paneGlow=(id<lit?0.55:0.0)*c;return;}
 if(t==6.0&&s==0.0){if(fract(uv.y*my)>0.55)col=mix(col,base*vec3(0.35,0.35,0.38),0.85);return;}
 if(t==1.0){float p=0.085,k=max(pLine(min(X,bw-X),p,px),max(pLine(min(Y,bh-Y),p,px),pLine(abs(Y-bh*0.36),p*0.8,px)));
  if(w==0.0||id>0.62){float q=Y/bh;k=max(k,pLine(abs(X-bw*(mod(cell.x,2.0)<0.5?q:1.0-q))*0.72,p*0.8,px));}
  else{float hx=w*min(bw,${f3(WIDE)})/2.0,hy=h*bh/2.0,e=min(hx-abs(X-bw/2.0),hy-abs(Y-(y*bh+hy)));vec4 g=pGlass(hy-(Y-(y*bh+hy)),X-bw/2.0+hx,(Y-y*bh)/(2.0*hy),id,on,px,e-f*0.5);float c=pCover(e,px);if(fill>0.0){vec4 q=pFill(fill,X,Y,id,F,px);col=mix(col,q.rgb,c);paneGlow=g.a*q.a;}else{col=mix(col,g.rgb,c);paneGloss=c;paneGlow=g.a;}}
  col=mix(col,F*0.9,k);paneGlow*=1.0-k;paneGloss*=1.0-k;return;}
 float ww=t==0.0||t==5.0?min(bw,${f3(WIDE)}):bw,hx=t==13.0?w*min(bw,bh)/2.0:w*ww/2.0,hy=t==13.0?hx:h*bh/2.0,dx=abs(X-bw/2.0),dy=Y-(y*bh+hy),e=min(hx-dx,hy-abs(dy));
 if(a==1.0){float sy=hy-hx;if(dy>sy)e=hx-length(vec2(dx,dy-sy));}
 else if(a==2.0){float R=hx*1.7,sy=hy-sqrt(R*R-(R-hx)*(R-hx));if(dy>sy)e=min(e,R-length(vec2(dx+R-hx,dy-sy)));}
 else if(a==3.0)e=min(hx*(1.0-0.22*(dy/hy*0.5+0.5))-dx,hy-abs(dy));
 else if(a==4.0){float r2=dx/hx;e=min(hx-dx,min(dy+hy,hy-hx*0.35*r2*r2-dy));}
 if(t==4.0){float m=min(min(X,bw-X),min(Y,bh-Y)),bar=pLine(m,f*0.5,px);if(mx>1.0)bar=max(bar,pLine(abs(X-bw/2.0),f*0.3,px));if(my>1.0)bar=max(bar,pLine(abs(Y-bh*0.32),f*0.3,px));vec4 g=pGlass(1.0,1.0,Y/bh,id,on,px,1.0);col=mix(g.rgb,F,bar);paneGloss=1.0-bar;paneGlow=g.a*(1.0-bar);return;}
 float inn=pCover(e,px);
 if(s>0.0)col=mix(col,mix(base,vec3(0.78,0.75,0.68),0.45),pCover(e+s,px)*(1.0-inn)*0.85);
 if(sh>0.0){float sd=min(min(dx-hx-0.02,hx+0.02+sh*ww-dx),hy-abs(dy)),sl=0.8+(fract(Y/0.09)<0.5?0.2:0.0)*min(1.0,0.05/px);col=mix(col,F*sl,pCover(sd,px));}
 if(inn<=0.0)return;
 float gx=(X-bw/2.0+hx)/(2.0*hx),gy=(dy+hy)/(2.0*hy);
 if(t==5.0){float hole=pCover((0.34-length(vec2(fract(gx*mx),fract(gy*my))-0.5))*2.0*hx/mx,px),m=mix(hole,0.42,clamp(px/(hx/mx),0.0,1.0));col=mix(col,F*0.95,inn);col=mix(col,vec3(0.03,0.028,0.03),inn*m*0.9);paneGlow=(id<lit?0.7:0.0)*inn*m;return;}
 vec4 g=pGlass(hy-dy,X-bw/2.0+hx,gy,id,on,px,e-f*0.5);
 if(t==7.0||t==6.0){col=mix(col,vec3(0.035,0.03,0.028),inn*0.96);col=mix(col,base*0.3,inn*clamp((0.55-abs(dy/hy))*2.0,0.0,1.0)*0.35);paneGlow=g.a*inn*0.35;
  if(t==6.0)col=mix(col,F,inn*pLine(abs(fract(X/bw*mx)-0.5)*bw/mx,0.05,px));if(f>0.0)col=mix(col,F,(1.0-pCover(e-f,px))*inn*0.7);return;}
 if(t==11.0){float l=max(pEdge(gx,mx,2.0*hx,0.03,px),pEdge(gy,my,2.0*hy,0.02,px));col=mix(col,F*(fract(X/0.2)<0.12?0.86:1.0),inn);col=mix(col,F*0.35,inn*l);return;}
 if(t==8.0){float low=0.2*bh,ge=min(min(hx-dx-f,Y-low),bh*0.80-Y),k=pCover(ge,px);col=mix(mix(col,F,inn),g.rgb,k);col=mix(col,vec3(0.5*id+0.2,0.34,0.16),k*clamp((low+0.42-Y)/0.1,0.0,1.0)*pHash(floor(X/0.22)+cell.x*9.0,cell.y+seed*7.0)*0.8);float bar=pEdge(gx,mx,2.0*hx,f*0.4,px);col=mix(col,F,bar*inn);paneGloss=k*0.8;paneGlow=g.a*k*(1.0-bar);return;}
 float bar=1.0-pCover(e-f,px);if(mx>1.0)bar=max(bar,pEdge(gx,mx,2.0*hx,mx>3.0?0.013:0.02,px));if(my>1.0)bar=max(bar,pEdge(gy,my,2.0*hy,my>3.0?0.013:0.02,px));bar*=inn;
 float pl=1.0;if(fill>0.0){vec4 q=pFill(fill,X,Y,id,F,px);g.rgb=q.rgb;pl=q.a;}
 col=mix(mix(col,g.rgb,inn),F,bar);paneGloss=fill>0.0?0.0:inn*(1.0-bar);paneGlow=g.a*pl*inn*(1.0-bar);
}`;
