import {mulberry32} from '../rng';
import {Noise,distanceTransform} from './noise';
import type {ResourceNode} from '../types';

/** No map is one lump of land. Round every main land lie smaller islands (worlds with outerIslesVersion 1): one or two big enough for a village, the rest worth a voyage for what
 *  is on them or in the shallows round them, and at least one within reach of the first boats. They are drawn into the coast before heights, rivers and life are worked out, so
 *  they are ordinary ground. Their dice are their own: a world without the flag comes out as it always did. */
export type Isle={x:number;z:number;/** metres */radius:number;settle:boolean;prize?:'copper'|'iron'|'fish'|'stone'|'forage'};
export const OUTER_ISLES={/** share of the map's width */settle:[.05,.07],small:[.018,.034],count:[5,8],/** water between them and the next land, metres at least */strait:[26,60],/** how far the nearest may lie, share of the width */reach:.12,edge:.03} as const;
/** Adds the isles to the land potential `C` and the sea mask. Returns them, largest first. */
export function drawOuterIsles(C:Float32Array,sea:Uint8Array,n:number,size:number,seed:number,archipelago:boolean):Isle[]{
 const rand=mulberry32((seed^0x15135)>>>0),R=(a:number,b:number)=>a+(b-a)*rand(),O=OUTER_ISLES,cell=size/(n-1),rough=new Noise(seed^0x6c8e9cf5),out:Isle[]=[];
 const want=archipelago?2+Math.floor(rand()*2):O.count[0]+Math.floor(rand()*(O.count[1]-O.count[0]+1)),big=archipelago?0:1+Math.floor(rand()*2);
 const ground=()=>{const land=new Uint8Array(n*n);for(let i=0;i<n*n;i++)land[i]=sea[i]?0:1;return distanceTransform(land,n);}; // cells to the nearest land
 let far=ground();
 for(let k=0;k<want;k++){
  let size0=k<big?R(O.settle[0],O.settle[1]):R(O.small[0],O.small[1]),best=-1,bestScore=-Infinity;
  for(let shrink=0;shrink<4&&best<0;shrink++,size0*=.82){const r=size0*size,gap=Math.min(R(O.strait[0],O.strait[1]),size*.04),pad=Math.ceil((r*1.3+O.edge*size)/cell);if(n-2*pad<8)continue;
   for(let t=0;t<900;t++){const x=pad+Math.floor(rand()*(n-2*pad)),z=pad+Math.floor(rand()*(n-2*pad)),i=z*n+x;if(!sea[i])continue;const water=far[i]*cell-r*1.25;if(water<gap)continue;
    // the first of each kind close in, the others spread round the coast
    const lonely=out.length?Math.min(...out.map(o=>Math.hypot(o.x-(x*cell-size/2),o.z-(z*cell-size/2))))/size:.3,near=Math.max(0,water-gap)/size;
    const score=(k===0||k===big?-near*6:-Math.max(0,near-O.reach)*4)+Math.min(.35,lonely)*2+rand()*.15;if(score>bestScore){bestScore=score;best=i;}}}
  if(best<0)continue;
  const r=size0*size,cx=best%n,cz=(best/n)|0,a=rand()*Math.PI,long=R(1,1.35),wide=R(.72,1),reach=Math.ceil(r*1.6/cell);let got=0;
  for(let z=Math.max(2,cz-reach);z<=Math.min(n-3,cz+reach);z++)for(let x=Math.max(2,cx-reach);x<=Math.min(n-3,cx+reach);x++){
   const dx=(x-cx)*cell,dz=(z-cz)*cell,px=(dx*Math.cos(a)+dz*Math.sin(a))/long,pz=(-dx*Math.sin(a)+dz*Math.cos(a))/wide,d=Math.hypot(px,pz),u=x/(n-1)-.5,v=z/(n-1)-.5;
   const c=(r*(1+.34*rough.fbm(u*16+k*5,v*16,3))-d)/size,i=z*n+x;if(c>C[i]){C[i]=c;if(c>0&&sea[i]){sea[i]=0;got++;}}}
  if(got<6)continue;
  out.push({x:cx*cell-size/2,z:cz*cell-size/2,radius:Math.sqrt(got*cell*cell/Math.PI),settle:k<big});far=ground();
 }
 return out.sort((a,b)=>b.radius-a.radius);
}
/** Nobody can live where there is no sweet water: an isle big enough for a village holds a pool of rain in its middle. A hollow is pressed into the high ground there;
 *  the ordinary reckoning of water fills it and lets it run over. Call before climate and rivers. */
export function isleHollows(t:{n:number;size:number;cell:number;h:Float32Array;sea:Uint8Array;signed:Float32Array},isles:readonly Isle[]){
 for(const isle of isles){if(!isle.settle)continue;const {n,cell,size}=t,gx=Math.round((isle.x+size/2)/cell),gz=Math.round((isle.z+size/2)/cell),look=Math.ceil(isle.radius*.5/cell);
  let c=-1;for(let z=gz-look;z<=gz+look;z++)for(let x=gx-look;x<=gx+look;x++){const i=z*n+x;if(x>1&&z>1&&x<n-2&&z<n-2&&!t.sea[i]&&(c<0||t.signed[i]>t.signed[c]))c=i;}
  if(c<0)continue;const cx=c%n,cz=(c/n)|0,r=Math.max(17,cell*2.1),k=Math.ceil(r/cell)+1;let rim=Infinity;
  for(let z=cz-k;z<=cz+k;z++)for(let x=cx-k;x<=cx+k;x++){const d=Math.hypot(x-cx,z-cz)*cell;if(d>=r&&d<r+cell*1.2&&x>=0&&z>=0&&x<n&&z<n)rim=Math.min(rim,t.h[z*n+x]);}
  if(!(rim>1.6))continue;
  for(let z=cz-k;z<=cz+k;z++)for(let x=cx-k;x<=cx+k;x++){const d=Math.hypot(x-cx,z-cz)*cell,i=z*n+x;if(d<r)t.h[i]=Math.min(t.h[i],Math.max(.4,rim-Math.min(rim-.4,2.2)*(1-(d/r)**2)-.05));}
 }
}
type Place={isles:readonly Isle[];seed:number;dry:(x:number,z:number,margin:number)=>boolean;depth:(x:number,z:number)=>number;node:(kind:ResourceNode['kind'],x:number,z:number,amount:number,rich:number)=>ResourceNode;taken:readonly ResourceNode[];busy:(x:number,z:number)=>boolean};
/** Something on each isle that is worth the crossing: rich ore, good stone, a fishing ground, birds' eggs and berries nobody has picked. */
export function islePrizes(p:Place):ResourceNode[]{
 const rand=mulberry32((p.seed^0x7265)>>>0),out:ResourceNode[]=[],kinds=['copper','fish','iron','forage','stone'] as const,turn=Math.floor(rand()*5);
 const free=(x:number,z:number,d:number)=>!p.busy(x,z)&&![...p.taken,...out].some(o=>Math.hypot(o.x-x,o.z-z)<d);
 p.isles.forEach((isle,at)=>{
  const list=isle.settle?[kinds[(turn+at)%5],'forage','stone'] as const:[kinds[(turn+at)%5]] as const;isle.prize=list[0];
  for(const kind of list){const count=kind==='fish'?10:kind==='forage'?8:7;let made=0;
   for(let t=0;t<count*30&&made<count;t++){const a=rand()*Math.PI*2,d=isle.radius*(kind==='fish'?.9+rand()*.7:Math.sqrt(rand())*.8),x=isle.x+Math.cos(a)*d,z=isle.z+Math.sin(a)*d;
    if(kind==='fish'){const w=p.depth(x,z);if(w<.35||w>1.9||!free(x,z,5))continue;out.push(p.node('fish',x,z,34,1.2));}
    else{if(!p.dry(x,z,.8)||!free(x,z,3.4))continue;out.push(p.node(kind,x,z,kind==='copper'?14:kind==='iron'?12:kind==='stone'?22:26,kind==='copper'||kind==='iron'?1.18:.9));}
    made++;}}
 });
 return out;
}
