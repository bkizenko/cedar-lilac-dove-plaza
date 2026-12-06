import {fbm} from '../game/rng';
/** What lies beyond the playable square: the world's edge, as open sea to the horizon. Pure geometry, no three.js, no simulation state, so tests can read it.
 *
 * The map is the whole known world. Past its edge there is nothing a people of this era has seen, so the edge is honest about it: the first metres carry the real
 * edge heights outward (the 160 m land continuation of continental maps, or the clamped edge of the heightfield) and fall away to a short shore, then flat open
 * water runs to the camera far plane, where the painter haze takes it into the sky colour. No hills, no mountain ranges, no forest masses and no rounded domes beyond
 * the map: far terrain that cannot be explored is never drawn. (Before this the ring continued the world with a seeded continent of hills, ridged mountains and
 * canopy blobs; at far zoom those read as pale blue-grey domes in a flat haze.)
 * The mesh is a stack of concentric square rings with geometrically growing spacing (fine at the shore, coarse at the horizon), sharing the map's edge line.
 * Render-only: nothing here is read by the simulation, navigation, resources or saves. */
export type HorizonTierName='low'|'medium'|'high'|'ultra';
export type HorizonTier={side:number;rings:number;growth:number};
export const HORIZON_RULES={
 /** vertices per side, radial rings and radial growth factor per level the ring is part of the frame so it scales with the draw distance level */
 tiers:{
  low:{side:48,rings:14,growth:1.3},
  medium:{side:64,rings:16,growth:1.25},
  high:{side:80,rings:18,growth:1.2},
  ultra:{side:96,rings:20,growth:1.17},
 } as Record<HorizonTierName,HorizonTier>,
 /** metres over which the carried edge heights fall away to open water (a short shore, never a range) */
 shoreMetres:150,blendMetres:600,carryDecayMetres:170,
 /** metres over which an edge that is sea (or land) keeps biasing the continent mask towards sea (or land) */
 carryMetres:1500,
 /** how far under the transparent continuation the ring lies where both draw land, so the two never z-fight */
 underContinuation:.45,
} as const;
export type HorizonInput={
 seed:number;half:number;
 /** width of the already-drawn land continuation beyond the square (0 when there is none) */
 width:number;seaY:number;
 /** distance beyond the outer edge that must be covered (the camera far plane) */
 extent:number;tier:HorizonTierName;
 /** terrain height at any x,z within half+width of the centre (clamping outside); the real world height, or the continuation mesh heights */
 inner:(x:number,z:number)=>number;
};
export type HorizonGeometry={
 positions:Float32Array;colors:Float32Array;sea:Float32Array;indices:Uint32Array;
 stats:{vertices:number;triangles:number;rings:number;side:number;extent:number;firstStep:number};
};
const sstep=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Distance beyond the playable square's edge (Chebyshev) */
export function edgeDistance(half:number,x:number,z:number){return Math.max(Math.abs(x),Math.abs(z))-half;}
/** Radial offsets (m) of each ring beyond the first: geometric, summing to `extent`. */
export function ringOffsets(extent:number,rings:number,growth:number){
 const sum=(Math.pow(growth,rings)-1)/(growth-1),a=extent/sum,out=[0];
 for(let i=1;i<=rings;i++)out.push(a*(Math.pow(growth,i)-1)/(growth-1));
 return out;
}
/** Far-field ground height (metres, absolute): open water, flat at the sea line. `t` and `carry` are kept for callers; nothing beyond the map stands up out of the sea. */
export function farHeight(_seed:number,seaY:number,_x:number,_z:number,_t:number,_carry:number){return seaY-1.5;}
/** Height of the whole horizon field at x,z (metres, absolute). Inside the continuation band it is the real edge terrain; beyond, edge heights carried out and blended into the far field. */
export function horizonHeight(inp:Pick<HorizonInput,'seed'|'half'|'width'|'seaY'|'inner'>,x:number,z:number){
 const {half,width,seaY}=inp,outer=half+width,dd=edgeDistance(half,x,z);
 if(dd<=width)return inp.inner(x,z);
 const bx=Math.max(-outer,Math.min(outer,x)),bz=Math.max(-outer,Math.min(outer,z)),b=inp.inner(bx,bz),t=dd-width,sea=seaY-1.5;
 // a land edge slopes down to the water over a short shore (smooth, monotone: no ledge, no hump); a sea edge is already water
 return b<=sea?sea:sea+(b-sea)*(1-sstep(0,HORIZON_RULES.shoreMetres,t));
}
const PAL={
 grass:[.36,.43,.24],dry:[.5,.47,.29],sand:[.68,.62,.46],
 shallow:[.34,.42,.38],deep:[.17,.27,.31],
};
/** Ground colour (rgb, fed to vertex colours) for a point of the ring: muted open water, and at a land edge a short shore of sand and dry grass that matches the map's own edge ground. */
export function horizonGround(seed:number,seaY:number,x:number,z:number,h:number,_slope:number){
 const rel=h-seaY,ox=seed%977*5.3;
 if(rel<=.02){const depth=Math.min(1,-rel/6+.1);return {rgb:[lerp(PAL.shallow[0],PAL.deep[0],depth),lerp(PAL.shallow[1],PAL.deep[1],depth),lerp(PAL.shallow[2],PAL.deep[2],depth)],sea:1,forest:0};}
 const patch=fbm(x/240+ox,z/240,3),fine=fbm(x/60-ox,z/60,2),dryMix=sstep(.45,.7,patch),sand=1-sstep(.4,2.4,rel);
 let r=lerp(PAL.grass[0],PAL.dry[0],dryMix),gg=lerp(PAL.grass[1],PAL.dry[1],dryMix),b=lerp(PAL.grass[2],PAL.dry[2],dryMix);
 r=lerp(r,PAL.sand[0],sand*.8);gg=lerp(gg,PAL.sand[1],sand*.8);b=lerp(b,PAL.sand[2],sand*.8);
 const shade=.93+fine*.14;
 return {rgb:[r*shade,gg*shade,b*shade],sea:0,forest:0};
}
/** Build the ring geometry (typed arrays) and the canopy list. Deterministic from the input. */
export function buildHorizon(inp:HorizonInput):HorizonGeometry{
 const tier=HORIZON_RULES.tiers[inp.tier]??HORIZON_RULES.tiers.medium,{half,seaY,seed,width}=inp,S=tier.side,N=tier.rings,per=4*S;
 const offs=ringOffsets(inp.extent,N,tier.growth);
 const vcount=(N+1)*per,positions=new Float32Array(vcount*3),colors=new Float32Array(vcount*3),sea=new Float32Array(vcount);
 const H=(x:number,z:number)=>horizonHeight(inp,x,z);
 const under=(x:number,z:number,h:number)=>width>0&&edgeDistance(half,x,z)<=width&&h>seaY+.2?h-HORIZON_RULES.underContinuation:h;
 // pass 1: ground height at every vertex (one evaluation each); pass 2: slope from the neighbouring vertices, colour, sea flag
 const hs=new Float32Array(vcount),at=(i:number,s:number)=>{const rho=half+offs[i],side=Math.floor(s/S),f=(s%S)/S;
  return side===0?[rho,-rho+2*rho*f]:side===1?[rho-2*rho*f,rho]:side===2?[-rho,rho-2*rho*f]:[-rho+2*rho*f,-rho];};
 for(let i=0;i<=N;i++)for(let s=0;s<per;s++){const [x,z]=at(i,s),v=i*per+s;hs[v]=H(x,z);positions[v*3]=x;positions[v*3+2]=z;}
 for(let i=0;i<=N;i++)for(let s=0;s<per;s++){
  const v=i*per+s,x=positions[v*3],z=positions[v*3+2],sp=(i*per+(s+1)%per),sm=(i*per+(s+per-1)%per),ri=Math.min(N,i+1),rm=Math.max(0,i-1),rp=ri*per+s,rmv=rm*per+s;
  const ds=Math.hypot(positions[sp*3]-positions[sm*3],positions[sp*3+2]-positions[sm*3+2])||1,dr=Math.max(1,offs[ri]-offs[rm]);
  const slope=Math.hypot((hs[sp]-hs[sm])/ds,(hs[rp]-hs[rmv])/dr),h=hs[v];
  const g=horizonGround(seed,seaY,x,z,h,slope);
  positions[v*3+1]=g.sea?seaY:under(x,z,h);
  colors[v*3]=g.rgb[0];colors[v*3+1]=g.rgb[1];colors[v*3+2]=g.rgb[2];sea[v]=g.sea;
 }
 const indices=new Uint32Array(N*per*6);let k=0;
 for(let i=0;i<N;i++)for(let s=0;s<per;s++){
  const a=i*per+s,b=i*per+(s+1)%per,c=(i+1)*per+s,d=(i+1)*per+(s+1)%per;
  // normals face up: the ring runs counter-clockwise seen from above on this winding
  indices[k++]=a;indices[k++]=b;indices[k++]=c;indices[k++]=b;indices[k++]=d;indices[k++]=c;
 }
 return {positions,colors,sea,indices,stats:{vertices:vcount,triangles:indices.length/3,rings:N,side:S,extent:inp.extent,firstStep:offs[1]-offs[0]}};
}
/** Horizon cost for the budget report and tests. */
export function horizonBudget(tier:HorizonTierName){
 const t=HORIZON_RULES.tiers[tier];
 return {triangles:t.rings*4*t.side*2,drawCalls:1};
}
