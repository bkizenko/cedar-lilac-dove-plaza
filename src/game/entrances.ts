// AUTO5 (BT9-4/BT9-9): Auto work must never box a workplace in. BT9 seed 178642132 had two cooks stand 900+ s at hearths ringed by huts, a smokehouse and palisades
// within 6 m ("No reachable workplace entrance"): placementIssue lets two footprints sit under a metre apart, and findOpenSpot fills the nearest ring around the hall first.
// This module holds the two reads the Auto path uses, both only on shared-routes worlds (worldOptions.flowFieldVersion 1) so default/hash worlds stay bit-identical:
// the spacing a candidate site must keep from every standing building, and whether a standing building still has a free entrance. No saved state.
import {sharedAuto} from './autoScope';
import type {Game} from './sim';
import type {Building,BldType} from './types';
import {BUILDINGS} from './constants';
import {FORTIFICATIONS} from './fortifications';
import {pendingSitePreparation} from './sitePreparation';

export const ENTRANCE_RULES={/** metres of open ground between two footprints (a worker is under a metre wide and needs room on one side of a building) */gap:2.4,/** homes keep this far from workplaces so huts do not ring a hearth or store */homeGap:4.5,
 /** a building must stay sealed this long (sim seconds) before Auto work pulls it down */sealSeconds:90} as const;
const HOMES:BldType[]=['hut','house'];
/** Types that are not solid blocks (see Game.solidBuilding) or are laid out elsewhere: no spacing rule. */
const OPEN_TYPES:BldType[]=['trainingGround','threshingFloor','trench','moat','farm','pen','quarry','dock','bridge','lumber','grove','cairn','cornerstone','snare','stakePit','graves','vineyard','canal','aqueduct','townhall'];
const isFort=(t:BldType)=>FORTIFICATIONS.includes(t);
const homeType=(t:BldType)=>HOMES.includes(t);
export const sharedRoutes=(g:Game)=>g.state.worldOptions?.flowFieldVersion===1;
/** Open ground between two axis-aligned footprints, measured on the solid extents (0.4 of width/depth, like Game.solidBuilding's collision). */
function footprintGap(ax:number,az:number,aw:number,ad:number,b:{x:number;z:number;w:number;d:number}){
 const gx=Math.abs(ax-b.x)-(aw+b.w)*.4,gz=Math.abs(az-b.z)-(ad+b.d)*.4;
 return gx>0&&gz>0?Math.hypot(gx,gz):Math.max(gx,gz);
}
/** True when a `type` building at (x,z) leaves every standing building (and every site) its entrance room: a clear gap all round, a wider one between a home and a workplace. */
export function spacingClear(g:Game,type:BldType,x:number,z:number):boolean{
 if(!sharedRoutes(g)||OPEN_TYPES.includes(type))return true;
 const d=BUILDINGS[type];if(!d)return true;
 // Reject distant boxes before classifying buildings or checking routes.
 const maxGap=Math.max(ENTRANCE_RULES.homeGap,ENTRANCE_RULES.gap)+.01;
 for(const o of g.state.buildings){
  if(Math.abs(o.x-x)>maxGap+(d.w+o.w)*.4||Math.abs(o.z-z)>maxGap+(d.d+o.d)*.4)continue;
  if(o.hp<=0||OPEN_TYPES.includes(o.type)&&o.type!=='townhall')continue;
  if(isFort(type)&&isFort(o.type))continue; // wall sections are meant to touch
  const need=homeType(type)!==homeType(o.type)&&!isFort(type)&&!isFort(o.type)?ENTRANCE_RULES.homeGap:ENTRANCE_RULES.gap;

  if(footprintGap(x,z,d.w,d.d,o)<need)return false;
 }
 return true;
}
type Box={x:number;z:number;w:number;d:number};
/** Centre of the 4 m navigation cell holding (x,z): walkability is judged per cell, and a solid building blocks every cell whose centre lies within 0.4 w + 0.75 of its own. */
function cellCentre(g:Game,x:number,z:number){
 const W=g.walkW,size=g.world.size,half=size/2,cell=size/W,ix=Math.max(0,Math.min(W-1,Math.floor((x+half)/cell))),iz=Math.max(0,Math.min(W-1,Math.floor((z+half)/cell)));
 return {x:-half+(ix+.5)*cell,z:-half+(iz+.5)*cell};
}
const halo=(o:Box,x:number,z:number)=>Math.abs(x-o.x)<o.w*.4+.75&&Math.abs(z-o.z)<o.d*.4+.75;
/** Does any sampled frontage point of `b` stand on walkable ground clear of every other solid building? The same samples Game.interactionSpot tries, without a unit's route.
 * `extra` is a building that is not there yet: its footprint and its blocked cells count too (used to ask "would this site seal a neighbour, or itself?"). */
export function entranceOpen(g:Game,b:Box,extra?:Box):boolean{
 if(g.state.walkDirty)g.rebuildWalk();
 const r=.45,ex=b.w*.4+r+1.6+2,ez=b.d*.4+r+1.6+2;
 const blockers:Box[]=g.state.buildings.filter(o=>o!==b&&Math.abs(o.x-b.x)<=ex+o.w*.4&&Math.abs(o.z-b.z)<=ez+o.d*.4&&g.solidBuilding(o));
 if(extra)blockers.push(extra);
 for(const margin of [.8,1.2,1.6]){
  const w=b.w*.4+r+margin,d=b.d*.4+r+margin;
  for(let i=0;i<32;i++){
   const a=i*Math.PI/16,sx=Math.sin(a),sz=Math.cos(a),k=Math.min(w/(Math.abs(sx)||1e-6),d/(Math.abs(sz)||1e-6)),x=b.x+sx*k,z=b.z+sz*k;
   if(!g.walkable(x,z))continue;
   if(extra){const c=cellCentre(g,x,z);if(halo(extra,c.x,c.z))continue;}
   if(blockers.some(o=>Math.abs(x-o.x)<o.w*.4+r+.15&&Math.abs(z-o.z)<o.d*.4+r+.15))continue;
   return true;
  }
 }
 return false;
}
/** Would a `type` building at (x,z) keep an open entrance itself, and leave every standing building within reach of it one? Pure read; shared-routes worlds only. */
export function placementKeepsEntrances(g:Game,type:BldType,x:number,z:number):boolean{
 if(!sharedRoutes(g)||OPEN_TYPES.includes(type))return true;
 const d=BUILDINGS[type];if(!d)return true;
 const me:Box={x,z,w:d.w,d:d.d};
 if(!entranceOpen(g,me))return false;
 for(const o of g.state.buildings){
  if(Math.abs(o.x-x)>(o.w+d.w)*.4+8||Math.abs(o.z-z)>(o.d+d.d)*.4+8)continue;
  if(o.hp<=0||OPEN_TYPES.includes(o.type)&&o.type!=='townhall'||isFort(o.type)||pendingSitePreparation(o))continue; // homes too: people sleep there
  if(!entranceOpen(g,o))continue; // already sealed by something else; not this site's doing
  if(!entranceOpen(g,o,me))return false;
 }
 return true;
}
type Clock={since:Map<number,number>;rebuild:Set<BldType>;pulled:number};
const clocks=new WeakMap<Game['state'],Map<number,Clock>>();
const clock=(g:Game,team=0)=>{let m=clocks.get(g.state);if(!m)clocks.set(g.state,m=new Map());let c=m.get(team);if(!c)m.set(team,c={since:new Map(),rebuild:new Set(),pulled:0});return c;};
/** Types Auto work pulled down because their entrance was sealed and has not yet re-laid. Read by autoGrowthWants. */
export const rebuildWants=(g:Game,team=0):BldType[]=>sharedAuto(g,team)?[...clock(g,team).rebuild]:[];
export const rebuildPlaced=(g:Game,type:BldType,team=0)=>{clocks.get(g.state)?.get(team)?.rebuild.delete(type);};
export const pulledCount=(g:Game,team=0)=>clocks.get(g.state)?.get(team)?.pulled??0;
/** Every people's Auto, shared-routes worlds: a standing workplace (or an unbuilt site of any kind) whose every entrance sample is blocked for sealSeconds is reclaimed
 * (65% of the timber and stone back) and laid out again at a spot findOpenSpot's spacing keeps open. Homes that stand are left alone. One per call. Returns the type pulled down. */
export function reviewSealedWorkplaces(g:Game,team=0):BldType|null{
 if(!sharedAuto(g,team)||g.state.ended)return null;
 const c=clock(g,team),live=new Set<number>();let victim:Building|null=null;
 for(const b of g.state.buildings){
  if(b.team!==team||b.hp<=0||b.plannedCost||OPEN_TYPES.includes(b.type)||isFort(b.type)||b.type==='bridge')continue;
  if(pendingSitePreparation(b))continue; // trees and bushes still being cleared are not a sealed entrance
  const fin=g.finished(b);if(homeType(b.type)&&fin)continue;
  if(entranceOpen(g,b)){c.since.delete(b.id);continue;}
  live.add(b.id);const at=c.since.get(b.id);
  if(at===undefined){c.since.set(b.id,g.state.time);continue;}
  if(g.state.time-at>=ENTRANCE_RULES.sealSeconds&&!victim)victim=b;
 }
 for(const id of [...c.since.keys()])if(!live.has(id))c.since.delete(id);
 if(!victim)return null;
 if(team!==0){ // the player's Recycle works on the selected building; the terms are the same: 65% of the timber and stone back
  const b=victim as Building,t=g.tribe(team);c.since.delete(b.id);
  if(!b.plannedCost){const d=BUILDINGS[b.type];t.wood+=Math.floor((d.wood||0)*.65);t.stone+=Math.floor((d.stone||0)*.65);}
  for(const u of g.state.units)if(u.team===team&&(u.node===b||u.buildOrder===b.id)){u.node=null;u.buildOrder=undefined;u.order=u.carry>0?'return':'idle';u.workCheckAt=0;}
  b.hp=0;g.state.walkDirty=true;c.pulled++;c.rebuild.add(b.type);g.workBoard.reset();return b.type;
 }
 const type=victim.type,sel=g.state.units.filter(u=>u.selected),prev=g.state.selBld;
 g.state.selBld=victim;g.recycleSelected();
 for(const u of sel)if(u.hp>0)u.selected=true;g.state.selBld=prev&&prev.hp>0?prev:null;
 c.since.delete(victim.id);
 if(victim.hp>0)return null;
 c.pulled++;c.rebuild.add(type);g.workBoard.reset();
 g.banner(`Auto work pulled down a boxed-in ${BUILDINGS[type]?.name.toLowerCase()??type} and will lay it out again with room to walk round it`,5);
 return type;
}
