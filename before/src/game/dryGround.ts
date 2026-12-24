import type {Game} from './sim';
import {seaSurfaceY} from './localWater';
/** The highest ground each coarse terrain cell or a neighbour can reach, refined banks included. No water stands lower than the sea, so where even this lies under the sea
 * line there is certainly no bank to stand on, and a survey can pass over it without reading the ground. Never the other way round: it only rules out. */
type Tops={heights:Float32Array;copy:Float32Array;banks:unknown;at:number;top:Float32Array;segs:number};
const known=new WeakMap<object,Tops>();
function topsOf(g:Game):Tops|null{
 const w=g.world,h=w.heights;if(!h?.length)return null;let t=known.get(w);
 if(t&&t.heights===h&&t.banks===w.bankTerrain){if(t.at===g.state.time)return t;let same=true;for(let i=0;i<h.length;i++)if(h[i]!==t.copy[i]){same=false;break;}if(same){t.at=g.state.time;return t;}}
 const segs=Math.round(Math.sqrt(h.length))-1,n=segs+1,cell=new Float32Array(segs*segs),top=new Float32Array(segs*segs);
 for(let z=0;z<segs;z++)for(let x=0;x<segs;x++){const i=z*n+x;cell[z*segs+x]=Math.max(h[i],h[i+1],h[i+n],h[i+n+1]);}
 const banks=w.bankTerrain;
 if(banks)for(const tile of banks.tiles){let high=-Infinity;for(const y of tile.heights)if(y>high)high=y;const k=banks.tileSize/(w.size/segs);
  for(let z=Math.floor(tile.z*k);z<Math.min(segs,Math.ceil((tile.z+1)*k));z++)for(let x=Math.floor(tile.x*k);x<Math.min(segs,Math.ceil((tile.x+1)*k));x++)if(high>cell[z*segs+x])cell[z*segs+x]=high;}
 for(let z=0;z<segs;z++)for(let x=0;x<segs;x++){let m=-Infinity;for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=z+dz;if(a>=0&&b>=0&&a<segs&&b<segs&&cell[b*segs+a]>m)m=cell[b*segs+a];}top[z*segs+x]=m;}
 t={heights:h,copy:h.slice(),banks,at:g.state.time,top,segs};known.set(w,t);return t;
}
const always=()=>true;
/** A test that is false only where the ground surely lies less than `clearance` above the water. */
export function mayRiseAbove(g:Game,clearance:number):(x:number,z:number)=>boolean{
 if(Object.prototype.hasOwnProperty.call(g,'height')||Object.prototype.hasOwnProperty.call(g,'waterAt'))return always; // a scripted ground
 const t=topsOf(g);if(!t)return always;
 const {top,segs}=t,size=g.world.size,line=seaSurfaceY(g.world)+clearance-1e-3;
 return (x,z)=>top[Math.max(0,Math.min(segs-1,Math.floor((z/size+.5)*segs)))*segs+Math.max(0,Math.min(segs-1,Math.floor((x/size+.5)*segs)))]>line;
}
