/** A later building that is not whole: going up, or knocked about. Both are made from the finished model, so every type has them:
 *  footings, walls rising inside a scaffold with bare openings, a boarded roof, then the cover; and for a damaged one patches, holes and rubble. */
import {floatingParts,partBounds,partsAtLod,rotatePoint,specBounds,type BuildingSpec,type Part,type Rng} from '../../buildingParts';
import type {LateLook} from './styles';
import {Kit} from './kit';
import {MAT as M} from './homes';
import {PANE_KINDS,type PaneKind} from '../panes';
/** 0 marked out, 1 footings, 2 and 3 walls, 4 roof boards, 5 cover on, windows still open. `progress` is what the layer hands over: .08 planned, then .22 to 1. */
export const STAGES=6;
export function stageOf(progress:number|undefined):number|undefined{
 if(progress===undefined||progress>=1)return undefined;if(progress<.15)return 0;
 const p=(progress-.22)/.78;return p<.12?1:p<.34?2:p<.58?3:p<.82?4:5;
}
/** What a front looks like before the joiner comes, or after the fire. */
const bare=(k:PaneKind):PaneKind=>{const t=PANE_KINDS[k].t as number;return t===1?'timberBrace':t===7||t===8||t===11?'bareArch':t===2||t===3||t===9||t===12||t===14?k:'bareHole';};
const open=(p:Part):Part=>p.pane?{...p,pane:{...p.pane,kind:bare(p.pane.kind)}}:p;
const upright=(p:Part)=>!p.rot||Math.abs(p.rot[0])<1e-6&&Math.abs(p.rot[2])<1e-6;
const ROOFS=new Set<string>([M.roof,M.sheet,M.copper,M.solar]);
/** Everything under a level: what stands through it is cut there, a front keeps its windows at their true height. */
function below(parts:readonly Part[],cut:number):Part[]{
 const out:Part[]=[];
 for(const p of parts){const b=partBounds(p);if(b.maxY<=cut+.02){out.push(p);continue;}if(b.minY>=cut-.25)continue;
  const h=cut-p.pos[1];if(!upright(p)||p.ends||h<.2||!['box','pane','cylinder'].includes(p.shape))continue;
  out.push({...p,size:[p.size[0],h,p.size[2]],...(p.pane?{pane:{...p.pane,ny:p.pane.ny*h/p.size[1]}}:{})});}
 return out;
}
/** Nothing hangs in the air, at any distance: what loses its support goes, or is left out of the coarser versions. */
export const settle=(parts:Part[],spec:BuildingSpec)=>{for(let n=0;n<5;n++){const f=new Set(floatingParts({...spec,parts}));if(!f.size)break;parts=parts.filter((_,i)=>!f.has(i));}
 for(const t of [2,1,0] as const)for(let n=0;n<5;n++){const seen=partsAtLod({...spec,parts},t),f=new Set(floatingParts({...spec,parts:seen}).map(i=>seen[i]));if(!f.size)break;parts=parts.flatMap(p=>!f.has(p)?[p]:p.onlyFrom!==undefined&&p.onlyFrom>=t?[]:t===0?[]:[{...p,lod:(t-1) as Part['lod']}]);}
 return parts;};
export function underWork(spec:BuildingSpec,stage:number,look:LateLook,r:Rng):BuildingSpec{
 const {w,d}=spec.footprint,k=new Kit(r),all=specBounds(spec),eave=Math.min(all.maxY,spec.card?.eave??all.maxY*.7),whole=spec.parts.filter(p=>!p.anim),X=w/2-.12,Z=d/2-.12;let parts:Part[]=[],top=.3;
 if(stage===0){for(const a of [-1,1])for(const b of [-1,1])k.box(M.board,.1,.42,.1,a*X,0,b*Z,2);for(const a of [-1,1]){k.box(M.cloth,X*2,.03,.03,0,.32,a*Z,1);k.box(M.cloth,.03,.03,Z*2,a*X,.32,0,1);}}
 else{
  top=stage===1?.45:stage===2?eave*.42:stage===3?eave*.82:all.maxY;
  parts=below(stage<4?whole.filter(p=>!(ROOFS.has(p.mat)&&p.pos[1]>1)):whole,top).map(open);
  // inside the rising walls: earth at first, then floor boards
  if(stage<4)for(const p of [...parts])if(p.shape==='box'&&upright(p)&&p.size[0]>1.3&&p.size[2]>1.3&&Math.abs(p.pos[1]+p.size[1]-top)<.03){const yaw=p.rot;parts.push({...p,mat:stage===1?M.soil:M.board,size:[p.size[0]-.5,.03,p.size[2]-.5],pos:[p.pos[0],top-.005,p.pos[2]],...(yaw?{rot:yaw}:{}),taper:undefined});}
  if(stage===4)parts=parts.map(p=>ROOFS.has(p.mat)?{...p,mat:M.board}:p);
  
  // the scaffold stands a step outside the tall walls, and never outside the plot
  const tall=parts.filter(p=>p.shape==='box'&&p.size[1]>1.4&&p.size[0]*p.size[2]>1),at=(f:(b:ReturnType<typeof partBounds>)=>number,min:boolean,edge:number)=>{const v=tall.map(p=>f(partBounds(p)));return tall.length?(min?Math.max(-edge,Math.min(...v)-.3):Math.min(edge,Math.max(...v)+.3)):min?-edge:edge;};
  if(stage>1&&tall.length){const x0=at(b=>b.minX,true,X),x1=at(b=>b.maxX,false,X),z0=at(b=>b.minZ,true,Z),z1=at(b=>b.maxZ,false,Z),h=Math.min(stage>=4?eave+.7:top+1.1,all.maxY+1),pole=look==='electric'||look==='daylight'?M.metal:M.timber,lifts=Math.max(1,Math.min(4,Math.floor(h/2.1))),mx=(x0+x1)/2;
   for(const x of [x0,mx,x1])k.box(pole,.1,h,.1,x,0,z1,1);if(stage<5){for(const x of [x0,x1])k.box(pole,.1,h,.1,x,0,z0,1);}
   for(let i=1;i<=lifts;i++){const y=h*i/(lifts+.45);k.box(M.board,x1-x0,.07,.42,mx,y,z1-.16,1);k.box(pole,x1-x0,.05,.05,mx,y+.8,z1,0);if(stage<5)for(const x of [x0,x1])k.box(M.board,.42,.07,z1-z0,x+(x>mx?-.16:.16),y,(z0+z1)/2,1);}
   k.beam(pole,[x0,.1,z1],[mx,h*.8,z1],.06,0);k.beam(M.board,[x1-.5,0,z1-.05],[x1-.5,Math.min(h*.6,2.6),z1-.18],.09,0);
   if(eave>6.5&&stage<5){const tallMast=h+1.6;k.box(pole,.24,tallMast,.24,x0+.1,0,z0+.1,1);k.beam(pole,[x0+.1,tallMast-.2,z0+.1],[mx,tallMast+.7,(z0+z1)/2],.16,1);k.box(M.metal,.03,1.5,.03,mx,tallMast-.8,(z0+z1)/2,0);k.box(M.board,.7,.35,.5,mx,tallMast-1.1,(z0+z1)/2,0);}}
 }
 // what waits to be built in
 const s=r()<.5?-1:1;k.box(M.board,1.3,.3,.45,s*(X-.75),0,Z-.3,1);k.box(M.board,1.1,.2,.35,s*(X-.8),.3,Z-.3,0);k.box(spec.card?.wall??M.wall,.7,.45,.5,s*(X-2),0,Z-.3,1);
 const made={...spec,vents:undefined,staged:true,parts:settle([...parts,...k.parts],spec)},height=Math.max(.3,stage<4?top:all.maxY);
 return {...made,...(spec.card?{card:{...spec.card,eave:Math.min(spec.card.eave,height),height:stage<4?height:spec.card.height,...(stage<4?{form:2 as const}:{}),...(stage===4?{roof:M.board}:{}),windows:false}}:{})};
}
/** `wear` .4 = shabby and patched, .75 = half in ruins. */
export function battered(spec:BuildingSpec,wear:number,r:Rng):BuildingSpec{
 if(wear<.3)return spec;const bad=wear>.6,{w,d}=spec.footprint,out:Part[]=[],k=new Kit(r);let holes=0;
 for(const p of spec.parts){
  if(p.pane&&PANE_KINDS[p.pane.kind].lit>0&&p.size[0]>.6&&r()<(bad?.6:.18)){out.push(open(p));continue;}
  // a roof slope: take a strip out of it and show the dark, or fresh boards
  if(p.mat===M.roof&&p.shape==='box'&&p.rot&&!p.ends&&p.size[2]>1.6&&p.size[0]>.8&&p.size[1]<.4&&holes<(bad?3:1)&&r()<.8){holes++;
   const [L,t,len]=p.size,gap=len*(bad?.26:.14),a=(len-gap)*(.3+.4*r()),b=len-gap-a,put=(mat:Part['mat'],n:number,mid:number,th:number,lod=p.lod)=>{const o=rotatePoint([0,0,mid],p.rot!);out.push({...p,mat,lod,size:[L,th,n],pos:[p.pos[0]+o[0],p.pos[1]+o[1],p.pos[2]+o[2]]});};
   put(p.mat,a,-len/2+a/2,t);put(p.mat,b,len/2-b/2,t);put(bad?M.dark:M.board,gap+.04,-len/2+a+gap/2,t*.55);if(bad)put(M.timber,.12,-len/2+a+gap*.5,t*.9,0);continue;}
  if(bad&&p.lod===0&&r()<.35)continue;
  out.push(p);
 }
 // a flat roof falls in, and the front loses a corner
 if(!holes){const deck=spec.parts.filter(p=>p.shape==='box'&&upright(p)&&p.size[0]*p.size[2]>w*d*.2&&p.pos[1]>1.5).sort((a,b)=>b.pos[1]+b.size[1]-a.pos[1]-a.size[1])[0];
  if(deck){const y=deck.pos[1]+deck.size[1],s=bad?.42:.24,hx=deck.size[0]*s,hz=deck.size[2]*s,x=deck.pos[0]+(r()-.5)*deck.size[0]*.3,z=deck.pos[2]+(r()-.5)*deck.size[2]*.3;k.box(bad?M.dark:M.board,hx,.05,hz,x,y-.01,z,2);
   if(bad){for(let i=0;i<3;i++)k.box(M.timber,.12,.08,hz*1.05,x+(i-1)*hx*.3,y+.01,z,1,[0,(r()-.5)*.3,0]);
    const e=r()<.5?-1:1;for(let i=0;i<3;i++){const g=.95-.28*i;k.box(M.dark,g*1.1,.62,.09,deck.pos[0]+e*(deck.size[0]/2-g*.55),y-.45-.6*i,deck.pos[2]+deck.size[2]/2-.01,1);}}}}
 if(bad){for(let i=0;i<5;i++){const x=(r()-.5)*(w-1.7),front=i%2===0,s=.35+.5*r();k.shape('pyramid',i%3?spec.card?.wall??M.wall:M.dark,s*1.5,s*.8,s*1.2,x,0,front?d/2-.6:-(d/2-.6),1);}
  k.beam(M.timber,[-w*.3,0,d/2-.2],[-w*.3+.5,1.7,d/2-.55],.12,1);}
 return {...spec,parts:settle([...out,...k.parts],spec)};
}
