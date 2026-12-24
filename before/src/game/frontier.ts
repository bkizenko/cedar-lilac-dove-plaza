import {initializeNewForage} from './ecology';
import type {Game} from './sim';
import {sampleTriangleHeight,type WorldData} from './worldgen';
import {WORLD_SIZES} from './worldOptions';
import {trailCell} from './trails';
import {fowCells} from './gridScale';
import type {encodeGame} from './persistence';

// The existing regular-grid renderer needs a bounded allocation. Keep the
// original terrain resolution and add successive rings within the grid budget.
export const FRONTIER_MAX_SEGS=1536;
export function nextFrontierSize(s:{worldOptions?:{size:number;chunkTerrainVersion?:number};expandedFrom?:number;labCropFrom?:number;frontierSizes?:number[]}){
 const o=s.worldOptions;if(!o||o.chunkTerrainVersion||s.labCropFrom)return 0;
 const base=s.expandedFrom??o.size,old=o.size;
 const size=old+(s.expandedFrom?base/2:base);
 return size<=6240?size:0;
}
// Work on a detached checkpoint. Its centre keeps the exact same metre coordinates.
export function expandCheckpoint(save:ReturnType<typeof encodeGame>){
 const s=save.state,o=s.worldOptions;
 const size=nextFrontierSize(s);
 if(!o||!size)throw Error('Map reached the current terrain memory budget.');
 const old=o.size,n=fowCells(old),m=fowCells(size);
 for(const key of ['vision','visAge'] as const){
  const next=Array(m*m).fill(0);
  for(let z=0;z<m;z++)for(let x=0;x<m;x++){
   const u=Math.floor(((x+.5)/m*size-(size-old)/2)/old*n),v=Math.floor(((z+.5)/m*size-(size-old)/2)/old*n);
   if(u>=0&&v>=0&&u<n&&v<n)next[z*m+x]=save[key][v*n+u];
  }
  save[key]=next;
 }
 s.frontierSizes=[...(s.frontierSizes??(s.expandedFrom?[old]:[])),size];
 s.frontierGeneratedSize=s.frontierSettled?old:s.frontierGeneratedSize??s.expandedFrom??old;
 s.frontierVarietyFrom??=size;
 s.expandedFrom??=old;o.size=size as typeof old;
 return save;
}

export function restoreFrontier(g:Game){
 const s=g.state,targets=s.frontierSizes??[s.worldOptions!.size];
 const generated=s.frontierGeneratedSize??(s.frontierSettled?s.worldOptions!.size:g.world.size);
 for(const size of targets)restoreRing(g,size,generated<size);
 g.sizeGrids();
 s.frontierGeneratedSize=s.worldOptions!.size;s.frontierSettled=true;}
function restoreRing(g:Game,size:number,generate:boolean){
 const w=g.world,s=g.state,old=w.size,n=w.segs,m=Math.round(n*size/old),off=(m-n)/2;
 const heights=new Float32Array((m+1)**2),waterHeights=w.waterHeights?new Float32Array(heights.length).fill(w.baseWaterY):undefined;
 const phase=(s.seed%997)/159;
 const varied=s.frontierVarietyFrom!==undefined&&size>=s.frontierVarietyFrom;
 // Angular basins make distinct island chains, broad continental shores
 // and intervening seas, while the previously charted core remains exact.
 const region=varied?Math.floor((size-(s.frontierVarietyFrom??size))/((s.expandedFrom??old)/2))%3: -1;
 for(let j=0;j<=m;j++)for(let i=0;i<=m;i++){
  const x=(i-m/2)/n,z=(j-m/2)/n,d=Math.max(Math.abs(x),Math.abs(z))-.5,outer=(m-n)/(2*n);
  const src=Math.min(n,Math.max(0,j-off))*(n+1)+Math.min(n,Math.max(0,i-off)),k=j*(m+1)+i;
  if(d<=0){heights[k]=w.heights[src];if(waterHeights)waterHeights[k]=w.waterHeights![src];continue;}
  const ridge=Math.sin(13*x+phase)*Math.cos(10*z)+.52*Math.sin(25*z-17*x+phase)+.21*Math.cos(43*x+36*z);
  const coast=Math.min(1,d*18,(outer-d)*14);
  let y=w.baseWaterY-6+coast*(10+9*ridge);
  if(varied){
   const a=Math.atan2(z,x),r=d/Math.max(.001,outer),sector=Math.floor((a+Math.PI)*4/Math.PI);
   const style=(sector+region+((s.seed>>>0)%3))%3;
   const islandSignal=style===0?Math.cos(a*11+phase)+.65*Math.cos(r*18+sector):style===1?Math.cos(a*3+phase)+.6*Math.sin(r*8):Math.sin(a*5+phase)*1.1+.4*Math.cos(r*10);
   y=w.baseWaterY-7+coast*(8+8*islandSignal+4*ridge);
  }
  heights[k]=w.heights[src]+(y-w.heights[src])*Math.min(1,d*25);
 }
 let bankTerrain=w.bankTerrain;
 if(bankTerrain){
  const width=Math.round(bankTerrain.width*size/old),shift=Math.round((width-bankTerrain.width)/2),tileMap=Array(width*width).fill(0);
  const tiles=bankTerrain.tiles.map((t,i)=>{
   const x=t.x+shift,z=t.z+shift,key=z*width+x;tileMap[key]=i+1;return {...t,x,z,key};
  });
  bankTerrain={...bankTerrain,width,tiles,tileMap};
 }
 const world:WorldData={...w,size,segs:m,heights,waterHeights,bankTerrain,options:s.worldOptions,islandR:w.islandR*size/old};
 g.world=world;
 if(!generate)return;
 const start=s.forage.length;
 let seed=(s.seed+(old===s.expandedFrom?0:old))>>>0;
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
 for(let i=0;i<Math.round(old*5);i++){
  const x=(rand()-.5)*size,z=(rand()-.5)*size;
  if(Math.max(Math.abs(x),Math.abs(z))<old/2+12)continue;
  const y=g.height(x,z);if(y<w.baseWaterY+1)continue;
  const key=i%41===0?'iron':i%37===0?'copper':i%11===0?'stones':i%7===0?'forage':'trees';
  const kind=key==='trees'?'tree':key==='stones'?'stone':key,amount=kind==='tree'?32:20;
  s[key].push({kind,id:s.nextId++,x,z,y,amount,maxAmt:amount,regenT:0,scale:.9+rand()*.3,rich:1});
 }
 initializeNewForage(g,s.forage.slice(start));
 }

/** Smaller test copy only. Preserve the original metre coordinates and refuse
 * cutting through any living person, building, boat or owned herd. Natural
 * resources outside the new boundary are discarded, never teleported. */
export function nextLabMapSize(s:Pick<Game['state'],'worldOptions'|'expandedFrom'|'frontierSizes'>):number {
 const o=s.worldOptions;if(!o||o.chunkTerrainVersion)return 0;
 if(s.expandedFrom){const rings=s.frontierSizes??[o.size];return rings.at(-2)??s.expandedFrom;}
 return [...WORLD_SIZES].reverse().find(n=>n<o.size)??0;
}
export function shrinkLabCheckpoint(checkpoint:ReturnType<typeof encodeGame>){
 const save=structuredClone(checkpoint);
 const s=save.state,o=s.worldOptions,old=o?.size??0,size=nextLabMapSize(s);
 if(!o||!size)throw Error('Map is already at the smallest supported size.');
 const inside=(p:{x:number;z:number},margin=0)=>Math.max(Math.abs(p.x),Math.abs(p.z))+margin<size/2;
 const occupied=s.units.some(u=>u.hp>0&&!inside(u,10))||s.buildings.some(b=>b.hp>0&&!inside(b,Math.max(b.w,b.d)/2+4))||(s.boats??[]).some(b=>b.hp>0&&!inside(b,10))||(s.livestock??[]).some(a=>a.hp>0&&!inside(a,8));
 if(occupied)throw Error('People, buildings or boats occupy the outer map. Move them inward first, or create a new smaller test world.');
 // Keep extant missions' coordinate validation authoritative; if one would
 // leave the map, decode refuses the crop and the original copy stays open.
 for(const key of ['trees','stones','forage','fish','copper','iron'] as const)s[key]=s[key].filter(n=>inside(n,1));
 if(s.lodes)s.lodes=s.lodes.filter(n=>inside(n,1));
 s.wildlife=s.wildlife.filter(n=>inside(n,2));
 s.regions=s.regions.filter(n=>inside(n));
 if(s.trails){
  const remapped=new Map<number,NonNullable<typeof s.trails>[number]>();
  for(const t of s.trails){const x=t.x??((t.cell%256+.5)/256-.5)*old,z=t.z??((Math.floor(t.cell/256)+.5)/256-.5)*old,cell=trailCell(x,z,size);if(cell<0)continue;const p=remapped.get(cell);if(!p||p.wear<t.wear)remapped.set(cell,{...t,x,z,cell});}
  s.trails=[...remapped.values()];
 }
 if(s.rivalKnowledge)for(const k of s.rivalKnowledge){const cells=new Set<number>();for(const c of k.cells){const x=((c%32+.5)/32-.5)*old,z=((Math.floor(c/32)+.5)/32-.5)*old;if(inside({x,z})){cells.add(Math.floor((z/size+.5)*32)*32+Math.floor((x/size+.5)*32));}}k.cells=[...cells];}
 const n=fowCells(old),m=fowCells(size);
 for(const key of ['vision','visAge'] as const){const result=Array(m*m).fill(0);for(let z=0;z<m;z++)for(let x=0;x<m;x++){const u=Math.floor(((x+.5)/m*size+(old-size)/2)/old*n),v=Math.floor(((z+.5)/m*size+(old-size)/2)/old*n);result[z*m+x]=save[key][v*n+u]??0;}save[key]=result;}
 if(s.expandedFrom){
  const rings=(s.frontierSizes??[old]).slice(0,-1);
  if(rings.length){s.frontierSizes=rings;s.frontierGeneratedSize=size;if(s.frontierVarietyFrom&&!rings.includes(s.frontierVarietyFrom))delete s.frontierVarietyFrom;}
  else {delete s.expandedFrom;delete s.frontierSizes;delete s.frontierSettled;delete s.frontierGeneratedSize;delete s.frontierVarietyFrom;}
 }else s.labCropFrom??=old;
 o.size=size as typeof o.size;
 return save;
}
/** Recreate a central terrain window from the saved source world. Aligned
 * lattices are exact copies; unusual sizes resample the original surface. */
export function restoreLabCrop(g:Game){
 const w=g.world,s=g.state,size=s.worldOptions!.size,old=w.size,n=w.segs,m=Math.round(n*size/old),off=(n-m)/2;
 const crop=(source:Float32Array)=>{const dest=new Float32Array((m+1)**2);for(let z=0;z<=m;z++)for(let x=0;x<=m;x++)dest[z*(m+1)+x]=Number.isInteger(off)&&Math.abs(m/n-size/old)<1e-8?source[(z+off)*(n+1)+x+off]:sampleTriangleHeight(source,(x/m-.5)*size,(z/m-.5)*size,old);return dest;};
 let bankTerrain=w.bankTerrain;
 if(bankTerrain){
  const shift=(old-size)/2/bankTerrain.tileSize,width=Math.round(size/bankTerrain.tileSize);
  if(Math.abs(shift-Math.round(shift))<1e-6){const tiles=bankTerrain.tiles.filter(t=>t.x>=shift&&t.z>=shift&&t.x<shift+width&&t.z<shift+width).map(t=>{const x=t.x-Math.round(shift),z=t.z-Math.round(shift);return {...t,x,z,key:z*width+x};});const tileMap=Array(width*width).fill(0);tiles.forEach((t,i)=>tileMap[t.key]=i+1);bankTerrain={...bankTerrain,width,tiles,tileMap};}
  else bankTerrain=undefined;
 }
 const inside=(p:{x:number;z:number})=>Math.max(Math.abs(p.x),Math.abs(p.z))<size/2;
 g.world={...w,size,segs:m,heights:crop(w.heights),waterHeights:w.waterHeights?crop(w.waterHeights):undefined,bankTerrain,options:s.worldOptions,
  trees:w.trees.filter(inside),stones:w.stones.filter(inside),forage:w.forage.filter(inside),fish:w.fish.filter(inside),copper:w.copper.filter(inside),iron:w.iron.filter(inside),camps:w.camps.filter(inside),megaliths:w.megaliths.filter(inside),dockSites:w.dockSites.filter(inside),biomes:w.biomes.filter(inside)};
 g.sizeGrids();
}
