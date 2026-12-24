/** F8: pure planners for the forces scene layers (claude/DESIGN-forces-layer.md, F7 visuals section). No THREE, no mutation.
 *  Every function returns plain data and returns nothing at all without state.forces, so a default game draws nothing.
 *  The THREE layers (stressLayer, ghostLayer, routeLayer, stressMapLayer) only turn these plans into capped instance matrices. */
import type {Game} from '../../game/sim';
import type {Building} from '../../game/types';
import type {BridgeSpan} from '../../game/transport';
import {BRIDGE_WIDTH} from '../../game/transport';
import {AISLE_RULES} from '../../game/buildingTraits';
import {FORCES,STRUCTURE_RULES,forcesEnabled,bridgeState,exposure,windHere,footprintBearing,storeysOf,type StructureState,type Bearing} from '../../game/forces/index';
import {bridgeKindOf,layoutPiers,FLOOD_RISE_METRES} from '../../game/bridgeSpans';
import {routeCorridors,type Corridor} from '../../game/routeWear';

/** Hard caps. Every layer allocates once at these sizes and never grows. */
export const FORCES_VIS=Object.freeze({
 maxStressed:48,maxAislePosts:480,cracksPerFailing:3,propsPerFailing:2,maxRuins:24,debrisPerRuin:8,collapseSeconds:6,
 maxPiers:24,maxHatch:20,maxRouteSegments:480,routeStep:3,stressMapCap:40,scanSeconds:.25,
 /** a collapsed building's heap is drawn while its stress record is this many sim seconds old */heapSeconds:2400,
});
export const STATE_COLOUR:Record<Exclude<StructureState,'sound'>,number>=Object.freeze({strained:0xe0a030,failing:0xd0402f,collapsed:0x5a4a3a});
const RANK:Record<StructureState,number>={sound:0,strained:1,failing:2,collapsed:3};

/** Deterministic 0..1 from an id and a salt (no Math.random: the same building always leans and cracks the same way). */
export function hash01(id:number,salt:number):number{let h=(Math.imul((id|0)+0x9e3779b1,0x85ebca6b)^Math.imul((salt|0)+0x7f4a7c15,0xc2b2ae35))>>>0;h^=h>>>15;h=Math.imul(h,0x2c1b3c6d)>>>0;h^=h>>>12;return(h>>>0)/4294967296;}

/* ---------------- stress model states on buildings ---------------- */

/** Lean in radians (pitch about x, roll about z) for a standing building: none when Sound, a slight sag when Strained, a clear tilt when Failing.
 *  Collapsed buildings are gone (heap instead), so they do not lean. */
export function leanFor(state:StructureState|undefined,id:number):{pitch:number;roll:number}{
 if(state!=='strained'&&state!=='failing')return{pitch:0,roll:0};
 const mag=state==='strained'?.014+.012*hash01(id,1):.05+.035*hash01(id,1),ang=hash01(id,2)*Math.PI*2;
 return{pitch:Math.cos(ang)*mag,roll:Math.sin(ang)*mag};
}
/** The lean of a building from its stored stress (the world carved/classic paths read this). Zero without state.forces or stored stress. */
export const buildingLean=(b:Pick<Building,'id'>&{stress?:{state:StructureState}})=>leanFor(b.stress?.state,b.id);

export type StressVisual={id:number;x:number;z:number;y:number;w:number;d:number;h:number;state:'strained'|'failing';seed:number;cracks:number;props:number;
 lean:{pitch:number;roll:number}};
export type RuinVisual={id:number;x:number;z:number;y:number;w:number;d:number;h:number;seed:number;age:number;since:number};
const seen=(g:Game,b:Building)=>b.team===0||g.exploredAt(b.x,b.z);
const heightOf=(b:Building)=>Math.max(2.6,storeysOf(b)*STRUCTURE_RULES.storeyHeightMetres);
/** Standing buildings with stored stress (Strained or Failing), worst first, at most `cap`. Reads b.stress only: no margin is computed here. */
export function stressVisuals(g:Game,cap=FORCES_VIS.maxStressed):StressVisual[]{
 if(!forcesEnabled(g.state))return [];const out:StressVisual[]=[];
 for(const b of g.state.buildings){
  const s=b.stress;if(!s||b.hp<=0||b.type==='bridge'||(s.state!=='strained'&&s.state!=='failing')||!seen(g,b))continue;
  const failing=s.state==='failing';
  out.push({id:b.id,x:b.x,z:b.z,y:g.height(b.x,b.z),w:b.w,d:b.d,h:heightOf(b),state:s.state,seed:b.id,
   cracks:failing?FORCES_VIS.cracksPerFailing:0,props:failing?FORCES_VIS.propsPerFailing:0,lean:leanFor(s.state,b.id)});
 }
 out.sort((a,b)=>RANK[b.state]-RANK[a.state]||a.id-b.id);return out.slice(0,cap);
}
/** Interior posts of aisled halls (aisledVersion worlds): where each post stands, in world space, rows along the long side. Capped; empty without state.forces.aisled. */
export type AislePost={x:number;z:number;y:number;h:number;yaw:number};
export function aislePostVisuals(g:Game,cap=FORCES_VIS.maxAislePosts):AislePost[]{
 if(g.state.forces?.aisled!==1)return [];const out:AislePost[]=[];
 for(const b of g.state.buildings){
  if(!b.aisled||b.type==='warehouse'||b.hp<=0||!seen(g,b))continue; // an enlarged store is drawn as roofed bays: its posts are under them, not in the lanes between
  const along=b.w>=b.d,L=along?b.w:b.d,S=along?b.d:b.w,per=Math.max(1,Math.floor(L/AISLE_RULES.postSpacing))+1,y=g.height(b.x,b.z),h=Math.max(2.4,heightOf(b)*.8);
  for(let r=1;r<=b.aisled;r++)for(let k=0;k<per;k++){
   if(out.length>=cap)return out;
   const u=(r/(b.aisled+1)-.5)*S,v=((k+.5)/per-.5)*L; // across the short side, along the long side
   out.push({x:b.x+(along?v:u),z:b.z+(along?u:v),y,h,yaw:0});
  }
 }
 return out;
}
/** Collapsed buildings still showing as a heap: stress record not older than heapSeconds. Newest first, capped. */
export function ruinVisuals(g:Game,cap=FORCES_VIS.maxRuins):RuinVisual[]{
 if(!forcesEnabled(g.state))return [];const out:RuinVisual[]=[];
 for(const b of g.state.buildings){
  const s=b.stress;if(!s||s.state!=='collapsed'||b.type==='bridge'||!seen(g,b))continue;
  const age=g.state.time-s.since;if(age<0||age>FORCES_VIS.heapSeconds)continue;
  out.push({id:b.id,x:b.x,z:b.z,y:g.height(b.x,b.z),w:b.w,d:b.d,h:heightOf(b),seed:b.id,age,since:s.since});
 }
 out.sort((a,b)=>a.age-b.age||a.id-b.id);return out.slice(0,cap);
}
const clamp01=(v:number)=>v<0?0:v>1?1:v;
/** Collapse-to-ruin animation hook: pass the seconds since the collapse. fall 0..1 (pieces drop from the old roofline, easing out), dust 0..1 (puff rises then thins), done when the heap is at rest. */
export function collapseAnim(age:number,seconds:number=FORCES_VIS.collapseSeconds):{fall:number;dust:number;done:boolean}{
 const a=Number.isFinite(age)?Math.max(0,age):seconds,t=clamp01(a/2.2),fall=1-(1-t)*(1-t)*(1-t);
 const dust=a<.4?a/.4:clamp01(1-(a-.4)/Math.max(.1,seconds-.4));
 return{fall,dust,done:a>=seconds};
}
export type DebrisPiece={x:number;z:number;rest:number;sx:number;sy:number;sz:number;yaw:number;tilt:number;drop:number};
/** Debris of one ruin: rest heights are a low heap; `drop` is how high it starts (a share of the building height). */
export function debrisPieces(seed:number,w:number,d:number,h:number,n=FORCES_VIS.debrisPerRuin):DebrisPiece[]{
 const out:DebrisPiece[]=[];
 for(let i=0;i<n;i++){
  const r=hash01(seed,10+i*7),a=hash01(seed,11+i*7)*Math.PI*2,rad=Math.sqrt(r),s=.35+hash01(seed,12+i*7)*.55;
  out.push({x:Math.cos(a)*rad*w*.42,z:Math.sin(a)*rad*d*.42,rest:.1+(1-rad)*.35*hash01(seed,13+i*7)+.12*s,sx:s*1.3,sy:s*.7,sz:s,yaw:hash01(seed,14+i*7)*Math.PI,tilt:(hash01(seed,15+i*7)-.5)*.9,drop:h*(.35+.65*hash01(seed,16+i*7))});
 }
 return out;
}
/** Crack decals on the walls of a Failing building: position on the footprint edge, a length and a tilt. Deterministic. */
export function crackPieces(seed:number,w:number,d:number,h:number,n:number):{x:number;y:number;z:number;len:number;yaw:number;roll:number}[]{
 const out=[];
 for(let i=0;i<n;i++){
  const face=Math.floor(hash01(seed,40+i)*4),u=(hash01(seed,50+i)-.5)*.8,y=h*(.25+.5*hash01(seed,60+i)),len=.8+h*.35*hash01(seed,70+i);
  const x=face===0?u*w:face===1?u*w:face===2?-w/2:w/2,z=face===0?d/2:face===1?-d/2:u*d;
  out.push({x:x,y,z,len,yaw:face<2?0:Math.PI/2,roll:(hash01(seed,80+i)-.5)*.7});
 }
 return out;
}
/** Props: timber braces leaning against a Failing building. (x, z) is the foot; tilt is the signed pitch about x (the sign points the top at the wall) on the ground (the layer's unit box grows up from its foot); the top rests on the wall. */
export function propPieces(seed:number,w:number,d:number,h:number,n:number):{x:number;z:number;yaw:number;len:number;tilt:number}[]{
 const out=[];
 for(let i=0;i<n;i++){
  const side=(hash01(seed,90+i)<.5?1:-1),u=(hash01(seed,100+i)-.5)*.7,len=Math.max(1.6,h*.7),tilt=.62;
  out.push({x:u*w,z:side*(d/2+Math.sin(tilt)*len),yaw:0,len,tilt:side>0?-tilt:tilt});
 }
 return out;
}

/* ---------------- ghost overlays ---------------- */

export type GhostInput={type:string;x:number;z:number;w:number;d:number;bridge?:BridgeSpan|null;team?:number};
export type GhostPlan={
 piers:{x:number;z:number;kind:string;weakest:boolean}[];
 flood:{y:number;cx:number;cz:number;sx:number;sz:number;yaw:number;reaches:boolean}|null;
 wind:{x:number;z:number;toward:number;strength:number;exposure:number;gale:boolean}|null;
 hatch:{bearing:Bearing;stripes:{x:number;z:number;len:number;yaw:number}[]}|null;
};
/** Where the flood water would stand (metres): the world's base water plus the flood rise. */
export const floodLevel=(g:Pick<Game,'world'>)=>g.world.baseWaterY+FLOOD_RISE_METRES;
/** Diagonal hatch stripes spread across a w x d footprint, at most `cap` (each about 0.7 d long at 45 degrees, so it stays inside the footprint). Pure. */
export function hatchStripes(w:number,d:number,cap=FORCES_VIS.maxHatch):{x:number;z:number;len:number;yaw:number}[]{
 const n=Math.max(2,Math.min(cap,Math.ceil(w/1.2))),out=[];
 for(let i=0;i<n;i++)out.push({x:-w/2+(i+.5)/n*w,z:0,len:Math.max(1,d*.7),yaw:Math.PI/4});
 return out;
}
/** The ghost's overlay plan: bridge piers (weakest in a current marked), the flood line, a wind arrow at exposed sites and the soft-ground hatch. */
export function ghostPlan(g:Game,i:GhostInput):GhostPlan|null{
 if(!forcesEnabled(g.state))return null;
 const plan:GhostPlan={piers:[],flood:null,wind:null,hatch:null},fl=floodLevel(g);
 if(i.type==='bridge'&&i.bridge){
  const s=i.bridge,kind=bridgeKindOf(s),dx=s.bx-s.ax,dz=s.bz-s.az,L=Math.hypot(dx,dz)||1,ux=dx/L,uz=dz/L;
  let ts=s.piers;if(!ts){try{const lay=layoutPiers(g,s,kind);ts=lay.ok?lay.piers:[];}catch{ts=[];}}
  let worst=-1,worstD=-Infinity;ts.forEach((t,k)=>{const dp=fl-g.height(s.ax+ux*t,s.az+uz*t);if(dp>worstD){worstD=dp;worst=k;}});
  ts.slice(0,FORCES_VIS.maxPiers).forEach((t,k)=>plan.piers.push({x:s.ax+ux*t,z:s.az+uz*t,kind,weakest:k===worst&&kind!=='arch'}));
  plan.flood={y:fl,cx:(s.ax+s.bx)/2,cz:(s.az+s.bz)/2,sx:BRIDGE_WIDTH+10,sz:L+8,yaw:Math.atan2(ux,uz),reaches:true};
  return plan;
 }
 const reach=Math.max(i.w,i.d);
 const ground=g.height(i.x,i.z);
 if(ground<fl+2.5)plan.flood={y:fl,cx:i.x,cz:i.z,sx:reach+8,sz:reach+8,yaw:0,reaches:ground<fl};
 const e=exposure(g,i.x,i.z);
 if(e>=STRUCTURE_RULES.windMinExposure){let w:{toward:number;strength:number;gale:boolean}|null=null;try{w=windHere(g,i.x,i.z);}catch{w=null;}
  if(w)plan.wind={x:i.x,z:i.z,toward:w.toward,strength:w.strength,exposure:e,gale:w.gale};}
 const b=footprintBearing(g,i.x,i.z,i.w,i.d);
 if(b==='soft'||b==='wet')plan.hatch={bearing:b,stripes:hatchStripes(i.w,i.d)};
 return plan;
}

/* ---------------- wheel-grade route colouring ---------------- */

export type GradeBand='easy'|'steep'|'blocked';
export const GRADE_COLOUR:Record<GradeBand,number>=Object.freeze({easy:0x58b36a,steep:0xe0a030,blocked:0xd0402f});
/** Band of a rise/run for a carrier whose wheel limit is `limit`: under 60% of it is easy, up to it steep, past it a cart refuses. */
export function gradeBand(grade:number,limit:number=FORCES.slope.wheelGradeLimit.handcart):GradeBand{
 const g=Math.abs(grade),r=Number.isFinite(limit)&&limit>0?g/limit:0;return r>=1?'blocked':r>=.6?'steep':'easy';
}
export type RouteSegment={x:number;y:number;z:number;len:number;yaw:number;band:GradeBand};
/** One corridor cut into segments about `step` metres long, each coloured by its wheel grade. */
export function corridorSegments(g:Pick<Game,'height'>,c:Pick<Corridor,'pts'>,limit?:number,step:number=FORCES_VIS.routeStep):RouteSegment[]{
 const p=c.pts,n=Math.floor(p.length/2),out:RouteSegment[]=[];if(n<2)return out;
 let i=0;while(i<n-1){
  let j=i+1;while(j<n-1&&Math.hypot(p[2*j]-p[2*i],p[2*j+1]-p[2*i+1])<step)j++;
  const ax=p[2*i],az=p[2*i+1],bx=p[2*j],bz=p[2*j+1],len=Math.hypot(bx-ax,bz-az);
  if(len>.05)out.push({x:(ax+bx)/2,z:(az+bz)/2,y:(g.height(ax,az)+g.height(bx,bz))/2,len,yaw:Math.atan2(bx-ax,bz-az),band:gradeBand((g.height(bx,bz)-g.height(ax,az))/len,limit)});
  i=j;
 }
 return out;
}
/** Every beaten or used corridor's segments, capped at maxRouteSegments (the step widens for long networks). Empty without state.forces. */
export function routeSegments(g:Game,limit?:number,cap=FORCES_VIS.maxRouteSegments):RouteSegment[]{
 if(!forcesEnabled(g.state))return [];
 const cs=routeCorridors(g);let total=0;for(const c of cs)total+=c.len;
 const step=Math.max(FORCES_VIS.routeStep,total/Math.max(1,cap)*1.1),out:RouteSegment[]=[];
 for(const c of cs){for(const s of corridorSegments(g,c,limit,step)){if(out.length>=cap)return out;out.push(s);}}
 return out;
}

/* ---------------- stress map overlay ---------------- */

export type StressPin={id:number;x:number;z:number;y:number;state:Exclude<StructureState,'sound'>;kind:'building'|'bridge';rank:number};
/** Strained, Failing and Collapsed buildings and damaged bridges, worst first, capped. Stored stress only (O(buildings), no margins). */
export function stressPins(g:Game,cap=FORCES_VIS.stressMapCap):StressPin[]{
 if(!forcesEnabled(g.state))return [];const out:StressPin[]=[];
 for(const b of g.state.buildings){
  if(b.team!==0)continue;
  if(b.type==='bridge'){
   if(!b.bridge||b.maxHp<=0)continue;
   const st=bridgeState(b);
   if(st!=='sound')out.push({id:b.id,x:b.x,z:b.z,y:g.height(b.x,b.z),state:st,kind:'bridge',rank:0});continue;
  }
  const s=b.stress;if(!s)continue;
  out.push({id:b.id,x:b.x,z:b.z,y:g.height(b.x,b.z),state:s.state,kind:'building',rank:0});
 }
 out.sort((a,b)=>RANK[b.state]-RANK[a.state]||a.id-b.id);return out.slice(0,cap).map((p,i)=>({...p,rank:i}));
}
