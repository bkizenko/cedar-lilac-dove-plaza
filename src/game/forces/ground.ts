/** F0: bearing class of the ground and (baseline) wetness. Pure reads of geology, ecology and water. */
import type {Game} from '../sim';
import {groundKind,floodSite,type SiteGround} from '../slopeTiers';
import {geologyAt} from '../mapgen/geology/read';
import {provinceAt} from '../ecologicalProvinces';
import {FORCES,type Bearing} from './rules';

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
/** 0..1 ground wetness: the saved global wet level (state.forces.wet), 0 when the layer is off. Drainage by cell is F5. */
export function wetness(g:Pick<Game,'state'>,_x?:number,_z?:number):number{const w=g.state.forces?.wet;return typeof w==='number'&&w>0?Math.min(1,w):0;}
