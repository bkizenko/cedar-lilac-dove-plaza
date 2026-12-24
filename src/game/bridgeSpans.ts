import type {Game} from './sim';
import type {Cost,Unit} from './types';
import type {ItemKind} from './production';
import {BUILDINGS} from './constants';
import {MASONRY_RULES} from './masonry';
import {skillsEnabled} from './skillRuntime';
import {resolveGate} from './extensions';
import {weatherWaterLevel} from './hydrology';
import {MAX_BRIDGE_SPAN,BRIDGE_WIDTH,BRIDGE_FREEBOARD,planBridge,validBridgeSpan,type BridgeSpan} from './transport';

/** Span ladder by technique (B2). A beam bridge carries its deck bank to bank; a trestle sets timber pile bents in
 * shallow water so its length is set by how many piers the river bed allows; a stone arch springs dressed-stone arches
 * off cutwater piers. Each is gated by a method the society actually has (production practice, a practised builder,
 * the age masonry needs), never by a research resource. Truss and suspension are named but locked. */
export type BridgeKind='beam'|'trestle'|'arch'|'truss'|'suspension';
export const BUILDABLE_BRIDGE_KINDS=['beam','trestle','arch'] as const;
/** F1 (forces layer, claude/DESIGN-forces-layer.md 2.2): in a game with state.forces the ladder runs to truss and rope suspension. */
export const FORCES_BRIDGE_KINDS=['beam','trestle','arch','truss','suspension'] as const;
export type BuildableBridgeKind=typeof FORCES_BRIDGE_KINDS[number];
const forcesOn=(g:Game)=>g.state.forces!==undefined;
/** Techniques this game can ever build, in ladder order (cheapest first). */
export const bridgeKindsFor=(g:Game):readonly BuildableBridgeKind[]=>forcesOn(g)?FORCES_BRIDGE_KINDS:BUILDABLE_BRIDGE_KINDS;
export type BridgeTechnique={kind:BridgeKind;label:string;maxSpan:number;/** longest clear gap between two supports */maxBay:number;
 /** deepest water a pier may stand in (m) */pierMaxDepth:number;/** pier-free width kept around the deepest water (boat channel) */channel:number;
 woodPerM:number;stonePerM:number;woodPerPier:number;stonePerPier:number;
 items:{kind:ItemKind;perM:number;perPier:number}[];
 /** work-seconds per metre and per pier (beam: the legacy 40 s per 16 m) */workPerM:number;workPerPier:number;
 baseCrew:number;crewPerM:number;maxCrew:number;hpMul:number;/** wear multiplier for a future maintenance hook (1 = timber) */wear:number;
 locked?:string};
const BEAM_PER_M=1/16;
export const BRIDGE_TECHNIQUES:Record<BridgeKind,BridgeTechnique>={
 beam:{kind:'beam',label:'Beam bridge',maxSpan:MAX_BRIDGE_SPAN,maxBay:MAX_BRIDGE_SPAN,pierMaxDepth:0,channel:0,
  woodPerM:BUILDINGS.bridge.wood*BEAM_PER_M,stonePerM:BUILDINGS.bridge.stone*BEAM_PER_M,woodPerPier:0,stonePerPier:0,items:[],
  workPerM:40*BEAM_PER_M,workPerPier:0,baseCrew:2,crewPerM:0,maxCrew:2,hpMul:1,wear:1},
 trestle:{kind:'trestle',label:'Trestle bridge',maxSpan:80,maxBay:12,pierMaxDepth:2.2,channel:8,
  woodPerM:2.2,stonePerM:.25,woodPerPier:10,stonePerPier:1,items:[{kind:'cordage',perM:0,perPier:2}],
  workPerM:3.2,workPerPier:18,baseCrew:2,crewPerM:1/20,maxCrew:6,hpMul:1.3,wear:1.25},
 arch:{kind:'arch',label:'Stone arch bridge',maxSpan:120,maxBay:20,pierMaxDepth:3.5,channel:10,
  woodPerM:1,stonePerM:4,woodPerPier:4,stonePerPier:12,items:[{kind:'dressedStone',perM:1/5,perPier:0},{kind:'lime',perM:1/15,perPier:0}],
  workPerM:6.5,workPerPier:45,baseCrew:3,crewPerM:1/15,maxCrew:8,hpMul:4,wear:.2},
 // F1: truss and rope suspension are buildable only with the forces layer; `locked` applies to every other game.
 truss:{kind:'truss',label:'Timber truss bridge',maxSpan:150,maxBay:40,pierMaxDepth:1.5,channel:12,
  woodPerM:3.2,stonePerM:.3,woodPerPier:14,stonePerPier:6,items:[{kind:'cordage',perM:1/10,perPier:2}],
  workPerM:5,workPerPier:30,baseCrew:3,crewPerM:1/15,maxCrew:8,hpMul:2,wear:1.5,locked:'Truss bridges are not yet buildable'},
 suspension:{kind:'suspension',label:'Rope suspension bridge',maxSpan:200,maxBay:200,pierMaxDepth:0,channel:0,
  woodPerM:1.2,stonePerM:.2,woodPerPier:0,stonePerPier:0,items:[{kind:'cordage',perM:1/2,perPier:0}],
  workPerM:3,workPerPier:0,baseCrew:3,crewPerM:1/25,maxCrew:6,hpMul:.8,wear:2,locked:'Suspension bridges are not yet buildable'},
};
/** Longest span any buildable technique can reach; geometry checks use it, the technique decides the rest. */
export const ABSOLUTE_MAX_BRIDGE_SPAN=BRIDGE_TECHNIQUES.arch.maxSpan;
/** Same, for this game (the forces layer adds truss and suspension). */
export const absoluteMaxBridgeSpan=(g:Game)=>forcesOn(g)?BRIDGE_TECHNIQUES.suspension.maxSpan:ABSOLUTE_MAX_BRIDGE_SPAN;
/** F1 forces-layer bridge rules (design values; claude/DESIGN-forces-layer.md 2.2). */
export const BRIDGE_FORCES=Object.freeze({
 /** Load ratings, lowest first. A carrier ranked above a span's rating is refused (routing and stepping). */
 ratings:Object.freeze(['foot','pack','cart','heavy'] as const),
 /** Longest beam bay that still carries carts; longer beam spans are foot and pack only (FD5 a). */
 beamCartBay:12,
 rating:Object.freeze({trestle:'cart',arch:'heavy',truss:'heavy',suspension:'pack'} as const),
 /** Each suspension bank must stand this far above its water. */
 suspensionBankMetres:1.6,
 /** Arch centring: timber per metre of span that is part of the wood bill, and the share returned on completion. */
 centringWoodPerM:.6,centringReturn:.5,
 /** Extra deck height over the standard freeboard (an arch springs its deck high). */
 deckRise:Object.freeze({beam:0,trestle:0,arch:.6,truss:0,suspension:.8} as const),
});
export type BridgeRating=typeof BRIDGE_FORCES.ratings[number];
/** Work-seconds a resident must have practised building before the village can frame trestle bents. */
export const TRESTLE_BUILDER_SECONDS=300;
const CORDAGE=['twistCordageHand','twistCordage'] as const,MASONRY=['dressStone'] as const;
/** Flood water rise (hydrology.weatherWaterLevel flood +0.55 m) the quote and flood check measure the deck against. */
export const FLOOD_RISE_METRES=weatherWaterLevel(0,'flood');
const spanLength=(s:BridgeSpan)=>Math.hypot(s.bx-s.ax,s.bz-s.az);
const living=(g:Game,team:number)=>g.state.units.filter((u:Unit)=>u.team===team&&u.hp>0&&!u.prisoner&&u.enslavedFrom===undefined);
/** A method is held when the society delivered a useful batch, or a living member made or was taught it. */
function methodHeld(g:Game,team:number,recipes:readonly string[]){
 const t=g.tribe(team);if(!t)return false;const practice=t.productionPractice as Record<string,{batches:number}|undefined>|undefined;
 if(recipes.some(r=>(practice?.[r]?.batches||0)>0))return true;
 return living(g,team).some(u=>recipes.some(r=>{const s=(u.productionSkills as Record<string,{successfulBatches:number;taughtBatches:number}|undefined>|undefined)?.[r];return !!s&&(s.successfulBatches>0||s.taughtBatches>0);}));
}
function practisedBuilder(g:Game,team:number){
 if(!skillsEnabled(g))return true; // games without the per-person skill model gate on the rope method alone
 return living(g,team).some(u=>{const e=u.skills?.x.building;return !!e&&e[0]+e[4]>=TRESTLE_BUILDER_SECONDS;});
}
/** Why this society cannot use a technique, or null when it can. Uses existing unlocks only. */
export function bridgeTechniqueLock(g:Game,team:number,kind:BridgeKind):string|null{
 const tech=BRIDGE_TECHNIQUES[kind];
 if(forcesOn(g)){const f=forcesBridgeLock(g,team,kind);if(f!==undefined)return f;}
 else if(tech.locked)return tech.locked;
 if(kind==='beam')return null;
 if(kind==='trestle'){
  if(!methodHeld(g,team,CORDAGE))return 'Trestle bridges need rope: twist cordage at least once';
  if(!practisedBuilder(g,team))return 'Trestle bridges need a practised builder to frame the pile bents';
  return null;
 }
 const t=g.tribe(team);
 if(!t||t.age<MASONRY_RULES.minimumAge)return 'Stone arch bridges need the Iron Age and masonry';
 if(!methodHeld(g,team,MASONRY))return 'Stone arch bridges need masonry: dress stone at a quarry first';
 return null;
}
/** F1: with the forces layer, a working method row (methods/defs-bridges.ts) opens each technique when the game tracks
 * methods; without methods, trestle and arch keep B2's gates and truss/suspension get practice gates here.
 * undefined = fall through to B2's rules. */
function forcesBridgeLock(g:Game,team:number,kind:BridgeKind):string|null|undefined{
 if(kind==='beam')return null;
 const m=resolveGate(g,team,`bridge:${kind}`);if(m!==undefined)return m;
 if(kind==='trestle'||kind==='arch')return undefined;
 if(kind==='truss'){
  const t=g.tribe(team);if(!t||t.age<2)return 'Truss bridges need the Iron Age for iron fastenings';
  const trestle=bridgeTechniqueLock(g,team,'trestle');if(trestle)return `Truss bridges grow from trestle work. ${trestle}`;
  const built=g.state.buildings.filter(b=>b.team===team&&b.type==='bridge'&&g.finished(b)&&b.bridge&&(b.bridge.kind==='trestle'||b.bridge.kind==='arch')).length;
  return built>=1?null:'Truss bridges need one finished trestle or arch bridge first';
 }
 const practice=(g.tribe(team)?.productionPractice||{}) as Record<string,{batches:number}|undefined>;
 const batches=CORDAGE.reduce((n,r)=>n+(practice[r]?.batches||0),0);
 return batches>=SUSPENSION_CORDAGE_BATCHES?null:`Rope suspension bridges need heavy rope: twist cordage ${SUSPENSION_CORDAGE_BATCHES} times (${batches} so far)`;
}
/** Cordage batches a society must have twisted before it can hang a rope bridge (no-methods games). */
export const SUSPENSION_CORDAGE_BATCHES=6;
export function maxBridgeSpanFor(g:Game,team:number){
 let max=MAX_BRIDGE_SPAN;for(const k of bridgeKindsFor(g))if(!bridgeTechniqueLock(g,team,k))max=Math.max(max,BRIDGE_TECHNIQUES[k].maxSpan);return max;
}
/** Depth of water under the deck centreline at distance t from bank A. */
function depthAt(g:Game,s:BridgeSpan,t:number){const L=spanLength(s)||1,x=s.ax+(s.bx-s.ax)*t/L,z=s.az+(s.bz-s.az)*t/L;return g.waterAt(x,z)-g.height(x,z);}
/** Deepest water across the deck width at t (a pier is as wide as the deck). */
function pierDepthAt(g:Game,s:BridgeSpan,t:number){
 const L=spanLength(s)||1,dx=(s.bx-s.ax)/L,dz=(s.bz-s.az)/L;let d=-Infinity;
 for(const side of [-BRIDGE_WIDTH/2,0,BRIDGE_WIDTH/2]){const x=s.ax+dx*t+dz*side,z=s.az+dz*t-dx*side;d=Math.max(d,g.waterAt(x,z)-g.height(x,z));}
 return d;
}
export type PierLayout={ok:true;piers:number[]}|{ok:false;reason:string};
/** Greedy pier layout: from bank A, each pier goes at the farthest point within one bay that is shallow enough, and never
 * inside the clear channel kept around the deepest water, so boats still pass between the piers. */
export function layoutPiers(g:Game,s:BridgeSpan,kind:BridgeKind):PierLayout{
 const tech=BRIDGE_TECHNIQUES[kind],L=spanLength(s);
 if(kind==='suspension'){const low=suspensionBankIssue(g,s);return low?{ok:false,reason:low}:{ok:true,piers:[]};}
 if(L<=tech.maxBay)return{ok:true,piers:[]};
 if(tech.pierMaxDepth<=0)return{ok:false,reason:`${tech.label}s cannot stand piers in the river`};
 let deepT=0,deep=-Infinity;for(let t=0;t<=L;t+=.5){const d=depthAt(g,s,t);if(d>deep){deep=d;deepT=t;}}
 const piers:number[]=[];let last=0;
 while(L-last>tech.maxBay){
  let pick=-1;
  for(let t=Math.min(L-1.5,last+tech.maxBay);t>last+2;t-=.5){
   if(Math.abs(t-deepT)<tech.channel/2)continue;
   if(pierDepthAt(g,s,t)<=tech.pierMaxDepth){pick=t;break;}
  }
  if(pick<0)return{ok:false,reason:deep>tech.pierMaxDepth?`Water ${deep.toFixed(1)} m deep is too deep for ${tech.label.toLowerCase()} piers (${tech.pierMaxDepth} m)`:`No room for a ${tech.label.toLowerCase()} pier within ${tech.maxBay} m`};
  piers.push(Math.round(pick*100)/100);last=pick;
 }
 return{ok:true,piers};
}
/** Rope suspension hangs from two high banks: null when both stand high enough above their water. */
export function suspensionBankIssue(g:Game,s:BridgeSpan){
 const need=BRIDGE_FORCES.suspensionBankMetres,low=Math.min(g.height(s.ax,s.az)-g.waterAt(s.ax,s.az),g.height(s.bx,s.bz)-g.waterAt(s.bx,s.bz));
 return low>=need?null:`Rope suspension needs both banks ${need} m above the water (lowest is ${Math.max(0,low).toFixed(1)} m)`;
}
export type BridgeChoice={ok:true;kind:BuildableBridgeKind;piers:number[];length:number;longer?:string}|{ok:false;reason:string;length:number};
/** The cheapest technique this society holds that can carry the span; `longer` says what blocks the next rung. */
export function chooseBridgeTechnique(g:Game,team:number,s:BridgeSpan):BridgeChoice{
 const L=spanLength(s);let reason='';
 const kinds=bridgeKindsFor(g);
 for(const kind of kinds){
  const tech=BRIDGE_TECHNIQUES[kind];if(L>tech.maxSpan)continue;
  const prev=kinds[kinds.indexOf(kind)-1]??'beam';
  const lock=bridgeTechniqueLock(g,team,kind);if(lock){reason||=`${L.toFixed(0)} m is too long for a ${tech.kind==='trestle'?'beam bridge (28 m)':`${BRIDGE_TECHNIQUES[prev].label.toLowerCase()} (${BRIDGE_TECHNIQUES[prev].maxSpan} m)`}. ${lock}`;continue;}
  const layout=layoutPiers(g,s,kind);if(!layout.ok){reason||=layout.reason;continue;}
  return{ok:true,kind,piers:layout.piers,length:L,longer:longerSpanNote(g,team,kind)};
 }
 return{ok:false,reason:reason||`${L.toFixed(0)} m is longer than any bridge can span (${absoluteMaxBridgeSpan(g)} m)`,length:L};
}
/** Why the next technique up the ladder is not available (shown with the drag message). */
export function longerSpanNote(g:Game,team:number,kind:BuildableBridgeKind){
 const kinds=bridgeKindsFor(g),i=kinds.indexOf(kind);
 for(const next of forcesOn(g)?kinds.slice(i+1):[...kinds.slice(i+1),'truss' as const]){const lock=bridgeTechniqueLock(g,team,next);if(lock)return `Longer than ${BRIDGE_TECHNIQUES[kind].maxSpan} m: ${lock}`;}
 return `${BRIDGE_TECHNIQUES[kind].maxSpan} m is the longest ${BRIDGE_TECHNIQUES[kind].label.toLowerCase()}`;
}
/** Stored spans carry their technique; old saves (no kind) are beam bridges. */
export const bridgeKindOf=(s:BridgeSpan):BuildableBridgeKind=>s.kind==='trestle'||s.kind==='arch'||s.kind==='truss'||s.kind==='suspension'?s.kind:'beam';
/** F1 load rating: who may cross. Beam bays past 12 m are foot and pack only (FD5 a). */
export function bridgeRating(s:BridgeSpan):BridgeRating{
 const kind=bridgeKindOf(s);if(kind==='beam')return spanLength(s)<=BRIDGE_FORCES.beamCartBay?'cart':'pack';return BRIDGE_FORCES.rating[kind];
}
export const ratingRank=(r:BridgeRating)=>BRIDGE_FORCES.ratings.indexOf(r);
const RATING_TEXT:Record<BridgeRating,string>={foot:'people and handcarts',pack:'people, pack animals and handcarts',cart:'people and carts',heavy:'carts and heavy loads'};
/** Timber centring an arch needs (already in its wood bill); the returned share comes back when the arch is finished. */
export function archCentringWood(s:BridgeSpan){return bridgeKindOf(s)==='arch'?Math.ceil(BRIDGE_FORCES.centringWoodPerM*spanLength(s)):0;}
export function archCentringReturn(s:BridgeSpan){return Math.floor(archCentringWood(s)*BRIDGE_FORCES.centringReturn);}
export function bridgeCost(s:BridgeSpan,kind=bridgeKindOf(s),piers=s.piers?.length??0):Cost{
 const L=spanLength(s),tech=BRIDGE_TECHNIQUES[kind];
 if(kind==='beam'){const scale=Math.max(1,L/16);return{wood:Math.ceil(BUILDINGS.bridge.wood*scale),stone:Math.ceil(BUILDINGS.bridge.stone*scale)};}
 return{wood:Math.ceil(tech.woodPerM*L+tech.woodPerPier*piers),stone:Math.ceil(tech.stonePerM*L+tech.stonePerPier*piers)};
}
/** Stored goods (cordage, dressed stone, lime) taken from the stores when the span is laid out. */
export function bridgeItems(s:BridgeSpan,kind=bridgeKindOf(s),piers=s.piers?.length??0){
 const L=spanLength(s);return BRIDGE_TECHNIQUES[kind].items.map(i=>({kind:i.kind,amount:Math.ceil(i.perM*L+i.perPier*piers)})).filter(i=>i.amount>0);
}
export function bridgeItemsIssue(g:Game,team:number,s:BridgeSpan,kind=bridgeKindOf(s),piers=s.piers?.length??0){
 const items=(g.tribe(team)?.items||{}) as Record<string,number>;
 const short=bridgeItems(s,kind,piers).filter(i=>(items[i.kind]||0)<i.amount);
 return short.length?`${BRIDGE_TECHNIQUES[kind].label} needs ${short.map(i=>`${i.amount} ${i.kind==='dressedStone'?'dressed stone':i.kind}`).join(' and ')} in the stores`:null;
}
export function payBridgeItems(g:Game,team:number,s:BridgeSpan){
 const t=g.tribe(team);if(!t)return;const items=(t.items??={}) as Record<string,number>;
 for(const i of bridgeItems(s))items[i.kind]=Math.max(0,(items[i.kind]||0)-i.amount);
}
/** Work-seconds to finish the span: beam keeps the legacy 40 s up to 16 m, then grows with length; piers add their own work. */
export function bridgeWorkSeconds(s:BridgeSpan){
 const kind=bridgeKindOf(s),tech=BRIDGE_TECHNIQUES[kind],L=spanLength(s);
 return kind==='beam'?40*Math.max(1,L/16):tech.workPerM*L+tech.workPerPier*(s.piers?.length??0);
}
export function bridgeCrew(s:BridgeSpan){const tech=BRIDGE_TECHNIQUES[bridgeKindOf(s)];return Math.max(1,Math.min(tech.maxCrew,Math.floor(tech.baseCrew+tech.crewPerM*spanLength(s))));}
export function bridgeHpMultiplier(s:BridgeSpan){return BRIDGE_TECHNIQUES[bridgeKindOf(s)].hpMul;}
/** Span with its technique attached (beam stays the bare legacy shape so old and new beam saves match). */
export function withTechnique(s:BridgeSpan,choice:BridgeChoice&{ok:true},forces=false):BridgeSpan{
 const base={ax:s.ax,az:s.az,bx:s.bx,bz:s.bz};return choice.kind==='beam'?(forces?{...base,kind:'beam'}:base):{...base,kind:choice.kind,piers:choice.piers};
}
/** Click placement: the shortest crossing the society can actually build (beam first, then longer techniques). */
export function planTeamBridge(g:Game,team:number,x:number,z:number):BridgeSpan|null{
 const here=crossingAt(g,team,x,z);if(here)return here;
 // Not workable just there: take the nearest crossing that is, so a click by the river is enough.
 const key=`${team}|${Math.round(x)}|${Math.round(z)}|${g.navigationRevision()}|${g.state.buildings.length}|${Math.round(g.world.waterY*20)}|${maxBridgeSpanFor(g,team)}`;
 let c=snaps.get(g);if(!c||c.size>64)snaps.set(g,c=new Map());
 let found=c.get(key);if(found===undefined){found=null;
  search:for(const r of BRIDGE_SNAP_RINGS)for(let i=0;i<12;i++){const a=i*Math.PI/6,s=crossingAt(g,team,x+Math.sin(a)*r,z+Math.cos(a)*r);if(s){found=s;break search;}}
  c.set(key,found);}
 return found;
}
/** Metres around the pointer searched for a workable crossing, nearest first. */
export const BRIDGE_SNAP_RINGS=[3,6,9,12,16] as const;
const snaps=new WeakMap<Game,Map<string,BridgeSpan|null>>();
/** The shortest crossing this people can build with its middle just here. */
export function crossingAt(g:Game,team:number,x:number,z:number){
 const short=planBridge(g,x,z,{accept:s=>validBridgeSpan(g,s)});if(short)return short;
 const max=maxBridgeSpanFor(g,team);if(max<=MAX_BRIDGE_SPAN)return null;
 return planBridge(g,x,z,{maxSpan:max,accept:s=>validBridgeSpan(g,s,max)&&chooseBridgeTechnique(g,team,s).ok});
}
/** A line drawn a little off is moved to the nearest crossing that works; a good one is kept as drawn. */
export function settleDrawnBridge(g:Game,team:number,s:BridgeSpan):BridgeSpan{
 return validBridgeSpan(g,s,absoluteMaxBridgeSpan(g))?s:planTeamBridge(g,team,(s.ax+s.bx)/2,(s.az+s.bz)/2)??s;
}
/** The one thing that stops a bridge on this line, in plain words. */
export function spanRefusal(g:Game,team:number,s:BridgeSpan):string{
 const dx=s.bx-s.ax,dz=s.bz-s.az,L=Math.hypot(dx,dz),max=maxBridgeSpanFor(g,team);
 if(L>max)return `Too wide by ${Math.ceil(L-max)} m: we can bridge ${max} m`;if(L<5)return 'Too short: a bridge is at least 5 m';
 const a=g.height(s.ax,s.az),b=g.height(s.bx,s.bz);let deep=0,water=0,hump=false,steep=false,wet=false;
 for(let t=-1.5;t<=L+1.5;t+=.5)for(const side of [-BRIDGE_WIDTH/2,0,BRIDGE_WIDTH/2]){const x=s.ax+dx*t/L+dz*side/L,z=s.az+dz*t/L-dx*side/L,h=g.height(x,z),w=g.waterAt(x,z);
  const site=g.state.buildings.find(b=>b.hp>0&&Math.abs(x-b.x)<b.w*.4+.6&&Math.abs(z-b.z)<b.d*.4+.6);if(site)return `Something in the way: ${BUILDINGS[site.type].name.toLowerCase()}`;
  if(t<=0||t>=L){if(h<=w+.28)wet=true;if(Math.abs(h-(t<=0?a:b))>1.5)steep=true;}else if(h>Math.max(a,b)+1)hump=true;
  deep=Math.max(deep,w-h);if(side===0&&t>=0&&t<=L&&h<w+.12)water++;}
 if(water<4)return 'No water here to cross';
 if(deep>3.5)return `Water too deep by ${Math.max(.1,deep-3.5).toFixed(1)} m`;
 if(wet||a<=g.waterAt(s.ax,s.az)+.55||b<=g.waterAt(s.bx,s.bz)+.55)return 'Bank too low: the end would stand in water';
 if(steep)return 'Bank too steep';if(hump)return 'High ground in the way';
 if(Math.abs(a-b)>L*.18)return `One bank is ${Math.abs(a-b).toFixed(1)} m higher than the other: too steep`;
 return 'Bank too low: the water runs higher than people can step up';
}
/** Why no crossing can be found around this point: judged on the narrowest line from shore to shore. */
export function bridgeRefusal(g:Game,team:number,x:number,z:number):string{
 const wet=(px:number,pz:number)=>g.height(px,pz)<g.waterAt(px,pz)+.12;let at=wet(x,z)?{x,z}:undefined;
 for(const r of BRIDGE_SNAP_RINGS)for(let i=0;i<12&&!at;i++){const a=i*Math.PI/6,px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;if(wet(px,pz))at={x:px,z:pz};}
 if(!at)return 'No water here to cross';
 let best:BridgeSpan|undefined,length=Infinity;
 for(let i=0;i<16;i++){const dx=Math.sin(i*Math.PI/16),dz=Math.cos(i*Math.PI/16),shore=(sign:number)=>{for(let r=1;r<=90;r+=.5){const px=at!.x+sign*dx*r,pz=at!.z+sign*dz*r;if(g.height(px,pz)>g.waterAt(px,pz)+.55)return{x:px,z:pz};}return null;};
  const l=shore(-1),r=shore(1);if(!l||!r)continue;const n=Math.hypot(r.x-l.x,r.z-l.z);if(n<length){length=n;best={ax:l.x,az:l.z,bx:r.x,bz:r.z};}}
 return best?spanRefusal(g,team,best):'Too wide: no far bank within reach';
}
/** Drawn or planned span: geometry, then technique, then stored goods. Null when buildable. */
export function bridgeSpanIssue(g:Game,team:number,s:BridgeSpan,drawn:boolean){
 if(drawn&&!validBridgeSpan(g,s,absoluteMaxBridgeSpan(g)))return spanRefusal(g,team,s);
 const choice=chooseBridgeTechnique(g,team,s);if(!choice.ok)return choice.reason;
 return bridgeItemsIssue(g,team,s,choice.kind,choice.piers.length);
}
/** One line for the placement drag: type, length, piers, cost, and why a longer span is not allowed. */
export function bridgeQuote(g:Game,team:number,s:BridgeSpan){
 const choice=chooseBridgeTechnique(g,team,s),L=spanLength(s);
 if(!choice.ok)return `Bridge · ${L.toFixed(0)} m · ${choice.reason}`;
 const tech=BRIDGE_TECHNIQUES[choice.kind],cost=bridgeCost(s,choice.kind,choice.piers.length),items=bridgeItems(s,choice.kind,choice.piers.length);
 const goods=[`${cost.wood} logs`,`${cost.stone} stone`,...items.map(i=>`${i.amount} ${i.kind==='dressedStone'?'dressed stone':i.kind}`)].join(' · ');
 const work=Math.round(bridgeWorkSeconds(withTechnique(s,choice))),crew=bridgeCrew(withTechnique(s,choice));
 const forces=forcesOn(g)?forcesQuote(withTechnique(s,choice,true)):'';
 return `${tech.label} · ${L.toFixed(0)} m${choice.piers.length?` · ${choice.piers.length} piers`:''} · ${goods} · ${work}s work, crew ${crew}${forces} · ${choice.longer}`;
}
/** F1 quote additions: who may cross, flood clearance, centring and gale closure. */
function forcesQuote(s:BridgeSpan){
 const kind=bridgeKindOf(s),clear=BRIDGE_FREEBOARD+BRIDGE_FORCES.deckRise[kind]-FLOOD_RISE_METRES,parts=[`carries ${RATING_TEXT[bridgeRating(s)]}`];
 parts.push(clear>=0?`deck clears flood water by ${clear.toFixed(1)} m`:`deck goes under in a flood`);
 const c=archCentringReturn(s);if(c)parts.push(`${c} logs of centring returned when finished`);
 if(kind==='suspension')parts.push('closed in a gale');
 return ` · ${parts.join(' · ')}`;
}
/** Attach the technique this society would use to a bare span (kept as-is when it already carries one, or when no
 * technique can carry it, so geometry errors still read as before). */
export function attachBridgeTechnique(g:Game,team:number,s:BridgeSpan|null|undefined):BridgeSpan|null{
 if(!s)return null;if(s.kind)return s;
 const choice=chooseBridgeTechnique(g,team,s);return choice.ok?withTechnique(s,choice,forcesOn(g)):s;
}
