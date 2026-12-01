/** F0: bearing class of the ground and (baseline) wetness. Pure reads of geology, ecology and water. */
import type {Game} from '../sim';
import {groundKind,floodSite,type SiteGround} from '../slopeTiers';
import {geologyAt} from '../mapgen/geology/read';
import {provinceAt} from '../ecologicalProvinces';
import {FORCES,type Bearing} from './rules';
import {isSaturated} from './weather';

/** Pure classifier: wet beats everything; exposed bedrock is rock; shale/sediment or deep soil is soft; else firm. */
export function classifyBearing(ground:SiteGround,wet:boolean):Bearing{
 if(wet)return'wet';const k=groundKind(ground);if(k==='rock'||k==='soft-rock')return'rock';if(k==='unstable')return'soft';
 return(ground?.soilDepthMeters??0)>FORCES.ground.deepSoilMetres?'soft':'firm';
}
/** Geology reading at a point in the shape slopeTiers expects; null without geology. */
export function siteGroundAt(g:Pick<Game,'world'>,x:number,z:number):SiteGround{
 try{const r=geologyAt({size:g.world.size,mapgen:g.world.mapgen as never},x,z);return r?{rockName:r.rockName,hardness:r.hardness,soilDepthMeters:r.soilDepthMeters,landformTag:r.landformTag}:null;}catch{return null;}
}
/** Bearing class at a point: wetland province or a flood-prone site is 'wet'. */
export function bearing(g:Pick<Game,'world'|'height'|'waterAt'>,x:number,z:number):Bearing{
 const eco=g.world.ecology,wetland=!!eco&&provinceAt(eco,x,z).kind==='wetland',p=FORCES.ground.floodProbeMetres;
 const wet=wetland||floodSite((px,pz)=>g.height(px,pz),(px,pz)=>g.waterAt(px,pz),x,z,p,p);
 return classifyBearing(siteGroundAt(g,x,z),wet);
}
export type Drainage='drains'|'normal'|'holds';
/** Pure drainage class: slopes and bedrock drain; wetland, clay (unstable) and deep soil on the flat hold water. */
export function classifyDrainage(ground:SiteGround,slope:number,wetland:boolean):Drainage{
 if(wetland)return'holds';
 const k=groundKind(ground);
 if(k==='rock'||k==='soft-rock'||Math.abs(slope)>=FORCES.mud.drainSlope)return'drains';
 if(k==='unstable'||(ground?.soilDepthMeters??0)>FORCES.ground.deepSoilMetres)return'holds';
 return'normal';
}
const drainCache=new WeakMap<object,Map<string,Drainage>>(),DRAIN_CELL=8,DRAIN_MAX=4096;
/** Drainage class at a point (cached by 8 m cell per world; terrain and geology do not change). */
export function drainageAt(g:Pick<Game,'world'|'height'>,x:number,z:number):Drainage{
 let c=drainCache.get(g.world);if(!c){c=new Map();drainCache.set(g.world,c);}
 const cx=Math.round(x/DRAIN_CELL),cz=Math.round(z/DRAIN_CELL),key=`${cx},${cz}`,hit=c.get(key);if(hit)return hit;
 if(c.size>=DRAIN_MAX)c.clear();
 const px=cx*DRAIN_CELL,pz=cz*DRAIN_CELL,eco=g.world.ecology,wetland=!!eco&&provinceAt(eco,px,pz).kind==='wetland';
 const dx=(g.height(px+4,pz)-g.height(px-4,pz))/8,dz=(g.height(px,pz+4)-g.height(px,pz-4))/8;
 const v=classifyDrainage(siteGroundAt(g,px,pz),Math.hypot(dx,dz),wetland);c.set(key,v);return v;
}
/** 0..1 ground wetness: the saved global wet level (state.forces.wet) scaled by the drainage class at (x,z); 0 when the layer is off.
 *  Without a position the global level is returned unscaled. */
export function wetness(g:Pick<Game,'state'>&Partial<Pick<Game,'world'|'height'>>,x?:number,z?:number):number{
 const w=g.state.forces?.wet;if(typeof w!=='number'||!(w>0))return 0;const base=Math.min(1,w);
 if(x===undefined||z===undefined||!g.world||!g.height)return base;
 return Math.min(1,base*FORCES.mud.drainage[drainageAt(g as Pick<Game,'world'|'height'>,x,z)]);
}
/** True when the layer is on and the global wet level has the ground saturated. */
export const groundSaturated=(g:Pick<Game,'state'>)=>g.state.forces!==undefined&&isSaturated(g.state.forces.wet);
const DROP:Record<Bearing,Bearing>={rock:'firm',firm:'soft',soft:'wet',wet:'wet'};
/** Bearing class while the ground is saturated: one class worse (wet stays wet). */
export const saturatedBearing=(c:Bearing):Bearing=>DROP[c];
/** Bearing class now: the geology class, one worse while saturated. Identity when the layer is off or the ground is not saturated. */
export const effectiveBearing=(g:Pick<Game,'state'>,c:Bearing):Bearing=>groundSaturated(g)?DROP[c]:c;
