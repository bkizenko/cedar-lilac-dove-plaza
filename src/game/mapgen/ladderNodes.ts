/** Ladder A node placement (P3): tin, brine springs and silver-lead lodes as seeded, rare map nodes.
 * Deterministic from the world seed alone (no Math.random), run after the ordinary resources exist so lodes keep clear of them.
 * Tin and silver-lead sit on high ground away from the player's start (D4: rare, biased away from the start). */
import type {ResourceNode} from '../types';
import {LADDER_A_RULES as R,ladderHash,type LodeKind} from '../ladder/tinLode';

export type LodeContext={seed:number;size:number;waterY:number;height:(x:number,z:number)=>number;camps:{x:number;z:number;team:number}[];taken:{x:number;z:number}[];firstId:number};
export type LodePlacement={nodes:ResourceNode[];nextId:number;sites:{kind:LodeKind;x:number;z:number}[]};

const stream=(seed:number,salt:number)=>{let s=ladderHash(seed,salt)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};};
/** Number of lode sites wanted for a map of this side length (metres). */
export function lodeSiteCount(kind:LodeKind,size:number){
 const km2=(size/1000)**2,per=kind==='tin'?R.tinPerKm2:kind==='brine'?R.brinePerKm2:R.silverPerKm2,min=kind==='tin'?R.minTin:kind==='brine'?R.minBrine:R.minSilver;
 return Math.min(R.maxPerKind,Math.max(min,Math.round(km2*per)));
}
export function placeLadderLodes(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[];let id=ctx.firstId;
 const player=camps.find(c=>c.team===0)||camps[0]||{x:0,z:0,team:0};
 const startAvoid=Math.min(R.startAvoidMax,Math.max(R.startAvoidMin,size*R.startAvoidFraction)),spacing=Math.max(R.siteSpacingMin,size*R.siteSpacingFraction);
 const clearOf=(x:number,z:number,r:number)=>!ctx.taken.some(p=>Math.hypot(p.x-x,p.z-z)<r)&&!nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 const grade=(x:number,z:number)=>Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6;
 const maxH=Math.max(1,...Array.from({length:60},(_,i)=>height(((ladderHash(seed,i,7)/4294967296)-.5)*2*half,((ladderHash(seed,i,9)/4294967296)-.5)*2*half)-waterY));
 for(const [ki,kind] of (['tin','silverLead','brine'] as LodeKind[]).entries()){
  const rand=stream(seed,0x1ade+ki),want=lodeSiteCount(kind,size),mine=kind!=='brine';
  for(let site=0;site<want;site++){
   let best:{x:number;z:number;s:number}|null=null;
   for(let tries=0;tries<500;tries++){
    const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half,h=height(x,z)-waterY;
    if(h<(mine?4:1.5)||h>(mine?9999:30)||grade(x,z)>.55)continue;
    const dp=Math.hypot(x-player.x,z-player.z);if(dp<(mine?startAvoid:startAvoid*.5))continue;
    if(camps.some(c=>c.team!==0&&Math.hypot(c.x-x,c.z-z)<R.rivalAvoid))continue;
    if(sites.some(p=>Math.hypot(p.x-x,p.z-z)<spacing)||!clearOf(x,z,14))continue;
    const far=Math.min(1,dp/(size*.7)),high=Math.min(1,h/maxH);
    const s=mine?far*.45+high*.4+rand()*.3:(1-high)*.3+far*.2+rand()*.5;
    if(!best||s>best.s)best={x,z,s};
   }
   if(!best){ // relax spacing and start distance so a lode always exists on a map with any valid ground
    for(let tries=0;tries<400&&!best;tries++){const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half,h=height(x,z)-waterY;if(h<1.5||grade(x,z)>.7||!clearOf(x,z,10))continue;if(Math.hypot(x-player.x,z-player.z)<120)continue;best={x,z,s:0};}
   }
   if(!best)continue;
   sites.push({kind,x:best.x,z:best.z});
   const [lo,hi]=R.amount[kind],count=R.nodesPerSite[kind];
   for(let k=0,t=0;k<count&&t<80;t++){
    const a=rand()*Math.PI*2,d=3+Math.sqrt(rand())*(kind==='brine'?5:7),x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;
    if(height(x,z)-waterY<1||!clearOf(x,z,3.2))continue;
    const amount=lo+Math.floor(rand()*(hi-lo+1));
    nodes.push({id:id++,kind,x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:.9+rand()*.3,scale:kind==='brine'?.9:.8+rand()*.3});k++;
   }
  }
 }
 return{nodes,nextId:id,sites};
}
