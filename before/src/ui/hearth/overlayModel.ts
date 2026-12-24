import {gradientAt,type InfluenceGradientModel} from '@/game/terrainInfluenceView';
/**
 * Map overlays for the Hearth minimap (docs/UIUX_PROPOSAL.md change 9): territory, influence gradient, known resources, water.
 * Pure painter over plain sources, so it is testable without a Game. Everything is clipped to explored ground: an overlay never reveals
 * a border, a deposit or a lake the player has not seen. Reads of the live Game are in overlayReads.ts.
 */
export type OverlayKey='territory'|'influence'|'resources'|'water'|'towns';
export const OVERLAY_KEYS:readonly OverlayKey[]=['territory','towns','influence','resources','water'];
export type ResourceKind='tree'|'forage'|'stone'|'copper'|'iron'|'fish'|'gold';
export type RGB=readonly [number,number,number];
export const TERRITORY_NONE=-1,TERRITORY_CONTESTED=-2;
export type OverlaySources={
 worldSize:number;pixels:number;viewport?:{x:number;z:number;span:number};
 explored:(x:number,z:number)=>boolean;
 /** Territory owner at a world point: a team id, TERRITORY_NONE, or TERRITORY_CONTESTED. */
 teamAt?:(x:number,z:number)=>number;
 gradient?:InfluenceGradientModel|null;
 /** Local jurisdiction within player sovereign land; 0 is the capital. */
 hallAt?:(x:number,z:number)=>number;
 hallColor?:(hall:number)=>RGB;
 color:(team:number)=>RGB;
 water?:(x:number,z:number)=>boolean;
 resources?:readonly {x:number;z:number;kind:ResourceKind}[];
};
export const RESOURCE_COLOR:Record<ResourceKind,RGB>={tree:[38,92,44],forage:[250,214,92],stone:[236,236,230],copper:[236,124,52],iron:[132,150,255],gold:[255,192,35],fish:[110,226,236]};
export const RESOURCE_ALPHA:Record<ResourceKind,number>={tree:120,forage:255,stone:255,copper:255,iron:255,gold:255,fish:230};
/** Bigger deposits read as 2x2 so ore does not vanish at 160 px. */
const BIG:ReadonlySet<ResourceKind>=new Set(['stone','copper','iron','gold']);
export const resourceMarkerSize=(kind:ResourceKind)=>BIG.has(kind)?2:1;
const WATER_RGBA=[112,214,240,120] as const;
const FILL_ALPHA=52,EDGE_ALPHA=235,INFLUENCE_MAX_ALPHA=190;
function blend(out:Uint8ClampedArray,i:number,r:number,g:number,b:number,a:number){
 if(a<=0)return;
 const sa=a/255,da=out[i+3]/255,oa=sa+da*(1-sa);
 out[i]=(r*sa+out[i]*da*(1-sa))/oa;out[i+1]=(g*sa+out[i+1]*da*(1-sa))/oa;out[i+2]=(b*sa+out[i+2]*da*(1-sa))/oa;out[i+3]=oa*255;
}
/** Writes an RGBA overlay of `pixels` x `pixels` into `out` (cleared first). Returns true if anything was drawn. */
export function paintOverlays(src:OverlaySources,active:ReadonlySet<OverlayKey>,out:Uint8ClampedArray):boolean{
 const N=src.pixels,S=src.viewport?.span??src.worldSize,cx=src.viewport?.x??0,cz=src.viewport?.z??0;out.fill(0,0,N*N*4);
 if(!active.size)return false;
 const wx=(px:number)=>cx+((px+.5)/N-.5)*S,wz=(py:number)=>cz+((py+.5)/N-.5)*S;
 let drew=false;
 const seen=new Uint8Array(N*N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)seen[y*N+x]=src.explored(wx(x),wz(y))?1:0;
 if(active.has('water')&&src.water){
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=y*N+x;if(seen[n]&&src.water(wx(x),wz(y))){blend(out,n*4,WATER_RGBA[0],WATER_RGBA[1],WATER_RGBA[2],WATER_RGBA[3]);drew=true;}}
 }
 if(active.has('influence')&&src.gradient?.bounds){
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const n=y*N+x;if(!seen[n])continue;
   const g=gradientAt(src.gradient,wx(x),wz(y));if(g.team<0||g.alpha<=0)continue;
   const c=src.color(g.team),feather=1-.65*(g.contest/255);
   // Squared-ish ramp keeps the rim soft and the heartland solid.
   const a=INFLUENCE_MAX_ALPHA*(g.alpha/255)**1.5*feather;
   blend(out,n*4,c[0],c[1],c[2],a);drew=true;
  }
 }
 if(active.has('territory')&&src.teamAt){
  const team=new Int16Array(N*N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=y*N+x;team[n]=seen[n]?src.teamAt(wx(x),wz(y)):TERRITORY_NONE;}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const n=y*N+x,t=team[n];if(t===TERRITORY_NONE)continue;
   if(t===TERRITORY_CONTESTED){if((x+y)%3===0)blend(out,n*4,255,226,140,170);drew=true;continue;}
   const c=src.color(t);
   // An outline follows a border with another region or open ground, never the edge of the fog.
   const diff=(m:number)=>team[m]!==t&&seen[m]===1;
   const edge=(x>0&&diff(n-1))||(x<N-1&&diff(n+1))||(y>0&&diff(n-N))||(y<N-1&&diff(n+N));
   blend(out,n*4,c[0],c[1],c[2],edge?EDGE_ALPHA:FILL_ALPHA);drew=true;
  }
 }
 if((active.has('towns')||active.has('territory'))&&src.hallAt){
  const hall=new Int16Array(N*N);hall.fill(-1);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=y*N+x;if(seen[n])hall[n]=src.hallAt(wx(x),wz(y));}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const n=y*N+x,h=hall[n];if(h<0)continue;
   const diff=(m:number)=>seen[m]&&(hall[m]>=0||active.has('towns'))&&hall[m]!==h;
   const edge=(x>0&&diff(n-1))||(x<N-1&&diff(n+1))||(y>0&&diff(n-N))||(y<N-1&&diff(n+N));
   if(edge&&(x+y)%3!==0){const c=src.hallColor?.(h)??[237,215,165];blend(out,n*4,...c,215);drew=true;}
   else if(active.has('towns')){const c=src.hallColor?.(h)??[237,215,165];blend(out,n*4,...c,34);drew=true;}
  }
 }
 if(active.has('resources')&&src.resources){
  for(const r of src.resources){
   if(!src.explored(r.x,r.z))continue;
   const px=Math.floor(((r.x-cx)/S+.5)*N),py=Math.floor(((r.z-cz)/S+.5)*N);if(px<0||py<0||px>=N||py>=N)continue;
   const c=RESOURCE_COLOR[r.kind],a=RESOURCE_ALPHA[r.kind],w=resourceMarkerSize(r.kind);
   for(let dy=0;dy<w;dy++)for(let dx=0;dx<w;dx++){const X=Math.min(N-1,px+dx),Y=Math.min(N-1,py+dy);if(!seen[Y*N+X])continue;blend(out,(Y*N+X)*4,c[0],c[1],c[2],a);}
   drew=true;
  }
 }
 return drew;
}
