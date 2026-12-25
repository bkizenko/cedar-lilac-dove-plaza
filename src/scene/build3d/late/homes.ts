/** Homes from the medieval age to the age of daylight. One grammar for every people: a stack of storeys, a roof, and a few of the things its
 *  people puts on a house. The same house keeps its walls, door side and colours when a floor is added, because the seed does not hold the floors. */
import {Kit,type Front,type Mat} from './kit';
import {glazing,type Feature,type LateLook,type LateStyle,type RoofKind} from './styles';
export type HomeInput={w:number;d:number;floors:number;wealth:number;wear:number;look:LateLook;/** a hut or cottage: lower, simpler */small?:boolean;/** a big common house of rooms */communal?:boolean};
export type Made={entry:{x:number;z:number;width:number}};
/** Wall, upper wall, base, roof, trim, timber, accent: slot ids of the shared palette, repainted by the style (materials.ts). */
export const MAT={wall:'plaster',upper:'stone',base:'stoneDark',roof:'tile',trim:'woodLight',timber:'woodDark',board:'woodMid',accent:'clothRed',cloth:'cloth',metal:'iron',sheet:'slate',leaf:'foliage',leaf2:'foliageDark',dark:'recess',soil:'mud',solar:'clothBlue',copper:'moss',pale:'woodInlay',brick:'straw',concrete:'shingle'} as const satisfies Record<string,Mat>;
const M=MAT;
type Top={y:number;/** highest point */top:number;w:number;d:number;/** half roof rise, for chimneys */rise:number;flat:boolean};

/** Puts a roof of the wished kind on a block and says what is left on top. */
export function roofOn(k:Kit,s:LateStyle,kind:RoofKind,w:number,d:number,x:number,y:number,z:number,look:LateLook,wall:Mat=M.wall):Top{
 const floor:Mat=['tile','plank','thatch','felt','turf'].includes(s.roofCourse)?M.concrete:M.roof,thatch=s.roofCourse==='thatch',steep=thatch?.95:kind==='gableFront'?.82:.62,win:Front={k:s.win==='timberCross'?'casement':s.win,n:1};
 switch(kind){
  case 'gableFront':case 'step':case 'curl':{const rise=w/2*steep*k.rnd(1,1.25),top=k.gable(M.roof,wall,w,d,x,y,z,'z',rise,.24,2,thatch?.24:.13,kind==='gableFront'?.22:-.06);
   k.pane({...win,n:1},'f',Math.min(1.1,w*.3),rise*.46,x,y+rise*.1,z+d/2,wall,2);
   if(kind==='step')for(const f of [1,-1]){const n=4;for(let i=0;i<n;i++)k.box(wall,(w+.3)*(1-i/n),rise/n+.12,.2,x,y+rise*i/n,z+f*(d/2-.02),f>0?2:1);k.box(M.trim,.34,.3,.24,x,top+.1,z+f*(d/2-.02),1);if(f>0)k.pane({...win,n:1},'f',Math.min(1.1,w*.3),rise*.42,x,y+rise*.08,z+d/2+.08,wall,2);}
   if(kind==='curl'){k.box(wall,w+.1,rise*.42,.2,x,y,z+d/2-.02,2,undefined,[.74,1]);k.box(wall,w*.6,rise*.5,.2,x,y+rise*.42,z+d/2-.02,2,undefined,[.62,1]);k.cyl(wall,Math.min(1.5,w*.36),.24,x,y+rise*.98,z+d/2-.14,1,10,Math.min(1.5,w*.36),[Math.PI/2,0,0]);k.pane({...win,n:1},'f',Math.min(1.1,w*.3),rise*.42,x,y+rise*.06,z+d/2+.09,wall,2);
    for(const sx of [-1,1])k.box(M.trim,.2,.42,.26,x+sx*w*.46,y+.02,z+d/2,1);}
   return {y,top,w,d,rise,flat:false};}
  case 'gableSide':{const rise=d/2*steep*k.rnd(.95,1.2),top=k.gable(M.roof,wall,w,d,x,y,z,'x',rise,.26,2,thatch?.24:.13,.16);return {y,top,w,d,rise,flat:false};}
  case 'turfGable':{const rise=(d/2)*.6,top=k.gable(M.roof,wall,w,d,x,y,z,'x',rise,.24,2,.24,.14);return {y,top,w,d,rise,flat:false};}
  case 'glassRidge':{const rise=w/2*1.15,top=k.gable(M.roof,wall,w,d,x,y,z,'z',rise,.16,2,.12,.14);
   k.pane({k:'garden',n:3,ny:2},'f',w*.56,rise*.52,x,y,z+d/2,wall,2);return {y,top,w,d,rise,flat:false};}
  case 'thatchHip':{const rise=Math.min(w,d)/2*1.15;k.hip(M.roof,w,d,x,y,z,rise,.42,Math.min(w,d)*.36);return {y,top:y+rise,w,d,rise,flat:false};}
  case 'hip':{const rise=Math.min(w,d)/2*k.rnd(.5,.72);k.hip(M.roof,w,d,x,y,z,rise,.32,undefined,2,M.trim);return {y,top:y+rise,w,d,rise,flat:false};}
  case 'flare':{const rise=Math.min(w,d)/2*k.rnd(.85,1.05);k.flare(M.roof,M.timber,w,d,x,y,z,rise,.5);return {y,top:y+rise,w,d,rise,flat:false};}
  case 'saddle':{// long ridge that rises to both ends, gables leaning out over the front
   const rise=w/2*1.25;k.gable(M.roof,M.board,w,d*.62,x,y,z,'z',rise,.34,2,.16,.1);
   for(const f of [1,-1]){const L=d*.40;k.beam(M.timber,[x,y+rise*.98,z+f*d*.2],[x,y+rise*1.36,z+f*(d*.2+L)],.14,1);
    for(const sx of [-1,1]){const half=w/2+.34,a=Math.atan2(rise*1.16,half),l=half/Math.cos(a);k.box(M.roof,l,.15,L*.95,x+sx*half/2,y+rise*.58-.18,z+f*(d*.31+L*.30),2,[f*-.0,0,-sx*a]);}
    k.pane({k:'boards',n:1},f>0?'f':'b',w*.5,rise*.5,x,y+rise*.02,z+f*(d*.31),M.trim,1);}
   return {y,top:y+rise*1.3,w,d,rise,flat:false};}
  case 'mansard':{const h=1.55,t=k.mansard(M.roof,M.sheet,w,d,x,y,z,h,.78);for(const sx of w>3.4?[-1,1]:[0]){k.box(wall,.8,1,.5,x+sx*w*.24,y+.3,z+d/2-.12,1);k.pane({k:s.win,n:1},'f',.8,1,x+sx*w*.24,y+.3,z+d/2+.13,wall,1);k.box(M.sheet,.95,.1,.7,x+sx*w*.24,y+1.3,z+d/2-.1,1);}return {y:t,top:t,w:w*.74,d:d*.74,rise:0,flat:true};}
  case 'vault':{const ax=k.chance(.5)?'z':'x',n=2;if(ax==='z')k.row(n,-w/4,w/4,cx=>k.vault(M.roof,w/2-.06,d,x+cx,y+.04,z,'z',.35,2,10,.02));else k.row(n,-d/4,d/4,cz=>k.vault(M.roof,w,d/2-.06,x,y+.04,z+cz,'x',.35,2,10,.02));return {y,top:y+w/4*.7,w,d,rise:.6,flat:false};}
  case 'domes':{const t=k.flat(M.trim,floor,w,d,x,y,z,.45),pt=s.course==='felt'?0:.18,big=look==='daylight'||k.chance(.5);if(big)k.dome(look==='daylight'&&s.course==='felt'?M.sheet:M.roof,Math.min(w,d)*.72,x,t,z,.92,2,pt);else k.row(2,-w*.26,w*.26,cx=>k.dome(M.roof,w*.36,x+cx,t,z-d*.2,1,2,pt,9));return {y:t,top:t+(big?Math.min(w,d)*.33:.7),w,d,rise:0,flat:!big};}
  case 'crenel':{const t=k.flat(M.wall,floor,w,d,x,y,z,.5);const n=Math.max(3,Math.round(w/.8));k.row(n,-w/2+.12,w/2-.12,cx=>{for(const f of [1,-1])k.box(M.trim,.3,.36,.2,x+cx,t+.18,z+f*(d/2),1);});return {y:t,top:t+.5,w,d,rise:0,flat:true};}
  case 'pinnacle':{const t=k.flat(M.wall,floor,w,d,x,y,z,.55);for(const sx of [-1,1])for(const f of [1,-1])k.shape('cone',M.wall,.46,.95,.46,x+sx*(w/2-.16),t+.1,z+f*(d/2-.16),f>0?2:1,undefined,6);k.shape('cone',M.wall,.5,1.15,.5,x,t+.1,z+d/2-.14,1,undefined,6);return {y:t,top:t+1,w,d,rise:0,flat:true};}
  case 'butterfly':{const t=y+.5;for(const sx of [-1,1]){k.box(M.roof,w*.62,.1,d+1,x+sx*w*.27,t+.32,z,2,[0,0,sx*.2]);k.post(M.metal,x+sx*w*.42,z+d*.42,y,.95,.08);k.post(M.metal,x+sx*w*.42,z-d*.42,y,.95,.08);}k.flat(M.trim,M.sheet,w,d,x,y,z,.3);return {y:y+.2,top:t+1,w,d,rise:0,flat:false};}
  case 'canopy':{const t=k.flat(M.trim,M.leaf2,w,d,x,y,z,.35),h=1.7;for(const sx of [-1,1])for(const f of [1,-1])k.post(M.metal,x+sx*(w/2-.2),z+f*(d/2-.2),t,h,.1,2);
   k.box(M.sheet,w+.9,.09,d+.8,x,t+h,z,2);k.sheet({k:'solar',bay:1.1},w+.7,d+.6,x,t+h+.13,z+(d+.6)/2,0,0,M.solar,2,2);k.box(M.wall,w*.4,1.3,d*.4,x-w*.16,t,z-d*.14,1);return {y:t,top:t+h,w,d,rise:0,flat:false};}
  default:{const t=k.flat(M.trim,floor,w,d,x,y,z,.45);return {y:t,top:t,w,d,rise:0,flat:true};}
 }
}
const hasDoorBelow=(g:string)=>g==='shop'||g==='openBay'||g==='openArch'||g==='pointedArch'||g==='tradeCounter'||g==='bigDoors';

/** A flat roof is a room: mats, jars, washing, food drying in the sun, a shade of reeds. */
function roofLife(k:Kit,x:number,y:number,z:number,w:number,d:number,n:number){
 const spots=[[-.26,.24],[.24,.2],[-.22,-.24],[.25,-.2]] as const,first=Math.floor(k.r()*4),kinds=['mat','jars','wash','dry','shade','bed'] as const,from=Math.floor(k.r()*6);
 for(let i=0;i<n;i++){const [u,v]=spots[(first+i)%4],cx=x+u*w,cz=z+v*d,r=Math.min(w,d);
  switch(kinds[(from+i*(1+i%2))%6]){
   case 'mat':k.box(M.accent,r*.34,.04,r*.24,cx,y,cz,1);k.box(M.trim,r*.26,.05,r*.05,cx,y,cz,0);break;
   case 'jars':for(let j=0;j<3;j++)k.lathe(M.roof,[[.1,0],[.2,.2],[.17,.36],[.09,.44],[.11,.5]],cx-.36+j*.36,y,cz+(j%2)*.2,6,j?0:1);break;
   case 'wash':for(const s of [-1,1])k.post(M.timber,cx+s*r*.17,cz,y,1.5,.06,1);k.box(M.timber,r*.34,.03,.03,cx,y+1.42,cz,1);for(let j=0;j<3;j++)k.box(j%2?M.accent:j?M.pale:M.cloth,r*.09,.62-.1*j,.03,cx+(j-1)*r*.105,y+.82+.1*j,cz,1);break;
   case 'dry':k.box(M.trim,r*.32,.03,r*.26,cx,y,cz,1);for(let j=0;j<4;j++)k.box(j%2?M.accent:M.brick,r*.06,.07,r*.2,cx+(j-1.5)*r*.075,y+.02,cz,0);break;
   case 'shade':for(const s of [-1,1])for(const q of [-1,1])k.post(M.timber,cx+s*r*.16,cz+q*r*.13,y,1.75,.07,1);k.box(M.board,r*.4,.06,r*.34,cx,y+1.75,cz,1);break;
   case 'bed':k.box(M.board,.8,.26,1.4,cx,y,cz,1);k.box(M.cloth,.74,.1,1.1,cx,y+.25,cz+.1,1);k.box(M.pale,.6,.1,.24,cx,y+.25,cz-.54,0);break;}}
}
type Plan='one'|'row'|'split'|'set'|'wing'|'yard'|'joined';
export function lateHome(k:Kit,s0:LateStyle,o:HomeInput):Made{
 const s:LateStyle={...s0,win:glazing(s0.win,o.look,o.wealth),ground:glazing(s0.ground,o.look,o.wealth),...(s0.side?{side:glazing(s0.side,o.look,o.wealth)}:{})};
 const {r}=k,rich=(s.rich??.6)*(.45+.75*o.wealth),want=new Set<Feature>();for(const f of s.has)if(k.chance(rich))want.add(f);
 const has=(f:Feature)=>want.has(f),floors=Math.max(1,Math.round(o.floors));
 const stilts=has('stilts')||s.has.includes('stilts')&&o.look==='medieval',jetty=has('jetty')&&floors>1;
 const kx=o.communal?.92:o.small?k.rnd(.66,.8):k.rnd(.78,.88),kz=o.communal?.84:o.small?k.rnd(.62,.72):k.rnd(.70,.78);
 let W=o.w*kx,D=o.d*kz;if(jetty){W-=.2;D-=.2;}
 // The plan: one block, a house that fills its plot wall to wall, two blocks of different height, a top floor set back, or a low wing behind.
 const plan:Plan=o.small||o.communal||stilts?'one':k.pick((floors<=3?['one','joined','split','split','yard','yard','wing','joined']:['row','joined','split','split','set','joined','wing','set']) as Plan[]),hand=k.pick([-1,1]),share=k.rnd(.52,.64),lower=k.chance(.4),barn=k.chance(.45),deep=k.rnd(.74,1),rise1=k.rnd(.94,1.1);
 let shift=0,sideW=0;if(plan==='row')W=o.w*.95;else if(plan==='split'||plan==='joined'){const all=o.w*k.rnd(.88,.95);W=all*share;sideW=all-W;shift=-hand*sideW/2;}
 if(plan==='yard'){W=o.w*.9;D=o.d*.42;}
 const backD=plan==='wing'?D*.34:0;if(plan==='wing')D*=.72;
 const x=shift+(plan==='one'?k.rnd(-.06,.06):0),z=-(o.d-D)/2+.22+backD,gh=(s.gh??(o.small?2.35:2.6))*rise1,fh=(s.fh??2.35)*(2-rise1),front=z+D/2;
 const garden=o.look==='daylight'&&floors>=2;
 const roofKind:RoofKind=k.pick(s.roofKind),bay=s.bay*k.rnd(.92,1.12),win:Front={k:s.win,bay},side:Front|null=plan==='row'?null:{k:s.side??s.win,bay:bay*k.rnd(1.15,1.6),ww:.86},attic:Front=k.pick([{k:s.win,bay:bay*.8},{k:o.look==='medieval'||o.look==='renaissance'?'smallShuttered':s.win,bay:bay*1.2,ww:.9},{k:s.win,bay:bay*1.5},{k:s.win,bay}] as Front[]);
 const groundFront:Front={k:o.small&&hasDoorBelow(s.ground)?s.win:s.ground,bay:hasDoorBelow(s.ground)?1.7:bay};
 const doorX=x+k.pick([-1,1])*W*k.rnd(.16,.3),mid=k.chance(.35)?x:doorX;
 let y=0;
 // ground
 k.box(M.base,W+.16,.32,D+.16,x,0,z,2);
 if(stilts){const h=o.look==='medieval'?1.35:2.3,n=3;k.row(n,-W/2+.2,W/2-.2,cx=>{for(const f of [1,0,-1])k.post(M.timber,x+cx,z+f*(D/2-.2),0,h,.2,2);});
  if(o.look!=='medieval')k.body(M.base,W*.5,h,D*.6,x-W*.12,0,z-D*.1,{all:{k:'openBay',n:1}});
  k.box(M.board,W+.3,.16,D+.5,x,h,z+.1,2);y=h+.16;for(let i=0;i<5;i++)k.box(M.board,.9,.08,.3,doorX,h*(i+1)/6,front+.75-.13*i,1);
  k.beam(M.timber,[doorX-.45,0,front+.85],[doorX-.45,h+.1,front+.25],.07,0);k.beam(M.timber,[doorX+.45,0,front+.85],[doorX+.45,h+.1,front+.25],.07,0);
 }
 const y0=y,setGround=!stilts;
 if(setGround){k.body(M.wall,W,gh,D,x,0,z,{f:groundFront,b:{...win,bay:bay*1.3},sides:side},1);y=gh;}
 else{k.body(M.wall,W,gh-.2,D,x,y,z,{f:win,b:win,sides:side},1);y+=gh-.2;}
 k.door(hasDoorBelow(s.ground)?M.timber:M.accent,M.trim,mid,front+.02,o.wealth>.6?1.1:.9,2.02,setGround,setGround?.0:y0);
 // upper storeys
 const up=floors-1,upMat:Mat=s.upper?M.upper:M.wall;let uw=W,ud=D,uz=z;const steps:{y:number;w:number;d:number;z:number}[]=[];
 if(up>0){
  if(jetty)for(let i=0;i<up;i++){uw+=i<3?.18:0;ud+=i<3?.18:0;k.box(M.timber,uw+.04,.16,ud+.04,x,y-.02,uz,1);k.body(upMat,uw,fh,ud,x,y,uz,{all:{k:s.win,bay},sides:{k:'timberBrace',bay}},1);y+=fh;}
  else if(garden&&roofKind==='garden'&&up>=2){// stepped back twice, a garden on every step
   const a=Math.ceil(up*.5),b=up-a;k.body(upMat,uw,fh*a,ud,x,y,uz,{f:win,b:win,sides:side},a);y+=fh*a;steps.push({y,w:uw,d:ud,z:uz});
   uw*=.80;ud*=.74;uz-=D*.10;k.body(upMat,uw,fh*b,ud,x,y,uz,{f:win,b:win,sides:side},b);y+=fh*b;}
  else{const back=plan==='set'&&up>=2&&['flat','crenel','pinnacle','domes','canopy','garden','butterfly'].includes(roofKind),n=back?up-1:up;
   if(n>=2){k.body(upMat,uw,fh*n,ud,x,y,uz,{sides:side},n);for(const [face,q] of [['f',uz+ud/2],['b',uz-ud/2]] as const){k.pane(win,face,uw,fh*(n-1),x,y,q,upMat,2,n-1);k.pane(attic,face,uw,fh,x,y+fh*(n-1),q,upMat,2);}}
   else k.body(upMat,uw,fh*n,ud,x,y,uz,{f:win,b:win,sides:side},n);
   if(back){const yy=y+fh*n,W0=uw,D0=ud,Z0=uz;k.flat(M.trim,M.concrete,W0,D0,x,yy,Z0,.4);uw*=.72;ud*=.66;uz-=(D0-ud)/2-.08;k.body(upMat,uw,fh,ud,x,yy,uz,{f:attic,b:attic,sides:attic},1);if(o.look!=='daylight')roofLife(k,x,yy+.2,Z0+D0*.33,W0*.9,D0*.3,2);}
   if(has('bands')||s.upper)for(let i=0;i<(uw<W*.9?up-1:up);i++)k.box(M.trim,(uw<W*.9?W:uw)+.1,i===0?.18:.12,(uw<W*.9?D:ud)+.1,x,y+i*fh-.06,uw<W*.9?z:uz,i===0?2:1);
   y+=fh*up;}
 }
 for(const st of steps){k.box(M.trim,st.w+.12,.34,st.d+.12,x,st.y-.02,st.z,2);k.box(M.leaf2,st.w-.12,.3,.45,x,st.y+.3,st.z+st.d/2-.26,2);k.box(M.leaf,.4,.28,st.d-.5,x+st.w/2-.24,st.y+.3,st.z,1);k.plant(x-st.w*.3,st.z+st.d/2-.3,st.y+.42,.7);k.plant(x+st.w*.22,st.z+st.d/2-.3,st.y+.42,.55,M.leaf2);}
 const setBack=plan==='set'&&uw<W*.9&&!steps.length,uf=setBack?z+D/2:uz+ud/2,firstUp=setGround?gh:y0+gh-.2;
 // things on the front, while the top is still flat
 if(has('quoins'))for(const sx of [-1,1])for(let i=0,n=Math.floor((y-.3)/.55);i<n;i++)k.box(M.trim,i%2?.26:.4,.3,.1,x+sx*(W/2-(i%2?.12:.19)),.3+i*.55,front+.02,0);
 if(has('pilasters'))for(let i=0;i<=3;i++)k.box(M.trim,.2,y-(up?gh:.2),.09,x-W/2+.1+(W-.2)*i/3,up?gh:.2,uf+.03,1);
 if(has('buttress')){const n=k.pick([3,4]);for(let i=0;i<n;i++)k.box(M.wall,.42,y*.98,.42,x-W/2+.24+(W-.48)*i/(n-1),0,front+.12,2,undefined,[.55,.45]);}
 if(has('toron')){const rows=Math.max(1,Math.round(y/1.5));for(let j=0;j<rows;j++)for(let i=0;i<4;i++)k.cyl(M.timber,.09,.5,x-W*.36+W*.24*i,1.35+j*1.5,front-.05,j%2?0:1,5,.08,[Math.PI/2,0,0]);}
 if(has('niche'))k.box(M.dark,.35,.5,.05,x-W*.3,1.1,front+.03,0);
 if(up>0){
  const room=o.d/2-uf-.12,out=Math.min(.62,room);
  if(has('bay')&&out>.3){const n=Math.min(up,3),bx=x+(doorX>x?-1:1)*W*.2,bw=W*.36,pier=o.look==='industrial';k.body(pier?M.trim:upMat,bw,(pier?gh:0)+fh*n-.15,out,bx,pier?0:firstUp,uf+out/2-.02,{all:{k:s.win,n:1},sides:null},n+(pier?1:0));k.box(M.roof,bw+.14,.16,out+.12,bx,firstUp+fh*n-.15,uf+out/2,1);if(!pier)k.shape('wedge',M.trim,bw*.9,.45,out*.9,bx,firstUp-.45,uf+out*.45,1,[Math.PI,0,0]);}
  else if(has('roshan')&&out>.3){// timber bays, one above the other
   for(let i=0;i<Math.min(up,4);i++){const bx=x+(i%2&&k.chance(.4)?W*.24:-W*.2);k.body(M.timber,W*.38,fh*.82,out,bx,firstUp+i*fh+.12,uf+out/2-.02,{all:{k:'roshanScreen',n:1,frame:s.frame==='green'?'green':'brown'}},1,i<2?2:1);k.box(M.timber,W*.42,.08,out+.1,bx,firstUp+i*fh+.12+fh*.82,uf+out/2,1);if(!i)k.box(M.timber,W*.3,.18,out*.6,bx,firstUp-.05,uf+out*.3,1);}}
  else if(has('gallery')&&out>.3){const n=Math.min(up,6);for(let i=0;i<n;i++){k.balcony(M.board,M.timber,uw*.96,x,firstUp+i*fh,uf,out,1);}
   for(const sx of [-1,0,1])k.box(M.timber,.12,firstUp+fh*n,.12,x+sx*uw*.45,0,uf+out-.08,2);k.shape('wedge',M.roof,uw+.2,.4,out+.2,x,firstUp+fh*n,uf+out/2,1);}
  else if(has('balcony')&&out>.25){const solid=o.look==='electric'&&k.chance(.6),full=o.look==='electric'&&k.chance(.5),bw=full?uw*.9:uw*.36,bx=full?x:x+k.pick([-1,1])*uw*.2;for(let i=0;i<Math.min(up,8);i++)k.balcony(solid?M.trim:M.board,solid?M.trim:M.metal,bw,bx,firstUp+i*fh+.05,uf,Math.min(out,.55),i<4||solid?1:0,solid);}
  if(has('fins')){const n=Math.max(4,Math.round(uw/.7));for(let i=0;i<=n;i++)k.box(M.trim,.07,y-gh-.1,.34,x-uw/2+uw*i/n,gh,uf+.15,1);}
  if(has('winterGarden')&&out>.3){const n=Math.min(up,8);k.body(M.trim,uw*.42,fh*n,Math.min(out,.6),x+(doorX>x?-1:1)*uw*.22,firstUp,uf+Math.min(out,.6)/2-.02,{all:{k:'garden',n:2},sides:{k:'garden',n:1}},n);}
  if(has('screenWall'))k.pane({k:'jali',bay:.9,ny:Math.max(1,Math.round(up*1.4)),frame:s.frame},k.pick(['l','r']),ud*.8,fh*up*.92,x+uw/2,firstUp+.1,uz,M.accent,2);
  if(has('laundry')&&k.chance(.7)){const ly=firstUp+fh*Math.min(up-.3,.75);for(let i=0;i<4;i++)k.box(i%2?M.cloth:M.accent,.32,.42,.03,x-uw*.3+i*.42,ly,uf+out*.8,0);k.box(M.metal,1.9,.03,.03,x-uw*.12,ly+.4,uf+out*.8,0);for(const s of [-.9,.9])k.box(M.metal,.03,.03,out*.8,x-uw*.12+s,ly+.4,uf+out*.4,0);}
 }
 if(has('arcade')){const out=Math.min(.8,o.d/2-front-.1);if(out>.35){k.row(3,-W/2+.14,W/2-.14,cx=>k.box(M.trim,.26,firstUp-.1,.26,x+cx,0,front+out-.13,2));k.box(M.wall,W,.5,out,x,firstUp-.5,front+out/2,2);if(up)k.pane(win,'f',W,.01+Math.min(.9,fh),x,firstUp-.0,front+out,M.wall,0);k.shape('wedge',M.roof,W+.1,.35,out+.1,x,firstUp,front+out/2,1);}}
 if(has('veranda')&&!has('arcade')){const out=Math.min(.8,o.d/2-front-.1),n=4;if(out>.35){k.row(n,-W/2,W/2,cx=>k.post(M.timber,x+cx,front+out-.08,0,2.05,.12,2));k.shape('wedge',s.course==='timberPaper'?M.roof:M.sheet,W+.35,.5,out+.2,x,2.05,front+out/2,2);}}
 if(has('awning')&&!has('veranda')&&!has('arcade'))k.awning(M.cloth,W*.7,x+W*.05,2.05,front,Math.min(.75,o.d/2-front-.1));
 if(has('sign')){k.box(M.accent,.12,.75,.5,x+W*.42,2.3,front+.3,1);k.box(M.metal,.05,.05,.6,x+W*.42,3.08,front+.28,0);}
 if(has('porch')&&!has('veranda')){const pw=1.5;for(const sx of [-1,1])k.post(M.timber,mid+sx*pw*.42,front+.55,0,2.1,.11,1);k.gable(M.roof,M.trim,pw,.62,mid,2.1,front+.3,'z',.5,.1,1,.08,.06);}
 if(has('courtWall')){const zz=o.d/2-.22,h=1.15;for(const sx of [-1,1])k.box(M.wall,(o.w-.4)/2-.7,h,.16,sx*((o.w-.4)/4+.35),0,zz,1);for(const sx of [-1,1])k.box(M.trim,.2,h+.5,.22,mid*.2+sx*.6,0,zz,1);k.box(M.roof,1.6,.14,.4,mid*.2,h+.5,zz,1);}
 if(has('outerStair')&&up>0){const sx=doorX>x?-1:1,n=6,X=x+sx*(W/2+.0);if(o.w/2-W/2>.45)for(let i=0;i<n;i++)k.box(M.base,.42,gh*(i+1)/n,.36,X+sx*.22,0,z+D*.42-.36*i,1);}
 if(has('stair'))for(let i=0;i<3;i++)k.box(M.base,1.3,.13*(3-i),.24,mid,0,front+.14+i*.22,1);
 if(has('cornice'))k.box(M.trim,uw+.4,.24,ud+.4,x,y-.18,uz,2);
 // roof
 const kind:RoofKind=garden&&roofKind==='garden'?'flat':roofKind==='garden'?'flat':roofKind,t=roofOn(k,s,kind,uw,ud,x,y,uz,o.look,upMat);
 const flat=t.flat;
 // the lower block beside or behind, with a roof of its own height
 if(plan==='split'||plan==='wing'){
  const pitched=!t.flat&&t.rise>.5,n=Math.max(1,floors-1-(lower&&floors>3?1:0)),bw=plan==='split'?sideW+.06:W*.62,bd=plan==='split'?D*deep:backD+.3,bx=plan==='split'?x+hand*(W/2+sideW/2-.03):x+hand*W*.17,bz=plan==='split'?z-(D-bd)*.5*(deep<.86?1:-1)*.6:z-D/2-backD/2+.12,h=n===1&&floors===1?gh*.82:gh+fh*(n-1);
  const outer:'l'|'r'=hand>0?'r':'l',g:Front=barn&&plan==='split'?{k:'bigDoors',n:1,ww:.86,frame:s.frame}:{k:hasDoorBelow(s.ground)?s.win:s.ground,bay:bay*1.1};
  k.box(M.base,bw+.12,.32,bd+.12,bx,0,bz,2);k.box(M.wall,bw,h,bd,bx,0,bz,2);
  const zf=bz+bd/2;if(plan==='split'){k.pane(g,'f',bw,Math.min(h,gh),bx,0,zf,M.wall,2);if(n>1)k.pane(attic,'f',bw,h-gh,bx,gh,zf,M.wall,2,n-1);}
  k.pane(win,'b',bw,h,bx,0,bz-bd/2,M.wall,2,n);if(plan==='split')k.pane({...attic,ww:.8},outer,bd,h,bx+hand*bw/2,0,bz,M.wall,2,n);
  if(pitched){if(plan==='split')k.shape('wedge',M.roof,bd+.3,Math.min(bw*.62,1.5),bw+.16,bx+hand*.06,h,bz,2,[0,hand*Math.PI/2,0]);else k.shape('wedge',M.roof,bw+.2,Math.min(bd*.6,1.3),bd+.2,bx,h,bz-.04,2,[0,Math.PI,0]);}
  else{const ty=k.flat(M.trim,s.roofCourse==='bare'||s.roofCourse==='tile'?M.concrete:M.roof,bw,bd,bx,h,bz,.4);if(o.look==='daylight'){k.box(M.leaf2,bw*.8,.26,.32,bx,ty,bz+bd*.32,1);k.plant(bx,bz,ty,.6);}else roofLife(k,bx,ty,bz,bw,bd,plan==='split'?2:1);}
 }
 // joined: a neighbour front in another colour, its own height and roof, wall to wall
 if(plan==='joined'){
  const pitched=!t.flat&&t.rise>.5,up2=k.pick(floors>1?[-1,0,0]:[0,0]),n=Math.max(1,floors+up2),off=up2===0?k.pick([-.55,.5]):.25,bw=sideW+.04,bd=D*k.rnd(.86,1),bx=x+hand*(W/2+sideW/2-.02),bz=z-(D-bd)/2,h=Math.max(2.1,gh+fh*(n-1)+off),wall:Mat=M.upper,outer:'l'|'r'=hand>0?'r':'l',zf=bz+bd/2,g:Front={k:barn?(o.look==='medieval'?'openBay':'tradeCounter'):hasDoorBelow(s.ground)?s.win:s.ground,n:1};
  k.box(M.base,bw+.1,.32,bd+.12,bx,0,bz,2);k.box(wall,bw,h,bd,bx,0,bz,2);k.pane(n>1?g:{...attic,n:1},'f',bw,Math.min(h,gh),bx,0,zf,wall,2);if(n>1)k.pane({...attic,n:Math.max(1,Math.round(bw/bay))},'f',bw,h-gh,bx,gh,zf,wall,2,n-1);
  k.pane({...win,bay:bay*1.3},'b',bw,h,bx,0,bz-bd/2,wall,2,n);k.pane({...attic,bay:bay*1.7},outer,bd,h,bx+hand*bw/2,0,bz,wall,2,n);
  if(pitched)k.gable(M.roof,wall,bw,bd,bx,h,bz,kind==='gableSide'?'z':k.pick(['z','x'] as const),(kind==='gableSide'?bw:Math.min(bw,bd))/2*(s.roofCourse==='thatch'?1.05:.9),.14,2,s.roofCourse==='thatch'?.22:.12,.12);
  else{const ty=k.flat(M.trim,s.roofCourse==='bare'||s.roofCourse==='tile'?M.concrete:M.roof,bw,bd,bx,h,bz,.4);if(o.look==='daylight'){k.box(M.leaf2,bw*.8,.26,.32,bx,ty,bz+bd*.32,1);k.plant(bx,bz,ty,.6);}else roofLife(k,bx,ty,bz,bw,bd,2);}
 }
 // yard: low wings reach forward to the street round an open court, a gate or a low wall between them
 if(plan==='yard'){
  const pitched=!t.flat&&t.rise>.5,zf=o.d/2-.26,len=zf-front,ww=o.w*.29,h=gh*k.rnd(.78,.9),both=o.wealth>.4&&k.chance(.65);
  for(const sx of both?[-1,1]:[doorX>x?-1:1]){const bx=x+sx*(W/2-ww/2),bz=front+len/2-.05,use:Front=barn===(sx>0)?{k:'bigDoors',n:1,ww:.8,frame:s.frame}:{...win,n:1};
   k.box(M.base,ww+.1,.28,len+.12,bx,0,bz,2);k.box(M.wall,ww,h,len+.1,bx,0,bz,2);k.pane(use,'f',ww,h,bx,0,bz+len/2+.05,M.wall,2);k.pane({...win,bay:bay*1.4},sx>0?'l':'r',len+.1,h,bx-sx*ww/2,0,bz,M.wall,1);k.pane({...attic,bay:bay*1.6},sx>0?'r':'l',len+.1,h,bx+sx*ww/2,0,bz,M.wall,2);
   if(pitched)k.gable(M.roof,M.wall,ww,len+.1,bx,h,bz,'z',ww/2*(s.roofCourse==='thatch'?.95:.72),.14,2,s.roofCourse==='thatch'?.2:.12,.1);
   else{const ty=k.flat(M.trim,s.roofCourse==='bare'||s.roofCourse==='tile'?M.concrete:M.roof,ww,len+.1,bx,h,bz,.34);if(o.look==='daylight')k.box(M.leaf2,ww*.7,.26,len*.7,bx,ty,bz,1);else roofLife(k,bx,ty,bz,ww,len,1);}}
  if(!has('courtWall')&&o.wealth>.25){const a=x-W/2+(both||doorX>x?ww:0),b=x+W/2-(both||doorX<=x?ww:0),g=Math.max(a+.7,Math.min(b-.7,mid));for(const [p,q] of [[a,g-.6],[g+.6,b]])if(q-p>.15)k.box(M.wall,q-p,1.1,.16,(p+q)/2,0,zf-.08,1);for(const sx of [-1,1])k.box(M.trim,.18,1.75,.22,g+sx*.58,0,zf-.08,1);if(o.wealth>.4)k.box(M.roof,1.5,.16,.42,g,1.75,zf-.08,1);}
  else if(!has('courtWall'))k.box(M.timber,1.1,.5,.5,x+(doorX>x?1:-1)*W*.3,0,zf-.4,1);
 }
 if(has('dormer')&&!flat&&t.rise>1&&kind==='gableSide')for(const sx of uw>3.8?[-1,1]:[0]){const dx=x+sx*uw*.24,dz=uz+ud*.26,dy=y+t.rise*.2;k.box(upMat,.85,.95,.9,dx,dy,dz,1);k.pane({k:s.win,n:1},'f',.85,.95,dx,dy,dz+.45,upMat,1);k.gable(M.roof,upMat,.85,.95,dx,dy+.95,dz,'z',.42,.1,1,.07,.06);}
 const stackTop=flat?t.y+.95:t.top+.45;
 if(has('twinChimney'))for(const sx of [-1,1])k.chimney(M.wall,x+sx*(uw/2-.24),uz-(kind==='gableFront'||kind==='curl'||kind==='step'?ud*.2:0),y-.4,stackTop+.15,.42,s.course==='brick'?2:1,M.trim,.62);
 else if(has('chimney'))k.chimney(s.course==='brick'?M.wall:M.base,x+(doorX>x?-1:1)*uw*.27,uz-ud*.14,y-.4,stackTop,.5,1,M.trim);
 if(has('cowls'))k.row(2,-uw*.26,uw*.26,cx=>{const cy=flat?t.y:t.top-.12;k.cyl(M.trim,.26,.8,x+cx,cy,uz,1,8);k.box(M.accent,.42,.5,.6,x+cx,cy+.75,uz,2,[0,.5,0],[.7,.3]);});
 if(flat){
  if(has('roofRoom')||has('topRoom')){const tw=t.w*(has('topRoom')?.62:.42),td=t.d*(has('topRoom')?.6:.44),tx=x-t.w*.14,tz=uz-t.d*.14;k.body(has('topRoom')?M.upper:upMat,tw,1.95,td,tx,t.y,tz,{all:{k:has('topRoom')?s.win:'casement',bay:1.2}},1);
   if(has('topRoom')&&kind==='domes'){k.box(M.trim,tw+.3,.14,td+.3,tx,t.y+1.95,tz,2);k.row(tw>2.2?2:1,tx-tw*.24,tx+tw*.24,cx=>k.dome(M.roof,Math.min(td,tw*.5)*.9,cx,t.y+2.08,tz,1,2,.25,9));}
   else if(has('topRoom')&&s.roofCourse!=='earth'&&o.look!=='medieval')k.gable(M.roof,M.upper,tw,td,tx,t.y+1.95,tz,'x',.75,.2,2,.1);else k.box(M.trim,tw+.18,.18,td+.18,tx,t.y+1.95,tz,2);}
  if(has('windTower')){const wx=x+t.w*.28,wz=uz-t.d*.24,wh=o.look==='daylight'?3.4:2.5;k.box(upMat,1,wh,1,wx,t.y,wz,2);for(const f of ['f','r','l','b'] as const)k.pane({k:'slats',n:1,ny:1},f,.8,1.05,wx+(f==='r'?.5:f==='l'?-.5:0),t.y+wh-1.25,wz+(f==='f'?.5:f==='b'?-.5:0),upMat,1);k.box(M.trim,1.16,.16,1.16,wx,t.y+wh,wz,1);}
  if(has('pergola')){const pw=t.w*.56,pd=t.d*.5,px=x+t.w*.14,pz=uz+t.d*.16;for(const sx of [-1,1])for(const f of [1,-1])k.post(M.timber,px+sx*pw/2,pz+f*pd/2,t.y,1.9,.1,1);for(const sx of [-1,1])k.box(M.timber,.09,.09,pd+.2,px+sx*pw/2,t.y+1.83,pz,1);for(let i=0;i<5;i++)k.box(M.timber,pw+.3,.07,.09,px,t.y+1.9,pz-pd/2+pd*i/4,i%2?0:1);k.box(M.leaf,pw*.8,.16,pd*.7,px,t.y+1.95,pz,1);}
  if(o.look!=='daylight'&&!has('planters')&&t.d>1.6&&!has('topRoom'))roofLife(k,x,t.y,uz+t.d*.1,t.w*.92,t.d*.8,o.look==='electric'?2:3);
  if(has('tankRoof'))k.row(k.pick([1,2]),-t.w*.28,t.w*.28,cx=>k.tank(M.pale,.75,.85,x+cx,t.y,uz-t.d*.3,1,8));
  if(has('planters')){k.box(M.leaf2,t.w*.8,.28,.34,x,t.y+.12,uz+t.d/2-.3,1);k.plant(x-t.w*.3,uz+t.d*.34,t.y+.25,.62);k.plant(x+t.w*.26,uz+t.d*.36,t.y+.25,.5,M.leaf2);if(o.look==='daylight')k.tree(x+t.w*.3,uz+t.d*.1,t.y,1.9);}
  if(has('solarRoof')){const n=2;for(let i=0;i<n;i++)k.sheet({k:'solar',bay:1},t.w*.42,.9,x-t.w*.2,t.y+.02,uz-t.d*.3+i*.95+.45,.42,0,M.solar,2);}
 }else if(has('solarRoof')&&t.rise>.8&&(kind==='gableSide'||kind==='turfGable'||kind==='glassRidge'||kind==='saddle')){
  if(kind==='gableSide'||kind==='turfGable'){const half=ud/2,a=Math.atan2(t.rise,half),L=half/Math.cos(a)*.74;k.sheet({k:'solar',bay:1},uw*.84,L,x,y+t.rise*.10+.2,uz+half*.90+.08,a,0,M.solar,2);}
  else{const half=uw/2,a=Math.atan2(t.rise,half),L=half/Math.cos(a)*.74;k.sheet({k:'solar',bay:1},ud*.84,L,x+half*.92+.08,y+t.rise*.08+.2,uz,a,Math.PI/2,M.solar,2);}
 }
 if(has('finial')&&!flat){const f=kind==='gableFront'?uz+ud/2+.1:uz;if(kind==='gableFront')for(const sx of [-1,1])k.beam(M.trim,[x-sx*.05,t.top-.1,f],[x+sx*.4,t.top+.55,f],.08,1);else k.shape('cone',M.accent,.2,.6,.2,x,kind==='saddle'?y+t.rise:t.top,uz,1,undefined,5);}
 if(has('carved')){const cy=y-.14;k.box(M.accent,uw+.12,.14,ud+.12,x,cy-.1,uz,1);if(up>0)for(let i=0,n=Math.max(2,Math.round(uw/bay));i<n;i++)k.box(M.trim,uw/n*.56,.14,.12,x-uw/2+uw*(i+.5)/n,firstUp+fh*.80,uf+.05,0,undefined,[.6,1]);}
 if(has('hoist')&&!flat){k.box(M.timber,.12,.12,.95,x,t.top-.5,uz+ud/2+.3,1);k.box(M.timber,.7,.9,.06,x,y-1.1,uz+ud/2+.05,0);}
 if(has('pots'))for(let i=0;i<3;i++)k.cyl(M.roof,.3,.34,x+W*.12+i*.42,0,front+.28,0,7,.36);
 void r;return {entry:{x:mid,z:front+.05,width:1}};
}
