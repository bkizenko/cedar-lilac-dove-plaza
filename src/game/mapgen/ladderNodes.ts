/** Ladder A node placement (P3): tin, brine springs and silver-lead lodes as seeded, rare map nodes.
 * Deterministic from the world seed alone (no Math.random), run after the ordinary resources exist so lodes keep clear of them.
 * Tin and silver-lead sit on high ground away from the player's start (D4: rare, biased away from the start). */
import type {ResourceNode} from '../types';
import {LADDER_A_RULES as R,GOLD_RULES,ladderHash,type LodeKind,type LodeKindA,type LodeKindB,type LodeKindC,type LodeKindD,type LodeKindE} from '../ladder/tinLode';
import {LADDER_B_RULES as RB} from '../ladder/ladderB';
import {LADDER_C_RULES as RC} from '../ladder/ladderC';
import {LADDER_D_RULES as RD} from '../ladder/ladderD';
import {LADDER_E_RULES as RE} from '../ladder/ladderE';
import {FUTURE_GROUND as FG} from '../eras/ages';

export type LodeContext={seed:number;size:number;waterY:number;height:(x:number,z:number)=>number;camps:{x:number;z:number;team:number}[];taken:{x:number;z:number}[];firstId:number;/** Standing trees (optional): pitch pine stands prefer to sit in woodland. */trees?:{x:number;z:number}[]};
export type LodePlacement={nodes:ResourceNode[];nextId:number;sites:{kind:LodeKind;x:number;z:number}[]};

const stream=(seed:number,salt:number)=>{let s=ladderHash(seed,salt)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};};
/** Number of lode sites wanted for a map of this side length (metres). */
export function lodeSiteCount(kind:LodeKind,size:number){
 const km2=(size/1000)**2;
 if(kind==='gold')return Math.min(GOLD_RULES.maxSites,Math.max(GOLD_RULES.minSites,Math.round(km2*GOLD_RULES.sitesPerKm2)));
 if(kind==='oil'||kind==='uranium')return Math.min(FG.max,Math.max(FG.min[kind],Math.round(km2*FG.perKm2[kind])));
 if(kind==='coal')return Math.min(RE.maxPerKind,Math.max(RE.min[kind],Math.round(km2*RE.perKm2[kind])));
 if(kind==='alum'||kind==='sand'||kind==='gall')return Math.min(RD.maxPerKind,Math.max(RD.min[kind],Math.round(km2*RD.perKm2[kind])));
 if(kind==='woad'||kind==='murex'||kind==='marble')return Math.min(RC.maxPerKind,Math.max(RC.min[kind],Math.round(km2*RC.perKm2[kind])));
 if(kind==='resinPine'||kind==='hemp'||kind==='sulphur')return Math.min(R.maxPerKind,Math.max(RB.min[kind],Math.round(km2*RB.perKm2[kind])));
 const per=kind==='tin'?R.tinPerKm2:kind==='brine'?R.brinePerKm2:R.silverPerKm2,min=kind==='tin'?R.minTin:kind==='brine'?R.minBrine:R.minSilver;
 return Math.min(R.maxPerKind,Math.max(min,Math.round(km2*per)));
}
export function placeLadderLodes(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[];let id=ctx.firstId;
 const player=camps.find(c=>c.team===0)||camps[0]||{x:0,z:0,team:0};
 const startAvoid=Math.min(R.startAvoidMax,Math.max(R.startAvoidMin,size*R.startAvoidFraction)),spacing=Math.max(R.siteSpacingMin,size*R.siteSpacingFraction);
 const clearOf=(x:number,z:number,r:number)=>!ctx.taken.some(p=>Math.hypot(p.x-x,p.z-z)<r)&&!nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 const grade=(x:number,z:number)=>Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6;
 const maxH=Math.max(1,...Array.from({length:60},(_,i)=>height(((ladderHash(seed,i,7)/4294967296)-.5)*2*half,((ladderHash(seed,i,9)/4294967296)-.5)*2*half)-waterY));
 for(const [ki,kind] of (['tin','silverLead','brine'] as LodeKindA[]).entries()){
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
 // Ladder B (placed after ladder A so ladder A sites stay exactly as they were for every seed)
 placeB(ctx,{seed,size,waterY,height,half,player,nodes,sites,idRef:{id},clearOf,grade,maxH,spacing});
 return{nodes,nextId:nodes.reduce((m,n)=>Math.max(m,n.id+1),ctx.firstId),sites};
}
type BEnv={seed:number;size:number;waterY:number;height:(x:number,z:number)=>number;half:number;player:{x:number;z:number};nodes:ResourceNode[];sites:LodePlacement['sites'];idRef:{id:number};clearOf:(x:number,z:number,r:number)=>boolean;grade:(x:number,z:number)=>number;maxH:number;spacing:number};
function placeB(ctx:LodeContext,e:BEnv){
 const {seed,size,waterY,height,half,player,nodes,sites,idRef,clearOf,grade,maxH}=e,camps=ctx.camps,trees=ctx.trees||[];
 let id=nodes.reduce((m,n)=>Math.max(m,n.id+1),ctx.firstId);
 for(const [ki,kind] of (['resinPine','hemp','sulphur'] as LodeKindB[]).entries()){
  const rand=stream(seed,0x1adb+ki),want=lodeSiteCount(kind,size),avoid=Math.min(R.startAvoidMax,Math.max(60,size*RB.startAvoid[kind])),spacing=Math.max(R.siteSpacingMin*.8,size*R.siteSpacingFraction*.8);
  for(let site=0;site<want;site++){
   let best:{x:number;z:number;s:number}|null=null;
   for(let tries=0;tries<500;tries++){
    const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half,h=height(x,z)-waterY,gr=grade(x,z);
    if(kind==='sulphur'?h<5||gr>.8:kind==='hemp'?h<1||h>10||gr>.3:h<2||h>maxH*.75||gr>.5)continue;
    const dp=Math.hypot(x-player.x,z-player.z);if(dp<avoid)continue;
    if(camps.some(c=>c.team!==0&&Math.hypot(c.x-x,c.z-z)<R.rivalAvoid))continue;
    if(sites.some(p=>p.kind===kind&&Math.hypot(p.x-x,p.z-z)<spacing)||!clearOf(x,z,12))continue;
    const far=Math.min(1,dp/(size*.7)),high=Math.min(1,h/maxH),wood=kind==='resinPine'?Math.min(1,trees.filter(t=>Math.hypot(t.x-x,t.z-z)<30).length/6):0;
    const s=kind==='sulphur'?far*.4+high*.45+rand()*.3:kind==='resinPine'?wood*.6+rand()*.4:(1-high)*.3+rand()*.7;
    if(!best||s>best.s)best={x,z,s};
   }
   if(!best){for(let tries=0;tries<400&&!best;tries++){const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half,h=height(x,z)-waterY;if(h<1.5||grade(x,z)>.7||!clearOf(x,z,10))continue;if(Math.hypot(x-player.x,z-player.z)<90)continue;best={x,z,s:0};}}
   if(!best)continue;
   sites.push({kind,x:best.x,z:best.z});
   const [lo,hi]=RB.amount[kind],count=RB.nodesPerSite[kind];
   for(let k=0,t=0;k<count&&t<80;t++){
    const a=rand()*Math.PI*2,d=3+Math.sqrt(rand())*(kind==='hemp'?8:6),x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;
    if(height(x,z)-waterY<1||!clearOf(x,z,3.2))continue;
    const amount=lo+Math.floor(rand()*(hi-lo+1));
    nodes.push({id:id++,kind,x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:.9+rand()*.3,scale:kind==='hemp'?.7:.8+rand()*.3});k++;
   }
  }
 }
 idRef.id=id;
}

/** Ladder C (ERA3, opt-in): woad fields on gentle lowland, murex beds on the shore, marble outcrops on high ground far from the start.
 * Own seeded streams; called after placeLadderLodes with its nodes in ctx.taken so A and B sites are exactly as before. Deterministic from the seed. */
export function placeLadderLodesC(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[];let id=ctx.firstId;
 const player=camps.find(c=>c.team===0)||camps[0]||{x:0,z:0,team:0};
 const spacing=Math.max(R.siteSpacingMin*.8,size*R.siteSpacingFraction*.8);
 const clearOf=(x:number,z:number,r:number)=>!ctx.taken.some(p=>Math.hypot(p.x-x,p.z-z)<r)&&!nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 const grade=(x:number,z:number)=>Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6;
 const maxH=Math.max(1,...Array.from({length:60},(_,i)=>height(((ladderHash(seed,i,7)/4294967296)-.5)*2*half,((ladderHash(seed,i,9)/4294967296)-.5)*2*half)-waterY));
 for(const [ki,kind] of (['woad','murex','marble'] as LodeKindC[]).entries()){
  const rand=stream(seed,0x1adc+ki),want=lodeSiteCount(kind,size),avoid=Math.min(R.startAvoidMax,Math.max(60,size*RC.startAvoid[kind]));
  const ok=(x:number,z:number)=>{const h=height(x,z)-waterY,gr=grade(x,z);return kind==='marble'?h>=4&&gr<=.6:kind==='murex'?h>=.5&&h<=2.6&&gr<=.5:h>=1.5&&h<=12&&gr<=.3;};
  for(let site=0;site<want;site++){
   let best:{x:number;z:number;s:number}|null=null;
   for(let tries=0;tries<600;tries++){
    const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half;if(!ok(x,z))continue;
    const dp=Math.hypot(x-player.x,z-player.z);if(dp<avoid)continue;
    if(camps.some(c=>c.team!==0&&Math.hypot(c.x-x,c.z-z)<R.rivalAvoid))continue;
    if(sites.some(p=>p.kind===kind&&Math.hypot(p.x-x,p.z-z)<spacing)||!clearOf(x,z,12))continue;
    const far=Math.min(1,dp/(size*.7)),high=Math.min(1,(height(x,z)-waterY)/maxH);
    const s=kind==='marble'?far*.4+high*.4+rand()*.3:(1-far)*.15+rand()*.85;
    if(!best||s>best.s)best={x,z,s};
   }
   if(!best)continue; // a map with no valid shore or high ground simply has none of that kind
   sites.push({kind,x:best.x,z:best.z});
   const [lo,hi]=RC.amount[kind],count=RC.nodesPerSite[kind];
   for(let k=0,t=0;k<count&&t<80;t++){
    const a=rand()*Math.PI*2,d=3+Math.sqrt(rand())*7,x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;
    if(height(x,z)-waterY<(kind==='murex'?.3:1)||!clearOf(x,z,3.2))continue;
    const amount=lo+Math.floor(rand()*(hi-lo+1));
    nodes.push({id:id++,kind,x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:.9+rand()*.3,scale:kind==='marble'?1+rand()*.3:.7+rand()*.3});k++;
   }
  }
 }
 return{nodes,nextId:nodes.reduce((m,n)=>Math.max(m,n.id+1),ctx.firstId),sites};
}

/** Ladder D (ERA5, opt-in): alum shale on high ground far from the start, glass sand on shore flats, oak gall groves in lowland woodland near the start.
 * Own seeded streams (0x1add+); called after ladder C with every earlier node in ctx.taken so A, B and C sites are exactly as before. Deterministic from the seed. */
export function placeLadderLodesD(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[],trees=ctx.trees||[];let id=ctx.firstId;
 const player=camps.find(c=>c.team===0)||camps[0]||{x:0,z:0,team:0};
 const spacing=Math.max(R.siteSpacingMin*.8,size*R.siteSpacingFraction*.8);
 const clearOf=(x:number,z:number,r:number)=>!ctx.taken.some(p=>Math.hypot(p.x-x,p.z-z)<r)&&!nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 const grade=(x:number,z:number)=>Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6;
 const maxH=Math.max(1,...Array.from({length:60},(_,i)=>height(((ladderHash(seed,i,7)/4294967296)-.5)*2*half,((ladderHash(seed,i,9)/4294967296)-.5)*2*half)-waterY));
 for(const [ki,kind] of (['alum','sand','gall'] as LodeKindD[]).entries()){
  const rand=stream(seed,0x1add+ki),want=lodeSiteCount(kind,size),avoid=Math.min(R.startAvoidMax,Math.max(60,size*RD.startAvoid[kind]));
  const ok=(x:number,z:number)=>{const h=height(x,z)-waterY,gr=grade(x,z);return kind==='alum'?h>=3.5&&gr<=.65:kind==='sand'?h>=.4&&h<=3&&gr<=.35:h>=1.5&&h<=13&&gr<=.45;};
  for(let site=0;site<want;site++){
   let best:{x:number;z:number;s:number}|null=null;
   for(let tries=0;tries<600;tries++){
    const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half;if(!ok(x,z))continue;
    const dp=Math.hypot(x-player.x,z-player.z);if(dp<avoid)continue;
    if(camps.some(c=>c.team!==0&&Math.hypot(c.x-x,c.z-z)<R.rivalAvoid))continue;
    if(sites.some(p=>p.kind===kind&&Math.hypot(p.x-x,p.z-z)<spacing)||!clearOf(x,z,12))continue;
    const far=Math.min(1,dp/(size*.7)),high=Math.min(1,(height(x,z)-waterY)/maxH),wood=kind==='gall'?Math.min(1,trees.filter(t=>Math.hypot(t.x-x,t.z-z)<30).length/6):0;
    const s=kind==='alum'?far*.4+high*.4+rand()*.3:kind==='gall'?wood*.5+(1-far)*.15+rand()*.4:(1-far)*.1+rand()*.9;
    if(!best||s>best.s)best={x,z,s};
   }
   if(!best)continue; // a map with no valid ground for that kind simply has none
   sites.push({kind,x:best.x,z:best.z});
   const [lo,hi]=RD.amount[kind],count=RD.nodesPerSite[kind];
   for(let k=0,t=0;k<count&&t<80;t++){
    const a=rand()*Math.PI*2,d=3+Math.sqrt(rand())*7,x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;
    if(height(x,z)-waterY<(kind==='sand'?.3:1)||!clearOf(x,z,3.2))continue;
    const amount=lo+Math.floor(rand()*(hi-lo+1));
    nodes.push({id:id++,kind,x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:.9+rand()*.3,scale:kind==='alum'?.9+rand()*.3:.7+rand()*.3});k++;
   }
  }
 }
 return{nodes,nextId:nodes.reduce((m,n)=>Math.max(m,n.id+1),ctx.firstId),sites};
}

/** Ladder E (LATE1, opt-in): coal seams in upland and hill country away from the start, on moderate grades (seams outcrop on valley sides).
 * Own seeded stream (0xc0a1); called after ladder D with every earlier node in ctx.taken so A to D sites are exactly as before. Deterministic from the seed. */
export function placeLadderLodesE(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[];let id=ctx.firstId;
 const player=camps.find(c=>c.team===0)||camps[0]||{x:0,z:0,team:0};
 const spacing=Math.max(R.siteSpacingMin*.8,size*R.siteSpacingFraction*.8);
 const clearOf=(x:number,z:number,r:number)=>!ctx.taken.some(p=>Math.hypot(p.x-x,p.z-z)<r)&&!nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 const grade=(x:number,z:number)=>Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6;
 for(const [ki,kind] of (['coal'] as LodeKindE[]).entries()){
  const rand=stream(seed,0xc0a1+ki),want=lodeSiteCount(kind,size),avoid=Math.min(R.startAvoidMax,Math.max(60,size*RE.startAvoid[kind]));
  // first pass: hill seams (2.5 m above water or more); a flat map falls back to any dry ground above 1 m
  for(const minH of [2.5,1]){
   const ok=(x:number,z:number)=>{const h=height(x,z)-waterY,gr=grade(x,z);return h>=minH&&gr<=.6;};
   for(let site=sites.length;site<want;site++){
    let best:{x:number;z:number;s:number}|null=null;
    for(let tries=0;tries<600;tries++){
     const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half;if(!ok(x,z))continue;
     const dp=Math.hypot(x-player.x,z-player.z);if(dp<avoid)continue;
     if(camps.some(c=>c.team!==0&&Math.hypot(c.x-x,c.z-z)<R.rivalAvoid))continue;
     if(sites.some(p=>p.kind===kind&&Math.hypot(p.x-x,p.z-z)<spacing)||!clearOf(x,z,12))continue;
     const far=Math.min(1,dp/(size*.7)),slope=Math.min(1,grade(x,z)/.6),s=far*.25+slope*.25+rand()*.5;
     if(!best||s>best.s)best={x,z,s};
    }
    if(!best)break; // no valid ground left at this height: try the fallback pass
    sites.push({kind,x:best.x,z:best.z});
    const [lo,hi]=RE.amount[kind],count=RE.nodesPerSite[kind];
    for(let k=0,t=0;k<count&&t<80;t++){
     const a=rand()*Math.PI*2,d=3+Math.sqrt(rand())*7,x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;
     if(height(x,z)-waterY<.8||!clearOf(x,z,3.2))continue;
     const amount=lo+Math.floor(rand()*(hi-lo+1));
     nodes.push({id:id++,kind,x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:.9+rand()*.3,scale:.8+rand()*.3});k++;
    }
   }
   if(sites.length>=want)break;
  }
 }
 return{nodes,nextId:nodes.reduce((m,n)=>Math.max(m,n.id+1),ctx.firstId),sites};
}

/** The ages after Electric: oil seeps in low country, uranium veins in high country, both well apart, so they fall to few. Own seeded streams; called after everything else. */
export function placeSeams(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[];let id=ctx.firstId;
 const player=camps.find(c=>c.team===0)||camps[0]||{x:0,z:0,team:0},avoid=Math.max(60,size*FG.avoid),spacing=size*.24;
 const clearOf=(x:number,z:number,r:number)=>!ctx.taken.some(p=>Math.hypot(p.x-x,p.z-z)<r)&&!nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 const grade=(x:number,z:number)=>Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6;
 for(const [ki,kind] of (['oil','uranium'] as const).entries()){
  const rand=stream(seed,0x0117+ki*31),want=lodeSiteCount(kind,size);
  for(let site=0;site<want;site++){
   let best:{x:number;z:number;s:number}|null=null;
   for(const loose of [false,true]){for(let tries=0;tries<500;tries++){
    const x=(rand()-.5)*2*half,z=(rand()-.5)*2*half,h=height(x,z)-waterY;if(h<(loose?1:1.5)||grade(x,z)>(loose?.6:.4)||!clearOf(x,z,12))continue;
    if(Math.hypot(x-player.x,z-player.z)<(loose?60:avoid)||sites.some(p=>p.kind===kind&&Math.hypot(p.x-x,p.z-z)<(loose?90:spacing)))continue;
    const high=Math.min(1,h/30),s=(kind==='oil'?1-high:high)*.6+rand()*.5;if(!best||s>best.s)best={x,z,s};
   }if(best)break;}
   if(!best)break;sites.push({kind,x:best.x,z:best.z});const [lo,hi]=FG.amount[kind];
   for(let k=0,t=0;k<FG.nodes[kind]&&t<80;t++){
    const a=rand()*Math.PI*2,d=3+Math.sqrt(rand())*6,x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;if(height(x,z)-waterY<.8||!clearOf(x,z,3.2))continue;
    const amount=lo+Math.floor(rand()*(hi-lo+1));nodes.push({id:id++,kind,x,z,y:height(x,z),amount,maxAmt:amount,regenT:0,rich:.9+rand()*.3,scale:.8+rand()*.3});k++;
   }
  }
 }
 return{nodes,nextId:nodes.reduce((m,n)=>Math.max(m,n.id+1),ctx.firstId),sites};
}

/** Native gold is generated last, so existing lode sites and IDs do not move. */
export function placeGoldLodes(ctx:LodeContext):LodePlacement{
 const {seed,size,waterY,height,camps}=ctx,R=GOLD_RULES,rand=stream(seed,0x60d1),half=size/2-40,nodes:ResourceNode[]=[],sites:LodePlacement['sites']=[];let id=ctx.firstId;
 const dry=(x:number,z:number)=>height(x,z)>waterY+1.1&&Math.max(Math.abs(height(x+3,z)-height(x-3,z)),Math.abs(height(x,z+3)-height(x,z-3)))/6<=.55;
 // Local index avoids scanning every standing tree at every candidate on large maps.
 const cells=new Map<string,{x:number;z:number}[]>(),key=(x:number,z:number)=>x+','+z;
 for(const p of ctx.taken){const k=key(Math.floor(p.x/16),Math.floor(p.z/16)),list=cells.get(k);if(list)list.push(p);else cells.set(k,[p]);}
 const clear=(x:number,z:number,r:number)=>{
  const ix=Math.floor(x/16),iz=Math.floor(z/16);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++)if(cells.get(key(i,j))?.some(p=>Math.hypot(p.x-x,p.z-z)<r))return false;
  return !nodes.some(p=>Math.hypot(p.x-x,p.z-z)<r);
 };
 for(let site=0;site<lodeSiteCount('gold',size);site++){
  let best:{x:number;z:number;s:number}|undefined;
  for(let i=0;i<600;i++){
   const x=(rand()-.5)*half*2,z=(rand()-.5)*half*2;
   if(!dry(x,z)||!clear(x,z,12)||camps.some(c=>Math.hypot(c.x-x,c.z-z)<80)||sites.some(p=>Math.hypot(p.x-x,p.z-z)<Math.max(100,size*.13)))continue;
   const h=height(x,z)-waterY,s=Math.min(1,h/18)*.3+rand()*.7;
   if(!best||s>best.s)best={x,z,s};
  }
  if(!best)continue;
  sites.push({kind:'gold',x:best.x,z:best.z});
  for(let n=0,t=0;n<R.nodesPerSite&&t<100;t++){
   const a=rand()*Math.PI*2,d=n===0?0:4+rand()*5,x=best.x+Math.cos(a)*d,z=best.z+Math.sin(a)*d;
   if(!dry(x,z)||!clear(x,z,3.2))continue;
   const amount=R.minAmount+Math.floor(rand()*(R.maxAmount-R.minAmount+1));
   nodes.push({id:id++,kind:'gold',x,z,y:height(x,z),amount,maxAmt:amount,rich:1,scale:.72,regenT:0});n++;
  }
 }
 return {nodes,nextId:id,sites};
}
